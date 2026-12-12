package mn.naro.tulga.ai;

import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Deterministic, offline: text from the risk's own rule and factors, cites every source in the context. */
@Component
@ConditionalOnProperty(name = "naro.ai.provider", havingValue = "template", matchIfMissing = true)
class TemplateExplainer implements RiskExplainer {
    @Override
    public Explanation explain(RiskContext ctx) {
        SafetyRisk r = ctx.risk();
        List<String> ids = ctx.sources().stream().map(SourceRecord::id).toList();
        String factors = String.join("; ", r.factors());
        String sources = String.join(", ", ids);
        String text = "Risk " + r.riskId() + " (" + r.scopeType() + " " + r.scopeId() + ", score " + r.score() + "): "
                + factors + ". Based on " + ids.size() + " source records: " + sources
                + ". A safety officer must review this before any action.\n"
                + "Эрсдэл " + r.riskId() + " (" + r.scopeType() + " " + r.scopeId() + ", оноо " + r.score() + "): "
                + factors + ". " + ids.size() + " эх бүртгэлд тулгуурласан: " + sources
                + ". Аливаа арга хэмжээ авахаас өмнө аюулгүй байдлын ажилтан хянана.";
        return new Explanation(text, ids, Confidence.LOW);
    }
}
