package mn.naro.tulga.objects;

import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import mn.naro.tulga.crypto.FieldCrypto;
import mn.naro.tulga.objects.ObjectSetCompiler.Sql;
import mn.naro.tulga.ontology.OntologyDefinition.ObjectType;
import mn.naro.tulga.ontology.OntologyDefinition.Property;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.PolicyGate.Visibility;
import mn.naro.tulga.policy.RateLimiter;
import mn.naro.tulga.policy.RequestContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * Compiles a where clause to SQL over alias {@code o} (columns pk, properties). Property names and values are
 * always bound parameters. Personal fields are encrypted at rest, so eq/in on a plain one is decided in Java after
 * decryption and becomes {@code o.pk = any(?)}; every other use of a personal field is UNKNOWN_PROPERTY.
 */
@Component
public class WhereJson {
    private static final Set<String> OPS = Set.of("eq", "ne", "gt", "gte", "lt", "lte", "in", "isNull", "contains", "startsWith");
    private static final java.util.Map<String, String> CMP =
            java.util.Map.of("eq", "=", "ne", "<>", "gt", ">", "gte", ">=", "lt", "<", "lte", "<=");

    private static final tools.jackson.databind.json.JsonMapper JSON = tools.jackson.databind.json.JsonMapper.builder().build();

    private final PolicyGate gate;
    private final FieldCrypto crypto;
    private final JdbcClient db;

    WhereJson(PolicyGate gate, FieldCrypto crypto, JdbcClient db) {
        this.gate = gate;
        this.crypto = crypto;
        this.db = db;
    }

    static PolicyException bad() { return new PolicyException(400, "BAD_REQUEST"); }

    static PolicyException unknownProperty() { return new PolicyException(400, "UNKNOWN_PROPERTY"); }

    Sql compile(RequestContext ctx, ObjectType t, JsonNode w) {
        String op = w.path("type").asString("");
        switch (op) {
            case "and", "or" -> {
                if (!w.path("value").isArray()) throw bad();
                if (w.get("value").isEmpty()) return new Sql(op.equals("and") ? "true" : "false", List.of());
                StringBuilder sb = new StringBuilder("(");
                List<Object> params = new ArrayList<>();
                for (JsonNode c : w.get("value")) {
                    Sql s = compile(ctx, t, c);
                    if (sb.length() > 1) sb.append(op.equals("and") ? " and " : " or ");
                    sb.append(s.sql());
                    params.addAll(s.params());
                }
                return new Sql(sb.append(')').toString(), params);
            }
            case "not" -> {
                if (!w.path("value").isObject()) throw bad();
                Sql s = compile(ctx, t, w.get("value"));
                return new Sql("(not " + s.sql() + ")", s.params());
            }
            default -> {
                return leaf(ctx, t, op, w);
            }
        }
    }

    private Sql leaf(RequestContext ctx, ObjectType t, String op, JsonNode w) {
        if (!OPS.contains(op) || !w.path("field").isString()) throw bad();
        String field = w.get("field").asString();
        Property p = t.properties().get(field);
        if (p == null) throw unknownProperty();
        // visibility first: a masked field must fail the same way with or without a value
        if (p.personal() && (gate.visibleProperty(ctx, t, field) == Visibility.MASKED || p.type().endsWith("[]")
                || !(op.equals("eq") || op.equals("in")))) throw unknownProperty();
        JsonNode v = w.get("value");
        if (v == null || (op.equals("in") && (!v.isArray() || v.isEmpty()))) throw bad();
        if (p.personal()) return personal(t, field, p, op, v);
        String expr = expr(p);
        if (op.equals("isNull")) {
            if (!v.isBoolean()) throw bad();
            return new Sql("(o.properties->>?::text is " + (v.asBoolean() ? "" : "not ") + "null)", List.of(field));
        }
        if (p.type().endsWith("[]")) {
            if (!op.equals("contains") || !v.isString()) throw bad();
            return new Sql("coalesce(o.properties->?::text @> to_jsonb(?::text), false)", List.of(field, v.asString()));
        }
        if (v.isNull() && (op.equals("eq") || op.equals("ne"))) {
            return new Sql("(o.properties->>?::text is " + (op.equals("eq") ? "" : "not ") + "null)", List.of(field));
        }
        switch (op) {
            case "in" -> {
                StringBuilder sb = new StringBuilder("coalesce(");
                List<Object> params = new ArrayList<>();
                for (JsonNode e : v) {
                    sb.append(params.isEmpty() ? "(" : " or ").append(expr).append(" = ?");
                    params.add(field);
                    params.add(bind(p, e));
                }
                return new Sql(sb.append("), false)").toString(), params);
            }
            case "contains", "startsWith" -> {
                if (!p.type().equals("string") || !v.isString()) throw bad();
                String fn = op.equals("contains") ? "strpos(" + expr + ", ?) > 0" : "starts_with(" + expr + ", ?)";
                return new Sql("coalesce(" + fn + ", false)", List.of(field, v.asString()));
            }
            default -> {
                return new Sql("coalesce(" + expr + " " + CMP.get(op) + " ?, false)", List.of(field, bind(p, v)));
            }
        }
    }

