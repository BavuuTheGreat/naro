import { describe, expect, it } from "vitest";
import { CASES } from "./cases";
import { alias, buildGraph, neighbours } from "./graph";

describe("buildGraph", () => {
  const c = CASES[0];
  it("masks person names and partially masks phones by default", () => {
    const g = buildGraph(c, {});
    const p = g.nodes.find((n) => n.id === "p1")!;
    expect(p.label).toBe(`Person #${alias("p1", c.id)}`);
    expect(p.label).not.toContain("Ganbold");
    expect(g.nodes.find((n) => n.id === "ph1")!.label).toMatch(/^\+976 •+ ••21$/);
    expect(g.nodes.find((n) => n.id === "v1")!.label).toBe("4821 УБА");
  });
  it("shows the real label only for revealed entities", () => {
    const g = buildGraph(c, { "CASE-2041:p1": true });
    expect(g.nodes.find((n) => n.id === "p1")).toMatchObject({ label: "Bat-Erdene Ganbold", revealed: true });
    expect(g.nodes.find((n) => n.id === "p2")!.revealed).toBe(false);
  });
  it("alias is stable and 3 hex chars", () => {
    expect(alias("p1", "CASE-2041")).toBe(alias("p1", "CASE-2041"));
    expect(alias("p1", "CASE-2041")).toMatch(/^[0-9A-F]{3}$/);
  });
  it("computes degree and drops dangling or self links", () => {
    const g = buildGraph({ ...c, links: [...c.links, { source: "p1", target: "ghost", rel: "associated" }, { source: "p1", target: "p1", rel: "associated" }] }, {});
    expect(g.links).toHaveLength(c.links.length);
    expect(g.nodes.find((n) => n.id === "p1")!.degree).toBe(c.links.filter((k) => k.source === "p1" || k.target === "p1").length);
    expect(neighbours(g, "ph1").map((x) => x.node.id).sort()).toEqual(["p1", "ph2", "ph3"]);
  });
  it("every seeded case references only known entities", () => {
    for (const k of CASES) {
      const ids = new Set(k.entities.map((x) => x.id));
      expect(buildGraph(k, {}).links).toHaveLength(k.links.length);
      k.events.forEach((ev) => ev.entities.forEach((id) => expect(ids.has(id)).toBe(true)));
    }
  });
});
