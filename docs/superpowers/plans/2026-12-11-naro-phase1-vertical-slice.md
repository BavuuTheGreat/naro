# Naro Phase 1 — Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One thin path end to end: synthetic coal-export CSVs → PySpark transforms → Iceberg datasets with lineage and markings → mismatch detection → objects in Postgres → Java ontology API with permissions and a hash-chained audit log → generated TypeScript SDK → the existing `/app/mining` dashboard showing real mismatches and applying actions.

**Architecture:** Python (`data/`) owns ingest, transforms, lineage, mismatch rules and the object sync into Postgres. Java (`backend/`) owns ontology metadata (loaded from `ontology/coal.yaml`), the object-set query API, actions, access checks and the audit log, all over Postgres. TypeScript (`sdk/`) generates metadata-only types from `fullMetadata` plus a small runtime client; `frontend/` consumes it behind an env flag, keeping its mock data as fallback.

**Tech Stack:** Java 21, current Spring Boot 4.x GA, Gradle (Kotlin DSL), Flyway, Testcontainers, Postgres 16; Python 3.12, PySpark 4.0.x, Apache Iceberg Spark runtime for Spark 4.0 / Scala 2.13 (latest 1.x; verify on Maven Central in Task 1 and pin), psycopg 3, PyYAML, pytest; MinIO + `apache/iceberg-rest-fixture` for the local REST catalog; TypeScript 5, vitest; existing Next.js app in `frontend/`.

**Spec:** `docs/superpowers/specs/2026-12-11-coal-custody-platform-design.md` (approved 2026-12-11). Read §5, §7, §8a, §8b before any task.

## Global Constraints

