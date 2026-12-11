import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRINCIPLES } from "./principles";

// PRINCIPLES.md is the source of truth; the typed copy must contain exactly its text.
const md = readFileSync(new URL("../../../PRINCIPLES.md", import.meta.url), "utf8").replace(/\*\*/g, "").replace(/\s+/g, " ");

describe("principles copy matches PRINCIPLES.md", () => {
  for (const lang of ["en", "mn"] as const) {
    const p = PRINCIPLES[lang];
    const texts = [p.title, p.intro, p.didTitle, p.redTitle, p.outro, ...p.did.map((x) => `${x.t} ${x.d}`), ...p.red];
    it(`${lang}: every line is in the markdown`, () => {
      for (const t of texts) expect(md, t.slice(0, 40)).toContain(t);
    });
  }
  it("same number of principles and red lines in both languages", () => {
    expect(PRINCIPLES.en.did).toHaveLength(6);
    expect(PRINCIPLES.mn.did).toHaveLength(6);
    expect(PRINCIPLES.en.red).toHaveLength(4);
    expect(PRINCIPLES.mn.red).toHaveLength(4);
  });
});
