import { describe, expect, it } from "vitest";
import { sortBy } from "./sort";

const rows = [{ id: "SHP-10", t: 5 }, { id: "SHP-2", t: null }, { id: "SHP-1", t: 5 }, { id: "SHP-3", t: 9 }];

describe("sortBy", () => {
  it("sorts numbers asc/desc with nulls last in both", () => {
    expect(sortBy(rows, (r) => r.t, "asc").map((r) => r.id)).toEqual(["SHP-10", "SHP-1", "SHP-3", "SHP-2"]);
    expect(sortBy(rows, (r) => r.t, "desc").map((r) => r.id)).toEqual(["SHP-3", "SHP-10", "SHP-1", "SHP-2"]);
  });
  it("uses numeric collation for ids", () => {
    expect(sortBy(rows, (r) => r.id, "asc").map((r) => r.id)).toEqual(["SHP-1", "SHP-2", "SHP-3", "SHP-10"]);
  });
  it("does not mutate input", () => {
    const copy = [...rows];
    sortBy(rows, (r) => r.id, "desc");
    expect(rows).toEqual(copy);
  });
});
