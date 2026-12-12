# Naro Architecture — MVP proposal (awaiting approval)

Status: PROPOSAL, 2026-12-11. No MVP code is written until the founders approve this document.
Companion documents: [PRINCIPLES.md](PRINCIPLES.md), [THREAT_MODEL.md](THREAT_MODEL.md).

> **Why this document comes first:** trust features change the data model. If audit, purpose and
> masking are added after the fact, every query path needs rewriting. Designing them in now is cheaper
> than any later retrofit.

## 1. Products and names

| Name | What it is | MVP? |
|---|---|---|
| **Tulga** | The core platform: data integration, ontology, purpose-limited access, audit, AI recommendations | yes (the parts the MVP needs) |
| **Ovoo** | Mining safety and operations (first customer domain: open-pit mines) | yes |
| Nuur | Environment and water monitoring | later |
| Khiimori | Emergency and disaster response | later |
| Gol | Traffic and public services | later |
| Örtöö | Trade and customs compliance (the coal chain-of-custody work lives here) | later |
| Sakhius | Public safety, tightly scoped, under independent oversight | much later |

## 2. Stack — and why it stays as it is

The brief allows a TypeScript monorepo; the founders already chose this stack, and there is no strong
reason to change it:

| Layer | Choice | Why |
|---|---|---|
| Backend | Java 21, Spring Boot, Postgres 16 | Strong typing and mature security libraries for the policy engine; easy hiring in the region. |
| Data | Python 3.12, PySpark, SQL, Apache Iceberg on S3-compatible storage (MinIO) | Mining sensor data grows fast. Iceberg keeps every version in an open format the customer can take away. |
| Frontend | TypeScript, React, Next.js, Tailwind | Already built (`frontend/`). |
| SDK | TypeScript client generated from the ontology (`sdk/`, already built) | The UI cannot call a property the ontology does not declare. |
| Local / on-prem | Docker Compose now, Kubernetes + Helm later | One command to run; the same images run in the customer's data centre. |

## 3. System diagram

```mermaid
flowchart LR
  subgraph Customer deployment - in country, no outbound data
    S[(Mine sources:<br/>fleet system, sensors,<br/>shift rosters, incident register)] --> I[Ingest + PySpark pipelines<br/>data/]
    I --> L[(Iceberg datasets<br/>tagged with allowed purposes)]
    L --> SY[Object sync]
    SY --> PG[(Postgres:<br/>objects, purposes, cases,<br/>audit log, recommendations)]
    subgraph Tulga service - Java
      GW[API] --> PDP{Policy gate:<br/>purpose, case, role,<br/>masking, rate limit,<br/>two-person rule}
      PDP --> Q[Object queries + actions]
      PDP --> AU[Audit writer<br/>hash chain]
      Q --> PG
      AU --> PG
      AI[Risk explainer<br/>local model or template] --> REC[Recommendations<br/>PENDING until a human decides]
    end
    UI[Ovoo web app<br/>dashboard, incidents, risks] --> GW
    ME[My data access history<br/>worker portal] --> GW
    EX[Export + deletion tools] --> GW
    V[Audit verifier CLI] --> PG
  end
```

Every arrow into Postgres from the API passes through the policy gate. There is no second path.

## 4. Ovoo data model (ontology)

Defined in `ontology/ovoo.yaml`; Java and Python both read this one file.

| Object type | Key fields | Personal? |
|---|---|---|
| Site | siteId, name (en/mn), aimag, commodity | no |
| Zone | zoneId, siteId, kind (pit, haul road, dump, workshop), geometry | no |
| Equipment | equipmentId, siteId, kind (haul truck, excavator, dozer, drill), model, status | no |
| SensorReading | equipmentId or zoneId, metric (speed, payload, engine temp, PM10 dust, CO, vibration), value, at | no |
| Shift | shiftId, siteId, start, end, crew | no |
| Worker | workerId, **fullName**, **registerNumber**, **phone**, role, siteId | **yes** |
| ShiftAssignment | workerId, shiftId, equipmentId, hoursWorked | yes (links a person) |
| Incident | incidentId, siteId, zoneId, kind, severity, at, narrative, equipment[], workers[] | yes when workers[] is set |
| Contractor | contractorId, name, siteId, kind (mining contractor, haulage, maintenance) | no |
| GroundEvent | eventId, zoneId, kind (seismic, rockfall, wall movement), magnitude, at | no |
| NearMiss | reportId, zoneId, kind, at, narrative, **reporterWorkerId (null when filed confidentially)** | only if reporter named |
| ConsentRecord | workerId, scope (fatigue camera, wearable), givenAt, withdrawnAt | yes |
| SafetyRisk | riskId, scope (equipment, zone or shift — never a named person), score, factors[], sourceRecords[] | no |
| Recommendation | recId, riskId, text, sourceRecords[], confidence, status, decidedBy, decisionReason | no |

