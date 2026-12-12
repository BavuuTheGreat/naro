package mn.naro.tulga.cases;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.function.Supplier;
import org.springframework.dao.DuplicateKeyException;
import java.util.Map;
import java.util.UUID;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.ontology.PurposeCatalog;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.RequestContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Case lifecycle OPEN -> APPROVED -> CLOSED. Each change and its audit entry share one transaction. */
@Service
class CaseService {
    static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Duration VALID_FOR = Duration.ofDays(30);

    private final JdbcClient db;
    private final TransactionTemplate tx;
    private final AuditLog audit;
    private final PurposeCatalog catalog;
    private final Clock clock;

    CaseService(JdbcClient db, TransactionTemplate tx, AuditLog audit, PurposeCatalog catalog, Clock clock) {
        this.db = db;
        this.tx = tx;
        this.audit = audit;
        this.catalog = catalog;
        this.clock = clock;
    }

    static JsonNode parse(String body) {
        try {
            JsonNode n = body == null ? null : JSON.readTree(body);
            if (n == null || !n.isObject()) throw bad();
            return n;
        } catch (JacksonException e) {
            throw bad();
        }
    }

    /** A random id can collide with an existing row; the body regenerates the id on each try. */
    static <T> T retryOnDuplicate(Supplier<T> body) {
        for (int i = 1; ; i++) {
            try {
                return body.get();
            } catch (DuplicateKeyException e) {
                if (i == 3) throw e;
            }
        }
    }

    /** Failed approve/close attempts are audited after the rolled-back transaction, in their own commit. */
    static <T> T auditDenial(AuditLog audit, RequestContext ctx, String action, String id, Supplier<T> body) {
        try {
            return body.get();
        } catch (PolicyException e) {
            if (e.status() == 403 || e.status() == 404) {
                audit.append(new AuditEntry(ctx.userId(), "access.denied", null, action.startsWith("case.") ? id : null, null, 0, null,
                        false, Map.of("action", action, "id", id, "reason", e.code())), List.of());
            }
            throw e;
        }
    }

    static PolicyException bad() { return new PolicyException(400, "BAD_REQUEST"); }

    static String text(JsonNode n, String field) {
        JsonNode v = n.get(field);
        if (v == null || !v.isString() || v.asString().isBlank()) throw bad();
        return v.asString().trim();
    }

    Map<String, Object> open(RequestContext ctx, JsonNode b) {
        String purpose = text(b, "purpose").toLowerCase(Locale.ROOT);
        String title = text(b, "title");
        var p = catalog.get(purpose);
        if (p.isEmpty() || !p.get().sensitive() || !PolicyGate.roleGrants(ctx.roles(), purpose)) throw bad();
        return retryOnDuplicate(() -> tx.execute(s -> {
            String id = "CASE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
            // OPEN has no validity yet (column is NOT NULL); approval sets the real expiry
            db.sql("insert into cases(case_id, purpose, title, requested_by, status, expires_at) values (?, ?, ?, ?, 'OPEN', ?)")
                    .param(id).param(purpose).param(title).param(ctx.userId()).param(now()).update();
            log(ctx, "case.open", id, purpose);
            return Map.of("caseId", id, "status", "OPEN");
        }));
    }

    Map<String, Object> approve(RequestContext ctx, String id) {
        return auditDenial(audit, ctx, "case.approve", id, () -> approveTx(ctx, id));
    }

    private Map<String, Object> approveTx(RequestContext ctx, String id) {
        if (!ctx.roles().contains("case_approver")) throw forbidden();
        return tx.execute(s -> {
            var c = lock(id);
            if (c.requestedBy().equals(ctx.userId())) throw forbidden();
            if (!c.status().equals("OPEN")) throw conflict();
            db.sql("update cases set status = 'APPROVED', approved_by = ?, expires_at = ? where case_id = ?")
                    .param(ctx.userId()).param(now().plus(VALID_FOR)).param(id).update();
            log(ctx, "case.approve", id, c.purpose());
            return Map.of("caseId", id, "status", "APPROVED");
        });
    }

    Map<String, Object> close(RequestContext ctx, String id) {
        return auditDenial(audit, ctx, "case.close", id, () -> closeTx(ctx, id));
    }

    private Map<String, Object> closeTx(RequestContext ctx, String id) {
        return tx.execute(s -> {
            var c = lock(id);
            // outsiders get the same 404 as a missing case: existence is not revealed
            if (!ctx.userId().equals(c.requestedBy()) && !ctx.userId().equals(c.approvedBy())) throw new PolicyException(404, "NOT_FOUND");
            if (c.status().equals("CLOSED")) throw conflict();
            db.sql("update cases set status = 'CLOSED', closed_at = ? where case_id = ?").param(now()).param(id).update();
            log(ctx, "case.close", id, c.purpose());
            return Map.of("caseId", id, "status", "CLOSED");
        });
    }

    private record Row(String purpose, String requestedBy, String approvedBy, String status) {}

    private Row lock(String id) {
        return db.sql("select purpose, requested_by, approved_by, status from cases where case_id = ? for update").param(id)
                .query((rs, i) -> new Row(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4))).optional()
                .orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
    }

    private void log(RequestContext ctx, String action, String caseId, String purpose) {
        audit.append(new AuditEntry(ctx.userId(), action, purpose, caseId, null, 0, null, false, null), List.of());
    }

    OffsetDateTime now() { return OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC); }

    static PolicyException forbidden() { return new PolicyException(403, "FORBIDDEN"); }

    static PolicyException conflict() { return new PolicyException(409, "CONFLICT"); }
}
