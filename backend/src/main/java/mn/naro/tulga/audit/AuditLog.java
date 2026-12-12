package mn.naro.tulga.audit;

import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.List;
import java.util.OptionalLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Thin wrapper over the SQL chain functions (V2__trust.sql). */
@Component
public class AuditLog {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final SecureRandom RNG = new SecureRandom();

    private final JdbcClient db;

    public AuditLog(JdbcClient db) {
        this.db = db;
    }

    /** Appends one entry; people it touched are stored only as HMAC pseudonyms. Returns the seq. */
    public long append(AuditEntry e, List<String> subjectWorkerIds) {
        String[] subjects = subjectWorkerIds.stream().distinct().map(this::pseudonym).toArray(String[]::new);
        String detail = e.detail() == null ? null : JSON.writeValueAsString(e.detail());
        return db.sql("select naro_audit_append(?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)")
                .param(e.userId()).param(e.action()).param(e.purpose()).param(e.caseId()).param(e.objectType())
                .param(e.resultCount()).param(e.queryHash()).param(e.flagged()).param(detail).param(subjects)
                .query(Long.class).single();
    }

    /** First bad seq, or empty when the chain is intact. */
    public OptionalLong verify() {
        Long bad = db.sql("select naro_audit_verify()").query(Long.class).optional().orElse(null);
        return bad == null ? OptionalLong.empty() : OptionalLong.of(bad);
    }

    private String pseudonym(String workerId) {
        byte[] key = new byte[32];
        RNG.nextBytes(key);
        db.sql("insert into subject_keys(worker_id, key) values (?, ?) on conflict do nothing")
                .param(workerId).param(key).update();
        byte[] stored = db.sql("select key from subject_keys where worker_id = ?").param(workerId)
                .query(byte[].class).single();
        return hmac(stored);
    }

    /** Pseudonym of a worker who already has a key; empty when never audited (no key is created). */
    public java.util.Optional<String> pseudonymIfKnown(String workerId) {
        return db.sql("select key from subject_keys where worker_id = ?").param(workerId)
                .query(byte[].class).optional().map(AuditLog::hmac);
    }

    private static String hmac(byte[] key) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal("subject".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
