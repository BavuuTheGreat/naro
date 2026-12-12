package mn.naro.tulga;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Test-only mirror of the Python pipeline's fieldcrypto.encrypt. */
public final class TestCrypto {
    private TestCrypto() {}

    public static String encrypt(String keyB64, String type, String prop, String plaintext) {
        try {
            byte[] nonce = new byte[12];
            new SecureRandom().nextBytes(nonce);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(Base64.getDecoder().decode(keyB64), "AES"),
                    new GCMParameterSpec(128, nonce));
            c.updateAAD((type + ":" + prop).getBytes(StandardCharsets.UTF_8));
            byte[] ct = c.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] blob = new byte[12 + ct.length];
            System.arraycopy(nonce, 0, blob, 0, 12);
            System.arraycopy(ct, 0, blob, 12, ct.length);
            return "enc:v1:" + Base64.getEncoder().encodeToString(blob);
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
