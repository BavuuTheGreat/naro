package mn.naro.tulga.audit;

import java.util.Map;

public record AuditEntry(String userId, String action, String purpose, String caseId, String objectType,
                         int resultCount, String queryHash, boolean flagged, Map<String, Object> detail) {}
