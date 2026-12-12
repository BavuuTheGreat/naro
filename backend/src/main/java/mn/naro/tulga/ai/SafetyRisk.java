package mn.naro.tulga.ai;

import java.time.Instant;
import java.util.List;

/** A computed risk; holds no personal data. computedAt may be null for rows synced before it existed. */
public record SafetyRisk(String riskId, String scopeType, String scopeId, double score, List<String> factors,
                         List<String> sourceRecords, Instant computedAt) {}
