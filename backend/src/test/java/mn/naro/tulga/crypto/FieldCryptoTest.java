package mn.naro.tulga.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class FieldCryptoTest {
    @Test
    void crypto_vectors_decrypt() {
        JsonNode root = JsonMapper.builder().build().readTree(Path.of("../ontology/testvectors/field-crypto.json").toFile());
        assertThat(root.get("vectors").size()).isPositive();
        for (JsonNode v : root.get("vectors")) {
            var c = FieldCrypto.fromBase64(v.get("key_b64").asString());
            assertThat(c.decrypt(v.get("object_type").asString(), v.get("prop").asString(), v.get("token").asString()))
                    .isEqualTo(v.get("plaintext").asString());
        }
    }

    @Test
    void wrong_aad_or_key_length_rejected() {
        JsonNode v = JsonMapper.builder().build().readTree(Path.of("../ontology/testvectors/field-crypto.json").toFile())
                .get("vectors").get(0);
        var c = FieldCrypto.fromBase64(v.get("key_b64").asString());
        assertThatThrownBy(() -> c.decrypt("Worker", "phone", v.get("token").asString())).isInstanceOf(RuntimeException.class);
        String short16 = Base64.getEncoder().encodeToString(new byte[16]);
        assertThatThrownBy(() -> FieldCrypto.fromBase64(short16)).isInstanceOf(IllegalArgumentException.class);
    }
}
