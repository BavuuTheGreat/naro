package mn.naro.tulga.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.TrustTestBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationContext;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class RecommendationsTest extends TrustTestBase {
    static final JsonMapper JSON = JsonMapper.builder().build();
    static final String COMPUTED = "2026-06-10T12:00:00.000Z";

    @LocalServerPort int port;
    @Autowired ApplicationContext ctx;
    final HttpClient http = HttpClient.newHttpClient();
    final List<String> pks = new ArrayList<>(); // "Type|pk" to clean up

    record Res(int status, String body) {
        JsonNode json() { return JSON.readTree(body); }
    }

    Res call(String method, String path, String user, String purpose, String body) {
        try {
            var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
            if (body != null) b.header("Content-Type", "application/json");
            if (user != null) b.header("X-Naro-User", user);
            if (purpose != null) b.header("X-Naro-Purpose", purpose);
            var r = http.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return new Res(r.statusCode(), r.body());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    Res explain(String riskId, String user, String purpose) {
        return call("POST", "/v1/ontologies/ovoo/risks/" + riskId + "/explain", user, purpose, null);
    }

    void put(String type, String pk, Map<String, Object> props) {
        owner().sql("insert into objects(object_type, pk, properties) values (?, ?, ?::jsonb) on conflict do nothing")
                .param(type).param(pk).param(JSON.writeValueAsString(props)).update();
        pks.add(type + "|" + pk);
    }

    /** A SensorReading hoursBefore the risk's computedAt. */
    void reading(String pk, double hoursBefore) {
        put("SensorReading", pk, Map.of("readingId", pk, "metric", "speed", "value", 50.0,
                "at", Instant.parse(COMPUTED).minusSeconds((long) (hoursBefore * 3600)).toString()));
    }

    void risk(String riskId, String... sources) {
        put("SafetyRisk", riskId, Map.of("riskId", riskId, "scopeType", "Zone", "scopeId", "Z-9", "score", 70.0,
                "factors", List.of("5 speed readings over 40 km/h in 7 days, 2+ near-misses"),
                "sourceRecords", List.of(sources), "computedAt", COMPUTED));
    }

    @AfterEach
    void cleanup() {
        for (String k : pks) owner().sql("delete from objects where object_type = ? and pk = ?")
                .param(k.split("\\|")[0]).param(k.split("\\|")[1]).update();
        owner().sql("delete from recommendations").update();
        pks.clear();
    }

    List<Map<String, Object>> audit(String action) {
        return owner().sql("select * from audit_log where action = ? order by seq").param(action).query().listOfRows();
    }

    @Test
    void explanation_cites_sources_and_confidence() {
        reading("RT-1", 2); reading("RT-2", 5); reading("RT-3", 30);
        put("ShiftAssignment", "RT-A", Map.of("assignmentId", "RT-A", "workerId", "W-0001"));
        risk("RT-HIGH", "SensorReading:RT-1", "SensorReading:RT-2", "SensorReading:RT-3",
                "ConsentRecord:C-1", "SensorReading:RT-MISSING"); // hidden type + nonexistent: dropped
        var r = explain("RT-HIGH", "so.bat", "mine_safety");
        assertThat(r.status()).isEqualTo(200);
        var j = r.json();
        assertThat(j.get("riskId").asString()).isEqualTo("RT-HIGH");
        assertThat(j.get("status").asString()).isEqualTo("PENDING");
        assertThat(j.get("confidence").asString()).isEqualTo("HIGH");
        assertThat(j.get("text").asString()).contains("RT-HIGH").contains("5 speed readings");
        assertThat(j.get("citedRecordIds").valueStream().map(JsonNode::asString).toList())
                .containsExactlyInAnyOrder("SensorReading:RT-1", "SensorReading:RT-2", "SensorReading:RT-3");
        var row = owner().sql("select * from recommendations where rec_id = ?").param(j.get("recId").asString())
                .query().singleRow();
        assertThat(row.get("status")).isEqualTo("PENDING");
        assertThat(((Number) row.get("confidence")).doubleValue()).isEqualTo(0.9);
        var a = audit("ai.recommend").getLast();
        assertThat(a.get("user_id")).isEqualTo("so.bat");
        assertThat(a.get("purpose")).isEqualTo("mine_safety");
        assertThat(a.get("object_type")).isEqualTo("SafetyRisk");
        assertThat(a.get("detail").toString()).contains(j.get("recId").asString()).contains("RT-HIGH").contains("HIGH");

        reading("RT-4", 50);
        risk("RT-MED", "SensorReading:RT-4");
        assertThat(explain("RT-MED", "sup.tuya", "operations").json().get("confidence").asString()).isEqualTo("MEDIUM");
        reading("RT-5", 100);
        risk("RT-LOW", "SensorReading:RT-5");
        assertThat(explain("RT-LOW", "so.bat", "mine_safety").json().get("confidence").asString()).isEqualTo("LOW");
        risk("RT-NOTIME", "ShiftAssignment:RT-A");
        assertThat(explain("RT-NOTIME", "so.bat", "mine_safety").json().get("confidence").asString()).isEqualTo("LOW");
        // 3 sources but newest 30 h old: not HIGH
        reading("RT-6", 30); reading("RT-7", 31); reading("RT-8", 32);
        risk("RT-OLD3", "SensorReading:RT-6", "SensorReading:RT-7", "SensorReading:RT-8");
        assertThat(explain("RT-OLD3", "so.bat", "mine_safety").json().get("confidence").asString()).isEqualTo("MEDIUM");
    }

    @Test
    void explain_access_rules() {
        reading("RT-9", 1);
        risk("RT-ACC", "SensorReading:RT-9");
        assertThat(explain("RT-ACC", null, "mine_safety").status()).isEqualTo(401);
        assertThat(explain("RT-ACC", "ops.ganaa", "operations").status()).isEqualTo(403);
        assertThat(explain("RT-ACC", "so.bat", "environmental_compliance").status()).isEqualTo(403); // role has no such purpose
        assertThat(explain("RT-NOPE", "so.bat", "mine_safety").status()).isEqualTo(404);
        // only hidden sources: nothing groundable
        risk("RT-HID", "ConsentRecord:C-1");
        var r = explain("RT-HID", "so.bat", "mine_safety");
        assertThat(r.status()).isEqualTo(422);
        assertThat(r.body()).isEqualTo("{\"error\":\"EXPLANATION_UNGROUNDED\"}");
        assertThat(audit("ai.ungrounded")).isNotEmpty();
        assertThat(owner().sql("select count(*) from recommendations").query(Integer.class).single()).isZero();
    }

    static RiskContext ctx3() {
        Instant t = Instant.parse(COMPUTED);
        var risk = new SafetyRisk("R", "Zone", "Z", 60, List.of("f"), List.of(), t);
        return new RiskContext(risk, List.of(new SourceRecord("A:1", t), new SourceRecord("A:2", t), new SourceRecord("A:3", null)));
    }

    @Test
    void unknown_citation_rejected() {
        var v = new ExplanationValidator();
        assertThatThrownBy(() -> v.validate(new Explanation("x", List.of("A:1", "A:9"), Confidence.HIGH), ctx3()))
                .isInstanceOf(UngroundedException.class);
        var ok = v.validate(new Explanation("x", List.of("A:1", "A:2"), Confidence.HIGH), ctx3());
        assertThat(ok.confidence()).isEqualTo(Confidence.MEDIUM); // model's claim is overwritten: only 2 sources
    }

    @Test
    void empty_or_duplicate_citations_rejected() {
        var v = new ExplanationValidator();
        assertThatThrownBy(() -> v.validate(new Explanation("x", List.of(), Confidence.HIGH), ctx3()))
                .isInstanceOf(UngroundedException.class);
        assertThatThrownBy(() -> v.validate(new Explanation("x", List.of("A:1", "A:1"), Confidence.HIGH), ctx3()))
                .isInstanceOf(UngroundedException.class);
        assertThat(v.validate(new Explanation("x", List.of("A:1", "A:2", "A:3"), Confidence.LOW), ctx3()).confidence())
                .isEqualTo(Confidence.HIGH); // a source without a time still counts toward the count
    }

    @Test
    void recommendation_has_no_side_effects() {
        reading("RT-S1", 1);
        risk("RT-SIDE", "SensorReading:RT-S1");
        String before = owner().sql("select properties::text from objects where object_type='SafetyRisk' and pk='RT-SIDE'")
                .query(String.class).single();
        long count = owner().sql("select count(*) from objects").query(Long.class).single();
        String id = explain("RT-SIDE", "so.bat", "mine_safety").json().get("recId").asString();
        assertThat(call("POST", "/v1/recommendations/" + id + "/decision", "so.bat", null,
                "{\"decision\":\"APPROVED\",\"reason\":\"checked on site\"}").status()).isEqualTo(200);
        assertThat(owner().sql("select count(*) from objects").query(Long.class).single()).isEqualTo(count);
        assertThat(owner().sql("select properties::text from objects where object_type='SafetyRisk' and pk='RT-SIDE'")
                .query(String.class).single()).isEqualTo(before);
    }

    String pending(String riskId) {
        reading("RT-D-" + riskId, 1);
        risk(riskId, "SensorReading:RT-D-" + riskId);
        return explain(riskId, "so.bat", "mine_safety").json().get("recId").asString();
    }

    @Test
    void decision_requires_reason_and_role() {
        String id = pending("RT-DEC");
        String path = "/v1/recommendations/" + id + "/decision";
        String ok = "{\"decision\":\"APPROVED\",\"reason\":\"checked on site\"}";
        assertThat(call("POST", path, null, null, ok).status()).isEqualTo(401);
        var sup = call("POST", path, "sup.tuya", null, ok);
        assertThat(sup.status()).isEqualTo(403);
        assertThat(sup.body()).isEqualTo("{\"error\":\"FORBIDDEN\"}");
        assertThat(call("POST", path, "so.bat", null, "{\"decision\":\"APPROVED\",\"reason\":\"  short \"}").status()).isEqualTo(400);
        assertThat(call("POST", path, "so.bat", null, "{\"decision\":\"APPROVED\"}").status()).isEqualTo(400);
        assertThat(call("POST", path, "so.bat", null, "{\"decision\":\"MAYBE\",\"reason\":\"long enough reason\"}").status()).isEqualTo(400);
        assertThat(call("POST", path, "so.bat", null, null).status()).isEqualTo(400);
        assertThat(call("POST", "/v1/recommendations/REC-NOPE/decision", "so.bat", null, ok).status()).isEqualTo(404);
        var done = call("POST", path, "so.bat", null, ok);
        assertThat(done.status()).isEqualTo(200);
        assertThat(done.json().get("status").asString()).isEqualTo("APPROVED");
        assertThat(call("POST", path, "so.bat", null, ok).status()).isEqualTo(409);
        assertThat(call("POST", path, "so.bat", null,
                "{\"decision\":\"REJECTED\",\"reason\":\"changed my mind\"}").status()).isEqualTo(409);
    }

    @Test
    void decision_audited_with_name() {
        String id = pending("RT-AUD");
        assertThat(call("POST", "/v1/recommendations/" + id + "/decision", "so.bat", null,
                "{\"decision\":\"REJECTED\",\"reason\":\"sensor was faulty\"}").status()).isEqualTo(200);
        var a = audit("ai.decision").getLast();
        assertThat(a.get("user_id")).isEqualTo("so.bat");
        assertThat(a.get("detail").toString()).contains(id).contains("REJECTED");
        var row = owner().sql("select * from recommendations where rec_id = ?").param(id).query().singleRow();
        assertThat(row.get("decided_by")).isEqualTo("so.bat");
        assertThat(row.get("decision_reason")).isEqualTo("sensor was faulty");
        assertThat(row.get("decided_at")).isNotNull();

        var list = call("GET", "/v1/recommendations?status=REJECTED", "sup.tuya", null, null);
        assertThat(list.status()).isEqualTo(200);
        var item = list.json().get("data").get(0);
        assertThat(item.get("recId").asString()).isEqualTo(id);
        assertThat(item.get("decidedBy").asString()).isEqualTo("Safety Officer Bat");
        assertThat(item.get("status").asString()).isEqualTo("REJECTED");
        assertThat(call("GET", "/v1/recommendations?status=PENDING", "so.bat", null, null).json().get("data").size()).isZero();
        assertThat(call("GET", "/v1/recommendations?status=NOPE", "so.bat", null, null).status()).isEqualTo(400);
        assertThat(call("GET", "/v1/recommendations", "ops.ganaa", null, null).status()).isEqualTo(403);
    }

    @Test
    void no_outbound_http_in_template_mode() {
        assertThat(ctx.getBean(RiskExplainer.class)).isInstanceOf(TemplateExplainer.class);
        assertThat(ctx.getBeansOfType(OllamaExplainer.class)).isEmpty();
        assertThat(ctx.getBeansOfType(RestClient.class)).isEmpty();
    }
}
