# Naro — Phase 1 design: core platform + coal export chain-of-custody

Date: 2026-12-11
Status: draft, awaiting approval

## 1. Intent and why

Build a Mongolian data-integration and operations platform in the class of Palantir Foundry/Gotham: one
place where an organisation's scattered data is joined into a model of real-world things (mines, trucks,
lots, shipments; later incidents, roads, herders) that people can search, act on, and audit.

Long-term vision (owner's words, summarised): public safety and police investigations, traffic and road
safety, crime reduction, border control (drugs, unauthorised trade), disaster response including rural
distress signals in blizzards/extreme cold, infrastructure, and messy industrial data. Mongolia first,
then Kazakhstan, Kyrgyzstan and other treaty partners, then global; co-exist with or compete against
Palantir.

Why start with mining: it is the first customer the owner can reach. Research (2026-12-11) found:
- Coal is Mongolia's main export: record 90 Mt in 2025, value down 34% to USD 5.77B, so efficiency matters.
- The 2022 "coal theft" scandal was a chain-of-custody and valuation gap (undervalued offtake, coal declared
  as other goods at customs). The state moved coal to exchange auctions and mandates AGV smart-checkpoint
  passage at Gashuunsukhait.
- Palantir is already at Oyu Tolgoi through Rio Tinto (geotech/sensor ontology), but has no other known
  presence in Mongolia or Central Asia; its international growth is slow (Q3 2026 intl commercial +21%).
- Palantir's common criticisms are lock-in, price creep, opacity, and privacy. Our position is the opposite:
  open formats, data stays in-country, Mongolian language, cheaper, auditable by design.

Phase 1 wedge: **coal export chain-of-custody** — follow each tonne from mine weighbridge to stockpile,
exchange lot, truck/rail trip, border checkpoint, customs declaration, and payment; flag mismatches.

## 2. Goals, non-goals, anti-goals

Goals (Phase 1)
- A reusable core platform that every later product (police, traffic, disaster) sits on: versioned
  datasets, PySpark/SQL transforms, an ontology (object types, link types, actions), permissions, audit log.
- One working application on it: coal chain-of-custody for a smaller private coal miner as pilot customer.
- Pilot-ready in months, not years.

Non-goals (Phase 1)
- Public safety, traffic, disaster products (later phases, same core).
- Live streaming ingest (Kafka), low-code app builder, AI/LLM layer, air-gapped delivery tooling.
- Integration with Palantir Foundry itself.
- Multi-country deployment.

Anti-goals (failure even if it works)
- Data leaving Mongolia without legal basis (Personal Data Protection Law, in force 2022-05-01, Art. 14).
- Any user able to see or change data without a permission check and an audit record.
- Lock-in: customer data must stay in open formats (Iceberg/Parquet) they can take away.
- Predicting that specific individuals will commit crimes (applies to later public-safety phases: risk is
  modelled for places and times; person-linking only inside an existing case with case-based access).

## 3. Constraints

- Languages (owner decided): Java backend; TypeScript + React frontend; Python for data work, mainly
  PySpark and SQL; Spark for large-scale processing.
- Hosting in Mongolia (local data centre or in-country cloud); S3-compatible object storage.
- Must handle Mongolian Cyrillic text end to end (UI, search, data).
- Open-source dependencies must be permissively licensed (Apache-2.0/MIT/BSD).
- Owner is building a company: code quality, tests, and API contracts matter from day one.

## 4. Approaches considered

1. **Ontology-first, thin lake (CHOSEN).** Iceberg tables on in-country S3-compatible storage; PySpark
   transforms (single-node Spark first, Spark on Kubernetes later); Java ontology service with Postgres
   holding metadata, permissions and audit; React + Blueprint UI; generated TypeScript SDK. Trade-off:
   pilot in months; some infrastructure (scheduling, streaming, scale-out) is rebuilt later.
2. Full platform first: Spark on K8s, Kafka, full lineage, marking propagation, app builder before any
   customer. Trade-off: scale-ready, but 12–18 months before a pilot and designed without real data.
3. Managed lakehouse (Databricks/Snowflake). Dropped: data leaves Mongolia (Art. 14), and vendor lock-in
   destroys the pitch against Palantir.

Owner picked approach 1 on 2026-12-11. Reason: the wedge data is small (~710 trucks/day at Ganqimaodu),
real customer data should shape the ontology, and Spark is in the stack from day one so scale-out needs
no rewrite.

## 5. Architecture (decided at this level)

```
 sources (miner ERP/weighbridge CSV/DB, exchange lot exports, carrier GPS, customs/AGV records, bank)
        │  connectors (JDBC, SFTP/file drop, REST pull)
        ▼
 raw datasets ──PySpark/SQL transforms──► clean datasets   (Apache Iceberg on S3-compatible storage;
        │                                    │              every write = a transaction, branchable)
        │                                    ▼
        │                    ontology sync (dataset → object type mapping)
        ▼                                    ▼
 lineage records            Java ontology service ── Postgres (metadata, objects index, permissions, audit)
                                     │  REST API (contract-first)
                                     ▼
                     generated TS SDK ──► React + Blueprint apps (coal custody app, object explorer, admin)
```

### 5.1 Data layer
- Storage: Apache Iceberg tables (Parquet) on S3-compatible storage. Iceberg snapshots are the dataset
  "transactions"; Iceberg branches/tags give dataset branching.
- Catalog: an Iceberg REST catalog (builder picks implementation).
- Transforms: Python repo of PySpark/SQL jobs in a decorator style modelled on Foundry
  (`@transform(output=..., inputs=...)` taking/returning DataFrames), with unit tests on small frames.
- Every dataset has a stable resource id (RID) of the form `ri.<service>.<instance>.<type>.<uuid>`.
- Lineage: each transform run records inputs (dataset + snapshot) → outputs (dataset + snapshot).
- Data quality expectations on transform outputs (row counts, nulls, ranges) fail the build when broken.

### 5.2 Ontology service (Java)
- Metadata model: ObjectType (apiName, display names en/mn, primary key, properties with types and
  nullability, backing dataset), LinkType (one-to-one/one-to-many/many-to-many, backing key or join
  dataset), ActionType (typed parameters, validation rules, which object edits it makes), Query/Function
  (typed params, Java or SQL implementation).
- Objects are materialised from backing datasets into Postgres for low-latency reads; action edits are
  written to an edits table and merged over dataset values (edits win), and also exported back to a dataset.
- API (contract-first; shape copied from Palantir Ontologies v2, trimmed):
  - `GET  /v1/ontologies/{ont}/fullMetadata`
  - `POST /v1/ontologies/{ont}/objectSets/loadObjects` — body is one ObjectSet JSON expression
    (base type, filter, searchAround/pivot, union/intersect/subtract) + select, orderBy, pageSize, pageToken
  - `POST /v1/ontologies/{ont}/objectSets/aggregate`
  - `GET  /v1/ontologies/{ont}/objects/{type}/{pk}` and `.../links/{linkType}`
  - `POST /v1/ontologies/{ont}/actions/{action}/apply` (with `mode: VALIDATE_ONLY | APPLY`, `returnEdits`)
  - `POST /v1/ontologies/{ont}/queries/{query}/execute`
- Filter DSL operators: eq, ne, gt, gte, lt, lte, in, isNull, contains, startsWith, and/or/not, plus
  geo `within` (needed for maps).
- Cursor pagination via opaque pageToken.

### 5.3 Security (built in from the first commit)
- Projects are access containers with roles Owner/Editor/Viewer.
- Markings (e.g. `PII`, `COMMERCIAL_SENSITIVE`) are mandatory controls: a user must hold every marking on
  a dataset to read it. Markings propagate from inputs to outputs through lineage.
- Object-level checks in the ontology service; action types declare who may apply them.
- Audit log: every read of objects, every action, every permission change — who, what, when, and a
  stated purpose for actions on sensitive types. Append-only.
- Logging: log parameters are tagged safe/unsafe (pattern from Palantir safe-logging) so personal data
  never reaches application logs.

### 5.4 TypeScript SDK and frontend
- Code generator reads `fullMetadata` and writes metadata-only TS (object type consts, property types,
  action parameter types) by string templates; a small shared runtime client does the work
  (`client(Shipment).where({...}).fetchPage()`, `client(flagShipment).applyAction({...})`).
- React hooks wrap the client using TanStack Query.
- UI kit: Tailwind CSS + shadcn/ui (Radix, MIT) with Naro design tokens (dark-first, near-monochrome,
  one copper accent `#D9822B`, grotesk headlines + mono labels), per the owner's design brief
  (`docs/design-brief.md`). Replaces Blueprint, whose fixed look conflicts with the brief.
  Bilingual English/Mongolian from the start.
- Apps in Phase 1: Coal custody app (overview, shipments, shipment detail with custody timeline and
  actions, map, alerts), generic Object Explorer, Audit log viewer, minimal admin (users, projects,
  markings).

### 5.5 Phase 1 ontology (coal custody)
Object types: Mine, Stockpile, WeighbridgeTicket, ExchangeLot, Truck, Carrier, Shipment, BorderCrossing,
CustomsDeclaration, Payment, Mismatch.
Links: Mine→Stockpile→WeighbridgeTicket→Shipment; ExchangeLot→Shipment; Shipment→Truck→Carrier;
Shipment→BorderCrossing→CustomsDeclaration; ExchangeLot→Payment; Mismatch→(any object above).
Mismatch rules (PySpark job, versioned): weight drift between mine ticket and border declaration above a
configurable tolerance (default 2%); declared goods not matching coal HS codes; border crossing with no
exchange lot; AGV checkpoint not passed; payment missing, late, or below lot price.
Actions: Flag for investigation, Resolve mismatch (reason required), Assign to user, Add note.

## 6. Delivery

- Containers for every service; local dev via Docker Compose (MinIO, Postgres, catalog, Spark, services).
- Production target: Kubernetes in an in-country data centre (Helm charts). Customer-hosted is allowed.
- Monorepo: `backend/` (Java, Gradle), `frontend/` (TS, pnpm), `data/` (Python, PySpark), `docs/`.
- CI runs unit tests for all three languages plus an end-to-end test: sample CSVs → transforms → ontology
  → API query returns the expected mismatches.

## 7. Acceptance for Phase 1

1. Load sample data for one miner (CSV/DB exports) into raw datasets; transforms produce clean datasets
   and mismatches; each run is a new snapshot with lineage recorded.
2. Ontology service serves all Phase 1 object types, links, and actions through the API above.
3. A user without the right marking cannot see marked data via the API or UI (test proves it).
4. Every action and every object read produces an audit record (test proves it).
5. Coal custody app shows a shipment's full custody timeline and lets an authorised user flag and resolve
   a mismatch, in English and Mongolian.
6. Whole stack starts locally with one command.

## 8. Left to the builder

Java web framework, Iceberg catalog implementation, Postgres schema details, search implementation,
connector library, auth provider (OIDC-compatible), CI system, exact package layout, test tooling.
Whether to use Palantir Conjure for API contracts or OpenAPI is a builder call; either way the contract is
written first and clients are generated from it.

## 8a. Calls made by the designer (owner to check)

- **Joining records across sources.** Use shared ids where sources carry them (lot number, waybill,
  ticket number). Otherwise fall back to truck plate + time window + weight, producing a match with a
  confidence score; low-confidence matches go to a review queue, not straight to Mismatch. No general
  entity-resolution engine in Phase 1.
- **Markings granularity.** Markings sit on datasets and on individual properties (e.g. driver name,
  driver phone marked `PII`). The API strips properties whose markings the user lacks; objects of a dataset
  the user cannot read are invisible. Mismatch is computed from unmarked columns only; removing a marking
  from a derived dataset requires an explicit declassify step approved by a project Owner and audited.
- **Branching.** Phase 1 uses Iceberg branches only internally (transform runs write to a branch, merge on
  success). No user-facing branch/merge UI.
- **Audit log.** One record per API request, listing the object ids returned. Append-only table with a
  hash chain (each record stores the previous record's hash). Stated purpose required for actions in
  Phase 1, not for reads. Retention configurable, default 5 years.
- **Shipment and rail.** One Shipment = one truck trip. One ExchangeLot links to many Shipments; weight
  drift compares the sum of tickets with the sum of declarations at lot level and per trip. Rail is out of
  Phase 1.

## 8b. Owner decisions (2026-12-11)

- **Data for acceptance.** Phase 1 is built and accepted on synthetic sample data modelled on public
  formats (MSE lot exports, customs declaration fields, weighbridge tickets). The ontology stays easy to
  change when the pilot miner's real data arrives.
- **Tenancy.** Single-tenant: one deployment per customer (customer-hosted or in a dedicated in-country
  environment). No cross-tenant isolation needed inside one deployment; the RID `<instance>` names the
  deployment. Packaging and upgrades via container images + Helm.
- **Team and timeline.** Owner plus AI agents; pilot-ready in about 3 months. Build order: one thin vertical
  slice end to end first (sample CSV → transform → Iceberg → ontology → API → UI showing one mismatch),
  then widen each layer. Cut first if late: Functions/Queries, geo `within`, aggregate beyond counts.
- **Name.** Company and platform: **Naro**.
- **UI reference.** `ui-spike/` is throwaway. `frontend/` is built from the owner's design brief on typed
  mock data (Next.js App Router: marketing landing page + operations dashboard); its mock data layer is
  later swapped for the generated SDK.

## 9. Open items (owner)

- Which pilot miner, and which data they can share (format, volume, frequency).
- Whether exchange (MSE commodity exchange), AGV checkpoint, and customs data are reachable by a third party.
- Legal review: Personal Data Protection Law, Cybersecurity Law (critical information infrastructure list),
  state-owned-enterprise procurement rules before approaching Erdenes Tavan Tolgoi.
