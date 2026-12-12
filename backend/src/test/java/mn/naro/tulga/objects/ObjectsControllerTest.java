package mn.naro.tulga.objects;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ObjectsControllerTest extends ObjectsTestBase {
    static final String SO = "so.bat";
    static final String INV = "incident_investigation";
    static final String CASE = "CASE-0001";

    @BeforeEach
    void clean() {
        owner().sql("delete from lookup_events").update();
    }

    private JsonNode row(JsonNode page, String pk) {
        for (JsonNode d : page.get("data")) if (d.get("$primaryKey").asString().equals(pk)) return d;
        throw new AssertionError("no row " + pk);
    }

    @Test
    void operations_purpose_sees_assignment_hours_masked() {
        var r = load("ops.ganaa", "operations", null, "{\"objectSet\":" + base("ShiftAssignment") + "}");
        assertThat(r.status()).isEqualTo(200);
        JsonNode a = row(r.json(), "A-1");
        assertThat(a.get("hoursWorked").isNull()).isTrue();
        assertThat(a.get("workerId").asString()).isEqualTo("W-0001"); // workerId is not a personal field
        assertThat(a.get("$apiName").asString()).isEqualTo("ShiftAssignment");
    }

    @Test
    void mine_safety_sees_hours_plain() {
        var r = load(SO, "mine_safety", null, "{\"objectSet\":" + base("ShiftAssignment") + "}");
        assertThat(row(r.json(), "A-1").get("hoursWorked").asDouble()).isEqualTo(8.5);
        assertThat(row(r.json(), "A-2").get("hoursWorked").asDouble()).isEqualTo(10.0);
    }

    @Test
    void worker_type_without_case_404_like_missing() {
        var w = load("sup.tuya", "operations", null, "{\"objectSet\":" + base("Worker") + "}");
        var m = load("sup.tuya", "operations", null, "{\"objectSet\":" + base("NoSuchType") + "}");
        assertThat(w.status()).isEqualTo(404);
        assertThat(w.body()).isEqualTo("{\"error\":\"NOT_FOUND\"}").isEqualTo(m.body());
        assertThat(m.status()).isEqualTo(404);
        assertThat(send("GET", "objects/Worker/W-0001", "sup.tuya", "operations", null, null).body()).isEqualTo(m.body());
    }

    @Test
    void case_reveals_worker_name() {
        var r = send("GET", "objects/Worker/W-0001", SO, INV, CASE, null);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("fullName").asString()).isEqualTo(NAME1);
        assertThat(r.json().get("phone").asString()).isEqualTo("99112233");
        assertThat(r.json().get("$primaryKey").asString()).isEqualTo("W-0001");
        assertThat(send("GET", "objects/Worker/W-9999", SO, INV, CASE, null).status()).isEqualTo(404);
    }

    @Test
    void masked_personal_values() {
        var r = load("ops.ganaa", "operations", null, "{\"objectSet\":" + base("Incident") + "}");
        JsonNode workers = row(r.json(), "I-1").get("workers");
        assertThat(workers).hasSize(2);
        for (JsonNode w : workers) assertThat(w.asString()).matches("Worker #[0-9A-F]{4}");
        var n = load("ops.ganaa", "operations", null, "{\"objectSet\":" + base("NearMiss") + "}");
        assertThat(row(n.json(), "R-1").get("reporterWorkerId").isNull()).isTrue();
    }

    @Test
    void near_miss_confidential_and_contractor_visible_under_mine_safety() {
        var r = load(SO, "mine_safety", null, "{\"objectSet\":" + base("NearMiss") + "}");
        assertThat(r.status()).isEqualTo(200);
        JsonNode n = row(r.json(), "R-1");
        assertThat(n.get("confidential").asBoolean()).isFalse();
        assertThat(n.get("contractorId").asString()).isEqualTo("C-1");
    }

    @Test
    void filter_on_masked_field_400_same_as_unknown() {
        String masked = "{\"objectSet\":{\"type\":\"filter\",\"objectSet\":" + base("ShiftAssignment")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"hoursWorked\",\"value\":8.5}}}";
        String unknown = "{\"objectSet\":{\"type\":\"filter\",\"objectSet\":" + base("ShiftAssignment")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"nope\",\"value\":8.5}}}";
        var a = load("ops.ganaa", "operations", null, masked);
        var b = load("ops.ganaa", "operations", null, unknown);
        assertThat(a.status()).isEqualTo(400);
        assertThat(a.body()).isEqualTo("{\"error\":\"UNKNOWN_PROPERTY\"}").isEqualTo(b.body());
        String noValue = "{\"objectSet\":{\"type\":\"filter\",\"objectSet\":" + base("ShiftAssignment")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"hoursWorked\"}}}";
        String noValueUnknown = noValue.replace("hoursWorked", "nope");
        assertThat(load("ops.ganaa", "operations", null, noValue).body()).isEqualTo(a.body());
        assertThat(load("ops.ganaa", "operations", null, noValueUnknown).body()).isEqualTo(a.body());
        String sorted = "{\"objectSet\":" + base("ShiftAssignment") + ",\"orderBy\":{\"field\":\"hoursWorked\",\"direction\":\"asc\"}}";
        assertThat(load("ops.ganaa", "operations", null, sorted).body()).isEqualTo(a.body());
        // plain for mine_safety: eq is allowed (evaluated after decryption) but un-pinned it is a broad query
        assertThat(load(SO, "mine_safety", null, masked).body()).isEqualTo("{\"error\":\"BROAD_QUERY_NOT_APPROVED\"}");
        String pinned = "{\"objectSet\":{\"type\":\"filter\",\"objectSet\":" + base("ShiftAssignment")
                + ",\"where\":{\"type\":\"and\",\"value\":[{\"type\":\"eq\",\"field\":\"assignmentId\",\"value\":\"A-1\"},"
                + "{\"type\":\"eq\",\"field\":\"hoursWorked\",\"value\":8.5}]}}}";
        var ok = load(SO, "mine_safety", null, pinned);
        assertThat(ok.status()).isEqualTo(200);
        assertThat(ok.json().get("data")).hasSize(1);
    }

    @Test
    void plain_personal_filter_eq_evaluated_after_decrypt() {
        String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker") + ",\"where\":{\"type\":\"and\",\"value\":["
                + "{\"type\":\"eq\",\"field\":\"workerId\",\"value\":\"W-0001\"},"
                + "{\"type\":\"eq\",\"field\":\"fullName\",\"value\":\"" + NAME1 + "\"}]}}";
        var r = load(SO, INV, CASE, "{\"objectSet\":" + set + "}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data")).hasSize(1);
        var none = load(SO, INV, CASE, "{\"objectSet\":" + set.replace(NAME1, "Other") + "}");
        assertThat(none.json().get("data")).isEmpty();
    }

    @Test
    void rate_limit_31st_lookup_429() {
        for (int i = 0; i < 30; i++) {
            assertThat(send("GET", "objects/Worker/W-" + (1000 + i), SO, INV, CASE, null).status()).as("lookup " + i).isEqualTo(200);
        }
        var r = send("GET", "objects/Worker/W-1030", SO, INV, CASE, null);
        assertThat(r.status()).isEqualTo(429);
        assertThat(r.body()).isEqualTo("{\"error\":\"RATE_LIMITED\"}");
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(30);
        assertThat(deniedReasons()).contains("RATE_LIMITED");
        // an already-counted worker is still allowed
        assertThat(send("GET", "objects/Worker/W-1000", SO, INV, CASE, null).status()).isEqualTo(200);
        // masked ShiftAssignment reads do not count and still work
        assertThat(load(SO, "mine_safety", null, "{\"objectSet\":" + base("ShiftAssignment") + "}").status()).isEqualTo(200);
    }

    @Test
    void same_worker_40_times_allowed() {
        for (int i = 0; i < 40; i++) {
            assertThat(send("GET", "objects/Worker/W-0001", SO, INV, CASE, null).status()).as("lookup " + i).isEqualTo(200);
        }
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(1);
    }

    private String pkInPhoneIn(int ids, String phones) {
        StringBuilder in = new StringBuilder();
        for (int i = 0; i < ids; i++) in.append(i == 0 ? "" : ",").append("\"W-").append(i < 3 ? "000" + (i + 1) : String.valueOf(2000 + i)).append('"');
        return "{\"type\":\"filter\",\"objectSet\":" + base("Worker") + ",\"where\":{\"type\":\"and\",\"value\":["
                + "{\"type\":\"in\",\"field\":\"workerId\",\"value\":[" + in + "]},"
                + "{\"type\":\"in\",\"field\":\"phone\",\"value\":[" + phones + "]}]}}";
    }

    @Test
    void reverse_lookup_with_big_pk_list_is_broad() {
        var r = load(SO, INV, CASE, "{\"objectSet\":" + pkInPhoneIn(31, "\"99112233\"") + ",\"select\":[]}");
        assertThat(r.status()).isEqualTo(403);
        assertThat(r.body()).isEqualTo("{\"error\":\"BROAD_QUERY_NOT_APPROVED\"}");
        assertThat(load(SO, INV, CASE, "{\"objectSet\":" + pkInPhoneIn(30, "\"99112233\"") + ",\"select\":[]}").status()).isEqualTo(200);
    }

    @Test
    void personal_filter_matches_count_as_lookups_even_without_fields() {
        String set = pkInPhoneIn(3, "\"99112233\",\"88001144\",\"70001234\"");
        var r = load(SO, INV, CASE, "{\"objectSet\":" + set + ",\"select\":[]}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data")).hasSize(3);
        assertThat(r.json().get("data").get(0).has("phone")).isFalse();
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(3);
        owner().sql("delete from lookup_events").update();
        var a = send("POST", "objectSets/aggregate", SO, INV, CASE, "{\"objectSet\":" + set + "}");
        assertThat(a.status()).isEqualTo(200);
        assertThat(a.json().get("data").get(0).get("count").asInt()).isEqualTo(3);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(3);
    }

    @Test
    void case_incident_workers_plain_count_as_lookups() {
        var r = load(SO, INV, CASE, "{\"objectSet\":" + base("Incident") + "}"); // I-1 (2) + I-BULK (31) workers
        assertThat(r.status()).isEqualTo(429);
        assertThat(r.body()).isEqualTo("{\"error\":\"RATE_LIMITED\"}");
        var one = load(SO, INV, CASE, "{\"objectSet\":" + eq(base("Incident"), "incidentId", "I-1") + "}");
        assertThat(one.status()).isEqualTo(200);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(2);
        var nm = load(SO, INV, CASE, "{\"objectSet\":" + base("NearMiss") + "}"); // reporter W-0001 plain
        assertThat(nm.status()).isEqualTo(200);
        assertThat(owner().sql("select count(*) from lookup_events where worker_id='W-0001'").query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void broad_query_without_approval_403() {
        var r = load(SO, INV, CASE, "{\"objectSet\":" + base("Worker") + "}");
        assertThat(r.status()).isEqualTo(403);
        assertThat(r.body()).isEqualTo("{\"error\":\"BROAD_QUERY_NOT_APPROVED\"}");
        assertThat(deniedReasons()).contains("BROAD_QUERY_NOT_APPROVED"); // the refusal itself is audited
    }

    private java.util.List<String> deniedReasons() {
        return owner().sql("select detail->>'reason' from audit_log where user_id = ? and action = 'access.denied'")
                .param(SO).query(String.class).list();
    }

    private void request(String id, String set, String requestedBy, String approvedBy, String status) {
        owner().sql("insert into broad_query_requests(request_id, query_hash, object_set, requested_by, approved_by, status)"
                + " values (?,?,?::jsonb,?,?,?)").param(id).param(new ObjectSetJson(JSON.readTree(set)).hash()).param(set)
                .param(requestedBy).param(approvedBy).param(status).update();
    }

    @Test
    void self_approved_broad_query_403() {
        String set = base("Worker");
        request("BQ-SELF", set, SO, SO, "APPROVED");
        request("BQ-NOTREV", set, SO, "ca.oyun", "APPROVED");
        request("BQ-PENDING", set, SO, "rev.bold", "PENDING");
        var r = load(SO, INV, CASE, "{\"objectSet\":" + set + "}");
        assertThat(r.status()).isEqualTo(403);
        assertThat(r.body()).isEqualTo("{\"error\":\"BROAD_QUERY_NOT_APPROVED\"}");
    }

    @Test
    void reviewer_approved_runs_flagged() {
        String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"role\",\"value\":\"driver\"}}";
        request("BQ-OK", set, SO, "rev.bold", "APPROVED");
        // same set, keys in another order: same canonical hash
        String reordered = "{\"objectSet\":{\"where\":{\"value\":\"driver\",\"field\":\"role\",\"type\":\"eq\"},"
                + "\"objectSet\":{\"objectType\":\"Worker\",\"type\":\"base\"},\"type\":\"filter\"}}";
        var r = load(SO, INV, CASE, reordered);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data")).hasSize(2);
        var a = owner().sql("select flagged, action, result_count from audit_log where user_id = ? order by seq desc limit 1")
                .param(SO).query().singleRow();
        assertThat(a.get("flagged")).isEqualTo(true);
        assertThat(a.get("action")).isEqualTo("objects.search");
        assertThat(a.get("result_count")).isEqualTo(2);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isZero(); // approved runs are exempt
    }

    @Test
    void approved_broad_query_is_exempt_from_rate_limit() {
        String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"role\",\"value\":\"tester\"}}";
        request("BQ-40", set, SO, "rev.bold", "APPROVED");
        var r = load(SO, INV, CASE, "{\"objectSet\":" + set + ",\"pageSize\":500}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data")).hasSize(40);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isZero();
        long seq = owner().sql("select max(seq) from audit_log where user_id = ?").param(SO).query(Long.class).single();
        assertThat(owner().sql("select flagged from audit_log where seq = ?").param(seq).query(Boolean.class).single()).isTrue();
        assertThat(owner().sql("select count(*) from audit_subjects where seq = ?").param(seq).query(Integer.class).single()).isEqualTo(40);
    }

    @Test
    void approved_aggregate_audits_every_worker() {
        String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"role\",\"value\":\"tester\"}}";
        request("BQ-AGG", set, SO, "rev.bold", "APPROVED");
        var r = send("POST", "objectSets/aggregate", SO, INV, CASE, "{\"objectSet\":" + set + "}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data").get(0).get("count").asInt()).isEqualTo(40);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isZero();
        long seq = owner().sql("select max(seq) from audit_log where user_id = ?").param(SO).query(Long.class).single();
        assertThat(owner().sql("select flagged from audit_log where seq = ?").param(seq).query(Boolean.class).single()).isTrue();
        assertThat(owner().sql("select count(*) from audit_subjects where seq = ?").param(seq).query(Integer.class).single()).isEqualTo(40);
    }

    @Test
    void unapproved_aggregate_over_the_limit_429_writes_no_lookups() {
        for (int i = 0; i < 30; i++) {
            assertThat(send("GET", "objects/Worker/W-" + (1000 + i), SO, INV, CASE, null).status()).isEqualTo(200);
        }
        String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"in\",\"field\":\"workerId\",\"value\":[\"W-1030\",\"W-1031\"]}}";
        var r = send("POST", "objectSets/aggregate", SO, INV, CASE, "{\"objectSet\":" + set + "}");
        assertThat(r.status()).isEqualTo(429);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(30);
    }

    @Test
    void reads_write_subjects_pseudonymised() {
        var r = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("ShiftAssignment"), "assignmentId", "A-1") + "}");
        assertThat(r.status()).isEqualTo(200);
        var subjects = owner().sql("""
                select s.subject from audit_subjects s where s.seq = (select max(seq) from audit_log where user_id = ?)""")
                .param(SO).query(String.class).list();
        assertThat(subjects).hasSize(1);
        assertThat(subjects.get(0)).matches("[0-9a-f]{64}");
        assertThat(owner().sql("select count(*) from audit_subjects where subject like 'W-%'")
                .query(Integer.class).single()).isZero();
    }

    @Test
    void sql_injection_value_literal() {
        var evil = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("Equipment"), "model", "x' OR '1'='1") + "}");
        assertThat(evil.status()).isEqualTo(200);
        assertThat(evil.json().get("data")).isEmpty();
        var quote = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("Equipment"), "model", "O'Brien-9") + "}");
        assertThat(quote.json().get("data")).hasSize(1);
        var drop = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("Equipment"), "model", "'; drop table objects; --") + "}");
        assertThat(drop.json().get("data")).isEmpty();
        assertThat(owner().sql("select count(*) from objects").query(Integer.class).single()).isPositive();
    }

    @Test
    void paging_no_overlap() {
        String body = "{\"objectSet\":" + eq(base("Equipment"), "siteId", "S-PAGE") + ",\"pageSize\":50%s}";
        Set<String> seen = new HashSet<>();
        String token = null;
        int pages = 0;
        do {
            var r = load(SO, "mine_safety", null, body.formatted(token == null ? "" : ",\"pageToken\":\"" + token + "\""));
            assertThat(r.status()).isEqualTo(200);
            for (JsonNode d : r.json().get("data")) assertThat(seen.add(d.get("$primaryKey").asString())).isTrue();
            JsonNode t = r.json().get("nextPageToken");
            token = t.isNull() ? null : t.asString();
            pages++;
        } while (token != null);
        assertThat(seen).hasSize(120);
        assertThat(pages).isEqualTo(3);
    }

    @Test
    void pageSize_clamped_500() {
        var r = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("Equipment"), "siteId", "S-BIG") + ",\"pageSize\":100000}");
        assertThat(r.json().get("data")).hasSize(500);
        assertThat(r.json().get("nextPageToken").isNull()).isFalse();
        var d = load(SO, "mine_safety", null, "{\"objectSet\":" + eq(base("Equipment"), "siteId", "S-BIG") + "}");
        assertThat(d.json().get("data")).hasSize(50);
    }

    @Test
    void aggregate_counts_and_groups() {
        var r = send("POST", "objectSets/aggregate", SO, "mine_safety", null,
                "{\"objectSet\":" + eq(base("Equipment"), "siteId", "S-PAGE") + "}");
        assertThat(r.json().get("data").get(0).get("count").asInt()).isEqualTo(120);
        var g = send("POST", "objectSets/aggregate", SO, "mine_safety", null,
                "{\"objectSet\":" + base("ShiftAssignment") + ",\"groupBy\":[{\"field\":\"shiftId\"}]}");
        assertThat(g.json().get("data").get(0).get("group").get("shiftId").asString()).isEqualTo("SH1");
        assertThat(g.json().get("data").get(0).get("count").asInt()).isEqualTo(2);
        var bad = send("POST", "objectSets/aggregate", SO, "mine_safety", null,
                "{\"objectSet\":" + base("ShiftAssignment") + ",\"groupBy\":[{\"field\":\"hoursWorked\"}]}");
        assertThat(bad.body()).isEqualTo("{\"error\":\"UNKNOWN_PROPERTY\"}");
    }

    @Test
    void search_around_and_set_algebra() {
        String around = "{\"type\":\"searchAround\",\"objectSet\":" + eq(base("Site"), "siteId", "S1") + ",\"link\":\"Zone\"}";
        var z = load(SO, "mine_safety", null, "{\"objectSet\":" + around + "}");
        assertThat(z.json().get("data")).hasSize(1);
        var l = send("GET", "objects/Site/S1/links/Zone", SO, "mine_safety", null, null);
        assertThat(l.json().get("data")).hasSize(1);
        String u = "{\"type\":\"union\",\"objectSets\":[" + eq(base("Equipment"), "equipmentId", "E-1") + ","
                + eq(base("Equipment"), "equipmentId", "S-PAGE-1") + "]}";
        assertThat(load(SO, "mine_safety", null, "{\"objectSet\":" + u + "}").json().get("data")).hasSize(2);
        String s = "{\"type\":\"subtract\",\"objectSets\":[" + u + "," + eq(base("Equipment"), "equipmentId", "E-1") + "]}";
        assertThat(load(SO, "mine_safety", null, "{\"objectSet\":" + s + "}").json().get("data")).hasSize(1);
        // un-pinned search into Worker is broad
        String w = "{\"type\":\"searchAround\",\"objectSet\":" + base("Incident") + ",\"link\":\"Worker\"}";
        assertThat(load(SO, INV, CASE, "{\"objectSet\":" + w + "}").status()).isEqualTo(403);
        // a work set that was broad earlier stays broad after a pin on a later stage
        String sneaky = "{\"type\":\"filter\",\"objectSet\":{\"type\":\"searchAround\",\"objectSet\":" + base("Worker")
                + ",\"link\":\"ShiftAssignment\"},\"where\":{\"type\":\"eq\",\"field\":\"assignmentId\",\"value\":\"A-1\"}}";
        assertThat(load(SO, INV, CASE, "{\"objectSet\":" + sneaky + "}").status()).isEqualTo(403);
    }

    @Test
    void links_to_worker_from_pinned_incident_not_broad_but_counted() {
        var r = send("GET", "objects/Incident/I-1/links/Worker", SO, INV, CASE, null);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.json().get("data")).hasSize(2);
        assertThat(r.json().get("data").get(0).get("fullName").asString()).isNotEmpty();
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(2);
    }

    @Test
    void routes_into_worker_other_than_incident_workers_are_broad() {
        for (String[] from : new String[][]{{"ShiftAssignment", "assignmentId", "A-1"}, {"Contractor", "contractorId", "C-1"}}) {
            String set = "{\"type\":\"searchAround\",\"objectSet\":" + eq(base(from[0]), from[1], from[2]) + ",\"link\":\"Worker\"}";
            for (String extra : new String[]{"", ",\"select\":[]"}) {
                var r = load(SO, INV, CASE, "{\"objectSet\":" + set + extra + "}");
                assertThat(r.status()).as(from[0] + extra).isEqualTo(403);
                assertThat(r.body()).isEqualTo("{\"error\":\"BROAD_QUERY_NOT_APPROVED\"}");
            }
        }
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isZero();
        // Site and Shift are not visible under incident_investigation at all, so that route is closed earlier (404)
        String site = "{\"type\":\"searchAround\",\"objectSet\":" + eq(base("Site"), "siteId", "S1") + ",\"link\":\"Worker\"}";
        assertThat(load(SO, INV, CASE, "{\"objectSet\":" + site + ",\"select\":[]}").status()).isEqualTo(404);
    }

    @Test
    void every_worker_pk_returned_is_a_lookup_even_with_empty_select() {
        var r = load(SO, INV, CASE, "{\"objectSet\":" + eq(base("Worker"), "workerId", "W-0001") + ",\"select\":[]}");
        assertThat(r.status()).isEqualTo(200);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(1);
        owner().sql("delete from lookup_events").update();
        var a = send("POST", "objectSets/aggregate", SO, INV, CASE, "{\"objectSet\":" + eq(base("Worker"), "workerId", "W-0001") + "}");
        assertThat(a.status()).isEqualTo(200);
        assertThat(owner().sql("select count(*) from lookup_events").query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void in_needs_a_non_empty_array() {
        for (String v : new String[]{"\"W-0001\"", "[]", "5"}) {
            String set = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                    + ",\"where\":{\"type\":\"in\",\"field\":\"workerId\",\"value\":" + v + "}}";
            var r = load(SO, INV, CASE, "{\"objectSet\":" + set + "}");
            assertThat(r.status()).as(v).isEqualTo(400);
            assertThat(r.body()).isEqualTo("{\"error\":\"BAD_REQUEST\"}");
        }
    }

    @Test
    void aggregate_group_keys_and_cap() {
        for (String f : new String[]{"workerId", "assignmentId", "hoursWorked"}) {
            var r = send("POST", "objectSets/aggregate", SO, "mine_safety", null,
                    "{\"objectSet\":" + base("ShiftAssignment") + ",\"groupBy\":[{\"field\":\"" + f + "\"}]}");
            assertThat(r.body()).as(f).isEqualTo("{\"error\":\"UNKNOWN_PROPERTY\"}");
        }
        var cap = send("POST", "objectSets/aggregate", SO, "mine_safety", null,
                "{\"objectSet\":" + eq(base("Equipment"), "siteId", "S-GRP") + ",\"groupBy\":[{\"field\":\"model\"}]}");
        assertThat(cap.status()).isEqualTo(400);
        assertThat(cap.body()).isEqualTo("{\"error\":\"TOO_MANY_GROUPS\"}");
    }

    @Test
    void bad_input_400() {
        assertThat(load(SO, "mine_safety", null, "not json").body()).isEqualTo("{\"error\":\"BAD_REQUEST\"}");
        assertThat(load(SO, "mine_safety", null, "{}").status()).isEqualTo(400);
        assertThat(load(SO, "mine_safety", null, "{\"objectSet\":" + base("Equipment") + ",\"pageToken\":\"zzz\"}").status())
                .isEqualTo(400);
        assertThat(load(null, "mine_safety", null, "{}").status()).isEqualTo(401);
    }
}
