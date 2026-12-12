package mn.naro.tulga.crypto;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Decrypts personal fields written by the Python pipeline: "enc:v1:" + base64(nonce12 || ciphertext || tag16),
 * AES-256-GCM, AAD "<ObjectType>:<property>". Non-string personal values come out as JSON text; callers parse it.
 */
@Component
public class FieldCrypto {
    private static final String PREFIX = "enc:v1:";
    private final SecretKeySpec key;

    public FieldCrypto(@Value("${naro.field-key}") String keyB64) {
        byte[] raw = Base64.getDecoder().decode(keyB64.trim());
        if (raw.length != 32) throw new IllegalArgumentException("NARO_FIELD_KEY must be base64 of exactly 32 bytes");
        this.key = new SecretKeySpec(raw, "AES");
    }

    public static FieldCrypto fromBase64(String keyB64) {
        return new FieldCrypto(keyB64);
    }

    public String decrypt(String objectType, String prop, String token) {
        if (!token.startsWith(PREFIX)) throw new IllegalArgumentException("not an enc:v1 token");
        byte[] blob = Base64.getDecoder().decode(token.substring(PREFIX.length()));
        if (blob.length < 12 + 16) throw new IllegalArgumentException("token too short");
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Arrays.copyOfRange(blob, 0, 12)));
            c.updateAAD((objectType + ":" + prop).getBytes(StandardCharsets.UTF_8));
            return new String(c.doFinal(blob, 12, blob.length - 12), StandardCharsets.UTF_8);
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalArgumentException("field decryption failed", e);
        }
    }
}
