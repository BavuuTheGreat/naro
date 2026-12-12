import { describe, expect, it } from "vitest";
import { caseChanged, ifSame, latest } from "./guards";

describe("Ovoo guards", () => {
  it("explain_out_of_order_keeps_latest", async () => {
    const guard = latest();
    let shown: string | null = null;
    const explain = async (id: string, delay: number) => {
      const t = guard.begin();
      const rec = await new Promise<string>((r) => setTimeout(() => r(`rec-${id}`), delay));
      if (guard.isCurrent(t)) shown = rec; // same check as OvooDashboard.explain
    };
    await Promise.all([explain("A", 30), explain("B", 5)]); // B asked last, A resolves last
    expect(shown).toBe("rec-B"); // decide() acts on the shown rec's id, so Approve hits B
  });

  it("closing_the_panel_drops_in_flight_answers", async () => {
    const guard = latest();
    const t = guard.begin();
    guard.cancel();
    expect(guard.isCurrent(t)).toBe(false);
  });

  it("case_blur_without_change_is_ignored", () => {
    expect(caseChanged(" C-1 ", "C-1")).toBe(false);
    expect(caseChanged("C-2", "C-1")).toBe(true);
    expect(caseChanged("", "")).toBe(false);
  });

  it("late_decision_after_close_keeps_panel_closed", async () => {
    type S = { rec: { recId: string; status: string } | null };
    const guard = latest();
    let state: S | null = { rec: { recId: "REC-A", status: "PENDING" } };
    const t = guard.begin();
    const late = new Promise<void>((r) => setTimeout(r, 5)).then(() => {
      if (guard.isCurrent(t)) state = ifSame(state, "REC-A", (p) => ({ ...p, rec: { ...p.rec!, status: "APPROVED" } }));
    });
    guard.cancel(); state = null; // user closes the panel
    await late;
    expect(state).toBeNull();
  });

  it("late_decision_after_explaining_another_risk_shows_new_rec", () => {
    type S = { rec: { recId: string; status: string } | null };
    const state: S = { rec: { recId: "REC-B", status: "PENDING" } };
    // even if a token check were skipped, a result for REC-A cannot touch REC-B
    expect(ifSame(state, "REC-A", (p) => ({ ...p, rec: { ...p.rec!, status: "APPROVED" } }))).toBe(state);
    expect(ifSame(state, "REC-B", (p) => ({ ...p, rec: { ...p.rec!, status: "APPROVED" } }))?.rec?.status).toBe("APPROVED");
  });
});
