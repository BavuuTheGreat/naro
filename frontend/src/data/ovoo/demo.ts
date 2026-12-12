// Demo mode: the bundled snapshot (src/data/ovoo-demo.json). Same view models as the API path, no network.
import raw from "../ovoo-demo.json";
import { adaptEquipment, adaptIncident, adaptRisk, adaptSite, adaptZone, confidenceOf, type Recommendation, type Risk } from "./adapters";
import type { Ctx, Snapshot } from "./api";

type Rows = Record<string, unknown>[];
const d = raw as unknown as { sites: Rows; zones: Rows; equipment: Rows; incidents: Rows; risks: Rows; explanations?: Record<string, { text: string; citedRecordIds: string[]; confidence: Recommendation["confidence"] }> };

export async function loadDemo(c: Ctx): Promise<Snapshot> {
  // the real server answers CASE_REQUIRED to a sensitive purpose without an approved case; demo mimics only that
  if (c.sensitive && !c.caseId.trim()) {
    const error = { error: "ovd.err.CASE_REQUIRED" } as const;
    return { sites: error, zones: error, equipment: error, incidents: error, risks: error };
  }
  const withPeople = c.sensitive; // workers carry only pseudonyms; shown under a sensitive purpose with a case
  return {
    sites: { data: d.sites.map(adaptSite) },
    zones: { data: d.zones.map(adaptZone) },
    equipment: { data: d.equipment.map(adaptEquipment) },
    incidents: { data: d.incidents.map((r) => adaptIncident(withPeople ? r : { ...r, workers: undefined })) },
    risks: { data: d.risks.map(adaptRisk).sort((a, b) => b.score - a.score) },
  };
}

/** Precomputed explanation from the snapshot when present, else a local template that cites the risk's source records. */
export function demoExplain(risk: Risk, lang: "en" | "mn"): Recommendation {
  const pre = d.explanations?.[risk.riskId];
  const text = pre?.text ?? (lang === "mn"
    ? `${risk.scopeId} дээр ${risk.rule}: ${risk.factors.join("; ")}. ${risk.sources.length} бүртгэл дээр үндэслэсэн. Хариуцсан хүн шалгаж шийдвэрлэнэ үү.`
    : `${risk.rule} on ${risk.scopeType} ${risk.scopeId}: ${risk.factors.join("; ")}. Based on ${risk.sources.length} source records. A safety officer should review and decide.`);
  return {
    recId: `DEMO-${risk.riskId}`, riskId: risk.riskId, text, cited: pre?.citedRecordIds ?? risk.sources,
    confidence: pre?.confidence ?? confidenceOf(risk.score), status: "PENDING", demo: true,
  };
}
