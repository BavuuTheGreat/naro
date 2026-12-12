package mn.naro.tulga.objects;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import mn.naro.tulga.TestCrypto;
import mn.naro.tulga.TrustTestBase;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

abstract class ObjectsTestBase extends TrustTestBase {
    static final JsonMapper JSON = JsonMapper.builder().build();
    static final String NAME1 = "Бат-Эрдэнэ Доржийн";
    static final String BASE = "/v1/ontologies/ovoo/";
    static boolean seeded;

    @LocalServerPort int port;
    final HttpClient http = HttpClient.newHttpClient();

    protected record Res(int status, String body) {
        JsonNode json() { return JSON.readTree(body); }
    }

    static String enc(String type, String prop, String plaintext) {
        return TestCrypto.encrypt(TEST_KEY_B64, type, prop, plaintext);
    }

    static void put(String type, String pk, Map<String, Object> props) {
        owner().sql("insert into objects(object_type, pk, properties) values (?, ?, ?::jsonb) on conflict do nothing")
                .param(type).param(pk).param(JSON.writeValueAsString(props)).update();
    }

    @BeforeEach
    void seedOnce() { seed(); } // after the Spring context (and Flyway) is up

    static synchronized void seed() {
        if (seeded) return;
        seeded = true;
        seedGroups();
        for (String[] w : new String[][]{{"W-0001", NAME1, "УК88112233", "99112233"},
                {"W-0002", "Сарнай Хишигт", "РС77001122", "88001144"}}) {
            put("Worker", w[0], Map.of("workerId", w[0], "fullName", enc("Worker", "fullName", w[1]),
                    "registerNumber", enc("Worker", "registerNumber", w[2]), "phone", enc("Worker", "phone", w[3]),
                    "role", "driver", "siteId", "S1"));
        }
        put("ShiftAssignment", "A-1", Map.of("assignmentId", "A-1", "workerId", "W-0001", "shiftId", "SH1",
                "equipmentId", "E-1", "hoursWorked", enc("ShiftAssignment", "hoursWorked", "8.5")));
        put("ShiftAssignment", "A-2", Map.of("assignmentId", "A-2", "workerId", "W-0002", "shiftId", "SH1",
                "equipmentId", "E-1", "hoursWorked", enc("ShiftAssignment", "hoursWorked", "10.0")));
        put("Incident", "I-1", Map.of("incidentId", "I-1", "siteId", "S1", "zoneId", "Z-1", "kind", "collision",
                "severity", "high", "at", "2026-01-05T08:00:00.000Z", "equipment", List.of("E-1"),
                "workers", enc("Incident", "workers", "[\"W-0001\",\"W-0002\"]")));
        put("NearMiss", "R-1", Map.of("reportId", "R-1", "zoneId", "Z-1", "kind", "slip", "at", "2026-01-05T08:00:00.000Z",
                "reporterWorkerId", enc("NearMiss", "reporterWorkerId", "W-0001"), "contractorId", "C-1", "confidential", false));
        put("Site", "S1", Map.of("siteId", "S1", "name", "Ovoo", "nameMn", "Овоо", "aimag", "Umnugovi", "commodity", "Cu"));
        put("Zone", "Z-1", Map.of("zoneId", "Z-1", "siteId", "S1", "kind", "pit", "geometry", "{}"));
        put("Equipment", "E-1", Map.of("equipmentId", "E-1", "siteId", "S1", "kind", "truck", "model", "O'Brien-9", "status", "ok"));
        put("Worker", "W-0003", Map.of("workerId", "W-0003", "fullName", enc("Worker", "fullName", "Тэмүүлэн"),
                "registerNumber", enc("Worker", "registerNumber", "ЖД11223344"), "phone", enc("Worker", "phone", "70001234"),
                "role", "pilot", "siteId", "S1"));
        for (int i = 0; i < 40; i++) { // W-1000..W-1039, for rate-limit tests
            String id = "W-" + (1000 + i);
            put("Worker", id, Map.of("workerId", id, "fullName", enc("Worker", "fullName", "Ажилтан " + i),
                    "registerNumber", enc("Worker", "registerNumber", "АА000000" + (10 + i)), "phone", enc("Worker", "phone", "9000" + (1000 + i)),
                    "role", "tester", "siteId", "S1"));
        }
        StringBuilder many = new StringBuilder("[");
        for (int i = 0; i < 31; i++) many.append(i == 0 ? "" : ",").append("\"W-").append(1000 + i).append('"');
        put("Incident", "I-BULK", Map.of("incidentId", "I-BULK", "siteId", "S1", "zoneId", "Z-1", "kind", "fire",
                "severity", "high", "at", "2026-01-06T08:00:00.000Z", "equipment", List.of("E-1"),
                "workers", enc("Incident", "workers", many + "]")));
        // bulk equipment: 120 in S-PAGE, 600 in S-BIG
        for (String[] b : new String[][]{{"S-PAGE", "120"}, {"S-BIG", "600"}}) {
            owner().sql("""
                    insert into objects(object_type, pk, properties)
                    select 'Equipment', ?||'-'||g, jsonb_build_object('equipmentId', ?||'-'||g, 'siteId', ?, 'kind', 'truck',
                           'model', 'm', 'status', 'ok') from generate_series(1, ?::int) g""")
                    .param(b[0]).param(b[0]).param(b[0]).param(b[1]).update();
        }
    }

    static void seedGroups() { // 600 distinct models in S-GRP, for the group cap
        owner().sql("""
                insert into objects(object_type, pk, properties)
                select 'Equipment', 'S-GRP-'||g, jsonb_build_object('equipmentId', 'S-GRP-'||g, 'siteId', 'S-GRP', 'kind', 'truck',
                       'model', 'model-'||g, 'status', 'ok') from generate_series(1, 600) g on conflict do nothing""").update();
    }

    Res send(String method, String path, String user, String purpose, String caseId, String body) {
        try {
            var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + BASE + path))
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(body, java.nio.charset.StandardCharsets.UTF_8));
            if (body != null) b.header("Content-Type", "application/json");
            if (user != null) b.header("X-Naro-User", user);
            if (purpose != null) b.header("X-Naro-Purpose", purpose);
            if (caseId != null) b.header("X-Naro-Case", caseId);
            var r = http.send(b.build(), HttpResponse.BodyHandlers.ofString(java.nio.charset.StandardCharsets.UTF_8));
            return new Res(r.statusCode(), r.body());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    Res load(String user, String purpose, String caseId, String body) {
        return send("POST", "objectSets/loadObjects", user, purpose, caseId, body);
    }

    static String base(String type) { return "{\"type\":\"base\",\"objectType\":\"" + type + "\"}"; }

    static String eq(String set, String field, String value) {
        return "{\"type\":\"filter\",\"objectSet\":" + set + ",\"where\":{\"type\":\"eq\",\"field\":\"" + field
                + "\",\"value\":" + JSON.writeValueAsString(value) + "}}";
    }
}
