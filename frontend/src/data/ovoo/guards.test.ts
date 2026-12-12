import { describe, expect, it } from "vitest";
import { caseChanged, latest } from "./guards";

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
});
