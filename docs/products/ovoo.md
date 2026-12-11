# Ovoo — mining safety and operations

*An ovoo is the stone cairn on a Mongolian mountain pass. Travellers add a stone and pass safely.*

Sources: [docs/research/mining-safety.md](../research/mining-safety.md),
[docs/research/mining-operations.md](../research/mining-operations.md). Figures tagged there as
verified, snippet or unverified; verify before using in a pitch.

## The problem, in numbers

- Mining is about 25% of Mongolia's GDP, 90–95% of its exports and over 30% of state budget revenue.
  Coal exports were 90 Mt in 2025 and passed 100 Mt by early December 2026.
- Workplace deaths rose sharply: 87 deaths and 712 industrial accidents nationally in 2024 (+49% on
  2023). Mining is named as a main sector, but **no mine-level or cause-level safety data is published**.
  Nobody can say which mines, roads or tasks are most dangerous.
- The coal-haul corridor to the Chinese border is the clearest hazard. About 10,000 active trucks run
  it, with about 1,500 border crossings a day, 8–10 h driving shifts, and border queues of up to 12–15 days.
  Driver fatigue is named in fatal crashes, and the ILO (2024) reports accidents there are under-reported.
- Dust is a slow killer: silicosis in 19.4% of artisanal gold miners studied (2025). At Erdenet, 12%
  of silica samples exceeded the exposure limit.
- Recent verified incidents are contractor-heavy and ground-related: a subcontractor crushed during
  repair (Baruun Tsankhi, Feb 2025), and a seismic event underground at Oyu Tolgoi (Oct 2026).
- Digital tools at Mongolian mines are foreign (fleet and short-interval-control systems, geology
  software). No local product joins fleet, sensors, shifts and incidents into one safety picture. No
  autonomous open-pit haulage was found in Mongolia.

## What Ovoo does

Ovoo joins the data a mine already has into one live picture of **places, equipment and shifts**, so
safety teams see risk early, and shows every record behind every alert.

1. **Site picture.** Live map of pits, haul roads, dumps and workshops, with equipment positions and
   status (operating, idle, down for maintenance). Fed by the existing fleet system, GPS and sensors.
2. **Incident and near-miss register.** One place for incidents, near-misses and ground events, with
   contractor and subcontractor recorded. Includes a **confidential near-miss channel** (report without
   your name) to counter under-reporting. Monthly summaries by cause, zone and contractor give mines,
   and with the customer's consent regulators, the breakdown that is missing nationally today.
3. **Risk alerts for places, equipment and shifts — never for named workers.** Examples:
   - Haul road segment H-3 shows repeated overspeed events and two near-misses this week.
   - Night shift B has had 11+ hour duty on four trucks.
   - PM10 dust at the crusher has been above the limit for 3 hours.
   - The ground-movement monitor shows an event near the east wall, with crews in the zone.
4. **"Explain this risk."** An AI assistant, running inside the mine's own servers, explains an alert
   in plain Mongolian or English. It lists the exact sensor readings, incidents and shift records it
   used and gives a confidence level. It only recommends. A named safety officer approves or rejects
   each recommendation, and that decision is recorded.
5. **Dust and environment readings.** Dust (PM10, respirable silica where measured), noise and gas
   sensors per zone, with exposure-limit tracking per zone and shift. Feeds the later Nuur product.
6. **Fatigue — opt-in only.** Driving and duty hours per truck and shift come from rosters and fleet
   data. Camera or wearable fatigue data is biometric under Mongolian data law, so it is used only with a
   worker's written consent. It is always shown as a shift and equipment signal, never used for
   discipline.
7. **Worker transparency.** Every worker can open "My data access history" and see who looked at their
   records, when and why.

## What Ovoo deliberately does not do

- Score, rank or "risk-rate" individual workers.
- Use safety data for HR discipline (purpose limitation forbids it).
- Send any data outside the mine's own deployment, including to an AI service.
- Act on its own. Every recommendation waits for a person.

## Who uses it

| User | What they get |
|---|---|
| Mine safety officer | Risk alerts, explanations, incident register, approval of recommendations |
| Shift supervisor | Live site picture, current alerts for their shift and zones |
| Operations manager | Equipment availability, downtime causes, contractor incident rates |
| Worker | Confidential near-miss report, own data access history |
| Independent reviewer (safety committee or worker representative) | Flagged broad queries and audit log |

## First pilot shape

- **Customer:** one open-pit coal or copper mine, ideally with a heavy contractor workforce and its own
  haul road.
- **Data:** fleet system export, roster, incident register, dust sensors.
- **Goal for 3 months:** a complete incident and near-miss picture by zone and contractor, and the
  first risk alerts that a safety officer acts on.

## Open data we can use now

EITI Mongolia (csv/xls/json), MRPAM monthly bulletins (PDF), MSE coal auction pages (no bulk feed),
NSO 1212.mn statistics. Mine-level safety data is not public, so pilots provide it.
