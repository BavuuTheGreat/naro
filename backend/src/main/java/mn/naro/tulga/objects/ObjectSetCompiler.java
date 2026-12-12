package mn.naro.tulga.objects;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import mn.naro.tulga.crypto.FieldCrypto;
import mn.naro.tulga.ontology.OntologyDefinition;
import mn.naro.tulga.ontology.OntologyDefinition.LinkType;
import mn.naro.tulga.ontology.OntologyDefinition.ObjectType;
import mn.naro.tulga.policy.PolicyException;
import mn.naro.tulga.policy.PolicyGate;
import mn.naro.tulga.policy.PolicyGate.Visibility;
import mn.naro.tulga.policy.RequestContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Object-set JSON (base, filter, searchAround, union, intersect, subtract) to one parameterised SELECT that
 * yields (object_type, pk, properties). Types the purpose may not see are NOT_FOUND, same as a missing type.
 */
@Component
public class ObjectSetCompiler {
    public record Sql(String sql, List<Object> params) {}

    record Compiled(Sql sql, ObjectType type) {}

    /** link.lt joined from cur: forward when cur is lt.from, inverse when cur is lt.to. */
    public record Link(LinkType lt, boolean forward) {
        public String targetName() { return forward ? lt.to() : lt.from(); }
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String COLS = "select object_type, pk, properties from objects where object_type = ?";

    private final OntologyDefinition ontology;
    private final PolicyGate gate;
    private final WhereJson where;
    private final FieldCrypto crypto;
    private final JdbcClient db;

    ObjectSetCompiler(OntologyDefinition ontology, PolicyGate gate, WhereJson where, FieldCrypto crypto, JdbcClient db) {
        this.ontology = ontology;
        this.gate = gate;
        this.where = where;
        this.crypto = crypto;
        this.db = db;
    }

    /** Link name = the apiName of the type on the other end; forward links win over inverse ones. */
    public static Optional<Link> resolveLink(OntologyDefinition o, String cur, String name) {
        return o.linkTypes().stream().filter(l -> l.from().equals(cur) && l.to().equals(name)).findFirst()
                .map(l -> new Link(l, true))
                .or(() -> o.linkTypes().stream().filter(l -> l.to().equals(cur) && l.from().equals(name)).findFirst()
                        .map(l -> new Link(l, false)));
    }

    static PolicyException notFound() { return new PolicyException(404, "NOT_FOUND"); }

    ObjectType type(RequestContext ctx, String apiName) {
        ObjectType t = ontology.objectType(apiName).orElseThrow(ObjectSetCompiler::notFound);
        gate.checkType(ctx, t);
        return t;
    }

    Compiled compile(RequestContext ctx, JsonNode n) {
        if (n == null || !n.isObject()) throw WhereJson.bad();
        switch (n.path("type").asString("")) {
            case "base" -> {
                ObjectType t = type(ctx, n.path("objectType").asString(""));
                return new Compiled(new Sql(COLS, List.of(t.apiName())), t);
            }
            case "filter" -> {
                Compiled in = compile(ctx, n.get("objectSet"));
                if (!n.path("where").isObject()) throw WhereJson.bad();
                Sql w = where.compile(ctx, in.type(), n.get("where"));
                List<Object> params = new ArrayList<>(in.sql().params());
                params.addAll(w.params());
                return new Compiled(new Sql("select o.object_type, o.pk, o.properties from (" + in.sql().sql()
                        + ") o where " + w.sql(), params), in.type());
            }
            case "searchAround" -> {
                return searchAround(ctx, n);
            }
            case "union", "intersect", "subtract" -> {
                String op = n.get("type").asString().equals("subtract") ? "except" : n.get("type").asString();
                if (!n.path("objectSets").isArray() || n.get("objectSets").size() < 2) throw WhereJson.bad();
                StringBuilder sb = new StringBuilder();
                List<Object> params = new ArrayList<>();
                ObjectType type = null;
                for (JsonNode c : n.get("objectSets")) {
                    Compiled k = compile(ctx, c);
                    if (type == null) type = k.type();
                    else if (!type.apiName().equals(k.type().apiName())) throw WhereJson.bad();
                    sb.append(sb.length() == 0 ? "" : " " + op + " ").append('(').append(k.sql().sql()).append(')');
                    params.addAll(k.sql().params());
                }
                return new Compiled(new Sql(sb.toString(), params), type);
            }
            default -> throw WhereJson.bad();
        }
    }

    private Compiled searchAround(RequestContext ctx, JsonNode n) {
        Compiled in = compile(ctx, n.get("objectSet"));
        Link link = resolveLink(ontology, in.type().apiName(), n.path("link").asString("")).orElseThrow(ObjectSetCompiler::notFound);
        ObjectType target = type(ctx, link.targetName());
        LinkType lt = link.lt();
        ObjectType fromType = link.forward() ? in.type() : target;
        var fromProp = fromType.properties().get(lt.fromProperty());
        List<Object> params = new ArrayList<>();
        params.add(target.apiName());
        StringBuilder sql = new StringBuilder("select t.object_type, t.pk, t.properties from objects t where t.object_type = ?");
        if (fromProp.personal()) {
            // encrypted join key: read it in Java, only when this purpose may see it
            if (!link.forward() || gate.visibleProperty(ctx, fromType, lt.fromProperty()) == Visibility.MASKED) throw notFound();
            List<Object> q = new ArrayList<>(List.of(lt.fromProperty()));
            q.addAll(in.sql().params());
            Set<String> keys = new LinkedHashSet<>();
            for (String token : db.sql("select s.properties->>?::text from (" + in.sql().sql() + ") s").params(q)
                    .query(String.class).list()) {
                if (token == null) continue;
                String plain = crypto.decrypt(fromType.apiName(), lt.fromProperty(), token);
                JsonNode v = JSON.readTree(plain);
                if (v.isArray()) v.forEach(e -> keys.add(e.asString())); else keys.add(v.asString());
            }
            sql.append(" and t.properties->>?::text = any(?)");
            params.add(lt.toProperty());
            params.add(keys.toArray(String[]::new));
            return new Compiled(new Sql(sql.toString(), params), target);
        }
        sql.append(" and exists (select 1 from (").append(in.sql().sql()).append(") s where ");
        params.addAll(in.sql().params());
        // s = rows we come from, t = rows we reach; the array side (many) is always the from property
        String sFrom = "s.properties->>?::text", tTo = "t.properties->>?::text";
        if (link.forward()) {
            sql.append(lt.many() ? "s.properties->?::text @> to_jsonb(" + tTo + ")" : sFrom + " = " + tTo);
            params.add(lt.fromProperty());
            params.add(lt.toProperty());
        } else {
            sql.append(lt.many() ? "t.properties->?::text @> to_jsonb(s.properties->>?::text)" : "s.properties->>?::text = t.properties->>?::text");
            params.add(lt.many() ? lt.fromProperty() : lt.toProperty());
            params.add(lt.many() ? lt.toProperty() : lt.fromProperty());
        }
        String whenAlias = link.forward() ? "s" : "t";
        for (var w : lt.when().entrySet()) {
            sql.append(" and ").append(whenAlias).append(".properties->>?::text = ?");
            params.add(w.getKey());
            params.add(w.getValue());
        }
        return new Compiled(new Sql(sql.append(')').toString(), params), target);
    }
}
