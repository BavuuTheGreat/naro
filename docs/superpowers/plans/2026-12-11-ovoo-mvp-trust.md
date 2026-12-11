# Ovoo MVP with Trust Architecture — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ovoo — open-pit mine safety on mock data — running end to end on the Tulga core, with all seven trust features enforced by code and proven by tests.

**Architecture:** Python/PySpark (`data/`) generates mock mine data, writes Iceberg datasets tagged with allowed purposes, scores risks for equipment/zones/shifts, and syncs objects (personal fields AES-GCM encrypted) into Postgres. Java (`backend/`, the Tulga service) puts one `PolicyGate` in front of every query, action, AI call and portal read; the audit hash chain is a single Postgres function used by Java and the Python tools. TypeScript (`sdk/` existing, `frontend/`) renders the Ovoo dashboard and the worker "My data access history" portal.

**Tech Stack:** Java 21 (`JAVA_HOME=/opt/homebrew/opt/openjdk@21`), current Spring Boot 4.x GA, Gradle Kotlin DSL, Flyway, Testcontainers; Postgres 16 with `pgcrypto`; Python 3.12, PySpark 4.0.x, Apache Iceberg Spark runtime for Spark 4.0/Scala 2.13 (pin latest 1.x in Task 1), `cryptography`, `psycopg` 3, PyYAML, pytest; MinIO + `apache/iceberg-rest-fixture`; Docker via Colima; TypeScript 5, vitest, Next.js (existing `frontend/`).

**Spec:** `ARCHITECTURE.md` (approved 2026-12-11), with `PRINCIPLES.md`, `THREAT_MODEL.md`, `docs/products/ovoo.md`. Read ARCHITECTURE.md §4–§7 before any task.

## Global Constraints

- Every API request carries `X-Naro-Purpose`; sensitive purposes also need `X-Naro-Case` naming an open, approved, unexpired case for that purpose. Missing or invalid → `403 {"error":"PURPOSE_NOT_ALLOWED"}` / `403 {"error":"CASE_REQUIRED"}`.
- Purpose catalog (`ontology/purposes.yaml`, exact ids): `mine_safety` (sensitive: false), `operations` (false), `environmental_compliance` (false), `incident_investigation` (true).
- Roles (exact ids): `safety_officer` (purposes mine_safety, incident_investigation; decides recommendations), `supervisor` (mine_safety, operations), `ops_manager` (operations, environmental_compliance), `case_approver` (approves cases; no data purposes), `reviewer` (approves broad queries; reads flagged audit; no data purposes), `worker` (portal only, bound to `worker_id`), `admin` (users and config; no data purposes).
- Risk is scored for equipment, zones and shifts only — never per worker. No object type `SafetyRisk.scopeType` value may be `Worker`.
- Personal fields: `Worker.fullName`, `Worker.registerNumber`, `Worker.phone` (revealPurposes `[incident_investigation]`); `ShiftAssignment.hoursWorked` (revealPurposes `[mine_safety]`); `NearMiss.reporterWorkerId`, `Incident.workers` (revealPurposes `[incident_investigation]`). Masks: name → `Worker #` + first 4 hex chars (uppercase) of `HMAC-SHA256(alias_key, workerId)`; phone → `•••• ••` + last 2 digits; register number → `••••••••` + last 2 chars.
- Any response containing unmasked personal fields of a Worker counts one "person lookup" per distinct worker against a limit of **30 per user per case per rolling hour** → `429 {"error":"RATE_LIMITED"}`.
- Broad query = a filter over `Worker` (or over a personal field of another type) without a primary-key `eq`/`in` filter. Needs an `APPROVED` BroadQueryRequest whose `queryHash` equals SHA-256 of the canonical object-set JSON, approved by a `reviewer` who is not the requester → else `403 {"error":"BROAD_QUERY_NOT_APPROVED"}`. Runs are audited with `flagged = true`.
- Audit: append-only, `hash = SHA-256(prev_hash || canonical_entry)`, appends serialised by `pg_advisory_xact_lock(4242)`, app DB role has only INSERT/SELECT on audit tables, trigger rejects UPDATE/DELETE. Denied requests are audited too (`action = 'access.denied'`).
- Subjects in audit are pseudonyms: `HMAC-SHA256(subject_key[workerId], "subject")` hex; deleting a worker's `subject_key` makes their entries unlinkable while the chain still verifies.
- Personal fields at rest: AES-256-GCM, key from env `NARO_FIELD_KEY` (base64, 32 bytes), stored as `enc:v1:` + base64(nonce[12] ‖ ciphertext ‖ tag[16]), AAD = `<ObjectType>:<property>`.
- AI: never calls a cloud service. Default `naro.ai.provider=template`; optional `ollama` at `http://ollama:11434` on the internal network. Recommendations are `PENDING` with no side effects until a `safety_officer` decides with a reason ≥ 10 chars.
- No egress: data services sit on a Compose network with `internal: true`. No telemetry. Secrets only in env / git-ignored `.env`.
- Mock data size: 2 open-pit sites, 60 equipment units, 14 days of sensor readings at 15-minute intervals, 2 shifts per day per site, 240 workers across contractors, ~40 incidents/near-misses (≥ 6 confidential near-misses), ground events, consent records for 42 of 180 haul/equipment operators.
- Errors: `401 UNAUTHENTICATED`, `400 UNKNOWN_PROPERTY` (identical for masked and nonexistent properties), `404 NOT_FOUND` (identical for hidden and nonexistent types/objects).
- Ports: Postgres 5433, MinIO 9000/9001, Iceberg REST 8181, API 8080, frontend 5190 (5173 and 5180 belong to other apps — never stop them).
- Commits: Conventional Commits, no AI attribution lines. Branch `ovoo-mvp` (cut from `phase1-slice`).

