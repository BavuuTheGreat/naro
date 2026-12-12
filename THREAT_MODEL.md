# Naro Threat Model

Status: draft with [ARCHITECTURE.md](ARCHITECTURE.md) (proposal), 2026-12-11.
Question this answers: **how could Naro be misused, and what stops each misuse?**
"Control" points at the mechanism in ARCHITECTURE.md §5. "Residual" is what the control does not fully
stop. Those are listed honestly so they can be fixed or watched.

## Actors

| Actor | Example |
|---|---|
| Curious insider | A mine analyst looks up a neighbour or an ex-partner who works at the mine. |
| Privileged insider | A DBA or system admin who wants to hide something they did. |
| Customer organisation | Management wants to track union organisers or workers who complained. |
| External attacker | Steals worker personal data or tampers with safety records. |
| Government | Demands bulk access, or demands data be sent abroad. |
| Naro itself | A Naro engineer or Naro's own telemetry reaching into customer data. |
| The AI | Makes up a cause, or people follow its advice without thinking. |

## Threats and controls

| # | Threat | Actor | Control | Residual |
|---|---|---|---|---|
| T1 | Looking up one person for personal reasons | Curious insider | Purpose + approved case required for any person lookup (5.1, 5.4). Rate limit. Every lookup audited with purpose. The person sees it in **My data access history** (5.3). | A case can be opened under false pretences. Mitigation: case approval by a different role, and periodic case review. |
| T2 | "Find everyone who complained / joined the union" | Customer organisation | Broad queries over personal data need a second approver and are flagged (5.4). Risk is never scored per worker (§4 design rule). Red line in PRINCIPLES.md; Naro walks away and says so publicly. | Two colluding approvers. Mitigation: the flagged query list goes to an independent reviewer (customer's safety committee or worker representative). |
| T3 | Editing or deleting audit entries | Privileged insider | App role cannot UPDATE/DELETE. Trigger blocks the owner too. Hash chain makes edits detectable. Daily anchor held outside the database (5.2). Verifier CLI. | A superuser can still rewrite the chain *before* the next anchor. Mitigation: anchor more often, or stream the head hash to a customer-held write-once store. |
| T4 | Turning off audit logging | Privileged insider / customer | Audit write is in the same transaction as the data read, so no audit means no data. Startup refuses to run if the audit trigger or role grants are missing. Licence terms: no sale to customers who refuse audit (red line). | Forked builds are out of our control. Mitigation: verifier detects gaps in the sequence numbers. |
| T5 | Reading personal fields under a harmless purpose | Insider | Field masking by purpose (5.7). Masked fields rejected in filters and sorts with the same error as unknown fields (test 13), so there is no probing. | Free-text narratives (incident notes) can contain names. Mitigation: PII flag on narrative fields; a redaction pass in the pipeline is a later task. |
| T6 | Stealing personal data from disk or backups | External attacker | App-level AES-GCM on personal fields, disk encryption, TLS internally. Secrets only in env/KMS. Secret scanning in CI. | Key theft from a compromised app host. Mitigation: KMS with access logs; key rotation. |
| T7 | Tampering with safety data to hide an incident | Insider / attacker | Iceberg keeps every snapshot. Object edits are audited actions. Lineage records which run produced what. | Tampering at the source system before ingest. Out of scope; flagged when the source counts drop unexpectedly (data expectation). |
| T8 | Bulk export to an outside party | Insider / customer | Exports are audited actions with purpose and result count. Export of personal fields needs a case and the two-person rule. | Screenshots and manual copying. Not technically preventable; audited views make it traceable. |
| T9 | Government demand for bulk access | Government | No bulk path exists without a second approver and audit (5.4). Data stays with the customer, not Naro, so Naro holds nothing to hand over (5.6). Public commitment to disclose and refuse red-line requests (PRINCIPLES.md). | A lawful order served on the customer. Naro cannot override national law; the audit log and the subjects' access history keep it visible. |
| T10 | Data sent abroad | Government / Naro / attacker | No-egress network for data services. No telemetry. No cloud AI (5.5, 5.6). CI check for unexpected outbound clients. | A misconfigured connector. Mitigation: connector allow-list reviewed at install. |
| T11 | Naro staff accessing customer data | Naro | Single-tenant, customer-hosted. Naro has no standing access; support sessions use customer-issued accounts and are audited like anyone else's. | A customer grants Naro broad access. Policy: support accounts get a dedicated purpose with no personal-field reveal. |
| T12 | AI invents a cause or record | The AI | Output must cite only the records it was given; uncited claims or unknown IDs are rejected (test 10). Confidence shown. Template fallback. | Plausible but wrong reasoning over real records. Mitigation: show sources side by side; a human decides. |
| T13 | People follow AI advice blindly | Users | Recommendations have no side effects; a named human must decide with a reason (5.5). Decisions are audited, and approval rates per user are visible to reviewers. | Rubber-stamping. Mitigation: periodic review of decisions against outcomes. |
| T14 | Fatigue or sensor data used for discipline instead of safety | Customer organisation | Purpose `mine_safety` excludes HR and discipline purposes. Scope is equipment, zone and shift, not per-worker scoring (§4). Workers can see every access to their data (5.3). | Management reading raw shift hours under the operations purpose. Mitigation: shift-hour fields carry `revealPurposes: [mine_safety]` only. Shift hours under `mine_safety` are not counted by the person-lookup rate limit (no names are returned, but worker IDs are); revisit if hours are ever shown next to names. |
| T15 | Using erasure to destroy evidence | Insider | Deletion is an audited action needing a case and the two-person rule. Audit entries keep a pseudonym, so the chain stays verifiable. | Legal-hold conflicts. Mitigation: legal-hold flag blocks deletion until it is lifted, also audited. |
| T16 | Unmasking a confidential near-miss reporter | Insider, customer organisation | Confidential reports carry no reporter at any layer (generator, raw, clean, objects, API). Contractor is recorded for safety summaries. | Combining contractor, zone, time and shift rosters can narrow the reporter pool. Today a contractor has about 16 workers per site. Mitigation: before a pilot with small contractors, hide the contractor on confidential reports when the contractor's site headcount is below a minimum pool (proposed 10). |

## Assumptions

- The customer's infrastructure (hosts, network, KMS) is run competently. Naro hardens defaults but does
  not own their data centre.
- Mongolian law (Personal Data Protection Law 2021, Cybersecurity Law) is the legal baseline. A lawyer
  reviews the purpose catalog and retention periods before the first pilot.
- At least one reviewer outside the customer's management chain exists for flagged queries (a safety
  committee or worker representative). If none exists, the pilot contract creates one.

## Review cadence

Revisit this model when a new product (Nuur, Khiimori, Gol, Örtöö, Sakhius) adds new personal data or
new actors, and before any law-enforcement-adjacent work (Sakhius).
