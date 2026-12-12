package mn.naro.tulga.policy;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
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

    private record Walk(String type, Set<String> exposed) {}

    private final JdbcClient db;
    private final OntologyDefinition ontology;

    public BroadQueryGuard(JdbcClient db, OntologyDefinition ontology) {
        this.db = db;
        this.ontology = ontology;
    }

    /** Empty when the set is not broad; the approval when it is; PolicyException(403) otherwise. */
    public Optional<BroadQueryApproval> check(RequestContext ctx, ObjectSetJson set) {
        if (walk(set.node()).exposed().isEmpty()) return Optional.empty();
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

    /** exposed = types whose people the set reaches or filters on without a primary-key pin. */
    private Walk walk(JsonNode n) {
        switch (n.path("type").asString("")) {
            case "base" -> {
                String t = n.path("objectType").asString("");
                return new Walk(t, t.equals("Worker") ? Set.of("Worker") : Set.of());
            }
            case "filter" -> {
                Walk in = walk(n.get("objectSet"));
                var type = ontology.objectType(in.type()).orElseThrow();
                Set<String> ex = new HashSet<>(in.exposed());
                JsonNode w = n.get("where");
                if (WhereJson.touchesPersonal(w, type)) ex.add(in.type());
                if (WhereJson.pinsPrimaryKey(w, type.primaryKey())) ex.remove(in.type());
                return new Walk(in.type(), ex);
            }
            case "searchAround" -> {
                Walk in = walk(n.get("objectSet"));
                String target = ObjectSetCompiler.resolveLink(ontology, in.type(), n.path("link").asString("")).orElseThrow().targetName();
                Set<String> ex = new HashSet<>(in.exposed());
                if (target.equals("Worker")) ex.add("Worker");
                return new Walk(target, ex);
            }
            default -> { // union, intersect, subtract
                Set<String> ex = new HashSet<>();
                String type = null;
                for (JsonNode c : n.get("objectSets")) {
                    Walk k = walk(c);
                    if (type == null) type = k.type();
                    ex.addAll(k.exposed());
                }
                return new Walk(type, ex);
            }
        }
    }
}