## Review Focus

1. A purpose header with odd casing/whitespace (`" Mine_Safety "`) or an unknown purpose must give `403 PURPOSE_NOT_ALLOWED`, never 500 or a silent default — test in Task 7.
2. A case that expires or is closed between two requests must block the second request with `403 CASE_REQUIRED` — test in Task 7.
3. A user who is both a `supervisor` and a `worker` sees only their own entries in the portal; the supervisor role must not widen it — test in Task 10.
4. The rate limit is a rolling hour: 30 lookups at 10:59 then 1 at 11:01 is still blocked; at 12:00 it frees — test in Task 8 (inject a clock).
5. An explanation with zero citations or duplicate/unknown citations is rejected as ungrounded — test in Task 11.

---

## File Structure

```
deploy/docker-compose.yml  deploy/smoke.sh  Makefile  .env.example
ontology/purposes.yaml  ontology/ovoo.yaml  ontology/testvectors/field-crypto.json
data/naro_data/samples/ovoo.py              # mock generator + EXPECTED_RISKS
data/naro_data/{catalog.py,rid.py,lineage.py,tags.py,fieldcrypto.py,ontology.py}
data/naro_data/transforms/{api.py,runner.py}
data/naro_data/pipelines/ovoo/{ingest.py,clean.py,risks.py,sync.py,run_all.py}
backend/                                    # Tulga service, package mn.naro.tulga
  src/main/java/mn/naro/tulga/{TulgaApplication.java, ontology/, policy/, audit/, objects/, cases/, ai/, portal/, crypto/}
  src/main/resources/db/migration/V1__objects.sql V2__trust.sql   db/dev/V1000__dev_users.sql
tools/naro_tools/{verify_audit.py, export.py, erase.py}  tools/pyproject.toml
sdk/                                        # existing; regenerated types only
frontend/src/app/app/mining/**              # becomes the Ovoo dashboard
frontend/src/app/me/**                      # worker portal
frontend/src/data/ovoo-demo.json            # demo snapshot for API-less mode
.github/workflows/ci.yml  e2e/{run.sh,check_trust.py}
```

---

### Task 1: Local stack with a no-egress network

**Files:** Create `deploy/docker-compose.yml`, `deploy/smoke.sh`, `Makefile`, `.env.example`; modify `.gitignore` (add `.env`).

**Interfaces:**
- Produces: `make up | down | smoke`. Services `postgres` (16, host 5433, db/user/password `naro`), `minio` (9000/9001, bucket `warehouse`, `naro`/`naro-secret`), `minio-init`, `iceberg-rest` (8181). Networks: `data` (`internal: true`: postgres, minio, iceberg-rest), `edge` (ports published to localhost only, `127.0.0.1:` binds). `.env.example` lists `NARO_FIELD_KEY=`, `NARO_ALIAS_KEY=` (no values).
- Pins: write the exact Iceberg runtime version chosen into `data/pyproject.toml` comment for Task 3.

- [ ] **Step 1:** Write `deploy/smoke.sh`: exit 0 only if `pg_isready -h 127.0.0.1 -p 5433`, `curl -sf 127.0.0.1:9000/minio/health/live`, `curl -sf 127.0.0.1:8181/v1/config` pass, AND `docker compose exec -T postgres sh -c 'wget -q -T 3 -O- https://example.com'` FAILS (no egress).
- [ ] **Step 2:** `bash deploy/smoke.sh` with nothing running. Expected: non-zero.
- [ ] **Step 3:** Write compose + Makefile.
- [ ] **Step 4:** `make up && make smoke`. Expected: exit 0.
- [ ] **Step 5:** Commit `chore: local stack with internal no-egress data network`.

### Task 2: Ontology and purpose catalog

**Files:** Create `ontology/purposes.yaml`, `ontology/ovoo.yaml`, `data/naro_data/ontology.py`; test `data/tests/test_ontology.py`.

