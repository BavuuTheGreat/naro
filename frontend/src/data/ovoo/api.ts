// Tulga API access for the Ovoo dashboard. Purpose and case ride in the SDK identity headers; the server enforces them.
import { createClient, NaroApiError } from "@naro/sdk";
import { Contractor, Equipment, Incident, NearMiss, SafetyRisk, Site, Zone, ontology } from "@/generated/ovoo";
import {
  adaptEquipment, adaptIncident, adaptRecommendation, adaptRisk, adaptSite, adaptZone, errorKey,
  type ErrKey, type Equipment as Eq, type IncidentRow, type Recommendation, type Risk, type Site as SiteVm, type Zone as ZoneVm,
} from "./adapters";

export type Source = "api" | "demo";
/** `api` iff NEXT_PUBLIC_NARO_API is set; otherwise the bundled demo snapshot, labelled "Demo data" in the UI. */
export const ovooSource = (): Source => (process.env.NEXT_PUBLIC_NARO_API ? "api" : "demo");

export interface Ctx { purpose: string; caseId: string; sensitive: boolean }
/** Each panel loads on its own: a purpose may see some object types and not others. */
export type Res<T> = { data: T } | { error: ErrKey };
export interface Snapshot { sites: Res<SiteVm[]>; zones: Res<ZoneVm[]>; equipment: Res<Eq[]>; incidents: Res<IncidentRow[]>; risks: Res<Risk[]> }

// X-Naro-User is a dev/demo identity only: the backend accepts it under the dev profile alone. Real auth is OIDC, later.
const base = () => (process.env.NEXT_PUBLIC_NARO_API ?? "").replace(/\/+$/, "");
const headers = (c: Ctx): Record<string, string> => ({
  "X-Naro-User": process.env.NEXT_PUBLIC_NARO_USER ?? "so.bat",
  "X-Naro-Purpose": c.purpose,
  ...(c.sensitive && c.caseId.trim() ? { "X-Naro-Case": c.caseId.trim() } : {}),
});

async function settle<T>(p: Promise<T>): Promise<Res<T>> {
  try { return { data: await p }; } catch (e) { return { error: errorKey(e) }; }
}

export function loadApi(c: Ctx): Promise<Snapshot> {
  const client = createClient(base(), ontology, async () => headers(c));
  // shortcut: one page of up to 500 rows per type, upgrade to paging when a site exceeds that.
  const all = <P>(p: Promise<{ data: P[] }>) => p.then((r) => r.data);
  // Personal fields (Incident.workers, NearMiss.reporterWorkerId) are asked for only under a sensitive purpose with a case; masked values render as sent.
  const withPeople = c.sensitive && c.caseId.trim() !== "";
  // A purpose that cannot read Contractor just shows the ids.
  const names = all(client(Contractor).fetchPage({ pageSize: 500, select: ["contractorId", "name"] }))
    .then((r) => Object.fromEntries(r.map((c) => [c.contractorId, c.name])), () => ({}) as Record<string, string>);
  const incidents = Promise.all([
    all(client(Incident).fetchPage({ pageSize: 500, select: ["incidentId", "siteId", "zoneId", "kind", "severity", "at", "narrative", "contractorId", ...(withPeople ? (["workers"] as const) : [])] })),
    all(client(NearMiss).fetchPage({ pageSize: 500, select: ["reportId", "zoneId", "kind", "at", "narrative", "contractorId", "confidential"] })),
    names,
  ]).then(([i, n, c]) => [...i.map((r) => adaptIncident(r, "incident", c)), ...n.map((r) => adaptIncident(r, "near_miss", c))].sort((a, b) => b.at.localeCompare(a.at)));
  return Promise.all([
    settle(all(client(Site).fetchPage({ pageSize: 500 })).then((r) => r.map(adaptSite))),
    settle(all(client(Zone).fetchPage({ pageSize: 500 })).then((r) => r.map(adaptZone))),
    settle(all(client(Equipment).fetchPage({ pageSize: 500 })).then((r) => r.map(adaptEquipment))),
    settle(incidents),
    settle(all(client(SafetyRisk).fetchPage({ pageSize: 500 })).then((r) => r.map(adaptRisk).sort((a, b) => b.score - a.score))),
  ]).then(([sites, zones, equipment, incidents, risks]) => ({ sites, zones, equipment, incidents, risks }));
}

async function post(path: string, c: Ctx, body?: unknown): Promise<unknown> {
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { ...headers(c), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = null;
  if (text) { try { parsed = JSON.parse(text); } catch { parsed = text; } }
  if (!res.ok) throw new NaroApiError(res.status, parsed);
  return parsed;
}

export async function explainApi(c: Ctx, riskId: string): Promise<Recommendation> {
  return adaptRecommendation((await post(`/v1/ontologies/${ontology}/risks/${encodeURIComponent(riskId)}/explain`, c)) as Record<string, unknown>);
}

export async function decideApi(c: Ctx, recId: string, decision: "APPROVED" | "REJECTED", reason: string): Promise<void> {
  await post(`/v1/recommendations/${encodeURIComponent(recId)}/decision`, c, { decision, reason });
}
