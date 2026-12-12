package mn.naro.tulga.objects;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import mn.naro.tulga.audit.AuditEntry;
import mn.naro.tulga.audit.AuditLog;
import mn.naro.tulga.crypto.FieldCrypto;
import mn.naro.tulga.ontology.OntologyDefinition;
import mn.naro.tulga.ontology.OntologyDefinition.ObjectType;
import mn.naro.tulga.ontology.OntologyDefinition.Property;
import mn.naro.tulga.policy.BroadQueryGuard;
import mn.naro.tulga.policy.BroadQueryGuard.BroadQueryApproval;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.PolicyGate.Visibility;
import mn.naro.tulga.policy.RateLimiter;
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
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * The SDK's wire contract (sdk/src/objectSet.ts, client.ts). Every read runs in ONE transaction together with the
 * rate-limit bookkeeping and its audit entry: if the audit cannot be written, no data leaves.
 */
@RestController
@RequestMapping("/v1/ontologies/{ont}")
class ObjectsController {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final int DEFAULT_PAGE = 50, MAX_PAGE = 500, MAX_GROUPS = 500;
    private static final Set<String> LINKS_PEOPLE = Set.of("workerId", "reporterWorkerId", "workers");

    private final PolicyGate gate;
    private final ObjectSetCompiler compiler;
    private final BroadQueryGuard guard;
    private final RateLimiter limiter;
    private final AuditLog audit;
    private final JdbcClient db;
    private final FieldCrypto crypto;
    private final Masker masker;
    private final OntologyDefinition ontology;
    private final TransactionTemplate tx;
    private final Clock clock;

    ObjectsController(PolicyGate gate, ObjectSetCompiler compiler, BroadQueryGuard guard, RateLimiter limiter,
                      AuditLog audit, JdbcClient db, FieldCrypto crypto, Masker masker, OntologyDefinition ontology,
                      TransactionTemplate tx, Clock clock) {
        this.gate = gate;
        this.compiler = compiler;
        this.guard = guard;
        this.limiter = limiter;
        this.audit = audit;
        this.db = db;
        this.crypto = crypto;
        this.masker = masker;
        this.ontology = ontology;
        this.tx = tx;
        this.clock = clock;
    }

    @PostMapping("/objectSets/loadObjects")
    Map<String, Object> loadObjects(@PathVariable String ont, HttpServletRequest req, @RequestBody(required = false) String body) {
        RequestContext ctx = gate.authorize(req);
        checkOntology(ont);
        JsonNode b = parse(body);
        JsonNode ps = b.get("pageSize");
        if (ps != null && !ps.isNull() && !ps.isIntegralNumber()) throw WhereJson.bad();
        JsonNode tok = b.get("pageToken");
        if (tok != null && !tok.isNull() && !tok.isString()) throw WhereJson.bad();
        return page(ctx, b.get("objectSet"), b.get("select"), b.get("orderBy"), ps == null || ps.isNull() ? null : ps.asInt(),
                tok == null || tok.isNull() ? null : tok.asString(), "objects.search", false);
    }

    @GetMapping("/objects/{type}/{pk}")
    Object one(@PathVariable String ont, @PathVariable String type, @PathVariable String pk, HttpServletRequest req) {
        RequestContext ctx = gate.authorize(req);
        checkOntology(ont);
        Map<String, Object> page = page(ctx, pinned(type, pk), null, null, 1, null, "objects.read", true);
        return ((List<?>) page.get("data")).get(0);
    }

    @GetMapping("/objects/{type}/{pk}/links/{link}")
    Map<String, Object> links(@PathVariable String ont, @PathVariable String type, @PathVariable String pk,
                              @PathVariable String link, @RequestParam(required = false) Integer pageSize,
                              @RequestParam(required = false) String pageToken, HttpServletRequest req) {
        RequestContext ctx = gate.authorize(req);
        checkOntology(ont);
        ObjectNode around = JSON.createObjectNode();
        around.put("type", "searchAround");
        around.set("objectSet", pinned(type, pk));
        around.put("link", link);
        return page(ctx, around, null, null, pageSize, pageToken, "objects.read", false);
    }

