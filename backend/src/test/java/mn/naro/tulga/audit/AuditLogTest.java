package mn.naro.tulga.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import mn.naro.tulga.TrustTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class AuditLogTest extends TrustTestBase {
    @Autowired AuditLog audit;

    private static AuditEntry entry(String action) {
        return new AuditEntry("so.bat", action, "mine_safety", null, "Site", 3, "qh1", false, Map.of("k", "v"));
    }

    @Test
    void audit_chain_verifies() throws Exception {
        audit.append(entry("read"), List.of("W-0001"));
        audit.append(entry("read"), List.of("W-0001", "W-0002"));
        assertThat(audit.verify()).isEmpty();

        // pseudonyms: stable per worker, never the raw id, one key per worker
        var subjects = owner().sql("select distinct subject from audit_subjects").query(String.class).list();
        assertThat(subjects).doesNotContain("W-0001", "W-0002").hasSizeGreaterThanOrEqualTo(2);
        assertThat(owner().sql("select count(*) from subject_keys where worker_id='W-0001'").query(Integer.class).single()).isEqualTo(1);

        // canonical definition reproduced independently in Java: genesis row
        var row = owner().sql("""
                select seq, at, user_id, action, coalesce(purpose,'') p, coalesce(case_id,'') c, coalesce(object_type,'') o,
                       result_count, coalesce(query_hash,'') q, flagged, coalesce(detail::text,'') d, prev_hash, hash
                from audit_log order by seq limit 1""").query().singleRow();
        assertThat((byte[]) row.get("prev_hash")).isEqualTo(new byte[32]);
        String at = ((java.sql.Timestamp) row.get("at")).toInstant().atOffset(ZoneOffset.UTC)
                .format(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSSSS'Z'"));
        String canonical = String.join("|", row.get("seq").toString(), at, (String) row.get("user_id"),
                (String) row.get("action"), (String) row.get("p"), (String) row.get("c"), (String) row.get("o"),
                row.get("result_count").toString(), (String) row.get("q"), row.get("flagged").toString(), (String) row.get("d"));
        var md = MessageDigest.getInstance("SHA-256");
        md.update(new byte[32]);
        assertThat(md.digest(canonical.getBytes(StandardCharsets.UTF_8))).isEqualTo((byte[]) row.get("hash"));
    }

    @Test
    void audit_update_rejected_for_app_and_owner() {
        audit.append(entry("read"), List.of());
        // the app role can append through the function and read ...
        assertThat(app().sql("select naro_audit_append('so.bat','read','mine_safety',null,'Site',1,null,false,null,'{}')")
                .query(Long.class).single()).isPositive();
        assertThat(app().sql("select count(*) from audit_log").query(Long.class).single()).isPositive();
        // ... but cannot update or delete
        assertThatThrownBy(() -> app().sql("update audit_log set user_id='x'").update()).isNotNull();
        assertThatThrownBy(() -> app().sql("delete from audit_log").update()).isNotNull();
        // even the owner/superuser is stopped by the trigger
        assertThatThrownBy(() -> owner().sql("update audit_log set user_id='x'").update())
                .rootCause().hasMessageContaining("append-only");
        assertThatThrownBy(() -> owner().sql("delete from audit_log").update())
                .rootCause().hasMessageContaining("append-only");
        assertThatThrownBy(() -> owner().sql("delete from audit_subjects").update())
                .rootCause().hasMessageContaining("append-only");
    }

    @Test
    void audit_tamper_detected() {
        long seq = audit.append(entry("read"), List.of());
        var o = owner();
        o.sql("alter table audit_log disable trigger audit_immutable").update();
        try {
            o.sql("update audit_log set result_count = 999 where seq = ?").param(seq).update();
            assertThat(audit.verify()).hasValue(seq);
        } finally {
            o.sql("update audit_log set result_count = 3 where seq = ?").param(seq).update();
            o.sql("alter table audit_log enable trigger audit_immutable").update();
        }
        assertThat(audit.verify()).isEmpty();
    }

    @Test
    void audit_parallel_20_appends_verify() throws Exception {
        var pool = Executors.newFixedThreadPool(20);
        List<Future<Long>> fs = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            Callable<Long> c = () -> audit.append(entry("read"), List.of("W-0003"));
            fs.add(pool.submit(c));
        }
        for (var f : fs) f.get();
        pool.shutdown();
        assertThat(audit.verify()).isEmpty();
        assertThat(owner().sql("select count(distinct prev_hash) = count(*) from audit_log").query(Boolean.class).single()).isTrue();
    }
}
