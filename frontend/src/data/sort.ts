export type SortDir = "asc" | "desc";

/** Stable sort by a key; nulls always last, strings compared with numeric collation. */
export function sortBy<T>(rows: readonly T[], get: (r: T) => string | number | null, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, v: get(r) }))
    .sort((a, b) => {
      if (a.v === null && b.v === null) return a.i - b.i;
      if (a.v === null) return 1;
      if (b.v === null) return -1;
      const c =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : String(a.v).localeCompare(String(b.v), "en", { numeric: true });
      return c !== 0 ? c * sign : a.i - b.i;
    })
    .map((x) => x.r);
}
