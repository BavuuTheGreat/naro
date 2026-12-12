package mn.naro.tulga.objects;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import mn.naro.tulga.policy.RateLimiter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class RateLimiterTest extends ObjectsTestBase {
    @Autowired RateLimiter limiter;

    @Test
    void rate_limit_rolling_hour() {
        owner().sql("delete from lookup_events where user_id = 'rl.user'").update();
        Set<String> thirty = IntStream.range(0, 30).mapToObj(i -> "W-" + i).collect(Collectors.toSet());
        Instant t1059 = Instant.parse("2026-03-01T10:59:00Z");
        assertThat(limiter.tryConsume("rl.user", "CASE-RL", thirty, t1059)).isTrue();
        assertThat(limiter.tryConsume("rl.user", "CASE-RL", Set.of("W-X"), Instant.parse("2026-03-01T11:01:00Z"))).isFalse();
        assertThat(limiter.tryConsume("rl.user", "CASE-OTHER", Set.of("W-X"), Instant.parse("2026-03-01T11:01:00Z"))).isTrue();
        assertThat(limiter.tryConsume("rl.other", "CASE-RL", Set.of("W-X"), Instant.parse("2026-03-01T11:01:00Z"))).isTrue();
        assertThat(limiter.tryConsume("rl.user", "CASE-RL", Set.of("W-X"), Instant.parse("2026-03-01T12:00:00Z"))).isTrue();
        // a refused call records nothing
        assertThat(owner().sql("select count(*) from lookup_events where user_id='rl.user' and case_id='CASE-RL'")
                .query(Integer.class).single()).isEqualTo(31);
    }

    @Test
    void whole_response_or_nothing() {
        owner().sql("delete from lookup_events where user_id = 'rl.user2'").update();
        Set<String> twenty = IntStream.range(0, 20).mapToObj(i -> "W-" + i).collect(Collectors.toSet());
        Instant now = Instant.parse("2026-03-01T10:00:00Z");
        assertThat(limiter.tryConsume("rl.user2", "C", twenty, now)).isTrue();
        Set<String> eleven = IntStream.range(100, 111).mapToObj(i -> "W-" + i).collect(Collectors.toSet());
        assertThat(limiter.tryConsume("rl.user2", "C", eleven, now)).isFalse();
        assertThat(owner().sql("select count(*) from lookup_events where user_id='rl.user2'")
                .query(Integer.class).single()).isEqualTo(20);
    }
}
