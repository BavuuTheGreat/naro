import { describe, it, expect, vi } from "vitest";
import { createClient, compileWhere, NaroApiError } from "../src/index.ts";
import type { ObjectType, ActionType } from "../src/index.ts";

interface ShipmentProps { shipmentId: string; status: string; tonnage: number; driverName?: string | null }
const Shipment = { type: "object", apiName: "Shipment" } as const as ObjectType<"Shipment", ShipmentProps>;
interface ResolveParams { target: string; reason: string }
const resolveAlert = { type: "action", apiName: "resolveAlert" } as const as ActionType<"resolveAlert", ResolveParams>;

function mockFetch(body: unknown, status = 200) {
  return vi.fn(async (_u: string, _i?: RequestInit) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}
const id = async () => ({ "X-Naro-User": "admin" });

describe("where", () => {
  it("where_compiles_to_wire_json", () => {
    const w = compileWhere<ShipmentProps>({
      $and: [
        { status: { $eq: "OPEN" } },
        { $not: { tonnage: { $gt: 5, $lte: 10 } } },
        { $or: [{ driverName: { $isNull: true } }, { status: { $in: ["A", "B"] } }] },
      ],
    });
    expect(w).toEqual({
      type: "and",
      value: [
        { type: "eq", field: "status", value: "OPEN" },
        { type: "not", value: { type: "and", value: [
          { type: "gt", field: "tonnage", value: 5 },
          { type: "lte", field: "tonnage", value: 10 },
        ] } },
        { type: "or", value: [
          { type: "isNull", field: "driverName", value: true },
          { type: "in", field: "status", value: ["A", "B"] },
        ] },
      ],
    });
  });
});

describe("client", () => {
  it("fetchPage_posts_objectSet_and_returns_page", async () => {
    const f = mockFetch({ data: [{ $apiName: "Shipment", $primaryKey: "S1", status: "OPEN" }], nextPageToken: "tok" });
    vi.stubGlobal("fetch", f);
    const c = createClient("http://h:8080/", "coal", id);
    const page = await c(Shipment).where({ status: { $eq: "OPEN" } }).pivotTo("lot")
      .fetchPage({ select: ["status"], orderBy: { field: "status", direction: "asc" }, pageSize: 10 });
    expect(page.nextPageToken).toBe("tok");
    expect(page.data[0].$primaryKey).toBe("S1");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("http://h:8080/v1/ontologies/coal/objectSets/loadObjects");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["X-Naro-User"]).toBe("admin");
    expect(JSON.parse(init?.body as string)).toEqual({
      objectSet: { type: "searchAround", link: "lot", objectSet: {
        type: "filter", objectSet: { type: "base", objectType: "Shipment" },
        where: { type: "eq", field: "status", value: "OPEN" } } },
      select: ["status"], orderBy: { field: "status", direction: "asc" }, pageSize: 10,
    });
  });

  it("aggregate_and_fetchOne", async () => {
    const f = mockFetch({ data: [{ group: { status: "OPEN" }, count: 3 }] });
    vi.stubGlobal("fetch", f);
    const c = createClient("http://h", "coal", id);
    const r = await c(Shipment).aggregate({ groupBy: ["status"] });
    expect(r.data[0].count).toBe(3);
    expect(JSON.parse(f.mock.calls[0][1]?.body as string).groupBy).toEqual([{ field: "status" }]);
    const g = mockFetch({ $apiName: "Shipment", $primaryKey: "a/b" });
    vi.stubGlobal("fetch", g);
    await c(Shipment).fetchOne("a/b");
    expect(g.mock.calls[0][0]).toBe("http://h/v1/ontologies/coal/objects/Shipment/a%2Fb");
  });

  it("applyAction_sends_purpose", async () => {
    const f = mockFetch({ validation: { result: "VALID", errors: [] }, edits: null });
    vi.stubGlobal("fetch", f);
    const c = createClient("http://h", "coal", id);
    await c(resolveAlert).applyAction({ target: "S1", reason: "long enough reason" }, { purpose: "audit purpose text" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("http://h/v1/ontologies/coal/actions/resolveAlert/apply");
    expect(JSON.parse(init?.body as string)).toEqual({
      parameters: { target: "S1", reason: "long enough reason" },
      options: { mode: "APPLY", returnEdits: false },
      purpose: "audit purpose text",
    });
  });

  it("non_2xx_throws_NaroApiError", async () => {
    vi.stubGlobal("fetch", mockFetch({ error: "UNKNOWN_PROPERTY", property: "x" }, 400));
    const c = createClient("http://h", "coal", id);
    const e = await c(Shipment).fetchPage({}).catch((x) => x);
    expect(e).toBeInstanceOf(NaroApiError);
    expect(e.status).toBe(400);
    expect(e.body).toEqual({ error: "UNKNOWN_PROPERTY", property: "x" });
  });

  it("non_json_error_body_throws_NaroApiError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Bad Gateway</html>", { status: 502 })));
    const c = createClient("http://h", "coal", id);
    const e = await c(Shipment).fetchPage({}).catch((x) => x);
    expect(e).toBeInstanceOf(NaroApiError);
    expect(e.status).toBe(502);
    expect(e.body).toBe("<html>Bad Gateway</html>");
  });
});
