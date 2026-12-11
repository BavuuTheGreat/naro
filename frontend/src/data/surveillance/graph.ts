import type { CaseFile, Entity, EntityKind, Link } from "./types";

/** Stable 3-hex alias so the same person always reads as the same "Person #A3F". */
export function alias(id: string, caseId = "") {
  let h = 2166136261;
  for (const ch of caseId + id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 0xfff).toString(16).toUpperCase().padStart(3, "0");
}

export const isSensitive = (e: Entity) => e.secret !== undefined;
export const revealKey = (caseId: string, entityId: string) => `${caseId}:${entityId}`;

export function maskLabel(e: Entity, caseId: string) {
  if (e.kind === "person") return `Person #${alias(e.id, caseId)}`;
  if (e.kind === "phone") return `${e.label.slice(0, 4)} •••• ••${e.label.slice(-2)}`;
  return e.label;
}
export function maskProps(e: Entity): Record<string, string> {
  if (e.kind !== "person") return e.props;
  return Object.fromEntries(Object.entries(e.props).map(([k, v]) => [k, k === "National ID" ? "••••••••••" : v]));
}

export interface GNode { id: string; kind: EntityKind; label: string; revealed: boolean; degree: number }
export interface GLink { id: string; source: string; target: string; rel: Link["rel"] }
export interface Graph { nodes: GNode[]; links: GLink[] }

/** Builds the graph for one case; masks sensitive labels unless that entity was revealed. Drops links to unknown entities. */
export function buildGraph(c: CaseFile, revealed: Record<string, true>): Graph {
  const ids = new Set(c.entities.map((x) => x.id));
  const links = c.links.filter((k) => ids.has(k.source) && ids.has(k.target) && k.source !== k.target).map((k, i) => ({ id: `${c.id}-l${i}`, ...k }));
  const degree = new Map<string, number>();
  for (const k of links) { degree.set(k.source, (degree.get(k.source) ?? 0) + 1); degree.set(k.target, (degree.get(k.target) ?? 0) + 1); }
  const nodes = c.entities.map((x) => {
    const open = !isSensitive(x) || !!revealed[revealKey(c.id, x.id)];
    return { id: x.id, kind: x.kind, label: open ? x.label : maskLabel(x, c.id), revealed: isSensitive(x) && open, degree: degree.get(x.id) ?? 0 };
  });
  return { nodes, links };
}

export const neighbours = (g: Graph, id: string) =>
  g.links.filter((k) => k.source === id || k.target === id).map((k) => ({ rel: k.rel, node: g.nodes.find((n) => n.id === (k.source === id ? k.target : k.source))! }));
