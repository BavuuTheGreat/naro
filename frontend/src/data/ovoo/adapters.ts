// Wire/demo rows -> view models. Masked values (e.g. "Worker #A1B2", "•••• ••12", null) pass through untouched: nothing here unmasks.
import type { ovdEn } from "@/lib/ovoo-app-strings";

type Raw = Record<string, unknown>;
type Row = object; // SDK rows are plain objects; read as Raw inside
export type ErrKey = Extract<keyof typeof ovdEn, `ovd.err.${string}`>;

// Mirrors ontology/purposes.yaml. MN labels there still need native review.
export const PURPOSES = [
  { id: "mine_safety", sensitive: false, en: "Mine safety", mn: "Уурхайн аюулгүй байдал" },
  { id: "operations", sensitive: false, en: "Operations", mn: "Үйл ажиллагаа" },
  { id: "environmental_compliance", sensitive: false, en: "Environmental compliance", mn: "Байгаль орчны хяналт, шаардлага" },
  { id: "incident_investigation", sensitive: true, en: "Incident investigation", mn: "Ослын шалгалт" },
] as const;
export type PurposeId = (typeof PURPOSES)[number]["id"];

export type Severity = "critical" | "warning" | "info";
export type Confidence = "HIGH" | "MEDIUM" | "LOW";
export type RecStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface Site { siteId: string; name: string; nameMn: string }
export interface Zone { zoneId: string; siteId: string; kind: string; ring: [number, number][] }
export interface Equipment { equipmentId: string; siteId: string; zoneId: string | null; kind: string; model: string; status: string }
export interface Risk { riskId: string; scopeType: string; scopeId: string; rule: string; score: number; severity: Severity; factors: string[]; sources: string[] }
export interface IncidentRow {
  id: string; type: "incident" | "near_miss"; at: string; kind: string; zoneId: string | null; severity: string | null;
  narrative: string | null; contractor: string | null; confidential: boolean; people: string[];
}
export interface Recommendation { recId: string; riskId: string; text: string; cited: string[]; confidence: Confidence; status: RecStatus; demo: boolean }

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export const severityOf = (score: number): Severity => (score >= 0.8 ? "critical" : score >= 0.5 ? "warning" : "info");
export const confidenceOf = (score: number): Confidence => (score >= 0.8 ? "HIGH" : score >= 0.5 ? "MEDIUM" : "LOW");

export const adaptSite = (row: Row): Site => { const r = row as Raw; return { siteId: String(r.siteId), name: String(r.name), nameMn: str(r.nameMn) ?? String(r.name) }; };

export function adaptZone(row: Row): Zone {
  const r = row as Raw;
  let g: unknown = r.geometry;
  if (typeof g === "string") { try { g = JSON.parse(g); } catch { g = null; } }
  const ring = ((g as { coordinates?: [number, number][][] } | null)?.coordinates?.[0] ?? []) as [number, number][];
  return { zoneId: String(r.zoneId), siteId: String(r.siteId), kind: String(r.kind), ring };
}

export const adaptEquipment = (row: Row): Equipment => { const r = row as Raw; return {
  equipmentId: String(r.equipmentId), siteId: String(r.siteId), zoneId: str(r.zoneId), kind: String(r.kind), model: String(r.model), status: String(r.status),
}; };

export const adaptRisk = (row: Row): Risk => {
  const r = row as Raw;
  const score = Number(r.score);
  return {
    riskId: String(r.riskId), scopeType: String(r.scopeType), scopeId: String(r.scopeId), rule: str(r.rule) ?? "", score,
    severity: severityOf(score), factors: strs(r.factors), sources: strs(r.sourceRecords),
  };
};

/** `workers` entries: strings as-is, demo objects reduced to their pseudonymous `alias`. Phones, register numbers, null are dropped. */
const person = (w: unknown): string | null => (typeof w === "string" ? w : str((w as Raw | null)?.alias));

/** `contractors` maps contractorId -> name (API path); an id with no name is shown as the id. */
export function adaptIncident(row: Row, type?: IncidentRow["type"], contractors: Record<string, string> = {}): IncidentRow {
  const r = row as Raw;
  type ??= r.type === "near_miss" ? "near_miss" : "incident";
  const confidential = r.confidential === true;
  return {
    id: String(r.id ?? r.incidentId ?? r.reportId), type, at: String(r.at), kind: String(r.kind), zoneId: str(r.zoneId), severity: str(r.severity),
    narrative: confidential ? null : str(r.narrative), contractor: str(r.contractor) ?? contractors[str(r.contractorId) ?? ""] ?? str(r.contractorId), confidential,
    people: confidential || !Array.isArray(r.workers) ? [] : r.workers.map(person).filter((p): p is string => p !== null),
  };
}

export const adaptRecommendation = (row: Row, demo = false): Recommendation => { const r = row as Raw; return {
  recId: String(r.recId), riskId: String(r.riskId), text: String(r.text), cited: strs(r.citedRecordIds),
  confidence: r.confidence as Confidence, status: r.status as RecStatus, demo,
}; };

/** Wire error body {"error": CODE} (NaroApiError or plain {status, body}) -> string key. */
export function errorKey(e: unknown): ErrKey {
  const code = ((e as { body?: { error?: unknown } } | null)?.body)?.error;
  switch (code) {
    case "PURPOSE_NOT_ALLOWED": case "CASE_REQUIRED": case "RATE_LIMITED": case "BROAD_QUERY_NOT_APPROVED":
    case "EXPLANATION_UNGROUNDED": case "NOT_FOUND": case "CONFLICT":
      return `ovd.err.${code}`;
    default:
      return "ovd.err.other";
  }
}
