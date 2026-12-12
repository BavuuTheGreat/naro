package mn.naro.tulga.policy;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** At most 30 worker lookups per user per case in any rolling 60 minutes, counted over lookup_events. */
@Component
public class RateLimiter {
    public static final int LIMIT = 30;
    static final Duration WINDOW = Duration.ofMinutes(60);

    private final JdbcClient db;

    public RateLimiter(JdbcClient db) {
        this.db = db;
    }

    /** All or nothing: records the not-yet-counted lookups and returns true, or records nothing and returns false. */
    public boolean tryConsume(String userId, String caseId, Set<String> workerIds, Instant now) {
        if (workerIds.isEmpty()) return true;
        // serialises concurrent requests of one user+case (lock ends with the caller's transaction)
        db.sql("select 1 from (select pg_advisory_xact_lock(hashtext(?))) l").param(userId + "|" + caseId)
                .query(Integer.class).single();
        // distinct workers per rolling window: looking at one worker again costs nothing
        Set<String> seen = Set.copyOf(db.sql("select distinct worker_id from lookup_events where user_id = ? and case_id is not distinct from ? and at > ?")
                .param(userId).param(caseId).param(at(now.minus(WINDOW))).query(String.class).list());
        Set<String> fresh = new java.util.HashSet<>(workerIds);
        fresh.removeAll(seen);
        if (seen.size() + fresh.size() > LIMIT) return false;
        for (String w : fresh) {
            db.sql("insert into lookup_events(user_id, case_id, worker_id, at) values (?, ?, ?, ?)")
                    .param(userId).param(caseId).param(w).param(at(now)).update();
        }
        return true;
    }

    private static OffsetDateTime at(Instant i) {
        return i.atOffset(ZoneOffset.UTC);
    }
}
