package mn.naro.tulga.cases;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.TestCrypto;
import mn.naro.tulga.TrustTestBase;
import org.springframework.boot.test.web.server.LocalServerPort;
import java.net.http.HttpClient;
import tools.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class CasesControllerTest extends TrustTestBase {
    static final JsonMapper JSON = JsonMapper.builder().build();
    static final String INV = "incident_investigation";
    static final String NAME1 = "Бат-Эрдэнэ Доржийн";
    static final String W = "W-CASE1";

    @LocalServerPort int port;
    final HttpClient http = HttpClient.newHttpClient();

    record Res(int status, String body) {
        JsonNode json() { return JSON.readTree(body); }
    }

    static String enc(String prop, String v) { return TestCrypto.encrypt(TEST_KEY_B64, "Worker", prop, v); }

    static String base(String type) { return "{\"type\":\"base\",\"objectType\":\"" + type + "\"}"; }

    static String eq(String set, String field, String value) {
        return "{\"type\":\"filter\",\"objectSet\":" + set + ",\"where\":{\"type\":\"eq\",\"field\":\"" + field
                + "\",\"value\":" + JSON.writeValueAsString(value) + "}}";
    }

    Res send(String method, String path, String user, String purpose, String caseId, String body) {
        return call(method, "/v1/ontologies/ovoo/" + path, user, body, purpose, caseId);
    }

    Res load(String user, String purpose, String caseId, String body) {
        return send("POST", "objectSets/loadObjects", user, purpose, caseId, body);
    }

    @BeforeEach
    void seed() {
        owner().sql("insert into objects(object_type, pk, properties) values ('Worker', ?, ?::jsonb) on conflict do nothing")
                .param(W).param(JSON.writeValueAsString(Map.of("workerId", W, "fullName", enc("fullName", NAME1),
                        "registerNumber", enc("registerNumber", "УК88112233"), "phone", enc("phone", "99112233"),
                        "role", "driver", "siteId", "S1"))).update();
        dual();
        owner().sql("insert into users(user_id, display_name, roles) values ('so.two', 'SO two', '{safety_officer}') on conflict do nothing").update();
    }

    @org.junit.jupiter.api.AfterEach
    void unseed() { // the shared DB is also read by other test classes
        owner().sql("delete from objects where pk = ?").param(W).update();
    }

    void dual() { // requester AND case_approver: must still not self-approve
        owner().sql("insert into users(user_id, display_name, roles) values ('dual', 'Dual', '{safety_officer,case_approver,reviewer}') on conflict do nothing").update();
    }

    Res call(String method, String path, String user, String body) {
        return call(method, path, user, body, null, null);
    }

    Res call(String method, String path, String user, String body, String purpose, String caseId) {
        try {
            var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
            if (body != null) b.header("Content-Type", "application/json");
            if (user != null) b.header("X-Naro-User", user);
            if (purpose != null) b.header("X-Naro-Purpose", purpose);
            if (caseId != null) b.header("X-Naro-Case", caseId);
            var r = http.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return new Res(r.statusCode(), r.body());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    String open(String user) {
        var r = call("POST", "/v1/cases", user, "{\"purpose\":\"" + INV + "\",\"title\":\"t\"}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("status").asString()).isEqualTo("OPEN");
        return r.json().get("caseId").asString();
    }

    List<Map<String, Object>> audit(String action, String user) {
        return owner().sql("select * from audit_log where action = ? and user_id = ? order by seq")
                .param(action).param(user).query().listOfRows();
    }

    @Test
    void approve_by_requester_403() {
        String id = open("dual");
        var r = call("POST", "/v1/cases/" + id + "/approve", "dual", null);
        assertThat(r.status()).isEqualTo(403);
        assertThat(r.body()).isEqualTo("{\"error\":\"FORBIDDEN\"}");
    }

    @Test
    void approve_by_non_approver_403() {
        String id = open("so.bat");
        assertThat(call("POST", "/v1/cases/" + id + "/approve", "sup.tuya", null).status()).isEqualTo(403);
        assertThat(call("POST", "/v1/cases/CASE-NOPE/approve", "ca.oyun", null).status()).isEqualTo(404);
    }

    @Test
    void bad_open_requests_400() {
        assertThat(call("POST", "/v1/cases", "so.bat", "{\"purpose\":\"operations\",\"title\":\"t\"}").status()).isEqualTo(400); // not sensitive
        assertThat(call("POST", "/v1/cases", "so.bat", "{\"purpose\":\"nope\",\"title\":\"t\"}").status()).isEqualTo(400);
        assertThat(call("POST", "/v1/cases", "sup.tuya", "{\"purpose\":\"" + INV + "\",\"title\":\"t\"}").status()).isEqualTo(400); // role does not grant
        assertThat(call("POST", "/v1/cases", "so.bat", "{\"purpose\":\"" + INV + "\",\"title\":\" \"}").status()).isEqualTo(400);
        assertThat(call("POST", "/v1/cases", null, "{}").status()).isEqualTo(401);
    }

    @Test
    void approved_case_unlocks_reveal() {
        String id = open("so.bat");
        assertThat(send("GET", "objects/Worker/" + W, "so.bat", INV, id, null).status()).isEqualTo(403); // still OPEN
        var a = call("POST", "/v1/cases/" + id + "/approve", "ca.oyun", null);
        assertThat(a.status()).isEqualTo(200);
        assertThat(a.json().get("status").asString()).isEqualTo("APPROVED");
        assertThat(call("POST", "/v1/cases/" + id + "/approve", "ca.oyun", null).status()).isEqualTo(409);
        var days = owner().sql("select extract(day from expires_at - now())::int from cases where case_id = ?").param(id)
                .query(Integer.class).single();
        assertThat(days).isBetween(29, 30);
        var r = send("GET", "objects/Worker/" + W, "so.bat", INV, id, null);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("fullName").asString()).isEqualTo(NAME1);
    }

    @Test
    void closed_case_blocks_next_request() {
        String id = open("so.bat");
        call("POST", "/v1/cases/" + id + "/approve", "ca.oyun", null);
        assertThat(send("GET", "objects/Worker/" + W, "so.bat", INV, id, null).status()).isEqualTo(200);
        assertThat(call("POST", "/v1/cases/" + id + "/close", "sup.tuya", null).status()).isEqualTo(403);
        assertThat(call("POST", "/v1/cases/" + id + "/close", "so.bat", null).status()).isEqualTo(200);
        assertThat(call("POST", "/v1/cases/" + id + "/close", "so.bat", null).status()).isEqualTo(409);
        assertThat(send("GET", "objects/Worker/" + W, "so.bat", INV, id, null).status()).isEqualTo(403);
        assertThat(owner().sql("select closed_at is not null from cases where case_id = ?").param(id).query(Boolean.class).single()).isTrue();
    }

    @Test
    void case_actions_audited() {
        String id = open("so.bat");
        call("POST", "/v1/cases/" + id + "/approve", "ca.oyun", null);
        call("POST", "/v1/cases/" + id + "/close", "ca.oyun", null);
        for (var e : new String[][]{{"case.open", "so.bat"}, {"case.approve", "ca.oyun"}, {"case.close", "ca.oyun"}}) {
            var row = audit(e[0], e[1]).stream().filter(m -> id.equals(m.get("case_id"))).findFirst().orElseThrow();
            assertThat(row.get("purpose")).isEqualTo(INV);
            assertThat(row.get("flagged")).isEqualTo(false);
        }
    }

    @Test
    void broad_query_hash_binds_exact_query() {
        String a = base("Worker");
        String b = eq(base("Worker"), "role", "driver");
        String caseId = open("so.two");
        call("POST", "/v1/cases/" + caseId + "/approve", "ca.oyun", null);
        String body = "{\"objectSet\":" + a + "}";
        assertThat(load("so.two", INV, caseId, body).status()).isEqualTo(403);

        var req = call("POST", "/v1/broad-queries", "so.two", "{\"objectSet\":" + a + ",\"reason\":\"audit\"}");
        assertThat(req.status()).isEqualTo(200);
        assertThat(req.json().get("status").asString()).isEqualTo("PENDING");
        String rid = req.json().get("requestId").asString();
        assertThat(req.json().get("queryHash").asString()).hasSize(64);

        assertThat(call("GET", "/v1/broad-queries?status=PENDING", "so.two", null).status()).isEqualTo(403);
        var list = call("GET", "/v1/broad-queries?status=PENDING", "rev.bold", null);
        assertThat(list.status()).isEqualTo(200);
        JsonNode mine = null;
        for (JsonNode n : list.json()) if (n.get("requestId").asString().equals(rid)) mine = n;
        assertThat(mine).isNotNull();
        assertThat(mine.get("requestedBy").asString()).isEqualTo("so.two");
        assertThat(mine.has("objectSet")).isTrue();
        assertThat(mine.get("reason").asString()).isEqualTo("audit");

        assertThat(call("POST", "/v1/broad-queries/" + rid + "/approve", "so.two", null).status()).isEqualTo(403);
        assertThat(call("POST", "/v1/broad-queries/BQ-NOPE/approve", "rev.bold", null).status()).isEqualTo(404);
        assertThat(call("POST", "/v1/broad-queries/" + rid + "/approve", "rev.bold", null).status()).isEqualTo(200);
        assertThat(call("POST", "/v1/broad-queries/" + rid + "/approve", "rev.bold", null).status()).isEqualTo(409);

        assertThat(load("so.two", INV, caseId, body).status()).isEqualTo(200);
        assertThat(load("so.two", INV, caseId, "{\"objectSet\":" + b + "}").status()).isEqualTo(403);

        for (var e : new String[][]{{"broadquery.request", "so.two"}, {"broadquery.approve", "rev.bold"}}) {
            var row = audit(e[0], e[1]).stream().filter(m -> rid.equals(((Map<?, ?>) JSON.readValue(m.get("detail").toString(), Map.class)).get("requestId"))).findFirst().orElseThrow();
            assertThat(row.get("flagged")).isEqualTo(true);
            assertThat(row.get("query_hash")).isEqualTo(req.json().get("queryHash").asString());
        }
    }

    @Test
    void dual_cannot_self_approve_broad_query() {
        var req = call("POST", "/v1/broad-queries", "dual", "{\"objectSet\":" + base("Worker") + ",\"reason\":\"r\"}");
        var r = call("POST", "/v1/broad-queries/" + req.json().get("requestId").asString() + "/approve", "dual", null);
        assertThat(r.status()).isEqualTo(403);
        assertThat(call("POST", "/v1/broad-queries", "dual", "{\"reason\":\"r\"}").status()).isEqualTo(400);
        assertThat(call("POST", "/v1/broad-queries", "dual", "{\"objectSet\":" + base("Worker") + ",\"reason\":\"\"}").status()).isEqualTo(400);
    }
}
