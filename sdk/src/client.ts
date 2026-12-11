import { baseSet, ObjectSet, type Send } from "./objectSet.ts";
import { NaroApiError } from "./types.ts";
import type { ActionOptions, ActionResult, ActionType, ObjectType, Osdk } from "./types.ts";

export interface ObjectHandle<P> extends ObjectSet<P> {
  fetchOne(pk: string): Promise<Osdk<P>>;
}
export interface ActionHandle<Params> {
  applyAction(params: Params, opts: ActionOptions): Promise<ActionResult>;
}
export interface NaroClient {
  <A extends string, P>(t: ObjectType<A, P>): ObjectHandle<P>;
  <A extends string, P>(t: ActionType<A, P>): ActionHandle<P>;
}

export function createClient(
  baseUrl: string,
  ontology: string,
  identity: () => Promise<Record<string, string>>,
): NaroClient {
  const root = `${baseUrl.replace(/\/+$/, "")}/v1/ontologies/${encodeURIComponent(ontology)}`;
  const send: Send = async (method, path, body) => {
    const headers: Record<string, string> = { ...(await identity()) };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${root}/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try { parsed = JSON.parse(text); } catch { parsed = text; }
    }
    if (!res.ok) throw new NaroApiError(res.status, parsed);
    return parsed;
  };

  return ((t: ObjectType | ActionType) => {
    if (t.type === "action") {
      return {
        applyAction: (parameters: unknown, o: ActionOptions) =>
          send("POST", `actions/${encodeURIComponent(t.apiName)}/apply`, {
            parameters,
            options: { mode: o.mode ?? "APPLY", returnEdits: o.returnEdits ?? false },
            purpose: o.purpose,
          }),
      };
    }
    const set = baseSet(send, t);
    return Object.assign(Object.create(set), {
      fetchOne: (pk: string) =>
        send("GET", `objects/${encodeURIComponent(t.apiName)}/${encodeURIComponent(pk)}`),
    });
  }) as NaroClient;
}
