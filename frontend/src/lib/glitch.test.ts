import { describe, expect, it } from "vitest";
import { frame, GLYPHS, TICK_MS, totalTicks } from "./glitch";

const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe("glitch scheduler", () => {
  it("starts with nothing resolved and a scrambled window", () => {
    const f = frame("Every tonne", 0, seeded());
    expect(f.done).toBe("");
    expect(f.hot).toHaveLength(2);
    expect(f.finished).toBe(false);
  });
  it("resolves left to right, monotonically", () => {
    const t = "Бүх тонн, хилд хүртэл";
    let prev = 0;
    for (let i = 0; i <= totalTicks(t); i++) {
      const f = frame(t, i, seeded(i + 1));
      expect(t.startsWith(f.done)).toBe(true);
      expect(f.done.length).toBeGreaterThanOrEqual(prev);
      prev = f.done.length;
    }
  });
  it("ends on the exact final text, no scramble left (Cyrillic safe)", () => {
    for (const t of ["One platform.", "Нэг платформ", "01 / PRODUCTS ◆"]) {
      const f = frame(t, totalTicks(t), seeded());
      expect(f.done).toBe(t);
      expect(f.hot).toBe("");
      expect(f.finished).toBe(true);
    }
  });
  it("keeps spaces and only draws from the glyph pool", () => {
    const f = frame("a b c d e f", 0, seeded(), { hot: 11 });
    expect(f.hot).toHaveLength(11);
    for (const [i, c] of Array.from(f.hot).entries()) { if (i % 2) expect(c).toBe(" "); else { expect(GLYPHS).toContain(c.toUpperCase()); if (/\p{L}/u.test(c)) expect(c).toBe(c.toLowerCase()); } } // lowercase source -> lowercase glyph
  });
  it("long text finishes in bounded ticks", () => {
    expect(totalTicks("x".repeat(300)) * TICK_MS).toBeLessThanOrEqual(2600); // paced, but capped ~2.6s
  });
  it("is deterministic for a given seed", () => {
    expect(frame("Naro", 1, seeded(7))).toEqual(frame("Naro", 1, seeded(7)));
  });
});
