import { describe, expect, it } from "vitest";
import { activeSos, reduce, triageScore, validateDispatch, validateReason, type Action } from "./sim";
import { initialState } from "./seed";
import type { SurvState } from "./types";

const run = (s: SurvState, ...as: Action[]) => as.reduce(reduce, s);
const ticks = (s: SurvState, n: number) => Array.from({ length: n }).reduce<SurvState>((a) => reduce(a, { type: "tick" }), s);

describe("incident state transitions", () => {
  it("dispatch needs a reason; without one state is unchanged and nothing is audited", () => {
    const s = initialState();
    const inc = s.incidents[0];
    const next = run(s, { type: "dispatch", incidentId: inc.id, unitId: "P-01", reason: "  " });
    expect(next).toBe(s);
    expect(validateDispatch(s, inc.id, "P-01", "x")).toMatch(/reason/);
  });
  it("dispatch -> enroute -> onscene -> resolved, with audit + timeline", () => {
    let s = initialState();
    const inc = s.incidents.find((i) => i.status === "new")!;
    s = run(s, { type: "dispatch", incidentId: inc.id, unitId: "P-01", reason: "Closest unit to scene" });
    expect(s.incidents.find((i) => i.id === inc.id)!.status).toBe("dispatched");
    expect(s.units.find((u) => u.id === "P-01")!.status).toBe("enroute");
    expect(s.audit[0]).toMatchObject({ action: "incident.dispatch", target: `${inc.id} / P-01`, purpose: "Closest unit to scene" });
    let done = s.incidents.find((i) => i.id === inc.id);
    for (let n = 0; n < 80 && done?.status !== "resolved"; n++) { s = ticks(s, 1); done = s.incidents.find((i) => i.id === inc.id); }
    expect(done?.status).toBe("resolved");
    expect(done?.timeline.map((t) => t.kind)).toEqual(expect.arrayContaining(["dispatched", "arrived", "resolved"]));
    expect(s.respTimes.length).toBeGreaterThan(6);
  });
  it("a busy unit cannot be dispatched twice", () => {
    let s = initialState();
    const [a, b] = s.incidents.filter((i) => i.status === "new");
    s = run(s, { type: "dispatch", incidentId: a.id, unitId: "P-01", reason: "first call out" });
    expect(run(s, { type: "dispatch", incidentId: b.id, unitId: "P-01", reason: "second call out" })).toBe(s);
  });
  it("tick is deterministic", () => {
    expect(ticks(initialState(), 30)).toEqual(ticks(initialState(), 30));
  });
});

describe("case access, masking, reveal audit", () => {
  it("opening a case needs purpose; unknown id is audited as denied", () => {
    const s = initialState();
    expect(run(s, { type: "openCase", caseId: "CASE-2041", purpose: "short" })).toBe(s);
    const denied = run(s, { type: "openCase", caseId: "case-0000", purpose: "Checking a tip from desk" });
    expect(denied.audit[0].action).toBe("case.denied");
    expect(denied.access).toEqual({});
    const ok = run(s, { type: "openCase", caseId: "case-2041", purpose: "Burglary series review" });
    expect(ok.access["CASE-2041"]).toBe("Burglary series review");
    expect(ok.audit[0]).toMatchObject({ action: "case.open", target: "CASE-2041" });
  });
  it("reveal requires open case + purpose, audits an alias (never the real name)", () => {
    let s = initialState();
    expect(run(s, { type: "reveal", caseId: "CASE-2041", entityId: "p1", purpose: "Warrant 5521 service" })).toBe(s);
    s = run(s, { type: "openCase", caseId: "CASE-2041", purpose: "Burglary series review" });
    expect(run(s, { type: "reveal", caseId: "CASE-2041", entityId: "p1", purpose: "no" })).toBe(s);
    const n0 = s.audit.length;
    s = run(s, { type: "reveal", caseId: "CASE-2041", entityId: "p1", purpose: "Warrant 5521 service" });
    expect(s.revealed["CASE-2041:p1"]).toBe(true);
    expect(s.audit).toHaveLength(n0 + 1);
    expect(s.audit[0].action).toBe("identity.reveal");
    expect(s.audit[0].target).not.toContain("Ganbold");
    expect(run(s, { type: "remask", caseId: "CASE-2041", entityId: "p1" }).revealed).toEqual({});
  });
});

describe("rural rescue", () => {
  it("assigning a unit audits, flies it to the beacon, and rescues", () => {
    let s = initialState();
    const b = s.sos[0];
    s = run(s, { type: "assignRescue", sosId: b.id, unitId: "R-5", reason: "Closest base to beacon" });
    expect(s.sos[0].status).toBe("assigned");
    expect(s.audit[0].action).toBe("rescue.assign");
    s = ticks(s, 90);
    expect(s.sos.find((x) => x.id === b.id)?.status).toBe("rescued");
    expect(activeSos(s).find((x) => x.id === b.id)).toBeUndefined();
  });
  it("triage ranks more people and colder temps first", () => {
    const base = { livestock: 100, battery: 60, createdTick: 0 };
    expect(triageScore({ ...base, people: 5, tempC: -40 }, 10)).toBeGreaterThan(triageScore({ ...base, people: 1, tempC: -30 }, 10));
  });
});

describe("review fixes", () => {
  it("SOS ids stay unique after old beacons are purged", () => {
    let s = initialState();
    const seen = new Set(s.sos.map((b) => b.id));
    for (let n = 0; n < 600; n++) {
      s = ticks(s, 1);
      s.sos.forEach((b) => seen.add(b.id));
      expect(new Set(s.sos.map((b) => b.id)).size).toBe(s.sos.length);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
  it("denied audit logs only well-formed case ids", () => {
    const s = initialState();
    const bad = run(s, { type: "openCase", caseId: "Bat-Erdene 99112233", purpose: "Checking a tip from desk" });
    expect(bad.audit[0]).toMatchObject({ action: "case.denied", target: "[invalid id]" });
    const ok = run(s, { type: "openCase", caseId: "case-0000", purpose: "Checking a tip from desk" });
    expect(ok.audit[0].target).toBe("CASE-0000");
  });
  it("reasons reject register numbers and phone numbers", () => {
    for (const bad of ["УБ12345678 service", "ub12345678 service", "Call 99112233 now", "+976 99112233 call", "Ticket АБ 12345678"])
      expect(validateReason(bad, 5), bad).toMatch(/personal/i);
    expect(validateReason("Warrant 5521 ticket 7790", 5)).toBeNull();
  });
  it("revealed identities clear on openCase and leaveCase, audited as remask by alias", () => {
    let s = run(initialState(), { type: "openCase", caseId: "CASE-2041", purpose: "Burglary series review" });
    s = run(s, { type: "reveal", caseId: "CASE-2041", entityId: "p1", purpose: "Warrant 5521 service" });
    const left = run(s, { type: "leaveCase", caseId: "CASE-2041" });
    expect(left.revealed).toEqual({});
    expect(left.audit[0]).toMatchObject({ action: "identity.remask" });
    expect(left.audit[0].target).not.toContain("Ganbold");
    const re = run(s, { type: "openCase", caseId: "CASE-2041", purpose: "Burglary series review" });
    expect(re.revealed).toEqual({});
    expect(run(s, { type: "remask", caseId: "CASE-2041", entityId: "p1" }).audit[0].action).toBe("identity.remask");
  });
});
