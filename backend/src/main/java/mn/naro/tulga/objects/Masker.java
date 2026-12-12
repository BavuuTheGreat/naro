package mn.naro.tulga.objects;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** What a caller sees instead of a personal value they may not reveal. */
@Component
public class Masker {
    private final SecretKeySpec key;

    public Masker(@Value("${naro.alias-key}") String aliasKey) {
        if (aliasKey == null || aliasKey.isBlank()) throw new IllegalArgumentException("NARO_ALIAS_KEY must be set");
        this.key = new SecretKeySpec(aliasKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    /** "Worker #" + first 4 hex chars (upper case) of HMAC-SHA256(alias key, workerId). */
    public String alias(String workerId) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return "Worker #" + HexFormat.of().formatHex(mac.doFinal(workerId.getBytes(StandardCharsets.UTF_8)))
                    .substring(0, 4).toUpperCase(java.util.Locale.ROOT);
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** plaintext is the decrypted (and JSON-parsed) value; null in, null out. Unknown personal fields mask to null. */
    public Object mask(String objectType, String prop, String workerId, Object plaintext) {
        if (plaintext == null) return null;
        return switch (prop) {
            case "fullName" -> workerId == null ? null : alias(workerId);
            case "phone" -> "•••• ••" + last(plaintext.toString().replaceAll("\\D", ""), 2);
            case "registerNumber" -> "••••••••" + last(plaintext.toString(), 2);
            case "workers" -> plaintext instanceof List<?> l ? l.stream().map(o -> alias(o.toString())).toList() : null;
            default -> null; // hoursWorked, reporterWorkerId, anything new
        };
    }

    private static String last(String s, int n) {
        return s.length() <= n ? s : s.substring(s.length() - n);
    }
}