    @PostMapping("/objectSets/aggregate")
    Map<String, Object> aggregate(@PathVariable String ont, HttpServletRequest req, @RequestBody(required = false) String body) {
        RequestContext ctx = gate.authorize(req);
        checkOntology(ont);
        JsonNode b = parse(body);
        return guarded(() -> aggregateTx(ctx, b.get("objectSet"), b.get("groupBy")));
    }

    // ---- reads

    private Map<String, Object> page(RequestContext ctx, JsonNode set, JsonNode select, JsonNode orderBy, Integer pageSize,
                                     String token, String action, boolean one) {
        return guarded(() -> pageTx(ctx, set, select, orderBy, pageSize, token, action, one));
    }

    private Map<String, Object> pageTx(RequestContext ctx, JsonNode set, JsonNode select, JsonNode orderBy, Integer pageSizeIn,
                                       String token, String action, boolean one) {
        var c = compiler.compile(ctx, set);
        ObjectType type = c.type();
        ObjectSetJson osj = new ObjectSetJson(set);
        Optional<BroadQueryApproval> approval = broad(ctx, type, osj);

        List<String> selected = new ArrayList<>();
        if (select == null || select.isNull()) selected.addAll(type.properties().keySet());
        else {
            if (!select.isArray()) throw WhereJson.bad();
            for (JsonNode s : select) {
                if (!s.isString()) throw WhereJson.bad();
                if (!type.properties().containsKey(s.asString())) throw WhereJson.unknownProperty();
                selected.add(s.asString());
            }
        }

        String orderSql = "o.pk collate \"C\"";
        List<Object> orderParams = List.of();
        if (orderBy != null && !orderBy.isNull()) {
            if (!orderBy.isObject() || !orderBy.path("field").isString()) throw WhereJson.bad();
            String dir = orderBy.path("direction").asString("asc");
            if (!dir.equals("asc") && !dir.equals("desc")) throw WhereJson.bad();
            Property p = type.properties().get(orderBy.get("field").asString());
            // encrypted at rest, so no SQL order: sorting on any personal field is as unknown as a missing one
            if (p == null || p.personal() || p.type().endsWith("[]")) throw WhereJson.unknownProperty();
            orderSql = WhereJson.expr(p) + " " + dir + " nulls last, o.pk collate \"C\"";
            orderParams = List.of(orderBy.get("field").asString());
        }
        int pageSize = Math.max(1, Math.min(MAX_PAGE, pageSizeIn == null ? DEFAULT_PAGE : pageSizeIn));
        ObjectNode ident = JSON.createObjectNode(); // a token only fits the query (and order) it came from
        ident.set("objectSet", set);
        ident.set("orderBy", orderBy == null ? JSON.nullNode() : orderBy);
        String pageHash = new ObjectSetJson(ident).hash();
        int offset = token == null ? 0 : PageToken.decode(token, pageHash).offset();

        List<Object> params = new ArrayList<>(c.sql().params());
        params.addAll(orderParams);
        params.add(pageSize + 1);
        params.add(offset);
        List<String[]> rows = new ArrayList<>(db.sql("select o.pk, o.properties::text from (" + c.sql().sql()
                + ") o order by " + orderSql + " limit ? offset ?").params(params)
                .query((rs, i) -> new String[]{rs.getString(1), rs.getString(2)}).list());
        boolean more = rows.size() > pageSize;
        if (more) rows.remove(pageSize);
        if (one && rows.isEmpty()) throw new PolicyException(404, "NOT_FOUND");

        Set<String> subjects = new LinkedHashSet<>(), lookups = new LinkedHashSet<>();
        List<Map<String, Object>> data = new ArrayList<>();
        for (String[] r : rows) data.add(shape(ctx, type, r[0], JSON.readValue(r[1], Map.class), selected, subjects, lookups));

        if (guard.filtersOnWorkerPersonal(osj)) lookups.addAll(subjects); // matching on a phone is a lookup of that worker
        // an approved (two-person) broad run is exempt: it is flagged and fully audited instead
        if (approval.isEmpty() && !lookups.isEmpty() && !limiter.tryConsume(ctx.userId(), ctx.caseId().orElse(null), lookups, clock.instant())) {
            throw denied(ctx, type, 429, "RATE_LIMITED");
        }
        audit(ctx, action, type, data.size(), osj, approval, subjects);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("data", data);
        out.put("nextPageToken", more ? new PageToken(rows.get(rows.size() - 1)[0], offset + pageSize, pageHash).encode() : null);
        return out;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> shape(RequestContext ctx, ObjectType t, String pk, Map<String, Object> props,
                                      List<String> selected, Set<String> subjects, Set<String> lookups) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("$apiName", t.apiName());
        out.put("$primaryKey", pk);
        String rowWorker = switch (t.apiName()) {
            case "Worker" -> pk;
            case "ShiftAssignment", "ConsentRecord" -> (String) props.get("workerId");
            default -> null;
        };
        if (rowWorker != null) subjects.add(rowWorker);
        if (t.apiName().equals("Worker")) lookups.add(pk); // every worker returned is a lookup, whatever is selected
        for (String name : selected) {
            Property p = t.properties().get(name);
            Object v = props.get(name);
            if (!p.personal()) {
                out.put(name, v);
                continue;
            }
            Object plain = null;
            if (v != null) {
                String text = crypto.decrypt(t.apiName(), name, (String) v); // a non-token value fails closed
                plain = p.type().equals("string") || p.type().equals("timestamp") ? text : JSON.readValue(text, Object.class);
            }
            if (plain instanceof String s && name.equals("reporterWorkerId")) subjects.add(s);
            if (plain instanceof List<?> l && name.equals("workers")) l.forEach(w -> subjects.add(w.toString()));
            if (gate.visibleProperty(ctx, t, name) == Visibility.PLAIN) {
                out.put(name, plain);
                if (plain instanceof String s && name.equals("reporterWorkerId")) lookups.add(s);
                if (plain instanceof List<?> l && name.equals("workers")) l.forEach(w -> lookups.add(w.toString()));
            } else {
                out.put(name, masker.mask(t.apiName(), name, rowWorker, plain));
            }
        }
        return out;
    }

