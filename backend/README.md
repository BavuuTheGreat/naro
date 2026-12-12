# Tulga (backend)

Spring Boot 4.2.0, Java 21, Gradle wrapper. Postgres 16 for audit, cases and objects.

## Tests
```
cd backend && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew test
```
Tests start Postgres with Testcontainers, so Docker must be reachable. On Colima, export first:
```
export DOCKER_HOST=unix://$HOME/.colima/default/docker.sock
export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock
export TESTCONTAINERS_RYUK_DISABLED=true   # only if Ryuk fails to start
```

## Run locally
`SPRING_PROFILES_ACTIVE=dev NARO_FIELD_KEY=<base64 32 bytes> NARO_ALIAS_KEY=<random secret> ./gradlew bootRun` against the local Postgres
(127.0.0.1:5433). Profile `dev` loads fake users/cases (`db/dev`) and enables the `X-Naro-User` header identity.
Migrations create role `naro_app` with no password: set it once with `ALTER ROLE naro_app PASSWORD '...'`.
Outside profile `dev` every request is 401.
