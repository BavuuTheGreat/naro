package mn.naro.tulga.ai;

import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Every claim needs a real, distinct source from the context; confidence comes from the sources, never the model. */
@Component
public class ExplanationValidator {
    public Explanation validate(Explanation e, RiskContext ctx) {
        List<String> ids = e.citedRecordIds();
        if (ids == null || ids.isEmpty() || new HashSet<>(ids).size() != ids.size()) throw new UngroundedException();
        Map<String, SourceRecord> known = ctx.sources().stream()
                .collect(Collectors.toMap(SourceRecord::id, Function.identity(), (a, b) -> a));
        if (!known.keySet().containsAll(ids)) throw new UngroundedException();
        Instant newest = ids.stream().map(i -> known.get(i).at()).filter(java.util.Objects::nonNull)
                .max(Instant::compareTo).orElse(null);
        return new Explanation(e.text(), ids, confidence(ids.size(), newest, ctx.risk().computedAt()));
    }

    /** HIGH: 3+ sources and newest within 24 h of computedAt. MEDIUM: newest within 72 h. Else LOW. */
    static Confidence confidence(int sources, Instant newest, Instant computedAt) {
        if (newest == null || computedAt == null) return Confidence.LOW;
        Duration age = Duration.between(newest, computedAt);
        if (sources >= 3 && age.compareTo(Duration.ofHours(24)) <= 0) return Confidence.HIGH;
        return age.compareTo(Duration.ofHours(72)) <= 0 ? Confidence.MEDIUM : Confidence.LOW;
    }
}
