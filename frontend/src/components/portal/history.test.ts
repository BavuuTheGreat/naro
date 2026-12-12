import { describe, expect, it } from "vitest";
import { latest } from "@/data/ovoo/guards";
import { actionLabel, formatEntries, relative, roleLabel, runLatest, whenUb, type Page, type RawEntry } from "./history";
import { pEn, pMn } from "@/lib/portal-strings";

const now = Date.parse("2026-12-11T10:00:00Z");
const raw: RawEntry = { at: "2026-12-11T09:55:00Z", accessorName: "Safety Officer Bat", accessorRoles: ["safety_officer", "worker"], action: "objects.read", purpose: "incident_investigation", caseId: "CASE-0001", objectType: "Incident" };

describe("access history", () => {
  it("formats_entries_and_empty_state", () => {
    expect(formatEntries([], now, "en")).toEqual([]);
    expect(pEn["portal.empty"]).toBe("No one has accessed your records.");
    expect(pMn["portal.empty"]).not.toBe("");
    expect(formatEntries([raw, { ...raw, caseId: null, purpose: "weird", action: "x.y" }], now, "en")).toEqual([
      { key: "0", when: "2026-12-11 17:55", rel: "5 min ago", who: "Safety Officer Bat", roles: "Safety officer, Worker", what: "Viewed records", purpose: "Incident investigation", caseId: "CASE-0001" },
      { key: "1", when: "2026-12-11 17:55", rel: "5 min ago", who: "Safety Officer Bat", roles: "Safety officer, Worker", what: "x.y", purpose: "weird", caseId: "—" },
    ]);
  });
  it("shows time in Ulaanbaatar", () => expect(whenUb("2026-12-31T20:30:00Z")).toBe("2027-01-01 04:30"));
  it("relative time", () => {
    expect(relative(now - 30_000, now, "en")).toBe("just now");
    expect(relative(now - 3 * 3600_000, now, "en")).toBe("3 h ago");
    expect(relative(now - 2 * 86400_000, now, "mn")).toBe("2 өдрийн өмнө");
    expect(relative(now + 5000, now, "en")).toBe("just now");
  });
  it("maps roles and actions, unknown stays raw", () => {
    expect(roleLabel("case_approver", "en")).toBe("Case approver");
    expect(roleLabel("zzz", "en")).toBe("zzz");
    expect(actionLabel("objects.search", "en")).toBe("Searched records");
    expect(actionLabel("ai.recommend", "en")).toBe("AI recommendation");
    expect(actionLabel("erasure", "mn")).not.toBe("erasure");
    expect(actionLabel("nope", "mn")).toBe("nope");
  });
  it("has same keys in EN and MN", () => expect(Object.keys(pMn).sort()).toEqual(Object.keys(pEn).sort()));
  it("whenUb returns raw string when unparsable", () => expect(whenUb("not a date")).toBe("not a date"));
  it("late_page_for_previous_user_is_ignored", async () => {
    const guard = latest();
    const shown: string[] = [];
    const page = (n: string): Page => ({ data: [], nextPageToken: n });
    const fetchFor = (n: string, ms: number) => () => new Promise<Page>((r) => setTimeout(() => r(page(n)), ms));
    const a = runLatest(guard, fetchFor("A", 30), (p) => shown.push(p.nextPageToken!), () => shown.push("err"));
    guard.cancel(); // sign-in switch to B
    const b = runLatest(guard, fetchFor("B", 5), (p) => shown.push(p.nextPageToken!), () => shown.push("err"));
    await Promise.all([a, b]);
    expect(shown).toEqual(["B"]);
    const c = runLatest(guard, () => Promise.reject(new Error("x")), () => shown.push("ok"), () => shown.push("err"));
    guard.cancel();
    await c;
    expect(shown).toEqual(["B"]); // late errors dropped too
  });
});
