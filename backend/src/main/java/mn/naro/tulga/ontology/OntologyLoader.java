package mn.naro.tulga.ontology;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.dataformat.yaml.YAMLMapper;

/** Reads the YAML files once at startup. A missing or malformed file stops the service. */
@Configuration
public class OntologyLoader {
    private static final YAMLMapper YAML = YAMLMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();

    @Bean
    OntologyDefinition ontologyDefinition(@Value("${naro.ontology-dir}") String dir) {
        JsonNode root = YAML.readTree(Path.of(dir, "ovoo.yaml").toFile());
        List<OntologyDefinition.ObjectType> types = root.get("objectTypes").valueStream().map(t -> {
            Map<String, OntologyDefinition.Property> props = new java.util.LinkedHashMap<>();
            t.get("properties").properties().forEach(e -> {
                JsonNode p = e.getValue();
                props.put(e.getKey(), new OntologyDefinition.Property(
                        text(p, "column"), text(p, "type"), p.path("nullable").asBoolean(false),
                        p.path("personal").asBoolean(false), strings(p.get("revealPurposes")), strings(p.get("enum"))));
            });
            return new OntologyDefinition.ObjectType(text(t, "apiName"), text(t, "primaryKey"),
                    strings(t.get("allowedPurposes")), props);
        }).toList();
        List<OntologyDefinition.LinkType> links = root.get("linkTypes").valueStream().map(l -> {
            Map<String, String> when = new java.util.LinkedHashMap<>();
            if (l.has("when")) l.get("when").properties().forEach(e -> when.put(e.getKey(), e.getValue().asString()));
            return new OntologyDefinition.LinkType(text(l, "from"), text(l, "to"), text(l, "fromProperty"),
                    text(l, "toProperty"), l.path("many").asBoolean(false), when);
        }).toList();
        return new OntologyDefinition(types, links);
    }

    @Bean
    PurposeCatalog purposeCatalog(@Value("${naro.ontology-dir}") String dir) {
        JsonNode root = YAML.readTree(Path.of(dir, "purposes.yaml").toFile());
        return new PurposeCatalog(root.get("purposes").valueStream().map(p -> new PurposeCatalog.Purpose(
                text(p, "id"), p.path("sensitive").asBoolean(false), text(p, "label_en"), text(p, "label_mn"))).toList());
    }

    private static String text(JsonNode n, String f) {
        return n.has(f) ? n.get(f).asString() : null;
    }

    private static List<String> strings(JsonNode n) {
        return n == null ? List.of() : n.valueStream().map(JsonNode::asString).toList();
    }
}