**Interfaces:**
- Produces `ontology/ovoo.yaml` with the object types, keys and links of ARCHITECTURE.md §4 (Site, Zone, Equipment, SensorReading, Shift, Contractor, Worker, ShiftAssignment, Incident, GroundEvent, NearMiss, ConsentRecord, SafetyRisk, Recommendation). Each object type: `apiName`, `displayName {en, mn}`, `primaryKey`, `backingDataset`, `allowedPurposes`, `properties` (`column`, `type` in `string|integer|long|double|boolean|timestamp|date|string[]`, `nullable`, `personal: bool`, `revealPurposes`). Plus `linkTypes` and `actionTypes`. Action types: none in the YAML for MVP (decisions/cases are dedicated endpoints).
- `allowedPurposes`: operational types (Site, Zone, Equipment, SensorReading, Shift, GroundEvent, SafetyRisk, Recommendation) → `[mine_safety, operations, environmental_compliance]`; Incident, NearMiss, ShiftAssignment, Contractor → `[mine_safety, operations, incident_investigation]`; Worker, ConsentRecord → `[incident_investigation]`.
- Personal fields and reveal purposes exactly as Global Constraints.
- `load_ontology(path: Path) -> Ontology`; `load_purposes(path: Path) -> dict[str, Purpose]` (`Purpose(id: str, sensitive: bool, label_en: str, label_mn: str)`).
- [ ] **Step 1: Failing tests:** `test_all_types_present` (14 types), `test_no_risk_scope_worker` (`SafetyRisk.scopeType` enum is exactly `[Equipment, Zone, Shift]`), `test_personal_fields_exact` (the set of `(type, property)` with `personal: true` equals the Global Constraints list), `test_every_allowed_purpose_in_catalog`, `test_reveal_purposes_subset_of_allowed`.
- [ ] **Step 2:** `cd data && .venv/bin/pytest tests/test_ontology.py -v` → FAIL.
- [ ] **Step 3:** Write YAML + loader (dataclasses).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: Ovoo ontology and purpose catalog`.

### Task 3: Mock mine data generator

**Files:** Create `data/naro_data/samples/ovoo.py`; test `data/tests/test_ovoo_samples.py`. Add deps `pyspark`, `cryptography`, `psycopg[binary]`, `pyyaml` to `data/pyproject.toml` (pinned).

**Interfaces:**
- `generate(out_dir: Path, seed: int = 11) -> dict[str, Path]` writes UTF-8 CSVs, one per object type's `backingDataset` (`sites.csv`, `zones.csv`, `equipment.csv`, `sensor_readings.csv`, `shifts.csv`, `contractors.csv`, `workers.csv`, `shift_assignments.csv`, `incidents.csv`, `ground_events.csv`, `near_misses.csv`, `consent_records.csv`), columns = the ontology's `column` names. Fictional Mongolian names (Cyrillic) and fake register numbers (`ЖИ` + 8 digits) and phones (8 digits). Sites: "Хар Тал open pit (coal)", "Улаан Даваа open pit (copper)" — fictional.
- `EXPECTED_RISKS: frozenset[tuple[str, str, str]]` of `(scopeType, scopeId, rule)`, injected exactly:
  - `("Zone", "Z-H3", "OVERSPEED_CLUSTER")`: haul-road zone H-3, ≥ 4 overspeed readings (> 40 km/h, limit 40) in 7 days plus 2 near-misses there.
  - `("Shift", <night shift B id on day 13>, "LONG_DUTY")`: 4 haul trucks with assignment `hoursWorked >= 11`.
  - `("Zone", "Z-CRUSH", "DUST_EXCEEDANCE")`: PM10 > 150 µg/m³ for 12 consecutive readings (3 h).
  - `("Zone", "Z-EWALL", "GROUND_EVENT_WITH_CREW")`: a GroundEvent there during a shift with ≥ 1 assignment in that zone.
  - `("Equipment", "HT-12", "OVERHEAT_REPEAT")`: engine temp > 105 °C on 3 separate days.
- `demo_snapshot(out: Path) -> None`: writes `frontend/src/data/ovoo-demo.json` (sites, zones, equipment status, last 50 incidents/near-misses with personal fields already masked, the 5 risks) for the website's API-less mode.
- [ ] **Step 1: Failing tests:** counts (2 sites, 60 equipment, 240 workers, 180 operators with 42 consents, readings = 60 × 14 × 96 for equipment metrics ± zone sensors), determinism (all files byte-identical across two runs), Cyrillic present, ≥ 6 near-misses with empty `reporter_worker_id`, `demo_snapshot` JSON contains no register number pattern `[А-ЯӨҮ]{2}\d{8}` and no 8-digit phone.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (stdlib `random.Random(seed)`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(data): Ovoo mock mine data and demo snapshot`.

### Task 4: Transform runner with purpose tags, lineage and field crypto

**Files:** Create `data/naro_data/{catalog.py, rid.py, lineage.py, tags.py, fieldcrypto.py}`, `data/naro_data/transforms/{api.py, runner.py}`, `ontology/testvectors/field-crypto.json`; tests `data/tests/{conftest.py, test_runner.py, test_fieldcrypto.py}`.

