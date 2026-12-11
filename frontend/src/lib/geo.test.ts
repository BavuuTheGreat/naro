import { describe, expect, it } from "vitest";
import { makeProjection, pointInRing, ringToPath, scatterInRing, simplify, snapToRing, type Pt } from "./geo";

const square: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];

describe("simplify (Douglas-Peucker)", () => {
  it("drops collinear points, keeps corners", () => {
    const out = simplify([[0, 0], [1, 0], [2, 0], [3, 0], [3, 3]], 0.1);
    expect(out).toEqual([[0, 0], [3, 0], [3, 3]]);
  });
  it("keeps a point deviating more than tolerance", () => {
    expect(simplify([[0, 0], [5, 2], [10, 0]], 1)).toHaveLength(3);
    expect(simplify([[0, 0], [5, 0.5], [10, 0]], 1)).toHaveLength(2);
  });
});

describe("simplify closed ring", () => {
  it("keeps a closed square as a closed ring", () => {
    const out = simplify([[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5], [0, 0]], 0.1);
    expect(out[0]).toEqual(out.at(-1));
    expect(out).toHaveLength(5);
  });
});

describe("makeProjection", () => {
  const p = makeProjection({ minLng: 100, maxLng: 120, minLat: 40, maxLat: 50 }, 1000);
  it("puts bbox corners on the frame, north up", () => {
    const [x0, y0] = p.project(100, 50);
    const [x1, y1] = p.project(120, 40);
    expect([x0, y0]).toEqual([0, 0]);
    expect(x1).toBeCloseTo(1000);
    expect(y1).toBeCloseTo(p.height);
  });
  it("corrects longitude by cos(latitude)", () => {
    // 20 deg lng * cos(45) vs 10 deg lat => aspect ~1.414
    expect(1000 / p.height).toBeCloseTo(2 * Math.cos((45 * Math.PI) / 180), 1);
  });
});

describe("pointInRing", () => {
  it("separates inside from outside", () => {
    expect(pointInRing([5, 5], square)).toBe(true);
    expect(pointInRing([15, 5], square)).toBe(false);
  });
});

describe("ringToPath", () => {
  it("emits a closed SVG path", () => {
    expect(ringToPath([[0, 0], [1.234, 2], [3, 4.56]])).toBe("M0 0L1.2 2L3 4.6Z");
  });
});

describe("scatterInRing", () => {
  it("is deterministic, inside, and spaced", () => {
    const a = scatterInRing(square, 12, 7, 1.5);
    const b = scatterInRing(square, 12, 7, 1.5);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(5);
    for (const q of a) expect(pointInRing(q, square)).toBe(true);
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) expect(Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1])).toBeGreaterThanOrEqual(1.5);
  });
});

describe("snapToRing", () => {
  it("returns the closest ring vertex", () => {
    expect(snapToRing([9, 9.5], square)).toEqual([10, 10]);
  });
});
