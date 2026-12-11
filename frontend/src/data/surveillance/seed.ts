import { CAMERAS_SEED, DISTRICTS, RESCUE_BASES, SOS_SPOTS, kmBetween } from "./geo";
import type { Camera, Incident, IncidentType, Sos, SurvState, Unit } from "./types";

/** Fixed sim epoch (Ulaanbaatar local 21:40) so server and client render the same first frame. */
export const T0 = Date.UTC(2026, 11, 11, 13, 40);
export const MIN = 60_000;
export const OPERATOR = "Insp. Tuya (demo)";

export function makeRng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, seed: () => s, int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), pick: <T,>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)] };
}
type Rng = ReturnType<typeof makeRng>;

const TYPE_W: [IncidentType, number, 1 | 2 | 3 | 4][] = [
  ["disturbance", 3, 2], ["theft", 3, 2], ["collision", 3, 3], ["medical", 2, 3], ["vandalism", 1.5, 1], ["fire", 1, 4],
];
export const INCIDENT_TEXT: Record<IncidentType, string> = {
  collision: "Two-vehicle collision", theft: "Theft reported", disturbance: "Public disturbance", fire: "Structure fire", medical: "Medical emergency", vandalism: "Vandalism",
};

export function nearestCameras(cams: Camera[], lng: number, lat: number, n = 3) {
  return cams.filter((c) => c.online).map((c) => ({ c, d: kmBetween([lng, lat], [c.lng, c.lat]) })).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.c.id);
}

export function genIncident(rng: Rng, cams: Camera[], id: string, now: number): Incident {
  const total = TYPE_W.reduce((s, x) => s + x[1], 0);
  let r = rng.next() * total, pick = TYPE_W[0];
  for (const x of TYPE_W) { r -= x[1]; if (r <= 0) { pick = x; break; } }
  const cam = rng.pick(cams);
  const lng = cam.lng + (rng.next() - 0.5) * 0.004, lat = cam.lat + (rng.next() - 0.5) * 0.003;
  const sev = Math.min(4, Math.max(1, pick[2] + (rng.next() < 0.25 ? 1 : rng.next() < 0.2 ? -1 : 0))) as 1 | 2 | 3 | 4;
  const cameras = nearestCameras(cams, lng, lat);
  return {
    id, type: pick[0], severity: sev, status: "new", lng, lat, place: cam.name, district: cam.district,
    createdAt: now, arrivedAt: null, resolvedAt: null, onsceneTicks: 0, units: [], cameras,
    timeline: [
      { t: now, kind: "created", text: `${INCIDENT_TEXT[pick[0]]} reported near ${cam.name}` },
      ...(cameras[0] ? [{ t: now + 20_000, kind: "camera" as const, text: `${cameras[0]} flagged activity` }] : []),
    ],
    detect: { vehicles: rng.int(0, pick[0] === "collision" ? 4 : 2), crowd: pick[0] === "disturbance" ? rng.int(8, 40) : rng.int(0, 6) },
  };
}

export function genSos(rng: Rng, id: string, tick: number): Sos {
  const spot = rng.pick(SOS_SPOTS);
  const cause = rng.pick(["blizzard", "extreme cold", "vehicle stuck", "livestock loss"] as const);
  return {
    id, near: spot.near, lng: spot.at[0] + (rng.next() - 0.5) * 0.8, lat: spot.at[1] + (rng.next() - 0.5) * 0.6, cause,
    tempC: -(28 + Math.round(rng.next() * 140) / 10), people: rng.int(1, 6), livestock: rng.int(20, 420), battery: rng.int(34, 88),
    accuracyM: rng.int(6, 40), createdTick: tick, status: "incoming", unitId: null,
  };
}

const unit = (id: string, kind: Unit["kind"], lng: number, lat: number, base?: string): Unit => ({ id, kind, status: "available", lng, lat, prevLng: lng, prevLat: lat, homeLng: lng, homeLat: lat, target: null, base });

