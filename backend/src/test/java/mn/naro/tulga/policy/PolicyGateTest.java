package mn.naro.tulga.policy;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Optional;
import java.util.Set;
import mn.naro.tulga.TrustTestBase;
import mn.naro.tulga.ontology.OntologyDefinition;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;

class PolicyGateTest extends TrustTestBase {
    @LocalServerPort int port;
    @Autowired PolicyGate gate;
    @Autowired OntologyDefinition ontology;
    @Autowired org.springframework.jdbc.core.simple.JdbcClient db;
    @Autowired mn.naro.tulga.ontology.PurposeCatalog catalog;
    @Autowired mn.naro.tulga.audit.AuditLog auditLog;
    final HttpClient http = HttpClient.newHttpClient();

    @BeforeAll
    static void extraCases() {
        // wrong-purpose and not-yet-approved cases, on top of the dev-seeded CASE-0001..0003
        owner().sql("""
                insert into cases(case_id,purpose,title,requested_by,approved_by,status,expires_at) values
                ('CASE-T-WRONG','mine_safety','t','so.bat','ca.oyun','APPROVED','2099-01-01'),
                ('CASE-T-OPEN','incident_investigation','t','so.bat',null,'OPEN','2099-01-01'),
                ('CASE-T-NOAPPR','incident_investigation','t','so.bat',null,'APPROVED','2099-01-01'),
                ('CASE-T-SELF','incident_investigation','t','so.bat','so.bat','APPROVED','2099-01-01')
                on conflict do nothing""").update();
    }

    private HttpResponse<String> get(String user, String purpose, String caseId) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/v1/ping")).GET();
        if (user != null) b.header("X-Naro-User", user);
        if (purpose != null) b.header("X-Naro-Purpose", purpose);
        if (caseId != null) b.header("X-Naro-Case", caseId);
        return http.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    private void assertDenied(HttpResponse<String> r, int status, String code) {
        assertThat(r.statusCode()).isEqualTo(status);
        assertThat(r.body()).isEqualTo("{\"error\":\"" + code + "\"}");
    }

    @Test
    void no_purpose_403() throws Exception {
        assertDenied(get("so.bat", null, null), 403, "PURPOSE_NOT_ALLOWED");
    }

    @Test
    void unknown_or_spaced_purpose() throws Exception {
        assertThat(get("so.bat", " Mine_Safety ", null).statusCode()).isEqualTo(200);
        assertDenied(get("so.bat", "spying", null), 403, "PURPOSE_NOT_ALLOWED");
    }

    @Test
    void unauthenticated_401_and_audited_as_anonymous() throws Exception {
        long before = maxSeq();
        assertDenied(get(null, "mine_safety", null), 401, "UNAUTHENTICATED");
        assertDenied(get("nobody", "mine_safety", null), 401, "UNAUTHENTICATED");
        assertThat(owner().sql("select count(*) from audit_log where seq > ? and user_id='[anonymous]' and action='access.denied'")
                .param(before).query(Integer.class).single()).isEqualTo(2);
    }

    @Test
    void purpose_not_granted_403() throws Exception {
        assertDenied(get("w.0001", "mine_safety", null), 403, "PURPOSE_NOT_ALLOWED");
        assertDenied(get("sup.tuya", "incident_investigation", "CASE-0001"), 403, "PURPOSE_NOT_ALLOWED");
    }

    @Test
    void sensitive_without_case_403() throws Exception {
        assertDenied(get("so.bat", "incident_investigation", null), 403, "CASE_REQUIRED");
        assertDenied(get("so.bat", "incident_investigation", "CASE-NOPE"), 403, "CASE_REQUIRED");
        assertDenied(get("so.bat", "incident_investigation", "CASE-T-WRONG"), 403, "CASE_REQUIRED");
        assertDenied(get("so.bat", "incident_investigation", "CASE-T-OPEN"), 403, "CASE_REQUIRED");
        assertDenied(get("so.bat", "incident_investigation", "CASE-T-NOAPPR"), 403, "CASE_REQUIRED");
        assertDenied(get("so.bat", "incident_investigation", "CASE-T-SELF"), 403, "CASE_REQUIRED");
        var ok = get("so.bat", "incident_investigation", "CASE-0001");
        assertThat(ok.statusCode()).isEqualTo(200);
    }

