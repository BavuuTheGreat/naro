package mn.naro.tulga.cases;

import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.objects.ObjectSetJson;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.RequestContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/** Two-person approval of broad queries; BroadQueryGuard consumes the APPROVED rows. Metadata only, never data. */
@RestController
@RequestMapping("/v1/broad-queries")
class BroadQueryController {
    private final PolicyGate gate;
    private final JdbcClient db;
    private final TransactionTemplate tx;
    private final AuditLog audit;

    BroadQueryController(PolicyGate gate, JdbcClient db, TransactionTemplate tx, AuditLog audit) {
        this.gate = gate;
        this.db = db;
        this.tx = tx;
        this.audit = audit;
    }

    @PostMapping
    Map<String, Object> request(HttpServletRequest req, @RequestBody(required = false) String body) {
        RequestContext ctx = gate.identify(req);
        JsonNode b = CaseService.parse(body);
        String reason = CaseService.text(b, "reason");
        JsonNode set = b.get("objectSet");
        if (set == null || !set.isObject() || !set.path("type").isString()) throw CaseService.bad();
        String hash = new ObjectSetJson(set).hash(); // same canonical hash BroadQueryGuard looks up
        return CaseService.retryOnDuplicate(() -> tx.execute(s -> {
            String id = "BQ-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
            db.sql("insert into broad_query_requests(request_id, query_hash, object_set, requested_by, reason) values (?, ?, ?::jsonb, ?, ?)")
                    .param(id).param(hash).param(CaseService.JSON.writeValueAsString(set)).param(ctx.userId()).param(reason).update();
            log(ctx, "broadquery.request", id, hash);
            return Map.of("requestId", id, "queryHash", hash, "status", "PENDING");
        }));
    }

    @PostMapping("/{id}/approve")
    Map<String, Object> approve(HttpServletRequest req, @PathVariable String id) {
        RequestContext ctx = gate.identify(req);
        return CaseService.auditDenial(audit, ctx, "broadquery.approve", id, () -> approveTx(ctx, id));
    }

    private Map<String, Object> approveTx(RequestContext ctx, String id) {
        if (!ctx.roles().contains("reviewer")) throw CaseService.forbidden();
        return tx.execute(s -> {
            var r = db.sql("select requested_by, status, query_hash from broad_query_requests where request_id = ? for update")
                    .param(id).query((rs, i) -> new String[]{rs.getString(1), rs.getString(2), rs.getString(3)}).optional()
                    .orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
            if (r[0].equals(ctx.userId())) throw CaseService.forbidden();
            if (!r[1].equals("PENDING")) throw CaseService.conflict();
            db.sql("update broad_query_requests set status = 'APPROVED', approved_by = ? where request_id = ?")
                    .param(ctx.userId()).param(id).update();
            log(ctx, "broadquery.approve", id, r[2]);
            return Map.of("requestId", id, "queryHash", r[2], "status", "APPROVED");
        });
    }

    @GetMapping
    List<Map<String, Object>> list(HttpServletRequest req, @RequestParam(defaultValue = "PENDING") String status) {
        RequestContext ctx = gate.identify(req);
        if (!ctx.roles().contains("reviewer")) throw CaseService.forbidden();
        String st = status.toUpperCase(Locale.ROOT);
        if (!Set.of("PENDING", "APPROVED").contains(st)) throw CaseService.bad();
        return tx.execute(s -> {
            List<Map<String, Object>> rows = db.sql("""
                    select request_id, requested_by, reason, query_hash, object_set::text, created_at
                    from broad_query_requests where status = ? order by created_at, request_id""")
                    .param(st).query((rs, i) -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("requestId", rs.getString(1));
                        m.put("requestedBy", rs.getString(2));
                        m.put("reason", rs.getString(3));
                        m.put("queryHash", rs.getString(4));
                        m.put("objectSet", CaseService.JSON.readTree(rs.getString(5)));
                        m.put("createdAt", rs.getTimestamp(6).toInstant().toString());
                        return m;
                    }).list();
            audit.append(new AuditEntry(ctx.userId(), "broadquery.list", null, null, null, rows.size(), null, true,
                    Map.of("status", st)), List.of());
            return rows;
        });
    }

    private void log(RequestContext ctx, String action, String requestId, String hash) {
        audit.append(new AuditEntry(ctx.userId(), action, null, null, null, 0, hash, true, Map.of("requestId", requestId)), List.of());
    }
}
