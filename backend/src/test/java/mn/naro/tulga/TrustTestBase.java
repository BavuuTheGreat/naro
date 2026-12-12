package mn.naro.tulga;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** One shared Postgres 16 for all Spring tests; Flyway runs as the container superuser, the app as naro_app. */
@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class TrustTestBase {
    protected static final String TEST_KEY_B64 = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=";
    protected static final PostgreSQLContainer PG =
            new PostgreSQLContainer("postgres:16").withInitScript("test-init.sql");

    static { PG.start(); }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", () -> "naro_app");
        r.add("spring.datasource.password", () -> "naro_app_test");
        r.add("spring.flyway.url", PG::getJdbcUrl);
        r.add("spring.flyway.user", PG::getUsername);
        r.add("spring.flyway.password", PG::getPassword);
        r.add("spring.flyway.locations", () -> "classpath:db/migration,classpath:db/dev");
        r.add("naro.dev-identity", () -> "true"); // shortcut: header identity, tests only
        r.add("naro.field-key", () -> TEST_KEY_B64);
        r.add("naro.alias-key", () -> "test-alias-key-0123456789");
        r.add("naro.ontology-dir", () -> "../ontology");
    }

    protected static JdbcClient owner() {
        return JdbcClient.create(new DriverManagerDataSource(PG.getJdbcUrl(), PG.getUsername(), PG.getPassword()));
    }

    protected static JdbcClient app() {
        return JdbcClient.create(new DriverManagerDataSource(PG.getJdbcUrl(), "naro_app", "naro_app_test"));
    }
}