**Interfaces:**
- `spark_session(mode: Literal["local","rest"], warehouse: str) -> SparkSession` (catalog `naro`; local = Hadoop catalog for tests).
- `Input(path)`, `Output(path)`, `@transform_df(output, **inputs)` → `TransformSpec`; `run(spec, spark, lineage) -> RunResult(run_rid, output_table, snapshot_id)`. Dataset path `"clean.workers"` ↔ `naro.clean.workers`.
- `tags.py`: `write_tags(spark, table, allowed_purposes: list[str], personal_columns: list[str]) -> None` storing table properties `naro.allowed-purposes` (comma list) and `naro.personal-columns`; `read_tags(spark, table) -> Tags`. Runner propagates: output `allowed-purposes` = intersection of inputs'; output personal columns = output columns that are personal in any input (name-based; shortcut: rename-unaware, upgrade when transforms rename personal columns).
- `LineageStore` protocol (`record(run_rid, transform, inputs, outputs)`), `InMemoryLineageStore`, `PostgresLineageStore(dsn)` (table from Task 6 V1).
- `fieldcrypto.py`: `encrypt(key: bytes, object_type: str, prop: str, plaintext: str) -> str`, `decrypt(key, object_type, prop, token) -> str` per Global Constraints format. `field-crypto.json`: 3 vectors `{key_b64, object_type, prop, plaintext, nonce_b64, token}` generated with fixed nonces (test-only helper `encrypt_with_nonce`).
- [ ] **Step 1: Failing tests:** `test_run_snapshot_and_lineage`, `test_purpose_intersection` (inputs `[a,b]` and `[b,c]` → `[b]`), `test_personal_column_dropped_drops_tag`, `test_cyrillic_roundtrip`, `test_crypto_vectors` (each vector decrypts; `encrypt_with_nonce` reproduces token), `test_crypto_aad_binding` (decrypt with wrong prop raises).
- [ ] **Step 2:** `pytest tests/test_runner.py tests/test_fieldcrypto.py -v` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(data): transform runner with purpose tags, lineage, field encryption`.

### Task 5: Ovoo pipelines and risk scoring

**Files:** Create `data/naro_data/pipelines/ovoo/{ingest.py, clean.py, risks.py}`; test `data/tests/test_ovoo_pipeline.py`.

**Interfaces:**
- `ingest_all(spark, samples_dir: Path, ontology: Ontology) -> None` → `naro.raw.<name>` with tags from the ontology (allowed purposes of the object type, personal columns).
- `clean.py`: one `@transform_df` per raw table → `naro.clean.<name>`, typed columns.
- `risks.py`: `score_risks(spark, as_of: datetime) -> DataFrame` and transform `risks` → `naro.clean.safety_risks` with columns `risk_id` (= `f"{rule}:{scope_type}:{scope_id}"`), `scope_type`, `scope_id`, `rule`, `score` (0–100), `factors` (array<string>), `source_records` (array<string> of `"<Type>:<pk>"`), `computed_at`. Rules exactly the five in Task 3. Inputs never include personal columns (assert in code: selected columns ∩ personal == ∅).
- [ ] **Step 1: Failing tests:** `test_detects_exactly_expected` (`{(scope_type, scope_id, rule)} == EXPECTED_RISKS`), `test_no_worker_scope`, `test_every_risk_has_sources` (≥ 1, all resolvable to clean rows), `test_risks_dataset_has_no_personal_columns` (tags), `test_ids_stable_across_runs`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement with DataFrame API. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(data): Ovoo ingest, clean and place-based risk scoring`.

### Task 6: Object sync and database objects schema

**Files:** Create `backend/src/main/resources/db/migration/V1__objects.sql`, `data/naro_data/pipelines/ovoo/{sync.py, run_all.py}`; test `data/tests/test_sync.py` (needs `make up`; skip with message if `NARO_PG_DSN` unset; fixture applies V1 with psql).

**Interfaces:**
- V1: `objects(object_type text, pk text, properties jsonb, source_snapshot bigint, synced_at timestamptz, primary key(object_type, pk))` + GIN index; `lineage_runs(run_rid text primary key, transform text, inputs jsonb, outputs jsonb, at timestamptz)`.
- `sync_objects(spark, ontology, dsn, field_key: bytes) -> SyncStats(upserted, deleted)`: upsert by pk, delete vanished, property keys = ontology property apiNames, personal properties encrypted with `fieldcrypto.encrypt`. Never writes edit-only or decision fields.
- `run_all.py` CLI: `--samples DIR --catalog rest|local --pg DSN --as-of ISO` → generate (if empty), ingest, clean, risks, sync. Reads `NARO_FIELD_KEY` from env; refuses to run if unset.
- [ ] **Step 1: Failing tests:** `test_sync_idempotent` (second run same counts), `test_personal_encrypted_at_rest` (raw `properties->>'fullName'` starts with `enc:v1:`; non-personal plain), `test_sync_deletes_vanished`, `test_run_all_refuses_without_key`.
- [ ] **Step 2–4:** FAIL → implement (batch 1,000 rows, `psycopg executemany`) → PASS.
- [ ] **Step 5:** Commit `feat: object sync with encrypted personal fields`.

### Task 7: Tulga service skeleton, audit chain, policy gate

