package mn.naro.tulga.objects;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Optional;
import java.util.Set;
import mn.naro.tulga.policy.BroadQueryGuard;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.RequestContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class BroadQueryGuardTest extends ObjectsTestBase {
    @Autowired BroadQueryGuard guard;

    final RequestContext ctx = new RequestContext("so.bat", Set.of("safety_officer"), Optional.empty(),
            "incident_investigation", Optional.of("CASE-0001"));

    private ObjectSetJson set(String json) { return new ObjectSetJson(JSON.readTree(json)); }

    @Test
    void canonical_json_sorts_keys_no_whitespace() {
        assertThat(set("{\"b\": 1, \"a\": [2, {\"d\":1,\"c\":\"x\"}]}").canonical())
                .isEqualTo("{\"a\":[2,{\"c\":\"x\",\"d\":1}],\"b\":1}");
        assertThat(set("{\"a\":1,\"b\":2}").hash()).isEqualTo(set("{ \"b\":2,\"a\":1 }").hash()).hasSize(64);
    }

    @Test
    void non_broad_sets_pass_without_approval() {
        assertThat(guard.check(ctx, set(eq(base("Worker"), "workerId", "W-0001")))).isEmpty();
        assertThat(guard.check(ctx, set(base("Equipment")))).isEmpty();
        String in = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"in\",\"field\":\"workerId\",\"value\":[\"W-0001\"]}}";
        assertThat(guard.check(ctx, set(in))).isEmpty();
    }

    @Test
    void broad_sets_need_exact_hash_approval() {
        String broad = "{\"type\":\"filter\",\"objectSet\":" + base("Worker")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"role\",\"value\":\"guard-test\"}}";
        assertThatThrownBy(() -> guard.check(ctx, set(broad))).isInstanceOfSatisfying(PolicyException.class,
                e -> assertThat(e.code()).isEqualTo("BROAD_QUERY_NOT_APPROVED"));
        String personal = "{\"type\":\"filter\",\"objectSet\":" + base("ShiftAssignment")
                + ",\"where\":{\"type\":\"eq\",\"field\":\"hoursWorked\",\"value\":8}}";
        assertThatThrownBy(() -> guard.check(ctx, set(personal))).isInstanceOf(PolicyException.class);
        owner().sql("insert into broad_query_requests(request_id, query_hash, object_set, requested_by, approved_by, status)"
                + " values ('BQ-G1', ?, ?::jsonb, 'so.bat', 'rev.bold', 'APPROVED')")
                .param(set(broad).hash()).param(broad).update();
        var a = guard.check(ctx, set(broad));
        assertThat(a).isPresent();
        assertThat(a.get().requestId()).isEqualTo("BQ-G1");
        assertThatThrownBy(() -> guard.check(ctx, set(personal))).isInstanceOf(PolicyException.class);
    }

    @Test
    void incident_workers_bound_needs_the_incident_stage_own_pin() {
        String own = "{\"type\":\"searchAround\",\"objectSet\":" + eq(base("Incident"), "incidentId", "I-1") + ",\"link\":\"Worker\"}";
        assertThat(guard.check(ctx, set(own))).isEmpty();
        // pinned Worker -> its incidents -> their workers: the incident stage only inherited a bound
        String chain = "{\"type\":\"searchAround\",\"objectSet\":{\"type\":\"searchAround\",\"objectSet\":"
                + eq(base("Worker"), "workerId", "W-0001") + ",\"link\":\"Incident\"},\"link\":\"Worker\"}";
        assertThatThrownBy(() -> guard.check(ctx, set(chain))).isInstanceOfSatisfying(PolicyException.class,
                e -> assertThat(e.code()).isEqualTo("BROAD_QUERY_NOT_APPROVED"));
    }
}
