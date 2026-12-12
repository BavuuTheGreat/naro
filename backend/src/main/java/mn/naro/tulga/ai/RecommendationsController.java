package mn.naro.tulga.ai;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.ontology.OntologyDefinition;
import mn.naro.tulga.ontology.OntologyDefinition.ObjectType;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.RequestContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The AI only recommends: it stores a PENDING text with its sources; a named safety officer decides. */
@RestController
class RecommendationsController {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final java.util.Set<String> STATUSES = java.util.Set.of("PENDING", "APPROVED", "REJECTED");

    private final PolicyGate gate;
    private final RiskExplainer explainer;
    private final ExplanationValidator validator;
    private final AuditLog audit;
    private final JdbcClient db;
    private final TransactionTemplate tx;
    private final OntologyDefinition ontology;
    private final Clock clock;

    RecommendationsController(PolicyGate gate, RiskExplainer explainer, ExplanationValidator validator, AuditLog audit,
                              JdbcClient db, TransactionTemplate tx, OntologyDefinition ontology, Clock clock) {
        this.gate = gate;
        this.explainer = explainer;
        this.validator = validator;
        this.audit = audit;
        this.db = db;
        this.tx = tx;
        this.ontology = ontology;
        this.clock = clock;
    }

    @PostMapping("/v1/ontologies/{ont}/risks/{riskId}/explain")
    Map<String, Object> explain(@PathVariable String ont, @PathVariable String riskId, HttpServletRequest req) {
        RequestContext ctx = gate.authorize(req);
        if (!ont.equals("ovoo")) throw new PolicyException(404, "NOT_FOUND");
        requireRole(ctx, "safety_officer", "supervisor");
        gate.checkType(ctx, type("SafetyRisk"));
        SafetyRisk risk = loadRisk(riskId);
        RiskContext rc = new RiskContext(risk, sources(ctx, risk));
        Explanation ex;
        try {
            ex = validator.validate(explainer.explain(rc), rc);
        } catch (UngroundedException e) {
            audit.append(new AuditEntry(ctx.userId(), "ai.ungrounded", ctx.purpose(), null, "SafetyRisk", 0, null, false,
                    Map.of("riskId", riskId)), List.of());
            throw e;
        }
        String recId = "REC-" + UUID.randomUUID();
        tx.executeWithoutResult(s -> {
            db.sql("insert into recommendations(rec_id, risk_id, text, cited, confidence, status, created_at) "
                    + "values (?, ?, ?, ?::jsonb, ?, 'PENDING', ?)")
                    .param(recId).param(riskId).param(ex.text()).param(JSON.writeValueAsString(ex.citedRecordIds()))
                    .param(ex.confidence().stored).param(now()).update();
            audit.append(new AuditEntry(ctx.userId(), "ai.recommend", ctx.purpose(), null, "SafetyRisk", 1, null, false,
                    Map.of("recId", recId, "riskId", riskId, "confidence", ex.confidence().name())), List.of());
        });
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("recId", recId);
        out.put("riskId", riskId);
        out.put("text", ex.text());
        out.put("citedRecordIds", ex.citedRecordIds());
        out.put("confidence", ex.confidence().name());
        out.put("status", "PENDING");
        return out;
    }

    @PostMapping("/v1/recommendations/{id}/decision")
    Map<String, Object> decide(@PathVariable String id, HttpServletRequest req, @RequestBody(required = false) String body) {
        RequestContext ctx = gate.identify(req);
        requireRole(ctx, "safety_officer");
        JsonNode b = parse(body);
        String decision = text(b, "decision");
        String reason = text(b, "reason");
        if (!decision.equals("APPROVED") && !decision.equals("REJECTED") || reason.length() < 10) throw bad();
        return tx.execute(s -> {
            String status = db.sql("select status from recommendations where rec_id = ? for update").param(id)
                    .query(String.class).optional().orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
            if (!status.equals("PENDING")) throw new PolicyException(409, "CONFLICT");
            db.sql("update recommendations set status = ?, decided_by = ?, decision_reason = ?, decided_at = ? where rec_id = ?")
                    .param(decision).param(ctx.userId()).param(reason).param(now()).param(id).update();
            audit.append(new AuditEntry(ctx.userId(), "ai.decision", null, null, null, 1, null, false,
                    Map.of("recId", id, "decision", decision)), List.of());
            return Map.of("recId", id, "status", decision);
        });
    }

