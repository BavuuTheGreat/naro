import type { AggregateResult, FetchPageArgs, ObjectType, Osdk, Page, WhereClause } from "./types.ts";

export type Json = Record<string, unknown>;
export type Send = (method: "GET" | "POST", path: string, body?: unknown) => Promise<unknown>;

const OPS = ["eq", "ne", "gt", "gte", "lt", "lte", "in", "isNull", "contains", "startsWith"];

export function compileWhere<P>(w: WhereClause<P>): Json {
  const parts: Json[] = [];
  for (const [key, val] of Object.entries(w as Record<string, unknown>)) {
    if (val === undefined) continue;
    if (key === "$and" || key === "$or") {
      parts.push({ type: key.slice(1), value: (val as WhereClause<P>[]).map(compileWhere) });
    } else if (key === "$not") {
      parts.push({ type: "not", value: compileWhere(val as WhereClause<P>) });
    } else {
      for (const [op, v] of Object.entries(val as Record<string, unknown>)) {
        const name = op.slice(1);
        if (!op.startsWith("$") || !OPS.includes(name)) throw new Error(`Unknown operator ${op} on ${key}`);
        parts.push({ type: name, field: key, value: v });
      }
    }
  }
  if (parts.length === 1) return parts[0];
  return { type: "and", value: parts };
}

export class ObjectSet<P> {
  constructor(private readonly send: Send, private readonly node: Json, private readonly apiName: string) {}

  where(w: WhereClause<P>): ObjectSet<P> {
    return new ObjectSet(this.send, { type: "filter", objectSet: this.node, where: compileWhere(w) }, this.apiName);
  }

  pivotTo(link: string): ObjectSet<Record<string, unknown>> {
    return new ObjectSet(this.send, { type: "searchAround", objectSet: this.node, link }, this.apiName);
  }

  fetchPage(args: FetchPageArgs<P> = {}): Promise<Page<Osdk<P>>> {
    return this.send("POST", "objectSets/loadObjects", { objectSet: this.node, ...args }) as Promise<Page<Osdk<P>>>;
  }

  aggregate(args: { groupBy?: (keyof P & string)[] } = {}): Promise<AggregateResult> {
    const body: Json = { objectSet: this.node };
    if (args.groupBy) body.groupBy = args.groupBy.map((field) => ({ field }));
    return this.send("POST", "objectSets/aggregate", body) as Promise<AggregateResult>;
  }
}

export function baseSet<P>(send: Send, t: ObjectType<string, P>): ObjectSet<P> {
  return new ObjectSet<P>(send, { type: "base", objectType: t.apiName }, t.apiName);
}