    private Map<String, Object> aggregateTx(RequestContext ctx, JsonNode set, JsonNode groupBy) {
        var c = compiler.compile(ctx, set);
        ObjectType type = c.type();
        ObjectSetJson osj = new ObjectSetJson(set);
        Optional<BroadQueryApproval> approval = broad(ctx, type, osj);

        List<String> fields = new ArrayList<>();
        if (groupBy != null && !groupBy.isNull()) {
            if (!groupBy.isArray()) throw WhereJson.bad();
            for (JsonNode g : groupBy) {
                if (!g.path("field").isString()) throw WhereJson.bad();
                Property p = type.properties().get(g.get("field").asString());
                // never group on a personal field, a key, or anything that names a person
                if (p == null || p.personal() || g.get("field").asString().equals(type.primaryKey())
                        || LINKS_PEOPLE.contains(g.get("field").asString())) throw WhereJson.unknownProperty();
                fields.add(g.get("field").asString());
            }
        }
        List<Object> params = new ArrayList<>(fields);
        params.addAll(c.sql().params());
        String sql;
        if (fields.isEmpty()) {
            sql = "select count(*) from (" + c.sql().sql() + ") o";
        } else {
            String cols = "", names = "", casts = "";
            for (int i = 0; i < fields.size(); i++) {
                cols += "o.properties->?::text as g" + i + ", ";
                names += (i == 0 ? "" : ", ") + "x.g" + i;
                casts += "x.g" + i + "::text, ";
            }
            sql = "select " + casts + "count(*) from (select " + cols.substring(0, cols.length() - 2) + " from ("
                    + c.sql().sql() + ") o) x group by " + names + " order by " + names + " limit " + (MAX_GROUPS + 1);
        }
        List<Map<String, Object>> data = new ArrayList<>();
        long total = 0;
        for (Object[] r : db.sql(sql).params(params).query((rs, i) -> {
            Object[] row = new Object[fields.size() + 1];
            for (int k = 0; k <= fields.size(); k++) row[k] = k < fields.size() ? rs.getString(k + 1) : rs.getLong(k + 1);
            return row;
        }).list()) {
            Map<String, Object> group = new LinkedHashMap<>();
            for (int k = 0; k < fields.size(); k++) group.put(fields.get(k), r[k] == null ? null : JSON.readValue((String) r[k], Object.class));
            long n = (Long) r[fields.size()];
            total += n;
            data.add(Map.of("group", group, "count", n));
        }
        if (data.size() > MAX_GROUPS) throw new PolicyException(400, "TOO_MANY_GROUPS");

        // counting how many rows a phone/name filter matches is a lookup of those workers
        Set<String> lookups = new LinkedHashSet<>();
        String idExpr = switch (type.apiName()) {
            case "Worker" -> "o.pk";
            case "ShiftAssignment", "ConsentRecord" -> "o.properties->>'workerId'";
            default -> null;
        };
        if (idExpr != null && (type.apiName().equals("Worker") || guard.filtersOnWorkerPersonal(osj))) {
            lookups.addAll(db.sql("select distinct " + idExpr + " from (" + c.sql().sql() + ") o where " + idExpr
                    // approved runs audit every subject; the rate-limited path only needs LIMIT + 1 to deny
                    + " is not null" + (approval.isPresent() ? "" : " limit " + (RateLimiter.LIMIT + 1))).params(c.sql().params()).query(String.class).list());
            if (approval.isEmpty() && !limiter.tryConsume(ctx.userId(), ctx.caseId().orElse(null), lookups, clock.instant())) {
                throw denied(ctx, type, 429, "RATE_LIMITED");
            }
        }
        audit(ctx, "objects.aggregate", type, (int) Math.min(total, Integer.MAX_VALUE), osj, approval, lookups);
        return Map.of("data", data);
    }

