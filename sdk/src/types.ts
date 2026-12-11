export interface ObjectType<A extends string = string, P = unknown> {
  readonly type: "object";
  readonly apiName: A;
  /** phantom: carries the props type, never set at runtime */
  readonly __props?: P;
}
export interface ActionType<A extends string = string, P = unknown> {
  readonly type: "action";
  readonly apiName: A;
  readonly __params?: P;
}

export type Osdk<P> = P & { $apiName: string; $primaryKey: string };

type Ops<V> = {
  $eq?: V; $ne?: V; $gt?: V; $gte?: V; $lt?: V; $lte?: V;
  $in?: V[]; $isNull?: boolean;
} & ([NonNullable<V>] extends [string] ? { $contains?: string; $startsWith?: string } : unknown);

export type WhereClause<P> = {
  [K in keyof P]?: Ops<NonNullable<P[K]>>;
} & { $and?: WhereClause<P>[]; $or?: WhereClause<P>[]; $not?: WhereClause<P> };

export interface OrderBy { field: string; direction: "asc" | "desc" }
export interface FetchPageArgs<P> {
  select?: (keyof P & string)[];
  orderBy?: OrderBy;
  pageSize?: number;
  pageToken?: string;
}
export interface Page<T> { data: T[]; nextPageToken: string | null }
export interface AggregateResult { data: { group: Record<string, unknown>; count: number }[] }

export interface ActionOptions { mode?: "VALIDATE_ONLY" | "APPLY"; returnEdits?: boolean; purpose: string }
export interface ActionResult {
  validation: { result: "VALID" | "INVALID"; errors: { parameter?: string; message: string }[] };
  edits: { objectType: string; primaryKey: string; property: string; oldValue: unknown; newValue: unknown }[] | null;
}

export class NaroApiError extends Error {
  constructor(public readonly status: number, public readonly body: unknown) {
    super(`Naro API error ${status}`);
    this.name = "NaroApiError";
  }
}
