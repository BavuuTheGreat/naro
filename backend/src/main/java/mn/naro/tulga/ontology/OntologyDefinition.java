package mn.naro.tulga.ontology;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** In-memory view of ontology/ovoo.yaml (only what the gate and API need). */
public record OntologyDefinition(List<ObjectType> objectTypes, List<LinkType> linkTypes) {
    public record ObjectType(String apiName, String primaryKey, List<String> allowedPurposes,
                             Map<String, Property> properties) {}

    public record Property(String column, String type, boolean nullable, boolean personal,
                           List<String> revealPurposes, List<String> enumValues) {}

    public record LinkType(String from, String to, String fromProperty, String toProperty,
                           boolean many, Map<String, String> when) {}

    public Optional<ObjectType> objectType(String apiName) {
        return objectTypes.stream().filter(t -> t.apiName().equals(apiName)).findFirst();
    }
}