**Files:** Create `backend/{settings.gradle.kts, build.gradle.kts}`, `TulgaApplication.java`, `ontology/{OntologyDefinition.java, OntologyLoader.java, PurposeCatalog.java}`, `audit/{AuditEntry.java, AuditLog.java}`, `policy/{RequestContext.java, PolicyGate.java, PolicyException.java}`, `crypto/FieldCrypto.java`, `V2__trust.sql`, `db/dev/V1000__dev_users.sql`; tests `AuditLogTest`, `PolicyGateTest`, `FieldCryptoTest`.

**Interfaces:**
- V2 tables: `users(user_id, display_name, roles text[], worker_id text null)`, `cases(case_id, purpose, title, requested_by, approved_by null, status OPEN|APPROVED|CLOSED, expires_at)`, `broad_query_requests(request_id, query_hash, object_set jsonb, requested_by, approved_by null, status)`, `erasure_requests(request_id, worker_id, requested_by, approved_by null, status, legal_hold bool)`, `audit_log(seq bigserial, at, user_id, action, purpose, case_id, object_type, result_count int, query_hash, flagged bool, detail jsonb, prev_hash bytea, hash bytea)`, `audit_subjects(seq bigint, subject text)`, `subject_keys(worker_id primary key, key bytea)`, `recommendations(rec_id, risk_id, text, cited jsonb, confidence, status PENDING|APPROVED|REJECTED, decided_by, decision_reason, created_at, decided_at)`, `lookup_events(user_id, case_id, worker_id, at)`. Role `naro_app` gets INSERT/SELECT only on `audit_log`, `audit_subjects`; trigger `audit_immutable` rejects UPDATE/DELETE. SQL function `naro_audit_append(p_user, p_action, p_purpose, p_case, p_object_type, p_result_count, p_query_hash, p_flagged, p_detail jsonb, p_subjects text[]) returns bigint`: takes `pg_advisory_xact_lock(4242)`, canonical entry = `concat_ws('|', seq, at::text, user, action, coalesce(purpose,''), coalesce(case,''), coalesce(object_type,''), result_count, coalesce(query_hash,''), flagged, coalesce(detail::text,''))`, `hash = digest(prev_hash || canonical, 'sha256')`, inserts subjects.
- `AuditLog.append(AuditEntry e, List<String> subjectWorkerIds) -> long` (computes pseudonyms via `subject_keys`, creating keys on first sight) ; `AuditLog.verify() -> OptionalLong` (first bad seq).
- `RequestContext(String userId, Set<String> roles, Optional<String> workerId, String purpose, Optional<String> caseId)`.
- `PolicyGate.authorize(HttpServletRequest) -> RequestContext` (dev identity `X-Naro-User` under profile `dev`; shortcut: header identity, replace with OIDC before any non-local deployment); normalises purpose with `trim().toLowerCase()`; checks catalog, role grants, case status/purpose/expiry. On failure throws `PolicyException(status, code)` and audits `access.denied`.
- `PolicyGate.checkType(RequestContext, ObjectType) -> void` (404 NOT_FOUND when purpose not in `allowedPurposes`); `PolicyGate.visibleProperty(RequestContext, ObjectType, String prop) -> Visibility {PLAIN, MASKED}`.
- `FieldCrypto.decrypt(String objectType, String prop, String token) -> String` (key from `NARO_FIELD_KEY`).
- Dev users (V1000): `so.bat` safety_officer, `sup.tuya` supervisor, `ops.ganaa` ops_manager, `ca.oyun` case_approver, `rev.bold` reviewer, `adm.naro` admin, `w.0001`…`w.0003` worker bound to `W-0001`…`W-0003`, `sup.w2` supervisor+worker bound to `W-0002`. One approved case `CASE-0001` (incident_investigation, approved by `ca.oyun`, expires 2099), one closed `CASE-0002`, one expired `CASE-0003`.
- [ ] **Step 1: Failing tests:** `audit_chain_verifies`, `audit_update_rejected_for_app_and_owner` (test 4), `audit_tamper_detected` (disable trigger as superuser, edit row → `verify()` returns that seq; test 5), `audit_parallel_20_appends_verify` (test 6), `no_purpose_403` (test 1), `unknown_or_spaced_purpose` (`" Mine_Safety "` accepted, `"spying"` → 403 PURPOSE_NOT_ALLOWED — Review Focus 1), `purpose_not_granted_403`, `sensitive_without_case_403`, `closed_case_403`, `expired_case_403` (test 3, Review Focus 2), `denials_are_audited`, `crypto_vectors_decrypt` (reads `ontology/testvectors/field-crypto.json`).
- [ ] **Step 2:** `cd backend && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew test` → FAIL.
- [ ] **Step 3:** Implement (Spring Web MVC, `JdbcClient`, Jackson YAML; Testcontainers `postgres:16`).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(backend): Tulga skeleton, hash-chained audit, policy gate`.

### Task 8: Object queries with masking, rate limit and two-person rule

**Files:** Create `objects/{ObjectSetJson.java, WhereJson.java, ObjectSetCompiler.java, ObjectsController.java, PageToken.java, Masker.java}`, `policy/{RateLimiter.java, BroadQueryGuard.java}`; tests `ObjectsControllerTest`, `RateLimiterTest`, `BroadQueryGuardTest`.

**Interfaces:**
- Wire contract = the existing SDK's (`sdk/src/objectSet.ts`, `sdk/src/client.ts`): `POST /v1/ontologies/ovoo/objectSets/loadObjects` `{objectSet, select?, orderBy?, pageSize?, pageToken?}` → `{data:[{"$apiName","$primaryKey",...}], nextPageToken}`; `POST .../objectSets/aggregate` (count + groupBy); `GET .../objects/{type}/{pk}`, `GET .../objects/{type}/{pk}/links/{link}`. ObjectSet JSON `base|filter|searchAround|union|intersect|subtract`; where ops `eq ne gt gte lt lte in isNull contains startsWith and or not`. pageSize default 50, max 500.
- Personal fields: decrypted with `FieldCrypto` only when `Visibility.PLAIN`; otherwise `Masker.mask(objectType, prop, workerId, plaintextOrNull) -> String` per Global Constraints (alias key from env `NARO_ALIAS_KEY`).
- `RateLimiter.tryConsume(String userId, String caseId, Set<String> workerIds, Instant now) -> boolean` (rolling 60 min over `lookup_events`, limit 30; `Clock` injectable).
- `BroadQueryGuard.check(RequestContext, ObjectSetJson) -> Optional<BroadQueryApproval>`: if broad → requires approved request with equal `queryHash` (`sha256Hex(canonicalJson(objectSet))`, canonical = keys sorted, no whitespace) else `PolicyException(403, BROAD_QUERY_NOT_APPROVED)`.
- Every successful read → `AuditLog.append(action "objects.read"|"objects.search"|"objects.aggregate", resultCount, queryHash, flagged, subjects = worker ids present in the response whether masked or plain)`.
- [ ] **Step 1: Failing tests:**
  - `operations_purpose_sees_assignment_hours_masked` and `mine_safety_sees_hours_plain` (test 2 family).
  - `worker_type_without_case_404_like_missing` (purpose `operations` → Worker 404 identical to `NoSuchType`).
  - `case_reveals_worker_name` (`incident_investigation` + `CASE-0001` → `fullName` plain Cyrillic, byte-equal to generator).
  - `filter_on_masked_field_400_same_as_unknown` (test 13).
  - `rate_limit_31st_lookup_429` (test 8) and `rate_limit_rolling_hour` (Review Focus 4: 30 at 10:59, +1 at 11:01 → 429; at 12:00 OK).
  - `broad_query_without_approval_403`, `self_approved_broad_query_403`, `reviewer_approved_runs_flagged` (test 9).
  - `reads_write_subjects_pseudonymised` (audit_subjects contains HMAC, never raw `W-…`).
  - `sql_injection_value_literal`, `paging_no_overlap`, `pageSize_clamped_500`.
- [ ] **Step 2–4:** FAIL → implement (parameterised SQL only) → PASS.
- [ ] **Step 5:** Commit `feat(backend): purpose-masked object queries, rate limit, two-person rule`.

### Task 9: Cases and broad-query approval endpoints

**Files:** Create `cases/{CasesController.java, CaseService.java, BroadQueryController.java}`; test `CasesControllerTest`.

**Interfaces:**
- `POST /v1/cases {purpose, title}` (any data role) → `{caseId, status:"OPEN"}`; `POST /v1/cases/{id}/approve` (role `case_approver`, not the requester) → APPROVED with `expires_at = now + 30 days`; `POST /v1/cases/{id}/close` (requester or approver).
- `POST /v1/broad-queries {objectSet, reason}` → `{requestId, queryHash, status:"PENDING"}`; `POST /v1/broad-queries/{id}/approve` (role `reviewer`, ≠ requester); `GET /v1/broad-queries?status=PENDING` (reviewer).
- All audited (`case.open|case.approve|case.close|broadquery.request|broadquery.approve`, broad-query actions `flagged=true`).
- [ ] **Step 1: Failing tests:** `approve_by_requester_403`, `approve_by_non_approver_403`, `approved_case_unlocks_reveal` (end to end with Task 8 endpoint), `closed_case_blocks_next_request`, `broad_query_hash_binds_exact_query` (approval for query A does not unlock query B), all actions audited.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(backend): case and broad-query approvals`.