export function initialState(): SurvState {
  const rng = makeRng(2026);
  const cameras: Camera[] = CAMERAS_SEED.map((c, i) => ({ ...c, online: i % 13 !== 5 }));
  const stations: [number, number][] = [[106.92, 47.918], [106.86, 47.93], [107.03, 47.925], [106.9, 47.88], [106.84, 47.97], [106.95, 47.96]];
  const units: Unit[] = [
    ...stations.flatMap((s, i) => [unit(`P-${String(i * 2 + 1).padStart(2, "0")}`, "patrol", s[0] + 0.004, s[1] + 0.002), unit(`P-${String(i * 2 + 2).padStart(2, "0")}`, "patrol", s[0] - 0.005, s[1] - 0.002)]),
    unit("A-1", "ambulance", 106.905, 47.923), unit("A-2", "ambulance", 107.0, 47.915), unit("A-3", "ambulance", 106.82, 47.905),
    unit("F-1", "fire", 106.93, 47.9), unit("F-2", "fire", 106.88, 47.97),
  ];
  const rescue = RESCUE_BASES.map((b, i) => unit(`R-${i + 1}`, "rescue", b.at[0], b.at[1], b.name));
  const incidents: Incident[] = [];
  const seedAges = [26, 18, 11, 7, 3];
  seedAges.forEach((age, i) => {
    const inc = genIncident(rng, cameras, `INC-${4120 + i}`, T0 - age * MIN);
    if (inc.timeline[1]) inc.timeline[1].t = inc.createdAt + 20_000;
    incidents.push(inc);
  });
  incidents.sort((a, b) => b.createdAt - a.createdAt);
  const sos: Sos[] = ["SOS-0412", "SOS-0413", "SOS-0414"].map((id, i) => genSos(rng, id, -i * 4));
  const hist = (base: number, amp: number, n = 24) => Array.from({ length: n }, (_, i) => +(base + Math.sin(i * 0.7) * amp + (i % 3) * amp * 0.25).toFixed(1));
  return {
    seed: rng.seed(), tick: 0, clock: T0, nextId: 4125, nextSosId: 415, incidents, units, cameras, sos, rescue,
    audit: [
      { id: "AUD-0008", t: T0 - 9 * MIN, user: "Dispatcher Naran (demo)", action: "incident.dispatch", target: "INC-4118 / A-2", purpose: "Chest pain call, ambulance nearest" },
      { id: "AUD-0007", t: T0 - 22 * MIN, user: "Dispatcher Naran (demo)", action: "rescue.assign", target: "SOS-0409 / R-4", purpose: "Family of 4 stuck, blizzard, closest base" },
      { id: "AUD-0006", t: T0 - 41 * MIN, user: "Analyst Ganzorig (demo)", action: "identity.reveal", target: "CASE-2057 / Person #6C0", purpose: "Warrant 5521 service, ticket 7790" },
      { id: "AUD-0005", t: T0 - 58 * MIN, user: "Analyst Ganzorig (demo)", action: "case.open", target: "CASE-2057", purpose: "Stolen vehicle ring, ticket 7790" },
      { id: "AUD-0004", t: T0 - 77 * MIN, user: "Dispatcher Naran (demo)", action: "incident.dispatch", target: "INC-4102 / F-1", purpose: "Fire reported, engine closest" },
      { id: "AUD-0003", t: T0 - 95 * MIN, user: OPERATOR, action: "incident.dispatch", target: "INC-4109 / P-03", purpose: "Nearest unit, 2 min out" },
      { id: "AUD-0002", t: T0 - 140 * MIN, user: "Analyst Ganzorig (demo)", action: "case.open", target: "CASE-2041", purpose: "Burglary series review, ticket 7731" },
      { id: "AUD-0001", t: T0 - 141 * MIN, user: "Analyst Ganzorig (demo)", action: "case.denied", target: "CASE-9999", purpose: "Mistyped id" },
    ],
    access: {}, revealed: {},
    series: { incidents: hist(5, 1.6), response: hist(7.5, 1.2), cameras: hist(94, 1.4).map((v) => Math.min(99.5, v)), cases: hist(4, 0.9).map((v) => Math.round(v)), sos: hist(3, 0.6).map((v) => Math.round(v)) },
    respTimes: [6.2, 7.8, 5.4, 9.1, 6.6, 8.0],
  };
}

export const districtName = (id: string) => DISTRICTS.find((d) => d.id === id)?.name ?? id;
export type { Rng };
