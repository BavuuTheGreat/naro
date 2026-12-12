package mn.naro.tulga.objects;

import java.util.Base64;
import mn.naro.tulga.policy.PolicyException;
import tools.jackson.databind.json.JsonMapper;

/** Opaque cursor: last pk on the page, the offset of the next page, and the hash of the query it belongs to. */
record PageToken(String pk, int offset, String hash) {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    String encode() {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(JSON.writeValueAsString(this).getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    static PageToken decode(String token, String expectedHash) {
        try {
            PageToken t = JSON.readValue(Base64.getUrlDecoder().decode(token), PageToken.class);
            if (t.offset < 0 || !expectedHash.equals(t.hash)) throw new IllegalArgumentException();
            return t;
        } catch (RuntimeException e) {
            throw new PolicyException(400, "BAD_REQUEST");
        }
    }
}
