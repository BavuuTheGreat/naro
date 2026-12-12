package mn.naro.tulga.ai;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.policy.PolicyException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

/** Local LLM; only when naro.ai.provider=ollama. Sees ids, scope, score and factors, nothing personal. */
@Component
@ConditionalOnProperty(name = "naro.ai.provider", havingValue = "ollama")
class OllamaExplainer implements RiskExplainer {
    private final RestClient http;
    private final String model;

    OllamaExplainer(@Value("${naro.ai.ollama.url:http://localhost:11434}") String url,
                    @Value("${naro.ai.ollama.model:llama3.1}") String model) {
        this.http = RestClient.builder().baseUrl(url).build();
        this.model = model;
    }

    @Override
    public Explanation explain(RiskContext ctx) {
        SafetyRisk r = ctx.risk();
        String prompt = "Explain this mine safety risk in English and Mongolian for a safety officer. Use only the facts below.\n"
                + "Risk: " + r.riskId() + " on " + r.scopeType() + " " + r.scopeId() + ", score " + r.score() + "\n"
                + "Factors: " + String.join("; ", r.factors()) + "\n"
                + "Source records: " + String.join(", ", ctx.sources().stream().map(SourceRecord::id).toList()) + "\n"
                + "End with one line: CITED: id1,id2 (the source records you relied on).";
        JsonNode out;
        try {
            out = http.post().uri("/api/generate").body(Map.of("model", model, "prompt", prompt, "stream", false))
                    .retrieve().body(JsonNode.class);
        } catch (RestClientException e) {
            throw new PolicyException(502, "EXPLAINER_UNAVAILABLE");
        }
        String response = out == null || !out.path("response").isString() ? "" : out.get("response").asString();
        List<String> text = new ArrayList<>();
        List<String> cited = new ArrayList<>();
        for (String line : response.split("\n")) {
            if (line.startsWith("CITED:")) {
                for (String id : line.substring(6).split(",")) if (!id.isBlank()) cited.add(id.trim());
            } else text.add(line);
        }
        return new Explanation(String.join("\n", text).trim(), cited, Confidence.LOW);
    }
}
