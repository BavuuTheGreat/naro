import { describe, expect, it } from "vitest";
import { ovEn, ovMn } from "./ovoo-strings";
import { mkEn, mkMn } from "./marketing-strings";

describe("Ovoo copy", () => {
  it("has the same keys in EN and MN", () => {
    expect(Object.keys(ovMn).sort()).toEqual(Object.keys(ovEn).sort());
  });
  it("no longer describes coal custody; Örtöö does", () => {
    for (const s of [mkEn["prod.ovoo.desc"], mkMn["prod.ovoo.desc"], ...Object.values(ovEn)]) expect(s).not.toMatch(/custody|customs|weighbridge/i);
    expect(mkEn["prod.ortoo.desc"]).toMatch(/custody/i);
  });
  it("keeps the four stat sources", () => {
    expect([ovEn["ovoo.s1.src"], ovEn["ovoo.s2.src"], ovEn["ovoo.s3.src"], ovEn["ovoo.s4.src"]].join()).toMatch(/ILO, 2024/);
  });
});
