import { moveToward, kmBetween } from "./geo";
import { CASES, findCase } from "./cases";
import { maskLabel } from "./graph";
import { MIN, OPERATOR, genIncident, genSos, makeRng, nearestCameras } from "./seed";
import type { AuditAction, Incident, SurvState, Unit } from "./types";

export const CITY_KM_PER_TICK = 0.7;
export const RESCUE_KM_PER_TICK = 9;
export const MIN_REASON = 5;
export const MIN_PURPOSE = 8;

export type Action =
  | { type: "tick" }
  | { type: "dispatch"; incidentId: string; unitId: string; reason: string }
  | { type: "openCase"; caseId: string; purpose: string }
  | { type: "reveal"; caseId: string; entityId: string; purpose: string }
  | { type: "leaveCase"; caseId: string }
  | { type: "remask"; caseId: string; entityId: string }
  | { type: "assignRescue"; sosId: string; unitId: string; reason: string };

const pad = (n: number) => String(n).padStart(4, "0");
export const incidentActive = (i: Incident) => i.status !== "resolved";
const push = <T,>(xs: T[], x: T, max = 24) => [...xs, x].slice(-max);

function audit(s: SurvState, action: AuditAction, target: string, purpose: string): SurvState {
  const n = s.audit.length + 1;
  return { ...s, audit: [{ id: `AUD-${pad(n)}`, t: s.clock, user: OPERATOR, action, target, purpose: purpose.trim() }, ...s.audit] };
}

function maskCase(s: SurvState, caseId: string, why: string): SurvState {
  const c = CASES.find((x) => x.id === caseId);
  const keys = Object.keys(s.revealed).filter((k) => k.startsWith(`${caseId}:`));
  if (!c || !keys.length) return s;
  const revealed = { ...s.revealed };
  let out = s;
  for (const k of keys) {
    delete revealed[k];
    const e = c.entities.find((x) => x.id === k.slice(caseId.length + 1));
    if (e) out = audit(out, "identity.remask", `${c.id} / ${maskLabel(e, c.id)}`, why);
  }
  return { ...out, revealed };
}

/* ---- validators: UI calls these first and shows the message; reducer re-checks ---- */
// Free text lands in the audit log verbatim, so refuse national register numbers (2 letters + 8 digits) and 8-digit phone numbers.
const REGISTER_NO = /(?<![\p{L}\d])\p{L}{2}\s?\d{8}(?!\d)/iu;
const PHONE_NO = /(?<!\d)\d{8}(?!\d)/;
export function validateReason(reason: string, min = MIN_REASON) {
  if (REGISTER_NO.test(reason) || PHONE_NO.test(reason)) return "Do not enter personal data (ID or phone numbers). Use a ticket or warrant number.";
  return reason.trim().length >= min ? null : `A reason of at least ${min} characters is required.`;
}
export function validateDispatch(s: SurvState, incidentId: string, unitId: string, reason: string) {
  const inc = s.incidents.find((i) => i.id === incidentId);
  const u = s.units.find((x) => x.id === unitId);
  if (!inc || inc.status === "resolved") return "Incident is not open.";
  if (!u || (u.status !== "available" && u.status !== "returning")) return "Unit is not available.";
  return validateReason(reason);
}
export function validateRescue(s: SurvState, sosId: string, unitId: string, reason: string) {
  const b = s.sos.find((x) => x.id === sosId);
  const u = s.rescue.find((x) => x.id === unitId);
  if (!b || b.status !== "incoming") return "Beacon is not awaiting rescue.";
  if (!u || u.status !== "available") return "Unit is not available.";
  return validateReason(reason);
}
export function validateCaseOpen(caseId: string, purpose: string) {
  return validateReason(purpose, MIN_PURPOSE) ?? (caseId.trim() ? null : "Case id is required.");
}

/* ---- scoring / selectors ---- */
export const triageScore = (b: { people: number; tempC: number; battery: number; livestock: number; createdTick: number }, tick: number) =>
  Math.round(b.people * 8 + Math.max(0, -b.tempC - 30) * 2.5 + (100 - b.battery) * 0.4 + b.livestock * 0.02 + Math.max(0, tick - b.createdTick) * 0.3);

