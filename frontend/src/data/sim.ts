import { detectMismatches } from "./detect";
import { BORDERS, MINES } from "./geo";
import type { Alert, Severity, Shipment, ShipmentStatus } from "./types";

/** All data here is MOCK. Companies are fictitious; places are real. */

export const T0 = Date.parse("2026-12-11T06:00:00Z");
export const MIN = 60_000;

const BUYERS = ["Northern Steel Trading Co", "Eastern Coke Works Ltd", "Red River Metals Import", "Bohai Energy Partners"];
const CARRIERS = ["Steppe Haulage LLC", "Gobi Freight LLC", "Khangai Logistics LLC", "Tuul Transport LLC"];

/** Deterministic pseudo-random in [0,1) from an integer seed. */
export const hash01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

type Anomaly = "weight" | "goods" | "nolot" | "agv" | "pay_missing" | "pay_low";
const ANOMALIES: Record<number, Anomaly> = {
  1: "weight", 3: "goods", 4: "pay_missing", 6: "agv", 7: "pay_low", 9: "nolot",
  12: "weight", 14: "goods", 19: "weight", 22: "nolot", 25: "agv",
};

export const statusOf = (p: number): ShipmentStatus => (p >= 1 ? "crossed" : p >= 0.9 ? "queued" : p < 0.04 ? "loading" : "in_transit");

export function makeShipment(i: number, progress: number, now: number): Shipment {
  const mine = MINES[i % 3];
  const border = BORDERS[i % 4 === 3 ? 1 : 0];
  const an = ANOMALIES[i % 28];
  const tonnes = Math.round((38 + hash01(i) * 10) * 10) / 10;
  const price = 92 + Math.round(hash01(i + 50) * 18);
  const old = i < 9; // oldest consignments: payment already due
  const noLot = an === "nolot";
  const expected = tonnes * price;
  const driftF = an === "weight" ? 1.061 : 1 + (hash01(i + 9) - 0.5) * 0.02;
  const plate = `${1000 + Math.floor(hash01(i + 3) * 8999)} УБА`;
  return {
    id: `SHP-${1040 + i}`,
    mineId: mine.id,
    borderId: border.id,
    truckPlate: plate,
    carrier: CARRIERS[Math.floor(hash01(i + 7) * CARRIERS.length)],
    ticketId: `WT-${5100 + i}`,
    ticketTonnes: tonnes,
    lotId: noLot ? null : `MSE-LOT-${2300 + i}`,
    buyer: noLot ? null : BUYERS[Math.floor(hash01(i + 11) * BUYERS.length)],
    lotPriceUsdPerT: noLot ? null : price,
    customsId: `CD-${88200 + i}`,
    declaredTonnes: Math.round(tonnes * driftF * 10) / 10,
    hsCode: an === "goods" ? "720110" : "270112",
    agvPassed: an !== "agv",
    paymentDue: old && !noLot,
    paidUsd: noLot || !old || an === "pay_missing" ? null : Math.round(expected * (an === "pay_low" ? 0.8 : 1)),
    status: statusOf(progress),
    progress,
    departedAt: new Date(now - (4 + progress * 20) * 60 * MIN).toISOString(),
  };
}

const progressFor = (i: number) =>
  i < 11 ? 1 : i < 16 ? 0.9 + (i - 11) * 0.015 : i < 25 ? 0.1 + ((i - 16) * 0.085) : 0.01 + (i - 25) * 0.01;

export const initialShipments = (): Shipment[] => Array.from({ length: 28 }, (_, i) => makeShipment(i, progressFor(i), T0));

export const SEV_ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

export function shipmentAlerts(s: Shipment, at: string): Alert[] {
  return detectMismatches(s).map((m) => ({
    id: `${s.id}:${m.type}`,
    severity: m.severity,
    title: `${s.id} · ${m.type}`,
    detail: m.detail,
    at,
    ref: s.id,
  }));
}

export interface Fleet { id: string; state: "hauling" | "loading" | "idle" | "down"; fuelPct: number; payloadT: number }
export interface Sim {
  clock: number;
  spawned: number;
  shipments: Shipment[];
  alerts: Alert[];
  series: { tonnes: number[]; mismatches: number[]; exposure: number[]; active: number[]; avail: number[]; fuel: number[] };
  fleet: Fleet[];
}

const OPS_ALERTS: Alert[] = [
  { id: "ops-1", severity: "warning", title: "HT-07 · fuel burn +18% vs fleet", detail: "Idle time at Tavan Tolgoi East ramp 41 min / shift", at: new Date(T0 - 38 * MIN).toISOString() },
  { id: "ops-2", severity: "warning", title: "HT-14 · unplanned downtime", detail: "Hydraulic fault, down since 03:12 · est. 3.5 h", at: new Date(T0 - 171 * MIN).toISOString() },
  { id: "ops-3", severity: "info", title: "Stockpile SP-TTE-2 · 91% of pad capacity", detail: "Reconciles with 3 open weighbridge tickets", at: new Date(T0 - 95 * MIN).toISOString() },
];

