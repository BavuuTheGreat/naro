import { describe, expect, it } from "vitest";
import { pointInRing, snapToRing } from "@/lib/geo";
import { AIMAGS, MONGOLIA_OUTLINE } from "./mongolia";
import { LINKS, NODES } from "./network";

describe("hero network data", () => {
  it("has 22 admin-1 regions and a closed outline", () => {
    expect(AIMAGS).toHaveLength(22);
    expect(MONGOLIA_OUTLINE[0]).toEqual(MONGOLIA_OUTLINE.at(-1));
  });
  it("places every non-border node inside Mongolia", () => {
    for (const n of NODES.filter((n) => n.kind !== "border")) expect(pointInRing(n.at, MONGOLIA_OUTLINE), n.name).toBe(true);
  });
  it("border posts are within 1.2 degrees of the boundary", () => {
    for (const n of NODES.filter((n) => n.kind === "border")) {
      const s = snapToRing(n.at, MONGOLIA_OUTLINE);
      expect(Math.hypot(s[0] - n.at[0], s[1] - n.at[1]), n.name).toBeLessThan(1.2);
    }
  });
  it("links reference known nodes", () => {
    const ids = new Set(NODES.map((n) => n.id));
    for (const [a, b] of LINKS) { expect(ids.has(a), a).toBe(true); expect(ids.has(b), b).toBe(true); }
  });
});
