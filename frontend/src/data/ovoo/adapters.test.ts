import { describe, expect, it } from "vitest";
import { ovdEn } from "@/lib/ovoo-app-strings";
import { adaptIncident, adaptRecommendation, adaptRisk, errorKey } from "./adapters";

describe("Ovoo adapters", () => {
  it("adapters_map_risk_and_sources", () => {
    const r = adaptRisk({
      riskId: "RSK-002", scopeType: "Zone", scopeId: "Z-EWALL", rule: "GROUND_EVENT_WITH_CREW", score: 0.91,
      factors: ["Rockfall while a crew worked in the zone"], sourceRecords: ["GE-001", "SA-00807"],
    });
    expect(r).toMatchObject({ riskId: "RSK-002", scopeId: "Z-EWALL", score: 0.91, severity: "critical", sources: ["GE-001", "SA-00807"] });
    expect(adaptRisk({ riskId: "x", scopeType: "Zone", scopeId: "z", score: 0.5, factors: [], sourceRecords: [] }).severity).toBe("warning");
    expect(adaptRisk({ riskId: "x", scopeType: "Zone", scopeId: "z", score: 0.2, factors: [], sourceRecords: [] }).severity).toBe("info");
    const rec = adaptRecommendation({ recId: "REC-1", riskId: "RSK-002", text: "Close the east wall.", citedRecordIds: ["GE-001"], confidence: "HIGH", status: "PENDING" });
    expect(rec).toEqual({ recId: "REC-1", riskId: "RSK-002", text: "Close the east wall.", cited: ["GE-001"], confidence: "HIGH", status: "PENDING", demo: false });
  });

  it("masked_values_rendered_as_is", () => {
    const row = adaptIncident({
      id: "INC-025", type: "incident", zoneId: "Z-H5", kind: "collision", severity: "moderate", at: "2026-11-28T17:45:00+08:00",
      workers: [{ alias: "Worker #0D96", role: "mechanic", phone: "•••• ••90", register: "••••••••83" }, "Worker #A1B2", null],
    });
    expect(row.people).toEqual(["Worker #0D96", "Worker #A1B2"]);
    expect(JSON.stringify(row)).not.toMatch(/••/); // phone and register are never surfaced
    const api = adaptIncident({ incidentId: "I-1", kind: "fire", severity: "minor", at: "2026-11-28T17:45:00Z", zoneId: null, narrative: null, workers: null }, "incident");
    expect(api).toMatchObject({ id: "I-1", zoneId: null, narrative: null, people: [] });
  });

  it("confidential_rows_hide_narrative_and_people", () => {
    const row = adaptIncident({ id: "NM-1", type: "near_miss", kind: "rockfall", at: "t", zoneId: "Z-H1", narrative: "secret", contractor: "Altai Build", confidential: true, workers: ["Worker #A1B2"] });
    expect(row).toMatchObject({ confidential: true, narrative: null, people: [], contractor: "Altai Build" });
  });

  it("contractor_id_resolves_to_name_else_shows_id", () => {
    const row = { incidentId: "I-1", kind: "fire", at: "t", contractorId: "C-2" };
    expect(adaptIncident(row, "incident", { "C-2": "Altai Build" }).contractor).toBe("Altai Build");
    expect(adaptIncident(row, "incident", {}).contractor).toBe("C-2");
    expect(adaptIncident({ incidentId: "I-2", kind: "fire", at: "t", contractorId: null }, "incident", {}).contractor).toBeNull();
  });

  it("error_codes_to_messages", () => {
    const err = (status: number, code: string) => ({ status, body: { error: code } });
    const msg = (e: unknown) => ovdEn[errorKey(e)];
    expect(msg(err(403, "PURPOSE_NOT_ALLOWED"))).toMatch(/not allowed/);
    expect(msg(err(403, "CASE_REQUIRED"))).toBe("This needs an approved case. Enter its ID.");
    expect(msg(err(429, "RATE_LIMITED"))).toBe("Lookup limit reached for this case.");
    expect(msg(err(403, "BROAD_QUERY_NOT_APPROVED"))).toMatch(/second approver/);
    expect(msg(err(422, "EXPLANATION_UNGROUNDED"))).toMatch(/withheld/);
    expect(msg(err(404, "NOT_FOUND"))).toMatch(/Not available/);
    expect(errorKey(new Error("boom"))).toBe("ovd.err.other");
    expect(errorKey({ status: 500, body: "oops" })).toBe("ovd.err.other");
  });
});