Links: Site → Zone → Equipment → SensorReading; Shift → ShiftAssignment ← Worker; ShiftAssignment →
Equipment; Incident → Zone, Equipment, Worker; SafetyRisk → Equipment | Zone | Shift; Recommendation →
SafetyRisk.

Worker gains `contractorId` (contractors and subcontractors are central in recent incidents). Fatigue
data from cameras or wearables is ingested only for workers with an active `ConsentRecord` (biometric
data under the Personal Data Protection Law). See [docs/products/ovoo.md](docs/products/ovoo.md).

Design rule: **risk is computed for equipment, zones and shifts, never ranked per worker.** A fatigue
signal says "truck HT-12 on night shift B, 11 h on duty". It does not say "worker X is a risk".

## 5. Trust features — how each one is enforced in code

Every API call runs through one policy gate (`backend/.../policy/PolicyGate.java`) before any query
executes. The gate either allows the request, masks fields, or rejects it, and it always writes an
audit entry.

### 5.1 Purpose limitation
- **Catalog:** `ontology/purposes.yaml` lists purposes (`mine_safety`, `operations`,
  `environmental_compliance`, `incident_investigation`), each marked `sensitive: true|false`.
- **Tags:** every dataset and object type declares `allowedPurposes`. A user's roles grant the purposes
  they may declare.
- **Sessions:** every session declares a purpose (header `X-Naro-Purpose`). Sensitive purposes also need
  `X-Naro-Case` holding an open, approved case for that purpose.
- **Enforcement:** the gate rejects the request with `403 PURPOSE_NOT_ALLOWED` if the purpose is missing,
  not granted to the user, not in the object type's `allowedPurposes`, or needs a case that is absent,
  closed or expired.
- *Why: purpose is checked before any SQL is built, so a buggy query cannot leak data the purpose does
  not cover.*

### 5.2 Immutable audit log
- **What is logged:** every read, search, export, change, AI recommendation and human decision. Each
  entry records actor, action, purpose, case ID, object type, result count, the hash of the query, and
  the IDs of the people whose records were returned (held in `audit_subjects`).
- **Hash chain:** `hash = SHA-256(prev_hash || canonical_entry)`. Appends are serialised with a Postgres
  advisory lock, so parallel requests cannot fork the chain.
- **Locked down:** the app's database role can only `SELECT` from the audit tables and call one
  append function. That function runs with the owner's rights, sets the sequence number, time and
  hashes itself, and includes the entry's subjects in the hash. A trigger rejects `UPDATE`, `DELETE`
  and `TRUNCATE` even for the owner. No API edits or deletes entries.
  *Why: if the app could insert rows directly, it could read the last hash and write a fake entry
  that still verifies.*
- **Anchoring:** the chain head is written daily to a place the customer controls (a signed file or a
  printed report), so rewriting history is detectable even by someone with database superuser.
- **Checking:** `tools/verify-audit` recomputes the chain and reports the first broken link.
- *Why: a hash chain does not stop a superuser from editing rows; it makes editing **detectable**.
  The anchor closes the "rewrite the whole chain" gap.*

### 5.3 Access transparency for people
- Workers sign in to a separate, minimal portal with the "data subject" role, bound to their own
  `workerId`.
- **My data access history** shows every audit entry whose `audit_subjects` include that worker:
  the accessing user's name and role, the time, the purpose and the case ID.
- The portal can only read the worker's own history. That rule is enforced in the gate, not the UI.

### 5.4 No bulk surveillance by default
- **Individual lookups:** any query that returns `Worker` objects, or the personal fields of
  `Incident`/`ShiftAssignment`, needs an approved case. These lookups are rate-limited per user per
  case, default 30 people per hour (token bucket in Postgres).
- **Broad queries:** a "find everyone who…" query over personal data (a filter on a personal object
  type without a primary-key filter) needs a `BroadQueryRequest` approved by a second person, who must
  differ from the requester and hold the approver role. The request stores the exact query hash, so
  approval covers that query only. Both the request and the run are flagged in the audit log.
- *Why: the two-person rule turns "an analyst got curious" into "two named people agreed, on the
  record".*

### 5.5 Human-in-the-loop AI
- **Explain this safety risk:** the explainer receives the risk and its source records (sensor
  readings, incidents, shift hours). It returns text, a confidence level (low/medium/high, derived from
  data coverage and recency) and the exact source record IDs it used. Output that cites a record
  outside the given set is rejected.