    // ---- plumbing

    private Optional<BroadQueryApproval> broad(RequestContext ctx, ObjectType type, ObjectSetJson osj) {
        try {
            return guard.check(ctx, osj);
        } catch (PolicyException e) {
            throw denied(ctx, type, e.status(), e.code());
        }
    }

    private void audit(RequestContext ctx, String action, ObjectType type, int count, ObjectSetJson osj,
                       Optional<BroadQueryApproval> approval, Set<String> subjects) {
        audit.append(new AuditEntry(ctx.userId(), action, ctx.purpose(), ctx.caseId().orElse(null), type.apiName(), count,
                osj.hash(), approval.isPresent(), approval.map(a -> Map.<String, Object>of("broadRequest", a.requestId())).orElse(null)),
                List.copyOf(subjects));
    }

    private PolicyException denied(RequestContext ctx, ObjectType type, int status, String code) {
        audit.append(new AuditEntry(ctx.userId(), "access.denied", ctx.purpose(), ctx.caseId().orElse(null), type.apiName(), 0,
                null, false, Map.of("reason", code)), List.of());
        return new PolicyException(status, code);
    }

    /** One transaction. A refusal is committed (its audit row must survive) and rethrown afterwards. */
    private <T> T guarded(Supplier<T> work) {
        PolicyException[] refused = new PolicyException[1];
        T out = tx.execute(s -> {
            try {
                return work.get();
            } catch (PolicyException e) {
                refused[0] = e;
                return null;
            }
        });
        if (refused[0] != null) throw refused[0];
        return out;
    }

    private JsonNode pinned(String type, String pk) {
        ObjectType t = ontology.objectType(type).orElseThrow(ObjectSetCompiler::notFound);
        ObjectNode base = JSON.createObjectNode();
        base.put("type", "base");
        base.put("objectType", t.apiName());
        ObjectNode where = JSON.createObjectNode();
        where.put("type", "eq");
        where.put("field", t.primaryKey());
        where.put("value", pk);
        ObjectNode filter = JSON.createObjectNode();
        filter.put("type", "filter");
        filter.set("objectSet", base);
        filter.set("where", where);
        return filter;
    }

    private static void checkOntology(String ont) {
        if (!ont.equals("ovoo")) throw ObjectSetCompiler.notFound();
    }

    private static JsonNode parse(String body) {
        try {
            JsonNode n = body == null ? null : JSON.readTree(body);
            if (n == null || !n.isObject()) throw WhereJson.bad();
            return n;
        } catch (JacksonException e) {
            throw WhereJson.bad();
        }
    }
}
