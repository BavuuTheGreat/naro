package mn.naro.tulga.policy;

import java.util.Optional;
import java.util.Set;

public record RequestContext(String userId, Set<String> roles, Optional<String> workerId, String purpose,
                             Optional<String> caseId) {}