    /** SQL text of a scalar property (one ?::text parameter: the property name). */
    static String expr(Property p) {
        return switch (p.type()) {
            case "double" -> "(o.properties->>?::text)::double precision";
            case "timestamp" -> "(o.properties->>?::text)::timestamptz";
            default -> "o.properties->>?::text";
        };
    }

    private static Object bind(Property p, JsonNode v) {
        switch (p.type()) {
            case "double" -> {
                if (!v.isNumber()) throw bad();
                return v.doubleValue();
            }
            case "timestamp" -> {
                if (!v.isString()) throw bad();
                try {
                    return OffsetDateTime.parse(v.asString());
                } catch (DateTimeParseException e) {
                    throw bad();
                }
            }
            default -> {
                if (!v.isString()) throw bad();
                return v.asString();
            }
        }
    }

    private Sql personal(ObjectType t, String field, Property p, String op, JsonNode v) {
        List<JsonNode> wanted = new ArrayList<>();
        if (op.equals("in")) {
            if (!v.isArray()) throw bad();
            v.forEach(wanted::add);
        } else {
            wanted.add(v);
        }
        for (JsonNode e : wanted) bind(p, e); // type check only
        List<String> hits = new ArrayList<>();
        for (var row : db.sql("select pk, properties->>?::text from objects where object_type = ?")
                .param(field).param(t.apiName()).query((rs, i) -> new String[]{rs.getString(1), rs.getString(2)}).list()) {
            if (row[1] == null) continue;
            String plain = crypto.decrypt(t.apiName(), field, row[1]);
            JsonNode actual = p.type().equals("double") ? JSON.readTree(plain) : tools.jackson.databind.node.StringNode.valueOf(plain);
            if (wanted.stream().anyMatch(e -> same(actual, e))) hits.add(row[0]);
        }
        return new Sql("o.pk = any(?)", List.<Object>of((Object) hits.toArray(String[]::new)));
    }

    private static boolean same(JsonNode a, JsonNode b) {
        return a.isNumber() && b.isNumber() ? a.doubleValue() == b.doubleValue() : a.equals(b);
    }

    /** True when the where clause pins the primary key with eq, or in over 1..30 ids (top level or inside and). */
    public static boolean pinsPrimaryKey(JsonNode w, String pkField) {
        String op = w.path("type").asString("");
        if (op.equals("and")) {
            for (JsonNode c : w.path("value")) if (pinsPrimaryKey(c, pkField)) return true;
            return false;
        }
        return (op.equals("eq") || (op.equals("in") && w.path("value").isArray() && w.path("value").size() >= 1
                        && w.path("value").size() <= RateLimiter.LIMIT))
                && pkField.equals(w.path("field").asString(null));
    }

    /** True when any leaf names a personal property of the type. */
    public static boolean touchesPersonal(JsonNode w, ObjectType t) {
        String op = w.path("type").asString("");
        if (op.equals("and") || op.equals("or") || op.equals("not")) {
            JsonNode v = w.path("value");
            if (v.isObject()) return touchesPersonal(v, t);
            for (JsonNode c : v) if (touchesPersonal(c, t)) return true;
            return false;
        }
        Property p = t.properties().get(w.path("field").asString(""));
        return p != null && p.personal();
    }
}