export function nearestUnits(s: SurvState, inc: Incident, n = 4) {
  return s.units
    .filter((u) => u.status === "available" || u.status === "returning")
    .map((u) => ({ u, km: kmBetween([u.lng, u.lat], [inc.lng, inc.lat]) }))
    .sort((a, b) => a.km - b.km).slice(0, n)
    .map(({ u, km }) => ({ unit: u, km, etaMin: Math.max(1, Math.round(km / CITY_KM_PER_TICK)) }));
}
export const etaMin = (km: number, perTick: number) => Math.max(1, Math.round(km / perTick));
export const avgResponse = (s: SurvState) => s.respTimes.length ? s.respTimes.reduce((a, b) => a + b, 0) / s.respTimes.length : 0;
export const activeSos = (s: SurvState) => s.sos.filter((b) => b.status === "incoming" || b.status === "assigned");

/* ---- reducer ---- */
export function reduce(s: SurvState, a: Action): SurvState {
  switch (a.type) {
    case "tick": return tick(s);
    case "dispatch": {
      if (validateDispatch(s, a.incidentId, a.unitId, a.reason)) return s;
      const units = s.units.map((u) => (u.id === a.unitId ? { ...u, status: "enroute" as const, target: a.incidentId } : u));
      const incidents = s.incidents.map((i) => i.id === a.incidentId
        ? { ...i, status: "dispatched" as const, units: [...i.units, a.unitId], timeline: [...i.timeline, { t: s.clock, kind: "dispatched" as const, text: `${a.unitId} dispatched: ${a.reason.trim()}` }] } : i);
      return audit({ ...s, units, incidents }, "incident.dispatch", `${a.incidentId} / ${a.unitId}`, a.reason);
    }
    case "assignRescue": {
      if (validateRescue(s, a.sosId, a.unitId, a.reason)) return s;
      const rescue = s.rescue.map((u) => (u.id === a.unitId ? { ...u, status: "enroute" as const, target: a.sosId } : u));
      const sos = s.sos.map((b) => (b.id === a.sosId ? { ...b, status: "assigned" as const, unitId: a.unitId } : b));
      return audit({ ...s, rescue, sos }, "rescue.assign", `${a.sosId} / ${a.unitId}`, a.reason);
    }
    case "openCase": {
      if (validateCaseOpen(a.caseId, a.purpose)) return s;
      const c = findCase(a.caseId);
      const typed = a.caseId.trim().toUpperCase();
      if (!c) return audit(s, "case.denied", /^CASE-\d{4}$/.test(typed) ? typed : "[invalid id]", a.purpose);
      return audit({ ...maskCase(s, c.id, "Case reopened"), access: { ...s.access, [c.id]: a.purpose.trim() } }, "case.open", c.id, a.purpose);
    }
    case "leaveCase": return maskCase(s, a.caseId, "Case closed");
    case "reveal": {
      const c = CASES.find((x) => x.id === a.caseId);
      const e = c?.entities.find((x) => x.id === a.entityId);
      if (!c || !e?.secret || !s.access[c.id] || validateReason(a.purpose, MIN_PURPOSE)) return s;
      if (s.revealed[`${c.id}:${e.id}`]) return s;
      return audit({ ...s, revealed: { ...s.revealed, [`${c.id}:${e.id}`]: true } }, "identity.reveal", `${c.id} / ${maskLabel(e, c.id)}`, a.purpose);
    }
    case "remask": {
      const k = `${a.caseId}:${a.entityId}`;
      if (!s.revealed[k]) return s;
      const c = CASES.find((x) => x.id === a.caseId);
      const e = c?.entities.find((x) => x.id === a.entityId);
      const { [k]: _gone, ...rest } = s.revealed;
      void _gone;
      const out = { ...s, revealed: rest };
      return c && e ? audit(out, "identity.remask", `${c.id} / ${maskLabel(e, c.id)}`, "Re-masked") : out;
    }
  }
}

function stepUnit(u: Unit, goal: [number, number] | null, km: number): Unit {
  const base = { ...u, prevLng: u.lng, prevLat: u.lat };
  if (!goal) return base;
  const [lng, lat] = moveToward([u.lng, u.lat], goal, km);
  return { ...base, lng, lat };
}

