package mn.naro.tulga.cases;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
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
        String id = "CASE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        return tx.execute(s -> {
            // OPEN has no validity yet (column is NOT NULL); approval sets the real expiry
            db.sql("insert into cases(case_id, purpose, title, requested_by, status, expires_at) values (?, ?, ?, ?, 'OPEN', ?)")
                    .param(id).param(purpose).param(title).param(ctx.userId()).param(now()).update();
            log(ctx, "case.open", id, purpose);
            return Map.of("caseId", id, "status", "OPEN");
        });
    }

    Map<String, Object> approve(RequestContext ctx, String id) {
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
        return tx.execute(s -> {
            var c = lock(id);
            // shortcut: any case_approver may close, besides the requester and the approver of this case
            if (!ctx.roles().contains("case_approver") && !ctx.userId().equals(c.requestedBy())) throw forbidden();
            if (c.status().equals("CLOSED")) throw conflict();
            db.sql("update cases set status = 'CLOSED', closed_at = ? where case_id = ?").param(now()).param(id).update();
            log(ctx, "case.close", id, c.purpose());
            return Map.of("caseId", id, "status", "CLOSED");
        });
    }

    private record Row(String purpose, String requestedBy, String status) {}

    private Row lock(String id) {
        return db.sql("select purpose, requested_by, status from cases where case_id = ? for update").param(id)
                .query((rs, i) -> new Row(rs.getString(1), rs.getString(2), rs.getString(3))).optional()
                .orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
    }

    private void log(RequestContext ctx, String action, String caseId, String purpose) {
        audit.append(new AuditEntry(ctx.userId(), action, purpose, caseId, null, 0, null, false, null), java.util.List.of());
    }

    OffsetDateTime now() { return OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC); }

    static PolicyException forbidden() { return new PolicyException(403, "FORBIDDEN"); }

    static PolicyException conflict() { return new PolicyException(409, "CONFLICT"); }
}
