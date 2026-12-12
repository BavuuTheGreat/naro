package mn.naro.tulga.portal;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.TestCrypto;
import mn.naro.tulga.TrustTestBase;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class PortalControllerTest extends TrustTestBase {
    static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort int port;
    @Autowired AuditLog audit;
    final HttpClient http = HttpClient.newHttpClient();

    record Res(int status, String body) {
        JsonNode json() { return JSON.readTree(body); }
    }

    @BeforeEach
    void seed() {
        owner().sql("insert into objects(object_type, pk, properties) values ('Worker', 'W-0001', ?::jsonb) on conflict do nothing")
                .param(JSON.writeValueAsString(Map.of("workerId", "W-0001",
                        "fullName", TestCrypto.encrypt(TEST_KEY_B64, "Worker", "fullName", "Бат-Эрдэнэ Доржийн"),
                        "registerNumber", TestCrypto.encrypt(TEST_KEY_B64, "Worker", "registerNumber", "УК88112233"),
                        "phone", TestCrypto.encrypt(TEST_KEY_B64, "Worker", "phone", "99112233"),
                        "role", "driver", "siteId", "S1"))).update();
    }

    Res get(String user, String path, String purpose, String caseId) {
        try {
            var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET();
            if (user != null) b.header("X-Naro-User", user);
            if (purpose != null) b.header("X-Naro-Purpose", purpose);
            if (caseId != null) b.header("X-Naro-Case", caseId);
            var r = http.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return new Res(r.statusCode(), r.body());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    Res history(String user) { return get(user, "/v1/me/access-history", null, null); }

    void touch(String worker, String actor, String action) {
        audit.append(new AuditEntry(actor, action, "operations", null, "Worker", 1, null, false, null), List.of(worker));
    }

    @Test
    void worker_sees_case_lookup_of_self() {
        assertThat(get("so.bat", "/v1/ontologies/ovoo/objects/Worker/W-0001", "incident_investigation", "CASE-0001").status())
                .isEqualTo(200);
        var r = history("w.0001");
        assertThat(r.status()).isEqualTo(200);
        JsonNode hit = null;
        for (JsonNode e : r.json().get("data")) if ("CASE-0001".equals(e.path("caseId").asString(null))) hit = e;
        assertThat(hit).isNotNull();
        assertThat(hit.get("accessorName").asString()).isEqualTo("Safety Officer Bat");
        assertThat(hit.get("accessorRoles").get(0).asString()).isEqualTo("safety_officer");
        assertThat(hit.get("purpose").asString()).isEqualTo("incident_investigation");
        assertThat(hit.get("objectType").asString()).isEqualTo("Worker");
        String at = hit.get("at").asString();
        assertThat(at).endsWith("Z");
        java.time.Instant.parse(at);
        assertThat(hit.has("action")).isTrue();
        assertThat(hit.size()).isEqualTo(7); // no queryHash, detail, resultCount, subjects
    }

    @Test
    void worker_cannot_see_other_worker() {
        touch("W-0003", "ops.ganaa", "only.w3");
        assertThat(history("w.0001").body()).doesNotContain("only.w3");
        assertThat(history("w.0003").body()).contains("only.w3");
    }

    @Test
    void supervisor_worker_sees_only_own() {
        touch("W-0002", "ops.ganaa", "mine.w2");
        touch("W-0003", "ops.ganaa", "theirs.w3");
        var body = history("sup.w2").body();
        assertThat(body).contains("mine.w2").doesNotContain("theirs.w3");
    }

    @Test
    void worker_without_entries_gets_empty_list() {
        owner().sql("insert into users(user_id, display_name, roles, worker_id) values ('w.fresh', 'Fresh', '{worker}', 'W-FRESH') on conflict do nothing").update();
        var j = history("w.fresh").json();
        assertThat(j.get("data").size()).isZero();
    }

    @Test
    void non_worker_403() {
        for (String u : new String[]{"so.bat", "sup.tuya"}) {
            var r = history(u);
            assertThat(r.status()).isEqualTo(403);
            assertThat(r.json().get("error").asString()).isEqualTo("FORBIDDEN");
        }
        assertThat(history(null).status()).isEqualTo(401);
    }

    @Test
    void own_history_views_not_listed() {
        touch("W-0001", "ops.ganaa", "real.entry");
        history("w.0001");
        var body = history("w.0001").body();
        assertThat(body).contains("real.entry").doesNotContain("me.history");
        assertThat(owner().sql("select count(*) from audit_log where action = 'me.history' and user_id = 'w.0001'")
                .query(Integer.class).single()).isGreaterThanOrEqualTo(2);
    }

    @Test
    void paging_keyset_and_bad_token() {
        for (int i = 0; i < 5; i++) touch("W-0003", "ops.ganaa", "pg." + i);
        var p1 = get("w.0003", "/v1/me/access-history?pageSize=2", null, null).json();
        assertThat(p1.get("data").size()).isEqualTo(2);
        assertThat(p1.get("data").get(0).get("action").asString()).isEqualTo("pg.4"); // newest first
        String tok = p1.get("nextPageToken").asString();
        touch("W-0003", "ops.ganaa", "pg.new"); // must not shift page 2
        var p2 = get("w.0003", "/v1/me/access-history?pageSize=2&pageToken=" + tok, null, null).json();
        assertThat(p2.get("data").get(0).get("action").asString()).isEqualTo("pg.2");
        assertThat(get("w.0003", "/v1/me/access-history?pageToken=!!", null, null).status()).isEqualTo(400);
    }
}
