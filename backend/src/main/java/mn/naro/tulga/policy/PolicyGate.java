package mn.naro.tulga.policy;

import jakarta.servlet.http.HttpServletRequest;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.ontology.OntologyDefinition.ObjectType;
import mn.naro.tulga.ontology.PurposeCatalog;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** One gate in front of every API call: identity, purpose, case. Every denial is audited. */
@Component
public class PolicyGate {
    public enum Visibility { PLAIN, MASKED }

    /** Purposes each role may declare. Other roles (case_approver, reviewer, admin, worker) get no data purposes. */
    private static final Map<String, Set<String>> ROLE_PURPOSES = Map.of(
            "safety_officer", Set.of("mine_safety", "incident_investigation"),
            "supervisor", Set.of("mine_safety", "operations"),
            "ops_manager", Set.of("operations", "environmental_compliance"));

    private final JdbcClient db;
    private final PurposeCatalog catalog;
    private final AuditLog audit;
    private final boolean devIdentity;

    public PolicyGate(JdbcClient db, PurposeCatalog catalog, AuditLog audit,
                      @Value("${naro.dev-identity:false}") boolean devIdentity, Environment env) {
        this.db = db;
        this.catalog = catalog;
        this.audit = audit;
        this.devIdentity = devIdentity && env.acceptsProfiles(Profiles.of("dev")); // needs both
    }

    /** Authenticated user only, no purpose or case: for endpoints that are not data reads. purpose is null. */
    public RequestContext identify(HttpServletRequest req) {
        // shortcut: header identity, replace with OIDC before any non-local deployment
        String userHeader = devIdentity ? req.getHeader("X-Naro-User") : null;
        List<Map<String, Object>> user = userHeader == null ? List.of()
                : db.sql("select user_id, roles, worker_id from users where user_id = ?").param(userHeader)
                        .query().listOfRows();
        if (user.isEmpty()) throw deny("[anonymous]", req.getHeader("X-Naro-Purpose"), req.getHeader("X-Naro-Case"), 401, "UNAUTHENTICATED");
        Set<String> roles = new HashSet<>(List.of((String[]) toArray(user.get(0).get("roles"))));
        return new RequestContext((String) user.get(0).get("user_id"), roles,
                Optional.ofNullable((String) user.get(0).get("worker_id")), null, Optional.empty());
    }

    public static boolean roleGrants(Set<String> roles, String purpose) {
        return roles.stream().anyMatch(r -> ROLE_PURPOSES.getOrDefault(r, Set.of()).contains(purpose));
    }

    public RequestContext authorize(HttpServletRequest req) {
        String rawPurpose = req.getHeader("X-Naro-Purpose");
        String rawCase = req.getHeader("X-Naro-Case");

        RequestContext who = identify(req);
        String userId = who.userId();
        Set<String> roles = who.roles();
        Optional<String> workerId = who.workerId();

        String purpose = rawPurpose == null ? null : rawPurpose.trim().toLowerCase(Locale.ROOT);
        var p = purpose == null ? Optional.<PurposeCatalog.Purpose>empty() : catalog.get(purpose);
        if (p.isEmpty() || !roleGrants(roles, purpose)) {
            throw deny(userId, rawPurpose, rawCase, 403, "PURPOSE_NOT_ALLOWED");
        }
        if (!p.get().sensitive()) return new RequestContext(userId, roles, workerId, purpose, Optional.empty());

        String caseId = rawCase == null ? null : rawCase.trim();
        boolean caseOk = caseId != null && db.sql("""
                select count(*) from cases
                where case_id = ? and status = 'APPROVED' and purpose = ? and expires_at > now()
                  and approved_by is not null and approved_by <> requested_by and requested_by = ?""")
                .param(caseId).param(purpose).param(userId).query(Integer.class).single() == 1;
        if (!caseOk) throw deny(userId, rawPurpose, rawCase, 403, "CASE_REQUIRED");
        return new RequestContext(userId, roles, workerId, purpose, Optional.of(caseId));
    }

    public void checkType(RequestContext ctx, ObjectType type) {
        if (!type.allowedPurposes().contains(ctx.purpose())) {
            audit.append(new AuditEntry(ctx.userId(), "access.denied", ctx.purpose(), ctx.caseId().orElse(null),
                    type.apiName(), 0, null, false, Map.of("reason", "NOT_FOUND")), List.of());
            throw new PolicyException(404, "NOT_FOUND");
        }
    }

    public Visibility visibleProperty(RequestContext ctx, ObjectType type, String prop) {
        var p = type.properties().get(prop);
        if (p == null) throw new PolicyException(404, "NOT_FOUND");
        return !p.personal() || p.revealPurposes().contains(ctx.purpose()) ? Visibility.PLAIN : Visibility.MASKED;
    }

    private PolicyException deny(String userId, String rawPurpose, String rawCase, int status, String code) {
        audit.append(new AuditEntry(userId, "access.denied", clean(rawPurpose), clean(rawCase), null, 0, null, false,
                Map.of("reason", code)), List.of());
        return new PolicyException(status, code);
    }

    /** Untrusted header text goes into the audit log: max 64 printable ASCII chars, else "[invalid]". */
    private static String clean(String s) {
        if (s == null) return null;
        return s.length() <= 64 && s.chars().allMatch(c -> c >= 0x20 && c <= 0x7E) ? s : "[invalid]";
    }

    private static Object[] toArray(Object sqlArray) {
        try {
            return (Object[]) ((java.sql.Array) sqlArray).getArray();
        } catch (java.sql.SQLException e) {
            throw new IllegalStateException(e);
        }
    }
}
