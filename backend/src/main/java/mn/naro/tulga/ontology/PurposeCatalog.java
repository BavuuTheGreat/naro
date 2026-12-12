package mn.naro.tulga.ontology;

import java.util.List;
import java.util.Optional;

/** Purposes from ontology/purposes.yaml. */
public record PurposeCatalog(List<Purpose> purposes) {
    public record Purpose(String id, boolean sensitive, String labelEn, String labelMn) {}

    public Optional<Purpose> get(String id) {
        return purposes.stream().filter(p -> p.id().equals(id)).findFirst();
    }
}
