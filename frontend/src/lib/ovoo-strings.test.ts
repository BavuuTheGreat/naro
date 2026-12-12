import { describe, expect, it } from "vitest";
import { ovEn, ovMn } from "./ovoo-strings";
import { PRODUCTS } from "./products";

describe("Products", () => {
  it("lists only Ovoo and Sakhius", () => {
    expect(PRODUCTS.map((p) => p.slug)).toEqual(["ovoo", "sakhius"]);
  });
});

describe("Ovoo copy", () => {
  it("has the same keys in EN and MN", () => {
    expect(Object.keys(ovMn).sort()).toEqual(Object.keys(ovEn).sort());
  });
  it("no longer describes coal custody", () => {
    for (const s of Object.values(ovEn)) expect(s).not.toMatch(/custody|customs|weighbridge/i);
  });
  it("keeps the four stat sources", () => {
    expect([ovEn["ovoo.s1.src"], ovEn["ovoo.s2.src"], ovEn["ovoo.s3.src"], ovEn["ovoo.s4.src"]].join()).toMatch(/ILO, 2024/);
  });
});
