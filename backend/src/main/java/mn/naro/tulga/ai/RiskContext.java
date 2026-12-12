package mn.naro.tulga.ai;

import java.util.List;

public record RiskContext(SafetyRisk risk, List<SourceRecord> sources) {}
