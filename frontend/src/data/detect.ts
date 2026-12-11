import type { Mismatch, Shipment } from "./types";

export const COAL_HS_PREFIXES = ["2701", "2702", "2704"];
export const DEFAULT_TOLERANCE = 0.02;

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * Chain-of-custody rules (spec 5.5). Pure: same shipment in, same mismatches out.
 * Rules that need a border event only fire once the truck is queued at or past the border.
 */
export function detectMismatches(s: Shipment, tolerance = DEFAULT_TOLERANCE): Mismatch[] {
  const out: Mismatch[] = [];
  const atBorder = s.status === "queued" || s.status === "crossed";

  if (atBorder && s.declaredTonnes !== null) {
    const drift = Math.abs(s.declaredTonnes - s.ticketTonnes) / s.ticketTonnes;
    if (drift > tolerance) {
      out.push({
        type: "weight_drift",
        severity: drift > tolerance * 2 ? "critical" : "warning",
        detail: `Ticket ${s.ticketTonnes.toFixed(1)} t vs customs ${s.declaredTonnes.toFixed(1)} t (${pct(drift)})`,
      });
    }
  }
  if (atBorder && !COAL_HS_PREFIXES.some((p) => s.hsCode.startsWith(p))) {
    out.push({ type: "wrong_goods", severity: "critical", detail: `HS ${s.hsCode} is not a coal code` });
  }
  if (atBorder && s.lotId === null) {
    out.push({ type: "no_lot", severity: "critical", detail: "Border crossing with no exchange lot" });
  }
  if (s.status === "crossed" && !s.agvPassed) {
    out.push({ type: "agv_skipped", severity: "warning", detail: "AGV checkpoint not passed" });
  }
  if (s.lotId !== null && s.lotPriceUsdPerT !== null && s.paymentDue) {
    const expected = s.ticketTonnes * s.lotPriceUsdPerT;
    if (s.paidUsd === null) {
      out.push({ type: "payment_missing", severity: "critical", detail: `Payment of ${usd(expected)} overdue` });
    } else if (s.paidUsd < expected * (1 - tolerance)) {
      out.push({ type: "payment_underpaid", severity: "warning", detail: `Paid ${usd(s.paidUsd)} of ${usd(expected)}` });
    }
  }
  return out;
}
