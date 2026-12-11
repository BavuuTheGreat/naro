import { detectMismatches } from "./detect";
import { BORDERS } from "./geo";
import type { MismatchType, Shipment } from "./types";

/** MOCK assistant: scripted queries over the in-memory shipments. No model is called. */
export interface Source { kind: "WeighbridgeTicket" | "ExchangeLot" | "CustomsDeclaration" | "Shipment" | "Payment"; id: string }
export interface Answer { steps: string[]; answer: string; sources: Source[] }
export interface Script { id: string; prompt: string; keywords: string[]; run: (s: Shipment[]) => Answer }

const withType = (ss: Shipment[], ...types: MismatchType[]) =>
  ss.filter((s) => detectMismatches(s).some((m) => types.includes(m.type)));

const list = (ss: Shipment[]) => ss.slice(0, 4).map((s) => s.id).join(", ") + (ss.length > 4 ? ` +${ss.length - 4} more` : "");

export const SCRIPTS: Script[] = [
  {
    id: "drift",
    prompt: "Which shipments exceed the 2% weight tolerance?",
    keywords: ["weight", "drift", "tolerance", "tonne"],
    run: (ss) => {
      const hit = withType(ss, "weight_drift");
      return {
        steps: [
          "Parse intent: Shipment where |customs tonnes − ticket tonnes| / ticket tonnes > 2%",
          "Traverse ontology: Shipment → WeighbridgeTicket, Shipment → CustomsDeclaration",
          `Compare ${ss.filter((s) => s.status === "queued" || s.status === "crossed").length} shipments at or past the border`,
          `${hit.length} breach the tolerance; rank by drift`,
        ],
        answer: hit.length ? `${hit.length} shipments exceed 2%: ${list(hit)}. Customs weights are above mine-scale weights, which points to loading beyond the ticketed amount or a ticket not yet issued.` : "No shipment exceeds the tolerance right now.",
        sources: hit.slice(0, 4).flatMap((s) => [{ kind: "WeighbridgeTicket" as const, id: s.ticketId }, { kind: "CustomsDeclaration" as const, id: s.customsId }]),
      };
    },
  },
  {
    id: "pay",
    prompt: "Which exchange lots are unpaid or underpaid?",
    keywords: ["pay", "lot", "unpaid", "exposure", "money"],
    run: (ss) => {
      const hit = withType(ss, "payment_missing", "payment_underpaid");
      const exposure = hit.reduce((a, s) => a + s.ticketTonnes * (s.lotPriceUsdPerT ?? 0) - (s.paidUsd ?? 0), 0);
      return {
        steps: [
          "Parse intent: ExchangeLot with payment missing or below lot price",
          "Traverse ontology: ExchangeLot → Payment, ExchangeLot → Shipment",
          "Filter lots past the 2-day payment window",
          `Sum shortfall across ${hit.length} lots`,
        ],
        answer: `${hit.length} lots are unpaid or underpaid, shortfall about $${Math.round(exposure).toLocaleString("en-US")}. Affected: ${list(hit)}.`,
        sources: hit.slice(0, 4).map((s) => ({ kind: "ExchangeLot" as const, id: s.lotId ?? s.id })),
      };
    },
  },
  {
    id: "queue",
    prompt: "What is waiting at Gashuunsukhait?",
    keywords: ["queue", "border", "gashuunsukhait", "waiting"],
    run: (ss) => {
      const gsh = BORDERS[0].id;
      const q = ss.filter((s) => s.borderId === gsh && s.status === "queued");
      const inbound = ss.filter((s) => s.borderId === gsh && s.status === "in_transit");
      const noAgv = q.filter((s) => !s.agvPassed);
      return {
        steps: [
          "Parse intent: Shipment at BorderCrossing Gashuunsukhait",
          "Traverse ontology: BorderCrossing → Shipment → Truck",
          "Group by status: queued vs inbound",
          "Check AGV checkpoint state for queued trucks",
        ],
        answer: `${q.length} trucks queued (${q.reduce((a, s) => a + s.ticketTonnes, 0).toFixed(0)} t), ${inbound.length} inbound. ${noAgv.length ? `${noAgv.length} have not passed AGV.` : "All queued trucks have passed AGV."}`,
        sources: q.slice(0, 4).map((s) => ({ kind: "Shipment" as const, id: s.id })),
      };
    },
  },
];

export function answerFor(text: string, ss: Shipment[]): { script: Script | null; answer: Answer } {
  const q = text.toLowerCase();
  const script = SCRIPTS.find((s) => s.prompt.toLowerCase() === q) ?? SCRIPTS.find((s) => s.keywords.some((k) => q.includes(k))) ?? null;
  if (script) return { script, answer: script.run(ss) };
  return {
    script: null,
    answer: { steps: ["Parse intent: no scripted query matches"], answer: "This is a mock assistant with three scripted queries. Pick one of the suggestions above.", sources: [] },
  };
}