function tick(s0: SurvState): SurvState {
  const rng = makeRng(s0.seed);
  const clock = s0.clock + MIN;
  const tickN = s0.tick + 1;
  let s: SurvState = { ...s0, tick: tickN, clock };
  let nextId = s.nextId;
  let nextSosId = s.nextSosId;
  const respTimes = [...s.respTimes];

  // incidents + city units
  let incidents = s.incidents.map((i) => ({ ...i }));
  const units = s.units.map((u) => {
    if (u.status === "enroute" || u.status === "onscene") {
      const inc = incidents.find((i) => i.id === u.target);
      if (!inc || inc.status === "resolved") return { ...stepUnit(u, [u.homeLng, u.homeLat], CITY_KM_PER_TICK), status: "returning" as const, target: null };
      if (u.status === "onscene") return { ...u, prevLng: u.lng, prevLat: u.lat };
      const nu = stepUnit(u, [inc.lng, inc.lat], CITY_KM_PER_TICK);
      if (nu.lng === inc.lng && nu.lat === inc.lat) {
        nu.status = "onscene";
        if (inc.status !== "onscene") {
          inc.status = "onscene"; inc.arrivedAt = clock;
          inc.timeline = [...inc.timeline, { t: clock, kind: "arrived", text: `${u.id} on scene` }];
          respTimes.push(+((clock - inc.createdAt) / MIN).toFixed(1));
        }
      }
      return nu;
    }
    if (u.status === "returning") {
      const nu = stepUnit(u, [u.homeLng, u.homeLat], CITY_KM_PER_TICK);
      if (nu.lng === u.homeLng && nu.lat === u.homeLat) nu.status = "available";
      return nu;
    }
    return { ...u, prevLng: u.lng, prevLat: u.lat };
  });
  incidents = incidents.map((i) => {
    if (i.status !== "onscene") return i;
    const n = i.onsceneTicks + 1;
    if (n >= 5 + i.severity * 3) return { ...i, onsceneTicks: n, status: "resolved" as const, resolvedAt: clock, timeline: [...i.timeline, { t: clock, kind: "resolved" as const, text: "Resolved on scene" }] };
    return { ...i, onsceneTicks: n };
  });
  // spawn
  const open = incidents.filter((i) => i.status === "new").length;
  if (open < 5 && rng.next() < 0.26) incidents = [genIncident(rng, s.cameras, `INC-${nextId++}`, clock), ...incidents];
  incidents = incidents.filter((i) => i.status !== "resolved" || clock - (i.resolvedAt ?? 0) < 12 * MIN);

  // cameras flap
  let cameras = s.cameras;
  if (rng.next() < 0.08) {
    const c = rng.pick(s.cameras);
    cameras = s.cameras.map((x) => (x.id === c.id ? { ...x, online: !x.online } : x));
  }

  // rural
  const rescue = s.rescue.map((u) => {
    if (u.status === "enroute") {
      const b = s.sos.find((x) => x.id === u.target);
      if (!b || b.status === "lost") return { ...stepUnit(u, [u.homeLng, u.homeLat], RESCUE_KM_PER_TICK), status: "returning" as const, target: null };
      return stepUnit(u, [b.lng, b.lat], RESCUE_KM_PER_TICK);
    }
    if (u.status === "returning") {
      const nu = stepUnit(u, [u.homeLng, u.homeLat], RESCUE_KM_PER_TICK);
      if (nu.lng === u.homeLng && nu.lat === u.homeLat) nu.status = "available";
      return nu;
    }
    return { ...u, prevLng: u.lng, prevLat: u.lat };
  });
  let sos = s.sos.map((b) => {
    if (b.status === "rescued" || b.status === "lost") return b;
    const u = rescue.find((x) => x.id === b.unitId);
    if (u && u.status === "enroute" && u.lng === b.lng && u.lat === b.lat) { u.status = "returning"; u.target = null; return { ...b, status: "rescued" as const }; }
    const battery = Math.max(0, b.battery - 0.22);
    if (battery <= 0) return { ...b, battery: 0, status: "lost" as const };
    return { ...b, battery: +battery.toFixed(2), tempC: +(b.tempC + (rng.next() - 0.55) * 0.5).toFixed(1) };
  });
  if (sos.filter((b) => b.status === "incoming").length < 4 && rng.next() < 0.07) sos = [genSos(rng, `SOS-${pad(nextSosId++)}`, tickN), ...sos];
  sos = sos.filter((b) => (b.status !== "rescued" && b.status !== "lost") || tickN - b.createdTick < 140).slice(0, 14);

  s = { ...s, nextId, nextSosId, incidents, units, cameras, rescue, sos, respTimes: respTimes.slice(-20), seed: rng.seed() };
  const online = cameras.filter((c) => c.online).length / cameras.length * 100;
  return {
    ...s,
    series: {
      incidents: push(s.series.incidents, incidents.filter(incidentActive).length),
      response: push(s.series.response, +avgResponse(s).toFixed(1)),
      cameras: push(s.series.cameras, +online.toFixed(1)),
      cases: push(s.series.cases, 3 + (tickN % 17 < 9 ? 1 : 0)),
      sos: push(s.series.sos, activeSos(s).length),
    },
  };
}

export { nearestCameras };