### Task 10: My data access history

**Files:** Create `portal/PortalController.java`; test `PortalControllerTest`.

**Interfaces:**
- `GET /v1/me/access-history?pageSize&pageToken` — role `worker` only, purpose header not required for this endpoint (the subject reading their own record history is always allowed; audited as `me.history`, excluded from the results it returns). Response `{data:[{at, accessorName, accessorRoles, action, purpose, caseId, objectType}], nextPageToken}` for entries whose `audit_subjects.subject` = the caller's pseudonym.
- [ ] **Step 1: Failing tests:** `worker_sees_case_lookup_of_self` (after `so.bat` reveals W-0001 under CASE-0001, `w.0001` sees an entry with accessor "so.bat"'s display name, purpose `incident_investigation`, caseId `CASE-0001`; test 7), `worker_cannot_see_other_worker`, `supervisor_worker_sees_only_own` (`sup.w2` → only W-0002 entries; Review Focus 3), `non_worker_403`, `own_history_views_not_listed`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(backend): data-subject access history`.

### Task 11: Explain-this-risk with human decision

**Files:** Create `ai/{RiskExplainer.java, TemplateExplainer.java, OllamaExplainer.java, ExplanationValidator.java, RecommendationsController.java}`; test `RecommendationsTest`.

**Interfaces:**
- `RiskExplainer.explain(RiskContext ctx) -> Explanation(String text, List<String> citedRecordIds, Confidence confidence)`; `RiskContext(SafetyRisk risk, List<SourceRecord> sources)` — sources loaded through the gate with the caller's purpose (no personal fields: risks never use them).
- `Confidence`: HIGH if ≥ 3 sources and newest ≤ 24 h before `risk.computed_at`; MEDIUM if ≥ 1 source ≤ 72 h; else LOW. Computed by `ExplanationValidator`, not by the model.
- `ExplanationValidator.validate(Explanation, RiskContext) -> Explanation` throws `UngroundedException` when citations are empty, contain duplicates, or any id ∉ ctx source ids (→ `422 {"error":"EXPLANATION_UNGROUNDED"}`, audited).
- `TemplateExplainer`: bilingual text from rule + factors, cites all sources. `OllamaExplainer`: POST `{naro.ai.ollama.url}/api/generate`, parses `CITED: id1,id2` line; only when `naro.ai.provider=ollama` (not used in tests).
- `POST /v1/ontologies/ovoo/risks/{riskId}/explain` (roles safety_officer, supervisor) → stored Recommendation `PENDING`, audited `ai.recommend`. `POST /v1/recommendations/{id}/decision {decision: APPROVED|REJECTED, reason}` (safety_officer; reason ≥ 10 chars) → audited `ai.decision`. `GET /v1/recommendations?status=`.
- [ ] **Step 1: Failing tests:** `explanation_cites_sources_and_confidence` (test 10), `unknown_citation_rejected`, `empty_or_duplicate_citations_rejected` (Review Focus 5), `recommendation_has_no_side_effects` (objects table unchanged, risk unchanged; test 11), `decision_requires_reason_and_role`, `decision_audited_with_name`, `no_outbound_http_in_template_mode` (explainer bean is Template; no `RestClient` call).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(backend): grounded risk explanations with human decisions`.

### Task 12: Audit verifier, export and erasure tools

**Files:** Create `tools/pyproject.toml`, `tools/naro_tools/{verify_audit.py, export.py, erase.py}`; tests `tools/tests/{test_verify.py, test_export.py, test_erase.py}` (need `make up`; apply V1+V2 via fixture).

**Interfaces:**
- `naro-verify-audit --pg DSN` → recomputes the chain in Python (independent of `naro_audit_append`); prints `OK <n entries> head=<hex>` or `BROKEN at seq <n>`; exit 0/1. `--anchor FILE` writes `{seq, hash, at}` (daily anchor).
- `naro-export --pg DSN --warehouse ... --out DIR`: `objects/<Type>.jsonl` (as stored; personal fields stay encrypted, `KEY_NOTICE.md` explains the customer holds `NARO_FIELD_KEY`), `datasets/<table>/` Parquet via Spark, `audit/audit_log.jsonl` + `audit/head.json`. Appends audit entry `export` via `naro_audit_append` with result count = objects exported.
- `naro-erase worker --request-id R --pg DSN --warehouse ...`: runs only if `erasure_requests` R is APPROVED (approver ≠ requester, approver role `case_approver`) and `legal_hold = false`; deletes Worker, ConsentRecord, ShiftAssignment rows for the worker from `objects` and Iceberg (`DELETE FROM` via Spark), nulls `NearMiss.reporterWorkerId` / removes from `Incident.workers`, deletes `subject_keys` row, audits `erasure` (flagged).
- [ ] **Step 1: Failing tests:** `verify_ok_and_broken` (test 5 via the CLI), `export_reimport_counts` (re-load JSONL counts == objects counts; test 12a), `erase_requires_approval`, `erase_blocked_by_legal_hold`, `erase_removes_records_chain_still_verifies` (test 12b), `erased_pseudonym_unlinkable` (portal query for erased worker finds nothing; old `audit_subjects` rows remain), `export_and_erase_audited`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(tools): audit verifier, export and worker erasure`.

### Task 13: SDK regeneration and Ovoo dashboard

**Files:** Modify `sdk/src/client.ts` only if needed (purpose/case go through the existing identity-headers callback); regenerate `frontend/src/generated/ovoo/**` with `naro-gen --ontology ovoo`. Replace `frontend/src/app/app/mining/**` content with the Ovoo dashboard; create `frontend/src/components/ovoo/**`, `frontend/src/data/ovoo/{api.ts, demo.ts, adapters.ts, adapters.test.ts}`. Add `"@naro/sdk": "file:../sdk"` + `transpilePackages`.

**Interfaces:**
- `ovooSource(): "api" | "demo"` — `api` iff `NEXT_PUBLIC_NARO_API` set; demo reads `src/data/ovoo-demo.json` (Task 3) and is labelled "Demo data" in the UI.
- Purpose bar in the top bar: purpose select (catalog labels EN/MN), case-ID input shown when the purpose is sensitive; values flow into SDK identity headers (`X-Naro-User` from `NEXT_PUBLIC_NARO_USER`, default `so.bat`). 403/429 bodies render as clear inline messages ("This needs an approved case", "Lookup limit reached for this case").
- Views (Ovoo page layout from docs/products/ovoo.md): site overview map, equipment status table, incident & near-miss feed (contractor column; confidential rows show "Confidential report"), risk alerts list → Explain → recommendation panel (text, cited record chips linking to the records, confidence) with Approve/Reject + reason.
- [ ] **Step 1: Failing tests (vitest):** `adapters_map_risk_and_sources`, `masked_values_rendered_as_is` (adapter never tries to unmask), `error_codes_to_messages` (PURPOSE_NOT_ALLOWED, CASE_REQUIRED, RATE_LIMITED, BROAD_QUERY_NOT_APPROVED, EXPLANATION_UNGROUNDED).
- [ ] **Step 2–4:** FAIL → implement → PASS; `npm run lint && npm run build` pass.
- [ ] **Step 5:** Commit `feat(frontend): Ovoo dashboard on the Tulga API with demo fallback`.

### Task 14: Worker portal page

**Files:** Create `frontend/src/app/me/page.tsx`, `frontend/src/components/portal/**`; test `frontend/src/components/portal/history.test.ts`.

**Interfaces:**
- `/me`: sign-in stub for dev (pick `w.0001`…), then "My data access history" table: when, who (name + role), what, purpose, case. Empty state: "No one has accessed your records." EN/MN. Plain-language intro linking `/principles`. Demo mode shows 3 illustrative rows labelled as such.
- [ ] **Step 1: Failing test:** `formats_entries_and_empty_state`.
- [ ] **Step 2–4:** FAIL → implement → PASS; lint/build pass.
- [ ] **Step 5:** Commit `feat(frontend): worker data access history page`.

### Task 15: CI, no-telemetry and secret checks

**Files:** Create `.github/workflows/ci.yml`, `scripts/check-no-egress.sh`.

**Interfaces:**
- CI jobs: `data` (pytest, local catalog), `backend` (gradle test, Testcontainers), `tools` (pytest with service containers), `sdk` + `frontend` (vitest, lint, build), `secrets` (gitleaks action), `egress` (`scripts/check-no-egress.sh`: fails if `backend/src/main` contains `RestClient`/`WebClient`/`HttpClient` outside `ai/OllamaExplainer.java`, or `data/`/`tools/` import `requests`/`urllib.request`/`httpx` outside an allow-list file `scripts/egress-allowlist.txt`).
- [ ] **Step 1:** Add a deliberate `import requests` to a scratch file under `data/naro_data/`; `bash scripts/check-no-egress.sh` → FAIL. Remove it → PASS.
- [ ] **Step 2:** Commit `ci: tests, secret scan and no-egress check`.

### Task 16: End-to-end trust acceptance

**Files:** Create `e2e/run.sh`, `e2e/check_trust.py`; Makefile targets `pipeline`, `backend`, `e2e`, `dev`.

**Interfaces:**
- `make e2e`: `make up` → Flyway via app start (profile `dev`) → `python -m naro_data.pipelines.ovoo.run_all --catalog rest` → backend → `check_trust.py` → stop backend.
- `check_trust.py` runs ARCHITECTURE.md §7 tests 1–13 over HTTP/SQL/CLI against the running stack and prints one PASS/FAIL line per test number; exits non-zero on any FAIL. Also asserts the 5 `EXPECTED_RISKS` appear via the API.
- `make dev`: stack + pipeline + backend + `NEXT_PUBLIC_NARO_API=http://127.0.0.1:8080 npm run dev -- -p 5190` (if 5190 is busy, print the command instead of stopping the other server).
- [ ] **Step 1:** Write `check_trust.py`; `make e2e` → FAIL at the first unmet test.
- [ ] **Step 2:** Wire until `make e2e` exits 0. **Step 3:** Run twice in a row → both 0.
- [ ] **Step 4:** Commit `test: end-to-end trust acceptance` and update README with `make dev`.

---

## Deferred (by design)

Kubernetes/Helm; OIDC; key rotation/KMS; free-text PII redaction in narratives (THREAT_MODEL T5); streaming ingest; real connectors to a pilot mine; Nuur/Khiimori/Gol/Örtöö/Sakhius backends; daily anchor automation (the CLI `--anchor` exists; scheduling it is deployment work).