export function metrics(shipments: Shipment[], fleet: Fleet[]) {
  const open = shipments.reduce((c, s) => c + detectMismatches(s).length, 0);
  const active = shipments.filter((s) => s.status === "in_transit" || s.status === "queued").length;
  const exposureK = shipments.reduce((a, s) => (s.lotId && s.paidUsd === null ? a + s.ticketTonnes * (s.lotPriceUsdPerT ?? 0) : a), 0) / 1000;
  const avail = (fleet.filter((f) => f.state !== "down").length / fleet.length) * 100;
  return { open, active, exposureK, avail };
}

const walk = (n: number, base: number, amp: number, seed: number) =>
  Array.from({ length: n }, (_, i) => base + (hash01(seed + i) - 0.5) * amp + Math.sin(i / 3) * amp * 0.3);

export function initialSim(): Sim {
  const shipments = initialShipments();
  const alerts = [
    ...shipments.flatMap((s, i) => shipmentAlerts(s, new Date(T0 - (12 + i * 17) * MIN).toISOString())),
    ...OPS_ALERTS,
  ].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || b.at.localeCompare(a.at));
  const states: Fleet["state"][] = ["hauling", "hauling", "loading", "hauling", "idle", "hauling", "hauling", "loading", "hauling", "hauling", "down", "hauling"];
  const fleet: Fleet[] = states.map((state, i) => ({ id: `HT-${String(i + 1).padStart(2, "0")}`, state, fuelPct: 30 + Math.round(hash01(i + 70) * 65), payloadT: state === "hauling" ? 210 + Math.round(hash01(i) * 30) : 0 }));
  const m = metrics(shipments, fleet);
  const end = (a: number[], v: number) => [...a.slice(0, -1), v];
  return {
    clock: T0,
    spawned: 28,
    shipments,
    alerts,
    series: {
      tonnes: walk(24, 540, 120, 1),
      mismatches: end(walk(24, m.open, 4, 2), m.open),
      exposure: end(walk(24, m.exposureK, 14, 3), m.exposureK),
      active: end(walk(24, m.active, 4, 4), m.active),
      avail: end(walk(24, 90, 6, 5), m.avail),
      fuel: walk(24, 1.62, 0.2, 6),
    },
    fleet,
  };
}

/** One simulated tick (~1 min of sim time). Pure given (state, tick number). */
export function step(sim: Sim, n: number): Sim {
  const clock = sim.clock + MIN;
  const at = new Date(clock).toISOString();
  const newAlerts: Alert[] = [];
  let spawned = sim.spawned;
  const shipments = sim.shipments.map((s) => {
    if (s.status === "crossed") return s;
    const progress = Math.min(1, s.progress + 0.006 + hash01(n * 31 + s.ticketTonnes) * 0.012);
    const next: Shipment = { ...s, progress, status: statusOf(progress) };
    if (next.status !== s.status) {
      const seen = new Set(detectMismatches(s).map((m) => m.type));
      const fresh = detectMismatches(next).filter((m) => !seen.has(m.type)).map((m) => m.type);
      newAlerts.push(...shipmentAlerts(next, at).filter((a) => fresh.some((t) => a.id.endsWith(`:${t}`))));
    }
    return next;
  });
  // keep the road busy: a finished consignment is replaced by a new one loading at the mine
  const crossedNow = shipments.filter((s, i) => s.status === "crossed" && sim.shipments[i].status !== "crossed").length;
  for (let k = 0; k < crossedNow; k++) shipments.push(makeShipment(spawned++, 0, clock));
  const live = shipments.filter((s) => s.status !== "crossed" || clock - Date.parse(s.departedAt) < 26 * 60 * MIN);
  const m = metrics(live, sim.fleet);
  const push = (arr: number[], v: number) => [...arr.slice(1), v];
  const jitter = (a: number, amp: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, a + (hash01(n * 7 + a) - 0.5) * amp));
  const last = (a: number[]) => a[a.length - 1];
  const fleet = sim.fleet.map((f, i) => (f.state === "down" ? f : { ...f, fuelPct: Math.max(8, f.fuelPct - (hash01(n + i) > 0.7 ? 1 : 0)) }));
  return {
    clock,
    spawned,
    shipments: live,
    alerts: [...newAlerts, ...sim.alerts].slice(0, 40),
    series: {
      tonnes: push(sim.series.tonnes, jitter(last(sim.series.tonnes), 60, 380, 720)),
      mismatches: push(sim.series.mismatches, m.open),
      exposure: push(sim.series.exposure, m.exposureK),
      active: push(sim.series.active, m.active),
      avail: push(sim.series.avail, m.avail),
      fuel: push(sim.series.fuel, jitter(last(sim.series.fuel), 0.06, 1.4, 1.9)),
    },
    fleet,
  };
}