- Languages fixed: Java backend; TypeScript + React frontend; Python/PySpark/SQL for data. No other server languages.
- Data stays in open formats: datasets are Iceberg (Parquet) tables. No proprietary storage.
- Every dataset and transaction has a RID: `ri.<service>.<instance>.<type>.<uuid>`; `<instance>` = deployment name, default `local`.
- Mongolian Cyrillic must survive every hop byte-for-byte (UTF-8 everywhere; never re-encode).
- Every API read of objects and every action writes one audit record per request (object ids listed), append-only, hash-chained; retention default 5 years (config only, no purge job in this plan).
- Actions require a stated purpose; reads do not (§8a).
- Markings sit on datasets and on individual properties; a user must hold every marking to see a dataset/property. Mismatch is computed from unmarked columns only (§8a).
- Weight-drift tolerance default 2%, configurable (§5.5). One Shipment = one truck trip; one ExchangeLot → many Shipments; rail out of scope (§8a).
- Single-tenant: no tenant columns (§8b).
- Never log values of properties marked `PII` (safe-logging rule, §5.3).
- Dependencies: Apache-2.0/MIT/BSD only.
- Commit after every task; messages in Conventional Commits; no AI attribution lines (owner's global rule).

## Review Focus

1. Mongolian Cyrillic in source CSVs (mine names, carrier names) must arrive in the API response unchanged — tests in Task 4 and Task 8.
2. Re-running the whole pipeline on the same input must not duplicate objects or mismatches, and a mismatch resolved by an action must stay resolved after re-sync — tests in Task 6 and Task 9.
3. A user without `PII` who filters or sorts by a `PII` property must get the same 400 "unknown property" as for a property that does not exist (no existence leak); a hidden object type must 404 exactly like a missing one — tests in Task 8.
4. Concurrent requests must not fork the audit hash chain — test in Task 7 (20 parallel appends, chain verifies).
5. Null or zero declared tonnes, or a trip with no customs record, must not crash the drift rule or raise a false WEIGHT_DRIFT — test in Task 5.

---

## File Structure

```
.gitignore  Makefile  .github/workflows/ci.yml
deploy/docker-compose.yml            # postgres, minio, minio-init, iceberg-rest
deploy/smoke.sh
ontology/coal.yaml                   # single source of ontology truth (Java + Python read it)
data/pyproject.toml
data/naro_data/catalog.py            # SparkSession factory (local hadoop catalog | REST catalog)
data/naro_data/rid.py                # RID helpers
data/naro_data/markings.py           # column-marking table properties + propagation
data/naro_data/lineage.py            # LineageStore protocol, InMemory + Postgres impls
data/naro_data/transforms/api.py     # Input, Output, transform_df decorator, TransformSpec
data/naro_data/transforms/runner.py  # run(spec) -> RunResult
data/naro_data/expectations.py       # data-quality checks
data/naro_data/ontology.py           # load_ontology(yaml) -> Ontology
data/naro_data/samples/generate.py   # synthetic CSVs + EXPECTED_MISMATCHES
data/naro_data/pipelines/coal/ingest.py
data/naro_data/pipelines/coal/clean.py
data/naro_data/pipelines/coal/mismatches.py
data/naro_data/pipelines/coal/sync.py
data/naro_data/pipelines/coal/run_all.py   # CLI: python -m naro_data.pipelines.coal.run_all
data/tests/...
backend/build.gradle.kts  backend/settings.gradle.kts
backend/src/main/java/mn/naro/ontology/{OntologyApplication.java, metadata/, security/, audit/, objects/, actions/}
backend/src/main/resources/{application.yml, db/migration/V1__init.sql, db/dev/V1000__dev_users.sql}
backend/src/test/java/mn/naro/ontology/...
sdk/package.json  sdk/src/{client.ts, objectSet.ts, types.ts}  sdk/bin/naro-gen.ts  sdk/test/...
frontend/src/data/api/{naro.ts, adapters.ts, adapters.test.ts}   # new
frontend/src/generated/naro/                                     # generated, committed
```

---

### Task 1: Repository and local stack

**Files:**
- Create: `.gitignore`, `Makefile`, `deploy/docker-compose.yml`, `deploy/smoke.sh`, `README.md`

**Interfaces:**
- Produces: services on localhost — Postgres `5433` (db `naro`, user `naro`, password `naro`), MinIO S3 `9000` / console `9001` (bucket `warehouse`, key `naro`/`naro-secret`), Iceberg REST catalog `8181` (warehouse `s3://warehouse/`). `make up`, `make down`, `make smoke`.

- [ ] **Step 1:** `git init` at `/Users/babu/Desktop/Mongolian-Palantir`. `.gitignore`: `node_modules/`, `.next/`, `build/`, `.gradle/`, `__pycache__/`, `.venv/`, `*.pyc`, `spark-warehouse/`, `metastore_db/`, `.env*`, `/tmp/`. Do not ignore `frontend/src/generated/`.
- [ ] **Step 2:** Write `deploy/smoke.sh`: exits 0 only if `pg_isready -h localhost -p 5433`, `curl -sf localhost:9000/minio/health/live`, and `curl -sf localhost:8181/v1/config` all succeed.
- [ ] **Step 3:** Run `bash deploy/smoke.sh` with nothing running. Expected: non-zero exit.
- [ ] **Step 4:** Write `deploy/docker-compose.yml`: `postgres:16`, `minio/minio`, a one-shot `minio/mc` that creates bucket `warehouse`, and `apache/iceberg-rest-fixture` configured for S3 at `http://minio:9000` with path-style access. Postgres maps to host port 5433 (5432 may be taken). Makefile targets `up` (`docker compose -f deploy/docker-compose.yml up -d --wait`), `down`, `smoke`.
- [ ] **Step 5:** `make up && make smoke`. Expected: exit 0.
- [ ] **Step 6:** Commit `chore: repo skeleton and local data stack` (include the existing `docs/`, `frontend/`, `ui-spike/`).

### Task 2: Synthetic sample data

**Files:**
- Create: `data/pyproject.toml`, `data/naro_data/samples/generate.py`
- Test: `data/tests/test_samples.py`

**Interfaces:**
- Produces: `generate(out_dir: Path, seed: int = 7) -> dict[str, Path]` writing UTF-8 CSVs `mines.csv, stockpiles.csv, carriers.csv, trucks.csv, weighbridge_tickets.csv, exchange_lots.csv, shipments.csv, border_crossings.csv, customs_declarations.csv, payments.csv`; constant `EXPECTED_MISMATCHES: frozenset[tuple[str, str]]` of `(rule, subject_id)`; constant `AS_OF = date(2026, 12, 1)`.
- Columns (exact): see spec §5.5 object types; key columns: `shipments(shipment_id, lot_id NULLABLE, truck_id, ticket_id, crossing_id NULLABLE, driver_name, driver_phone, departed_at)`, `weighbridge_tickets(ticket_id, stockpile_id, net_tonnes, weighed_at)`, `exchange_lots(lot_id, mse_lot_code, buyer, tonnes, price_usd_per_t, payment_due_date)`, `border_crossings(crossing_id, border_post, agv_passed BOOL, crossed_at, declaration_id NULLABLE)`, `customs_declarations(declaration_id, hs_code, declared_goods, declared_tonnes NULLABLE)`, `payments(payment_id, lot_id, amount_usd, paid_at)`, `mines(mine_id, name_en, name_mn, company)`, `carriers(carrier_id, name_en, name_mn)`.

- [ ] **Step 1: Write the failing test**

```python
def test_generate_counts_and_injections(tmp_path):
    files = generate(tmp_path)
    rows = {k: list(csv.DictReader(open(p, encoding="utf-8"))) for k, p in files.items()}
    assert len(rows["mines"]) == 3 and len(rows["shipments"]) == 60 and len(rows["exchange_lots"]) == 20
    assert {r for r, _ in EXPECTED_MISMATCHES} == {"WEIGHT_DRIFT", "WRONG_GOODS", "NO_EXCHANGE_LOT",
        "AGV_SKIPPED", "PAYMENT_MISSING", "PAYMENT_LATE", "PAYMENT_UNDERPAID"}
    assert len(EXPECTED_MISMATCHES) == 9
    assert any("Говь" in r["name_mn"] for r in rows["mines"])          # Cyrillic present
    assert generate(tmp_path / "b") and filecmp.cmp(files["shipments"], tmp_path / "b" / "shipments.csv", shallow=False)  # deterministic

def test_null_declared_tonnes_present(tmp_path):
    rows = list(csv.DictReader(open(generate(tmp_path)["customs_declarations"], encoding="utf-8")))
    assert any(r["declared_tonnes"] == "" for r in rows)               # Review Focus 5
```

- [ ] **Step 2:** `cd data && pytest tests/test_samples.py -v`. Expected: FAIL (import error).
- [ ] **Step 3:** Implement `generate`. Fictitious companies only (Gobi Coal LLC / Говь Нүүрс ХХК, Khan Uul Mining LLC, Altan Gobi Resources LLC); border posts `Gashuunsukhait`, `Shiveekhuren`. Injections (exact, 9 total): 1 trip-level WEIGHT_DRIFT (declared = ticket × 1.06, subject = shipment), 1 lot-level WEIGHT_DRIFT (one lot whose ticket sum = lot `tonnes` × 1.05 while every trip's declaration matches its ticket, subject = lot), 2 WRONG_GOODS (`hs_code` `8703`, goods "Passenger vehicle"), 1 NO_EXCHANGE_LOT, 1 AGV_SKIPPED, 1 PAYMENT_MISSING (due before AS_OF, none paid), 1 PAYMENT_LATE (paid after due), 1 PAYMENT_UNDERPAID (paid 80%). All other lots: ticket sum within ±1% of lot `tonnes`. One declaration with empty `declared_tonnes` that is NOT in EXPECTED_MISMATCHES.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(data): synthetic coal custody sample generator`.

### Task 3: Transform framework, markings, lineage

**Files:**
- Create: `data/naro_data/{catalog.py, rid.py, markings.py, lineage.py, transforms/api.py, transforms/runner.py}`
- Test: `data/tests/test_transforms.py`, `data/tests/test_markings.py`

**Interfaces:**
- Produces:
  - `spark_session(mode: Literal["local", "rest"], warehouse: str) -> SparkSession` — catalog name `naro`; `local` = Iceberg hadoop catalog at `warehouse` path (tests), `rest` = `http://localhost:8181` + MinIO.
  - `new_rid(type_: str, service: str = "data", instance: str = "local") -> str`.
  - `Input(path: str)`, `Output(path: str, markings: tuple[str, ...] = ())`; dataset path `"raw.shipments"` ↔ Iceberg table `naro.raw.shipments`.
  - `@transform_df(output: Output, **inputs: Input)` → returns `TransformSpec(name: str, output: Output, inputs: dict[str, Input], fn: Callable[..., DataFrame])`.
  - `run(spec: TransformSpec, spark: SparkSession, lineage: LineageStore) -> RunResult(run_rid: str, output_table: str, snapshot_id: int)`.
  - Markings stored as Iceberg table property `naro.column-markings` = JSON `{column: [marking, ...]}` and `naro.markings` = sorted comma list (union). `read_markings(spark, table) -> dict[str, list[str]]`, `write_markings(spark, table, column_markings: dict[str, list[str]], extra: tuple[str, ...]) -> None`.
  - Propagation rule: an output column inherits the markings of every input column with the same name; `Output.markings` added at dataset level. (shortcut: name-based column lineage; upgrade to expression-level lineage when transforms rename sensitive columns.)
  - `LineageStore` protocol: `record(run_rid: str, transform: str, inputs: list[tuple[str, int]], outputs: list[tuple[str, int]]) -> None`; `InMemoryLineageStore`, `PostgresLineageStore(dsn: str)` writing table `lineage_runs` (created by backend Flyway V1, Task 7; Python creates nothing).

- [ ] **Step 1: Write the failing tests**

```python
def test_run_writes_snapshot_and_lineage(spark, tmp_path):
    spark.createDataFrame([("a", "Хан", "x")], "id string, name string, driver_name string") \
         .writeTo("naro.raw.t").create()
    write_markings(spark, "naro.raw.t", {"driver_name": ["PII"]}, ())
    @transform_df(Output("clean.t"), src=Input("raw.t"))
    def keep(src): return src.select("id", "name", "driver_name")
    store = InMemoryLineageStore()
    res = run(keep, spark, store)
    assert res.snapshot_id > 0 and store.runs[0].inputs[0][0] == "naro.raw.t"
    assert read_markings(spark, "naro.clean.t") == {"driver_name": ["PII"]}
    assert spark.table("naro.clean.t").first()["name"] == "Хан"

def test_dropping_marked_column_drops_marking(spark):
    # same setup; transform selects only "id" -> no markings on output
    ...
    assert read_markings(spark, "naro.clean.t2") == {}
```

`spark` fixture in `data/tests/conftest.py`: `spark_session("local", str(tmp_path_factory.mktemp("wh")))`, session-scoped.

- [ ] **Step 2:** `pytest tests/test_transforms.py tests/test_markings.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement. Runner overwrites the output with `writeTo(...).createOrReplace()` and reads back the new snapshot id from `naro.<table>.snapshots`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(data): transform runner with Iceberg snapshots, markings, lineage`.

### Task 4: Ingest and clean pipeline

**Files:**
- Create: `data/naro_data/expectations.py`, `data/naro_data/pipelines/coal/{ingest.py, clean.py}`
- Test: `data/tests/test_coal_clean.py`

**Interfaces:**
- Consumes: Task 2 `generate`, Task 3 API.
- Produces:
  - `ingest_csv(spark, csv_path: Path, table: str, column_markings: dict[str, list[str]]) -> None` → `naro.raw.<name>` (all columns string, UTF-8).
  - `INGEST_MARKINGS = {"shipments": {"driver_name": ["PII"], "driver_phone": ["PII"]}, "payments": {"amount_usd": ["COMMERCIAL_SENSITIVE"]}, "exchange_lots": {"price_usd_per_t": ["COMMERCIAL_SENSITIVE"]}}`.
  - One `@transform_df` per raw table in `clean.py` producing `clean.<name>` with typed columns (`double` tonnes/money, `timestamp`, `boolean`, `date`) and camelCase-free snake_case names identical to raw.
  - `expect(df, *, non_null: list[str] = [], min_rows: int = 1, ranges: dict[str, tuple[float, float]] = {}) -> None` raising `ExpectationFailed(str)`; clean transforms call it (`net_tonnes` range `(0, 200)`).

- [ ] **Step 1: Failing tests:** `test_clean_types_and_cyrillic` (after ingest+clean of generated data, `clean.mines` row for `name_mn` equals the CSV value exactly, `clean.weighbridge_tickets.net_tonnes` is `DoubleType`), `test_expectation_fails_on_negative_tonnes` (inject a `-5` ticket → `ExpectationFailed`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(data): coal ingest and clean transforms`.

### Task 5: Mismatch rules

**Files:**
- Create: `data/naro_data/pipelines/coal/mismatches.py`
- Test: `data/tests/test_mismatches.py`

**Interfaces:**
- Consumes: `clean.*` tables (Task 4).
- Produces: transform `mismatches` → `clean.mismatches` with columns `mismatch_id string` (= `f"{rule}:{subject_id}"`, stable across runs), `rule string`, `subject_type string` (`Shipment|ExchangeLot`), `subject_id string`, `shipment_id string NULL`, `lot_id string NULL`, `expected double NULL`, `actual double NULL`, `detail string`, `detected_at timestamp`. Function `detect(spark, as_of: date, tolerance: float = 0.02) -> DataFrame` used by the transform; tolerance from env `NARO_DRIFT_TOLERANCE` if set.
- Rules (exact):
  - `WEIGHT_DRIFT` trip: `abs(declared_tonnes - net_tonnes) / net_tonnes > tolerance`; skip when `declared_tonnes` null or `net_tonnes <= 0`. Lot: `abs(sum(net_tonnes of the lot's shipments) - lot.tonnes) / lot.tonnes > tolerance`, subject = lot (loaded vs sold on the exchange). Plan decision: spec §8a said "sum of tickets vs sum of declarations at lot level", but sums of within-tolerance trips can never exceed tolerance, so that check could not fire; ticket-sum vs sold tonnes catches over-loading, the 2022 theft pattern.
  - `WRONG_GOODS`: `hs_code` not starting with `2701`, `2702` or `2704`.
  - `NO_EXCHANGE_LOT`: shipment has `crossing_id` and null `lot_id`.
  - `AGV_SKIPPED`: crossing `agv_passed = false`.
  - `PAYMENT_MISSING`: lot has no payment and `payment_due_date < as_of`.
  - `PAYMENT_LATE`: earliest payment `paid_at::date > payment_due_date`.
  - `PAYMENT_UNDERPAID`: `sum(amount_usd) < tonnes * price_usd_per_t * 0.995`.
  - Uses no `PII`/`COMMERCIAL_SENSITIVE` column in its output (amount comparisons happen inside; `expected`/`actual` for payment rules are null; `detail` holds the rule text only).

- [ ] **Step 1: Failing tests:**

```python
def test_detects_exactly_expected(coal_clean):            # fixture: generate+ingest+clean
    got = {(r.rule, r.subject_id) for r in detect(coal_clean, AS_OF).collect()}
    assert got == EXPECTED_MISMATCHES

def test_null_or_zero_tonnes_no_crash_no_drift(spark):   # Review Focus 5
    # declared_tonnes None and net_tonnes 0 rows -> no WEIGHT_DRIFT for them
    ...

def test_ids_stable_across_runs(coal_clean):
    a = sorted(r.mismatch_id for r in detect(coal_clean, AS_OF).collect())
    assert a == sorted(r.mismatch_id for r in detect(coal_clean, AS_OF).collect())

def test_output_has_no_markings(coal_clean, lineage):
    run(mismatches, coal_clean, lineage)
    assert read_markings(coal_clean, "naro.clean.mismatches") == {}
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with DataFrame API (no UDFs).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(data): coal custody mismatch rules`.

### Task 6: Ontology file and object sync

**Files:**
- Create: `ontology/coal.yaml`, `data/naro_data/ontology.py`, `data/naro_data/pipelines/coal/{sync.py, run_all.py}`
- Test: `data/tests/test_ontology.py`, `data/tests/test_sync.py` (Postgres via `make up`; skip with clear message if `NARO_PG_DSN` unset)

**Interfaces:**
- Produces `ontology/coal.yaml` (exact shape; Java reads the same file):

```yaml
ontology: coal
objectTypes:
  - apiName: Shipment
    displayName: {en: Shipment, mn: Тээвэрлэлт}
    primaryKey: shipmentId
    backingDataset: clean.shipments
    properties:
      shipmentId: {column: shipment_id, type: string}
      lotId: {column: lot_id, type: string, nullable: true}
      truckId: {column: truck_id, type: string}
      driverName: {column: driver_name, type: string, markings: [PII]}
      status: {type: string, editOnly: true, default: OPEN}
      # ... every column of clean.shipments
linkTypes:
  - {apiName: shipmentLot, from: Shipment, to: ExchangeLot, foreignKey: lotId, cardinality: MANY_TO_ONE}
actionTypes:
  - apiName: resolveMismatch
    objectType: Mismatch
    parameters: {mismatchId: {type: string}, reason: {type: string, minLength: 10}}
    edits: [{set: status, value: RESOLVED}, {set: resolutionReason, fromParam: reason}]
    requiredRole: Editor
```

  Object types (all of spec §5.5): Mine, Stockpile, WeighbridgeTicket, ExchangeLot, Truck, Carrier, Shipment, BorderCrossing, CustomsDeclaration, Payment, Mismatch. Mismatch has edit-only `status` (default `OPEN`), `assignee`, `note`, `resolutionReason`. Actions: `flagShipment(shipmentId, reason)` sets Shipment `status=FLAGGED`; `resolveMismatch`; `assignMismatch(mismatchId, assignee)`; `addNote(mismatchId, note)`.
  Property markings are copied from the dataset's column markings; the YAML states them explicitly and `test_ontology` asserts they agree with `read_markings` for each backing dataset.
- `load_ontology(path: Path) -> Ontology` (dataclasses `ObjectType`, `Property`, `LinkType`, `ActionType`).
- `sync_objects(spark, ontology: Ontology, dsn: str) -> SyncStats(upserted: int, deleted: int)` writes table `objects(object_type, pk, properties jsonb, source_snapshot bigint, synced_at)` (created by Java Flyway, Task 7): upsert by `(object_type, pk)`, delete rows of that type whose pk vanished. Edit-only properties are never written by sync (they live in `object_edits`, Task 9).
- `run_all.py` CLI: `--samples DIR --catalog rest|local --pg DSN --as-of 2026-12-01`: generate (if DIR empty) → ingest → clean → mismatches → sync; lineage via `PostgresLineageStore`.

- [ ] **Step 1: Failing tests:** `test_yaml_loads_and_covers_all_types` (11 object types, every `backingDataset` column mapped), `test_yaml_markings_match_dataset` (as above), `test_sync_idempotent` (run sync twice → second run `upserted == count`, row count unchanged, Review Focus 2), `test_sync_deletes_vanished`.
- [ ] **Step 2:** Run. Expected: FAIL. (Sync tests need Task 7's migration: order Task 7 before running them, or apply `backend/src/main/resources/db/migration/V1__init.sql` with `psql` in the fixture.)
- [ ] **Step 3:** Implement. Sync collects per object type with `toLocalIterator()` and batches 1,000 rows via `psycopg` `executemany`. (shortcut: driver-side sync; switch to Spark JDBC or COPY above ~1M objects.)
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: coal ontology definition and object sync`.

### Task 7: Ontology service skeleton, schema, audit log

**Files:**
- Create: `backend/settings.gradle.kts`, `backend/build.gradle.kts`, `backend/src/main/java/mn/naro/ontology/OntologyApplication.java`, `metadata/{OntologyDefinition.java, OntologyLoader.java, MetadataController.java}`, `audit/{AuditEvent.java, AuditLog.java}`, `backend/src/main/resources/{application.yml, db/migration/V1__init.sql}`
- Test: `backend/src/test/java/mn/naro/ontology/{metadata/MetadataControllerTest.java, audit/AuditLogTest.java}` (Testcontainers `postgres:16`)

**Interfaces:**
- Produces:
  - Tables (V1): `objects` (Task 6 shape, PK `(object_type, pk)`, GIN index on `properties`), `object_edits(object_type, pk, property, value jsonb, edited_by, edited_at, action_rid)` (PK `(object_type, pk, property)`), `users(user_id, roles text[], markings text[])`, `audit_log(seq bigserial, at timestamptz, user_id, action, target jsonb, purpose, prev_hash bytea, hash bytea)` with a trigger rejecting UPDATE/DELETE, `lineage_runs(run_rid, transform, inputs jsonb, outputs jsonb, at)`.
  - `OntologyLoader.load(Path) -> OntologyDefinition` (records mirroring the YAML); path from `naro.ontology.path` (default `../ontology/coal.yaml`).
  - `GET /v1/ontologies/{ont}/fullMetadata` → `{ontology, objectTypes:[{apiName, displayName, primaryKey, properties:{name:{type, nullable, markings}}}], linkTypes:[...], actionTypes:[{apiName, objectType, parameters}]}` filtered by caller (Task 8 wires filtering; here unfiltered).
  - `AuditLog.append(AuditEvent(userId, action, target, purpose)) -> long seq`; `hash = SHA-256(prev_hash || canonicalJson(event without hash) )`; serialise appends with `pg_advisory_xact_lock(42)` in the same transaction. `AuditLog.verify() -> boolean`.

- [ ] **Step 1: Failing tests:** `fullMetadata_lists_11_object_types`; `audit_chain_verifies_after_appends`; `audit_tamper_detected` (raw SQL disabling the trigger then editing a row → `verify()` false); `audit_concurrent_appends_keep_chain` (20 threads append → 20 rows, `verify()` true — Review Focus 4); `audit_update_rejected` (UPDATE throws).
- [ ] **Step 2:** `cd backend && ./gradlew test`. Expected: FAIL.
- [ ] **Step 3:** Implement with Spring Web MVC + `JdbcClient` (no JPA). Jackson YAML for the loader.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(backend): ontology service skeleton, schema, hash-chained audit log`.

### Task 8: Identity, access policy, object-set queries

**Files:**
- Create: `backend/src/main/java/mn/naro/ontology/security/{UserContext.java, DevUserFilter.java, AccessPolicy.java}`, `objects/{ObjectSetJson.java, WhereJson.java, ObjectSetCompiler.java, ObjectsController.java, PageToken.java}`, `backend/src/main/resources/db/dev/V1000__dev_users.sql`
- Test: `backend/src/test/java/mn/naro/ontology/objects/{ObjectsControllerTest.java, ObjectSetCompilerTest.java}`, `security/AccessPolicyTest.java`

**Interfaces:**
- Consumes: Task 7 tables, `OntologyDefinition`, `AuditLog`.
- Produces:
  - Dev identity: header `X-Naro-User` → `UserContext(String userId, Set<String> roles, Set<String> markings)` from `users`; missing/unknown → 401. Filter active only with Spring profile `dev` (shortcut: header identity; replace with OIDC bearer tokens before any non-local deployment). Dev users: `viewer` (roles `[Viewer]`, markings `[]`), `analyst` (`[Editor]`, `[COMMERCIAL_SENSITIVE]`), `admin` (`[Owner, Editor]`, `[PII, COMMERCIAL_SENSITIVE]`).
  - `AccessPolicy.visibleProperties(UserContext, ObjectType) -> Set<String>`; `canSeeType` = user holds all dataset-level markings of the type's non-property markings (none in this slice → always true unless the YAML adds type markings).
  - Endpoints (all under `/v1/ontologies/{ont}`):
    - `POST /objectSets/loadObjects` body `{objectSet, select?: [..], orderBy?: {field, direction: asc|desc}, pageSize?: int, pageToken?: string}` → `{data: [{"$apiName", "$primaryKey", ...props}], nextPageToken: string|null}`. `pageSize` default 50, max 500 (clamped).
    - `POST /objectSets/aggregate` body `{objectSet, groupBy?: [{field}]}` → `{data:[{group:{..}, count:int}]}` (count only — §8b cut).
    - `GET /objects/{type}/{pk}`, `GET /objects/{type}/{pk}/links/{linkType}` (same paging params as query string).
  - ObjectSet JSON: `{"type":"base","objectType":T}` | `{"type":"filter","objectSet":S,"where":W}` | `{"type":"searchAround","objectSet":S,"link":L}` | `{"type":"union"|"intersect"|"subtract","objectSets":[S,...]}`. Where: `{"type": eq|ne|gt|gte|lt|lte|contains|startsWith, "field", "value"}`, `{"type":"in","field","value":[...]}`, `{"type":"isNull","field","value":bool}`, `{"type":"and"|"or","value":[W...]}`, `{"type":"not","value":W}`.
  - Effective properties = `objects.properties` overlaid with `object_edits` (edits win), plus edit-only defaults.
  - Every successful `loadObjects`, `aggregate`, `GET object`, `GET links` appends one audit record `action="objects.read"`, `target={"objectType", "pks":[...]}`. 
  - `PageToken`: opaque base64 of `{lastSortValue, lastPk}`; invalid → 400.
  - Error contract: unknown or invisible property in `where`/`select`/`orderBy` → 400 `{"error":"UNKNOWN_PROPERTY","property":name}` (identical body for both — Review Focus 3); unknown or invisible object type → 404 `{"error":"NOT_FOUND"}`.
- `ObjectSetCompiler.compile(ObjectSetJson, UserContext) -> SqlQuery(String sql, List<Object> params)` parameterised only; property names resolved through the ontology to JSON keys, never concatenated from input.

- [ ] **Step 1: Failing tests (MockMvc + Testcontainers, objects seeded by SQL fixture incl. a Mine with `nameMn = "Говь Нүүрс ХХК"`):**
  - `viewer_does_not_see_driverName` (property absent in response).
  - `viewer_filter_on_driverName_400_same_as_missing` (compare bodies of `driverName` and `noSuchProp` filters — equal except `property`).
  - `viewer_orderBy_driverName_400`.
  - `admin_sees_driverName`.
  - `searchAround_shipment_to_lot`, `union_and_not_filters`, `paging_two_pages_no_overlap`, `pageSize_1000_clamped_to_500`, `bad_pageToken_400`, `unknown_type_404`.
  - `cyrillic_roundtrip` (response `nameMn` equals fixture byte-for-byte — Review Focus 1).
  - `every_read_writes_one_audit_record` (3 requests → 3 records, pks listed).
  - `sql_injection_in_value_is_literal` (value `"x' OR '1'='1"` returns 0 rows).
  - `no_header_401`.
- [ ] **Step 2:** `./gradlew test`. Expected: FAIL.
- [ ] **Step 3:** Implement. jsonb comparisons cast by declared property type (`(properties->>'k')::double precision` for doubles, timestamps as ISO strings compared after cast).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(backend): access-checked object-set queries with audit`.

### Task 9: Actions

**Files:**
- Create: `backend/src/main/java/mn/naro/ontology/actions/{ActionsController.java, ActionService.java, ActionRequest.java, ActionResult.java}`, `data/naro_data/pipelines/coal/export_edits.py`
- Test: `backend/src/test/java/mn/naro/ontology/actions/ActionsControllerTest.java`, `data/tests/test_export_edits.py`

**Interfaces:**
- Produces:
  - `POST /v1/ontologies/{ont}/actions/{action}/apply` body `{parameters: {...}, options: {mode: "VALIDATE_ONLY"|"APPLY", returnEdits: bool}, purpose: string}` → `{validation: {result: "VALID"|"INVALID", errors: [{parameter?: string, message: string}]}, edits: [{objectType, primaryKey, property, oldValue, newValue}]|null}`.
  - Validation: required params present and typed; `minLength` honoured; target object exists and is visible; caller has `requiredRole`; `purpose` non-blank, ≥ 10 chars, and rejected if it matches `(?i)\b[\p{L}]{2}\s?\d{8}\b` or `\b\d{8}\b` (register / phone numbers; same rule as the frontend). INVALID returns HTTP 200 with errors; missing role → 403.
  - APPLY writes `object_edits` (upsert per property) and one audit record `action="action.<apiName>"`, `target={objectType, pk}`, `purpose`. VALIDATE_ONLY writes nothing and audits nothing.
  - `export_edits.py` transform-like job: reads `object_edits` via JDBC into Iceberg `naro.edits.object_edits` (snapshot per run) — keeps edits in open format.
- [ ] **Step 1: Failing tests:** `resolve_sets_status_and_audits`, `validate_only_writes_nothing`, `short_reason_invalid`, `purpose_with_register_number_invalid` (`"УБ12345678 checked"`), `viewer_cannot_apply_403`, `resolved_survives_resync` (apply resolve → run Python `sync_objects` again via fixture SQL re-upsert of same base row → `loadObjects` still shows `RESOLVED` — Review Focus 2), Python `test_export_edits_snapshot`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement edits from the YAML `edits` list (`set` + `value` | `fromParam`).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: ontology actions with validation, edits and audit`.

### Task 10: TypeScript SDK and generator

**Files:**
- Create: `sdk/package.json` (`name: "@naro/sdk"`, ESM, `type: module`), `sdk/tsconfig.json`, `sdk/src/{client.ts, objectSet.ts, types.ts, index.ts}`, `sdk/bin/naro-gen.ts`
- Test: `sdk/test/{client.test.ts, gen.test.ts}`

**Interfaces:**
- Consumes: Task 8/9 HTTP contract.
- Produces:
  - `createClient(baseUrl: string, ontology: string, identity: () => Promise<Record<string,string>>): NaroClient` — `identity` returns headers (dev: `{ "X-Naro-User": "admin" }`), keeping auth out of the core.
  - `client(T).where(w: WhereClause<T>).pivotTo(link).fetchPage({ select?, orderBy?, pageSize?, pageToken? }): Promise<{ data: Osdk<T>[]; nextPageToken: string | null }>`, `.aggregate({ groupBy })`, `client(T).fetchOne(pk)`, `client(A).applyAction(params, { mode?, returnEdits?, purpose })`.
  - Typed where DSL keyed by property type: `{ status: { $eq: "OPEN" } }`, `$ne $gt $gte $lt $lte $in $isNull $contains $startsWith`, `$and $or $not` — compiled to the Task 8 JSON.
  - `naro-gen --url http://localhost:8080 --ontology coal --user admin --out <dir>` fetches `fullMetadata` and writes, by string templates: `objects/<Type>.ts` (`export const Shipment = { type: "object", apiName: "Shipment" } as const` + `export interface ShipmentProps {...}` with `| null` for nullable), `actions/<action>.ts` (params interface), `index.ts`, `metadata.ts` (`expectedSdkVersion`).
- [ ] **Step 1: Failing tests:** `where_compiles_to_wire_json` (nested `$and`/`$not` → exact JSON), `fetchPage_posts_objectSet_and_returns_page` (mock `fetch`), `applyAction_sends_purpose`, `gen_writes_types_from_fixture_metadata` (fixture JSON → snapshot of `objects/Shipment.ts` contains `driverName?: string | null` only when present in metadata).
- [ ] **Step 2:** `cd sdk && npx vitest run`. Expected: FAIL.
- [ ] **Step 3:** Implement; runtime has zero dependencies beyond `fetch`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sdk): typed ontology client and generator`.

### Task 11: Wire the Mining dashboard to the API

**Files:**
- Create: `frontend/src/data/api/{naro.ts, adapters.ts, adapters.test.ts}`, `frontend/src/generated/naro/**` (output of `naro-gen`)
- Modify: `frontend/package.json` (add `"@naro/sdk": "file:../sdk"`), `frontend/next.config.ts` (`transpilePackages: ["@naro/sdk"]`), the mining dashboard's data source (find where `src/app/app/mining` reads mock shipments/alerts; route it through `naro.ts`)

**Interfaces:**
- Consumes: Task 10 SDK and generated types.
- Produces: `naroEnabled(): boolean` (true iff `NEXT_PUBLIC_NARO_API` set); `loadShipments(): Promise<UiShipment[]>`, `loadMismatches(): Promise<UiAlert[]>`, `resolveMismatch(id: string, reason: string, purpose: string): Promise<void>`, where `UiShipment`/`UiAlert` are the dashboard's existing types (adapters map API props → them; read the existing types first). Dev identity from `NEXT_PUBLIC_NARO_USER` (default `analyst`). When the flag is unset the dashboard behaves exactly as today (mock sim).
- [ ] **Step 1: Failing test:** `adapters.test.ts` — API Shipment + its Mismatch objects map to `UiShipment` with mismatch flags set; a Mismatch with edit `status: "RESOLVED"` is excluded from open alerts.
- [ ] **Step 2:** `cd frontend && npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement; "Resolve" in the custody card calls `resolveMismatch` (reason dialog already enforces reason + ID/phone rule).
- [ ] **Step 4:** `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(frontend): mining dashboard reads ontology API when enabled`.

### Task 12: End-to-end acceptance and CI

**Files:**
- Create: `e2e/run.sh`, `e2e/check_api.py`, `.github/workflows/ci.yml`; Makefile targets `pipeline`, `backend`, `e2e`
- Modify: `README.md` (one-command start)

**Interfaces:**
- Consumes: everything above.
- Produces: `make e2e` = `make up` → apply Flyway via `./gradlew flywayMigrate` (or app start) → `python -m naro_data.pipelines.coal.run_all --catalog rest ...` → start backend (`dev` profile) → `python e2e/check_api.py` → stop backend. `make dev` = stack + pipeline + backend + `NEXT_PUBLIC_NARO_API=http://localhost:8080 npm run dev -- -p 5190` (spec §7.6 "one command").
- `check_api.py` asserts spec §7 acceptance 1–5:
  1. `lineage_runs` has a run per transform with input and output snapshots; `naro.clean.mismatches` exists.
  2. `fullMetadata` lists 11 object types, 10+ link types, 4 actions.
  3. as `viewer`: no `driverName` on Shipments; filter on it → 400 `UNKNOWN_PROPERTY`.
  4. audit rows grew by exactly the number of read/action requests made; `GET`-free verification via SQL recomputation of the chain.
  5. Mismatch set from API equals `EXPECTED_MISMATCHES`; `resolveMismatch` as `analyst` → status `RESOLVED`; re-run pipeline → still `RESOLVED`, still 9 mismatches.
- CI jobs: `data` (pytest, local catalog), `backend` (gradle test; Testcontainers), `sdk` + `frontend` (vitest, lint, build), `e2e` (compose on ubuntu-latest).
- [ ] **Step 1:** Write `check_api.py`; run `make e2e` before pipeline wiring is complete. Expected: FAIL at first unmet assertion.
- [ ] **Step 2:** Wire Makefile/run.sh until `make e2e` exits 0.
- [ ] **Step 3:** Run `make e2e` twice in a row. Expected: both exit 0 (idempotence).
- [ ] **Step 4:** Commit `test: end-to-end acceptance for the coal custody slice` and `ci: data, backend, sdk, frontend, e2e jobs`.

---

## Deferred (spec items not in this slice, by design)

Kafka/streaming; Spark on Kubernetes and Helm charts (§6, next plan); OIDC (replaces dev header); Functions/Queries execute endpoint and geo `within` (§8b cut list); declassify approval flow (not needed while marked columns are simply not selected — revisit when a transform must derive from a marked column); user-facing branching (§8a); real connectors (JDBC/SFTP/REST) to the pilot miner; Surveillance/Traffic/Emergency/Border backends.
