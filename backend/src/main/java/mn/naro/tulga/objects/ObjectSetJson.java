package mn.naro.tulga.objects;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** An object set as sent by the client, with the canonical form that broad-query approvals are hashed over. */
public record ObjectSetJson(JsonNode node) {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** Object keys sorted recursively, no whitespace, array order kept. */
    public String canonical() {
        StringBuilder sb = new StringBuilder();
        write(node, sb);
        return sb.toString();
    }

    public String hash() {
        return sha256Hex(canonical());
    }

    public static String sha256Hex(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void write(JsonNode n, StringBuilder sb) {
        if (n.isObject()) {
            var sorted = new TreeMap<String, JsonNode>();
            for (Map.Entry<String, JsonNode> e : n.properties()) sorted.put(e.getKey(), e.getValue());
            sb.append('{');
            boolean first = true;
            for (var e : sorted.entrySet()) {
                if (!first) sb.append(',');
                first = false;
                sb.append(JSON.writeValueAsString(e.getKey())).append(':');
                write(e.getValue(), sb);
            }
            sb.append('}');
        } else if (n.isArray()) {
            sb.append('[');
            for (int i = 0; i < n.size(); i++) {
                if (i > 0) sb.append(',');
                write(n.get(i), sb);
            }
            sb.append(']');
        } else {
            sb.append(JSON.writeValueAsString(n));
        }
    }
}
