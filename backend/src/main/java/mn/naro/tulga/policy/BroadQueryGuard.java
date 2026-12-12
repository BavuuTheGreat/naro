package mn.naro.tulga.policy;

import java.util.Optional;
import mn.naro.tulga.objects.ObjectSetCompiler;
import mn.naro.tulga.objects.ObjectSetJson;
import mn.naro.tulga.objects.WhereJson;
import mn.naro.tulga.ontology.OntologyDefinition;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * Two-person rule for queries that could harvest people: an object set that reaches Worker, or filters on a
 * personal property, without pinning the primary key of that type, runs only with an APPROVED request for the
 * exact same canonical query, approved by a reviewer who is not the requester. Callers compile the set first, so
 * the JSON is known to be well formed.
 */
@Component
public class BroadQueryGuard {
    public record BroadQueryApproval(String requestId, String approvedBy) {}

    private final JdbcClient db;
    private final OntologyDefinition ontology;

    public BroadQueryGuard(JdbcClient db, OntologyDefinition ontology) {
        this.db = db;
        this.ontology = ontology;
    }

    /** Empty when the set is not broad; the approval when it is; PolicyException(403) otherwise. */
    public Optional<BroadQueryApproval> check(RequestContext ctx, ObjectSetJson set) {
        if (!walk(set.node()).broad()) return Optional.empty();
        // stricter than the brief: the approval must have been requested by the caller who now runs it
        return Optional.of(db.sql("""
                select r.request_id, r.approved_by from broad_query_requests r join users u on u.user_id = r.approved_by
                where r.query_hash = ? and r.status = 'APPROVED' and r.requested_by = ?
                  and r.approved_by <> r.requested_by and 'reviewer' = any(u.roles)
                order by r.request_id limit 1""")
                .param(set.hash()).param(ctx.userId())
                .query((rs, i) -> new BroadQueryApproval(rs.getString(1), rs.getString(2))).optional()
                .orElseThrow(() -> new PolicyException(403, "BROAD_QUERY_NOT_APPROVED")));
    }

    /** True when a filter on a Worker stage uses a (plain) personal field: matched workers count as lookups. */
    public boolean filtersOnWorkerPersonal(ObjectSetJson set) {
        return walk(set.node()).workerPersonalFilter();
    }

    /**
     * Per stage, not per type name: exposed = this stage reaches Worker or filters a personal field and is not
     * bounded by a primary-key pin (eq, or in over at most 30 ids); carried = an earlier stage was exposed, a later
     * pin does not undo that. Non-Worker stages derived from a bounded stage stay bounded; Worker stages are bounded only by their own pk pin or via Incident.workers from a pinned incident.
     */
    private record Walk(String type, boolean bounded, boolean pinned, boolean exposed, boolean carried, boolean workerPersonalFilter) {
        boolean broad() { return exposed || carried; }
    }

    private Walk walk(JsonNode n) {
        switch (n.path("type").asString("")) {
            case "base" -> {
                String t = n.path("objectType").asString("");
                return new Walk(t, false, false, t.equals("Worker"), false, false);
            }
            case "filter" -> {
                Walk in = walk(n.get("objectSet"));
                var type = ontology.objectType(in.type()).orElseThrow();
                JsonNode w = n.get("where");
                boolean touches = WhereJson.touchesPersonal(w, type);
                boolean pins = WhereJson.pinsPrimaryKey(w, type.primaryKey());
                boolean bounded = in.bounded() || pins;
                return new Walk(in.type(), bounded, in.pinned() || pins, !bounded && (in.exposed() || touches), in.carried(),
                        in.workerPersonalFilter() || (touches && in.type().equals("Worker")));
            }
            case "searchAround" -> {
                Walk in = walk(n.get("objectSet"));
                String target = ObjectSetCompiler.resolveLink(ontology, in.type(), n.path("link").asString("")).orElseThrow().targetName();
                boolean toWorker = target.equals("Worker");
                // the only bounded way into Worker: Incident.workers from an incident pinned by pk
                // pinned = the incident stage's OWN pk pin, not a bound inherited from earlier stages
                boolean bounded = toWorker ? in.pinned() && in.type().equals("Incident") : in.bounded();
                return new Walk(target, bounded, false, toWorker && !bounded, in.carried() || in.exposed(), in.workerPersonalFilter());
            }
            default -> { // union, intersect, subtract
                Walk r = null;
                for (JsonNode c : n.get("objectSets")) {
                    Walk k = walk(c);
                    r = r == null ? k : new Walk(r.type(), r.bounded() && k.bounded(), r.pinned() && k.pinned(), r.exposed() || k.exposed(),
                            r.carried() || k.carried(), r.workerPersonalFilter() || k.workerPersonalFilter());
                }
                return r;
            }
        }
    }
}