    @Test
    void role_grants_match_plan_exactly() throws Exception {
        var all = java.util.List.of("mine_safety", "operations", "environmental_compliance", "incident_investigation");
        var grants = java.util.Map.of(
                "so.bat", Set.of("mine_safety", "incident_investigation"),
                "sup.tuya", Set.of("mine_safety", "operations"),
                "ops.ganaa", Set.of("operations", "environmental_compliance"),
                "rev.bold", Set.<String>of(), "ca.oyun", Set.<String>of(),
                "adm.naro", Set.<String>of(), "w.0001", Set.<String>of());
        for (var e : grants.entrySet()) {
            for (String purpose : all) {
                var r = get(e.getKey(), purpose, "CASE-0001");
                if (e.getValue().contains(purpose)) assertThat(r.statusCode()).as(e.getKey() + " " + purpose).isEqualTo(200);
                else assertDenied(r, 403, "PURPOSE_NOT_ALLOWED");
            }
        }
    }

    @Test
    void dev_identity_needs_dev_profile() {
        var gate2 = new PolicyGate(db, catalog, auditLog, true, new org.springframework.mock.env.MockEnvironment());
        var req = new org.springframework.mock.web.MockHttpServletRequest();
        req.addHeader("X-Naro-User", "so.bat");
        req.addHeader("X-Naro-Purpose", "mine_safety");
        var ex = org.junit.jupiter.api.Assertions.assertThrows(PolicyException.class, () -> gate2.authorize(req));
        assertThat(ex.status()).isEqualTo(401);
    }

    @Test
    void closed_case_403() throws Exception {
        assertDenied(get("so.bat", "incident_investigation", "CASE-0002"), 403, "CASE_REQUIRED");
    }

    @Test
    void expired_case_403() throws Exception {
        assertDenied(get("so.bat", "incident_investigation", "CASE-0003"), 403, "CASE_REQUIRED");
    }

    @Test
    void denials_are_audited() throws Exception {
        long before = maxSeq();
        get("so.bat", "spying", null);
        get("so.bat", "x".repeat(65), "c".repeat(65));
        var rows = owner().sql("select user_id, purpose, case_id from audit_log where seq > ? and action='access.denied' order by seq")
                .param(before).query().listOfRows();
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0)).containsEntry("user_id", "so.bat").containsEntry("purpose", "spying");
        assertThat(rows.get(1)).containsEntry("purpose", "[invalid]");
    }

    @Test
    void type_and_property_visibility() {
        var worker = ontology.objectType("Worker").orElseThrow();
        var ctx = new RequestContext("so.bat", Set.of("safety_officer"), Optional.empty(), "mine_safety", Optional.empty());
        org.junit.jupiter.api.Assertions.assertThrows(PolicyException.class, () -> gate.checkType(ctx, worker));
        var inv = new RequestContext("so.bat", Set.of("safety_officer"), Optional.empty(), "incident_investigation", Optional.of("CASE-0001"));
        gate.checkType(inv, worker);
        assertThat(gate.visibleProperty(inv, worker, "fullName")).isEqualTo(PolicyGate.Visibility.PLAIN);
        assertThat(gate.visibleProperty(inv, worker, "workerId")).isEqualTo(PolicyGate.Visibility.PLAIN);
        var site = ontology.objectType("Site").orElseThrow();
        var ops = new RequestContext("sup.tuya", Set.of("supervisor"), Optional.empty(), "operations", Optional.empty());
        assertThat(gate.visibleProperty(ops, ontology.objectType("ShiftAssignment").orElseThrow(), "hoursWorked"))
                .isEqualTo(PolicyGate.Visibility.MASKED);
        gate.checkType(ops, site);
    }

    private long maxSeq() {
        return owner().sql("select coalesce(max(seq),0) from audit_log").query(Long.class).single();
    }
}