- **Model:** a local open-weights model served inside the deployment (for example via Ollama). A
  deterministic template explainer is the fallback, and the default in tests. No cloud LLM, since
  sending data out would break 5.6.
- **No side effects:** a recommendation is stored as `PENDING` and does nothing. A named user approves
  or rejects it with a reason. The decision is audited, and any follow-up action is a separate,
  human-initiated action.

### 5.6 Data sovereignty
- Single-tenant deployment in the customer's data centre or in-country cloud.
- Compose and Helm put data services on an internal network with no egress. The only outbound
  connections are customer-configured source connectors.
- No telemetry. The images contain no phone-home code (CI greps for HTTP clients outside the
  connectors).
- **Export:** `tools/export` writes everything (Iceberg/Parquet datasets, objects as JSONL, the audit
  log plus its verification file) in open formats.
- **Deletion:** `tools/delete` performs both kinds:
  - *Full offboarding* wipes the deployment.
  - *Erasing one person* deletes their records. Their audit entries keep only a keyed pseudonym
    (HMAC), and destroying the mapping makes those entries unlinkable while the chain stays verifiable.

### 5.7 Privacy by default
- **Access control:** RBAC (roles) plus ABAC (site, purpose and case attributes) in the same gate.
- **Masking:** personal fields declare `revealPurposes`. Outside them, values come back masked
  (`Worker #4F2A`, `•••• ••92`), and filtering or sorting on a masked field fails exactly like filtering
  on a field that does not exist.
- **Encryption:** personal fields are encrypted at rest with app-level AES-GCM (the key comes from
  env/KMS and is never in the repo). Volumes are disk-encrypted. TLS runs between all services through
  an internal CA.
- **Secrets:** `.env` files are git-ignored, and CI runs a secret scanner.

## 6. Folder structure

```
ontology/            ovoo.yaml, purposes.yaml           (single source of truth)
data/                Python: generators, PySpark pipelines, risk scoring, object sync
backend/             Java: Tulga service — policy/, audit/, objects/, cases/, ai/, export/
sdk/                 TypeScript client + generator      (exists)
frontend/            Next.js: marketing site, Ovoo app, worker portal
tools/               verify-audit, export, delete       (Python CLIs)
deploy/              docker-compose.yml (internal network, no egress), later helm/
docs/                specs, plans, research
PRINCIPLES.md  ARCHITECTURE.md  THREAT_MODEL.md
```

## 7. MVP milestone and the tests that prove it

Mock data: 2 open-pit sites, 60 equipment units, 14 days of sensor readings, 2 shifts per day,
240 workers, about 40 incidents and near-misses.

Guardrail tests (written first, then made to pass):

| # | Test | Proves |
|---|---|---|
| 1 | request without `X-Naro-Purpose` → 403 | purpose required |
| 2 | `operations` purpose reading `Worker.fullName` → masked | purpose-bound fields |
| 3 | `incident_investigation` without case → 403; with closed case → 403 | case required |
| 4 | SQL `UPDATE audit_log` as app role → error; as owner → trigger error | append-only |
| 5 | tamper one row (trigger disabled in test) → verifier names the row | tamper-evident |
| 6 | 20 parallel requests → chain verifies | no forked chain |
| 7 | worker A's portal shows analyst B's lookup of A, with purpose + case; cannot see worker C | access transparency |
| 8 | 31st person lookup in an hour → 429 | rate limit |
| 9 | broad query without approval → 403; approved by requester themself → 403; approved by second person → runs, flagged in audit | two-person rule |
| 10 | AI explanation lists source IDs; citing a record outside its inputs → rejected | grounded AI |
| 11 | recommendation changes nothing until decided; decision audited with name | human-in-the-loop |
| 12 | export → re-import reproduces object counts; delete worker → records gone, audit chain still verifies, pseudonym unlinkable | sovereignty, erasure |
| 13 | filter on masked field → same 400 as unknown field | no side-channel |

## 8. What carries over from work already done

- `sdk/`: TypeScript client and generator (reused unchanged).
- `data/` sample-generator pattern (coal generator kept for Örtöö).
- Plan tasks 3 (transform runner), 7 (audit chain) and 8 (object queries), re-planned with the policy
  gate in front.
- `frontend/`: the marketing site and app shell. The `/app/mining` coal-custody view is replaced by the
  Ovoo safety dashboard.

## 9. Open decisions for the founders

1. The first pilot site (determines real source formats).
2. Who signs as the second approver at a customer (a safety officer, an HR or legal role, or both).
3. Whether workers reach the portal with a personal login, or through a kiosk at the mine camp.
4. Which local model to bundle (size versus the customer's hardware).
