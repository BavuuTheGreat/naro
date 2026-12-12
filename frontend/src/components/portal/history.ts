// Worker access history: wire shape, plain-word labels, Ulaanbaatar time. Backend: GET /v1/me/access-history (role worker only).
import { PURPOSES } from "@/data/ovoo/adapters";
import type { latest } from "@/data/ovoo/guards";
import type { Lang } from "@/lib/i18n";

export interface RawEntry { at: string; accessorName: string; accessorRoles: string[]; action: string; purpose: string; caseId: string | null; objectType: string }
export interface Row { key: string; when: string; rel: string; who: string; roles: string; what: string; purpose: string; caseId: string }
export interface Page { data: RawEntry[]; nextPageToken: string | null }

const ROLES: Record<string, [string, string]> = {
  safety_officer: ["Safety officer", "Аюулгүй байдлын ажилтан"],
  supervisor: ["Supervisor", "Ахлагч"],
  ops_manager: ["Operations manager", "Үйл ажиллагааны менежер"],
  case_approver: ["Case approver", "Хэрэг батлагч"],
  reviewer: ["Reviewer", "Хянагч"],
  admin: ["Administrator", "Админ"],
  worker: ["Worker", "Ажилтан"],
};
const ACTIONS: Record<string, [string, string]> = {
  "objects.read": ["Viewed records", "Бүртгэл үзсэн"],
  "objects.search": ["Searched records", "Бүртгэл хайсан"],
  "objects.aggregate": ["Summarised records", "Бүртгэлийг нэгтгэсэн"],
  "ai.recommend": ["AI recommendation", "AI зөвлөмж"],
  "ai.decision": ["Decision on AI recommendation", "AI зөвлөмжийн шийдвэр"],
  "case.open": ["Opened a case", "Хэрэг нээсэн"],
  "case.approve": ["Approved a case", "Хэрэг баталсан"],
  "case.close": ["Closed a case", "Хэрэг хаасан"],
  erasure: ["Erased records", "Бүртгэл устгасан"],
};
const i = (l: Lang) => (l === "mn" ? 1 : 0);
export const roleLabel = (r: string, l: Lang) => ROLES[r]?.[i(l)] ?? r;
export const actionLabel = (a: string, l: Lang) => ACTIONS[a]?.[i(l)] ?? a;
export const purposeLabel = (p: string, l: Lang) => { const x = PURPOSES.find((q) => q.id === p); return x ? x[l] : p; };

const p2 = (n: number) => String(n).padStart(2, "0");
/** Asia/Ulaanbaatar is UTC+8 with no DST. */
export const whenUb = (iso: string) => {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  const d = new Date(ms + 8 * 3600_000);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
};
export function relative(ms: number, now: number, l: Lang): string {
  const m = Math.floor((now - ms) / 60_000);
  if (m < 1) return l === "mn" ? "дөнгөж сая" : "just now";
  if (m < 60) return l === "mn" ? `${m} минутын өмнө` : `${m} min ago`;
  if (m < 1440) return l === "mn" ? `${Math.floor(m / 60)} цагийн өмнө` : `${Math.floor(m / 60)} h ago`;
  return l === "mn" ? `${Math.floor(m / 1440)} өдрийн өмнө` : `${Math.floor(m / 1440)} d ago`;
}

export const formatEntries = (rs: RawEntry[], now: number, l: Lang, from = 0): Row[] => rs.map((r, n) => ({
  key: String(from + n), when: whenUb(r.at), rel: relative(Date.parse(r.at), now, l), who: r.accessorName,
  roles: r.accessorRoles.map((x) => roleLabel(x, l)).join(", "), what: actionLabel(r.action, l), purpose: purposeLabel(r.purpose, l), caseId: r.caseId || "—",
}));

/** Dev identities only (backend dev seed); real auth is OIDC, later. */
export const DEV_WORKERS = ["w.0001", "sup.w2"] as const;

export class HistoryError extends Error { constructor(readonly status: number) { super(String(status)); } }

export async function fetchHistory(user: string, token: string | null): Promise<Page> {
  const base = (process.env.NEXT_PUBLIC_NARO_API ?? "").replace(/\/+$/, "");
  const q = new URLSearchParams({ pageSize: "50", ...(token ? { pageToken: token } : {}) });
  const res = await fetch(`${base}/v1/me/access-history?${q}`, { headers: { "X-Naro-User": user } }); // X-Naro-User: dev identity only
  if (!res.ok) throw new HistoryError(res.status);
  return (await res.json()) as Page;
}

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
/** Three made-up rows, shown only in demo mode under an "Illustrative example" label. */
export const demoEntries = (): RawEntry[] => [
  { at: ago(25), accessorName: "Safety Officer Bat", accessorRoles: ["safety_officer"], action: "objects.read", purpose: "incident_investigation", caseId: "CASE-0001", objectType: "Incident" },
  { at: ago(60 * 20), accessorName: "Supervisor Tuya", accessorRoles: ["supervisor"], action: "objects.search", purpose: "mine_safety", caseId: null, objectType: "Incident" },
  { at: ago(60 * 24 * 3), accessorName: "Ops Manager Ganaa", accessorRoles: ["ops_manager"], action: "ai.recommend", purpose: "operations", caseId: null, objectType: "SafetyRisk" },
];

/** Run a load; hand the result to ok/err only if no newer begin() or cancel() happened meanwhile (user switch, sign-out, newer request). */
export async function runLatest(guard: ReturnType<typeof latest>, load: () => Promise<Page>, ok: (p: Page) => void, err: (e: unknown) => void): Promise<void> {
  const t = guard.begin();
  try { const p = await load(); if (guard.isCurrent(t)) ok(p); } catch (e) { if (guard.isCurrent(t)) err(e); }
}