    @GetMapping("/v1/recommendations")
    Map<String, Object> list(HttpServletRequest req, @RequestParam(required = false) String status) {
        RequestContext ctx = gate.identify(req);
        requireRole(ctx, "safety_officer", "supervisor");
        if (status != null && !STATUSES.contains(status)) throw bad();
        List<Map<String, Object>> data = db.sql("""
                select r.rec_id, r.risk_id, r.text, r.cited::text, r.confidence, r.status, u.display_name, r.decision_reason,
                       r.created_at, r.decided_at
                from recommendations r left join users u on u.user_id = r.decided_by
                where (?::text is null or r.status = ?) order by r.created_at desc, r.rec_id""")
                .param(status).param(status).query((rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("recId", rs.getString(1));
                    m.put("riskId", rs.getString(2));
                    m.put("text", rs.getString(3));
                    m.put("citedRecordIds", JSON.readTree(rs.getString(4)));
                    m.put("confidence", Confidence.of(rs.getDouble(5)).name());
                    m.put("status", rs.getString(6));
                    m.put("decidedBy", rs.getString(7));
                    m.put("decisionReason", rs.getString(8));
                    m.put("createdAt", rs.getObject(9, OffsetDateTime.class).toInstant().toString());
                    var d = rs.getObject(10, OffsetDateTime.class);
                    m.put("decidedAt", d == null ? null : d.toInstant().toString());
                    return m;
                }).list();
        return Map.of("data", data);
    }

    private SafetyRisk loadRisk(String riskId) {
        String json = db.sql("select properties::text from objects where object_type = 'SafetyRisk' and pk = ?")
                .param(riskId).query(String.class).optional().orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
        JsonNode p = JSON.readTree(json);
        return new SafetyRisk(riskId, p.path("scopeType").asString(""), p.path("scopeId").asString(""),
                p.path("score").asDouble(), strings(p.get("factors")), strings(p.get("sourceRecords")),
                instant(p.path("computedAt").asString(null)));
    }

    /** Sources of a type hidden under the caller's purpose, or not in the store, are dropped; only ids and times are read. */
    private List<SourceRecord> sources(RequestContext ctx, SafetyRisk risk) {
        List<SourceRecord> out = new ArrayList<>();
        for (String id : risk.sourceRecords()) {
            int colon = id.indexOf(':');
            if (colon < 0) continue;
            var t = ontology.objectType(id.substring(0, colon));
            if (t.isEmpty() || !t.get().allowedPurposes().contains(ctx.purpose())) continue;
            String timeProp = t.get().properties().entrySet().stream()
                    .filter(e -> e.getValue().type().equals("timestamp") && !e.getValue().personal())
                    .map(Map.Entry::getKey).findFirst().orElse(null);
            // a timestamp property reads as null when absent; the row itself must exist
            var row = db.sql("select properties ->> ? from objects where object_type = ? and pk = ?")
                    .param(timeProp).param(t.get().apiName()).param(id.substring(colon + 1))
                    .query((rs, i) -> java.util.Optional.ofNullable(rs.getString(1))).optional();
            if (row.isPresent()) out.add(new SourceRecord(id, instant(row.get().orElse(null))));
        }
        return out;
    }

    private static Instant instant(String s) {
        return s == null ? null : OffsetDateTime.parse(s).toInstant();
    }

    private static List<String> strings(JsonNode n) {
        List<String> l = new ArrayList<>();
        if (n != null && n.isArray()) n.forEach(v -> l.add(v.asString()));
        return l;
    }

    private ObjectType type(String name) {
        return ontology.objectType(name).orElseThrow(() -> new PolicyException(404, "NOT_FOUND"));
    }

    private static void requireRole(RequestContext ctx, String... roles) {
        for (String r : roles) if (ctx.roles().contains(r)) return;
        throw new PolicyException(403, "FORBIDDEN");
    }

    private static JsonNode parse(String body) {
        try {
            JsonNode n = body == null ? null : JSON.readTree(body);
            if (n == null || !n.isObject()) throw bad();
            return n;
        } catch (JacksonException e) {
            throw bad();
        }
    }

    private static String text(JsonNode n, String field) {
        JsonNode v = n.get(field);
        if (v == null || !v.isString()) throw bad();
        return v.asString().trim();
    }

    private static PolicyException bad() { return new PolicyException(400, "BAD_REQUEST"); }

    private OffsetDateTime now() { return OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC); }
}
