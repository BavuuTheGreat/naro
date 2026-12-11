export type LngLat = [number, number];

export type IncidentType = "collision" | "theft" | "disturbance" | "fire" | "medical" | "vandalism";
export type IncidentStatus = "new" | "dispatched" | "onscene" | "resolved";
export type UnitKind = "patrol" | "ambulance" | "fire" | "rescue";
export type UnitStatus = "available" | "enroute" | "onscene" | "returning";

export interface TimelineEvent { t: number; kind: "created" | "camera" | "dispatched" | "arrived" | "resolved"; text: string }

export interface Incident {
  id: string;
  type: IncidentType;
  severity: 1 | 2 | 3 | 4; // 4 = critical
  status: IncidentStatus;
  lng: number;
  lat: number;
  place: string;
  district: string;
  createdAt: number; // sim epoch ms
  arrivedAt: number | null;
  resolvedAt: number | null;
  onsceneTicks: number;
  units: string[];
  cameras: string[]; // linked camera ids, nearest first
  timeline: TimelineEvent[];
  /** Counts only. Never identities. */
  detect: { vehicles: number; crowd: number };
}

export interface Unit {
  id: string;
  kind: UnitKind;
  status: UnitStatus;
  lng: number;
  lat: number;
  prevLng: number;
  prevLat: number;
  homeLng: number;
  homeLat: number;
  /** incident id (city) or sos id (rural) */
  target: string | null;
  base?: string;
}

export interface Camera { id: string; name: string; lng: number; lat: number; online: boolean; district: string }

export type SosStatus = "incoming" | "assigned" | "rescued" | "lost";
export interface Sos {
  id: string;
  lng: number;
  lat: number;
  near: string;
  cause: "blizzard" | "extreme cold" | "vehicle stuck" | "livestock loss";
  tempC: number;
  people: number;
  livestock: number;
  battery: number;
  accuracyM: number;
  createdTick: number;
  status: SosStatus;
  unitId: string | null;
}

export type AuditAction = "case.open" | "case.denied" | "identity.reveal" | "identity.remask" | "incident.dispatch" | "rescue.assign";
export interface AuditEntry { id: string; t: number; user: string; action: AuditAction; target: string; purpose: string }

export type EntityKind = "person" | "vehicle" | "phone" | "location" | "event";
export type Rel = "owns" | "drives" | "called" | "seen_at" | "involved_in" | "associated" | "lives_at";
export interface Entity { id: string; kind: EntityKind; label: string; /** sensitive value (person name / phone) */ secret?: string; props: Record<string, string> }
export interface Link { source: string; target: string; rel: Rel }
export interface CaseEvent { t: number; text: string; entities: string[] }
export interface CaseFile { id: string; title: string; district: string; opened: string; entities: Entity[]; links: Link[]; events: CaseEvent[] }

export interface SurvState {
  seed: number;
  tick: number;
  clock: number;
  nextId: number;
  nextSosId: number;
  incidents: Incident[];
  units: Unit[];
  cameras: Camera[];
  sos: Sos[];
  rescue: Unit[];
  audit: AuditEntry[];
  /** caseId -> stated purpose */
  access: Record<string, string>;
  /** `${caseId}:${entityId}` -> true */
  revealed: Record<string, true>;
  series: { incidents: number[]; response: number[]; cameras: number[]; cases: number[]; sos: number[] };
  respTimes: number[];
}
