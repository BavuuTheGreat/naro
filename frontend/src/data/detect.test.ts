import { describe, expect, it } from "vitest";
import { detectMismatches } from "./detect";
import type { Shipment } from "./types";

const base: Shipment = {
  id: "SHP-1", mineId: "M", borderId: "B", truckPlate: "1234 УБА", carrier: "C",
  ticketId: "WT-1", ticketTonnes: 40, lotId: "LOT-1", buyer: "B", lotPriceUsdPerT: 100,
  customsId: "CD-1", declaredTonnes: 40, hsCode: "270112", agvPassed: true,
  paymentDue: true, paidUsd: 4000, status: "crossed", progress: 1, departedAt: "2026-12-10T00:00:00Z",
};
const types = (s: Shipment, tol?: number) => detectMismatches(s, tol).map((m) => m.type);

describe("detectMismatches", () => {
  it("clean shipment has none", () => expect(types(base)).toEqual([]));
  it("flags weight drift above 2% only", () => {
    expect(types({ ...base, declaredTonnes: 40.7 })).toEqual([]); // 1.75%
    expect(types({ ...base, declaredTonnes: 41.0 })).toEqual(["weight_drift"]); // 2.5%
    expect(types({ ...base, declaredTonnes: 41.0 }, 0.05)).toEqual([]);
  });
  it("is critical when drift is more than double the tolerance", () => {
    expect(detectMismatches({ ...base, declaredTonnes: 43 })[0].severity).toBe("critical");
  });
  it("flags non-coal HS code", () => expect(types({ ...base, hsCode: "720110" })).toEqual(["wrong_goods"]));
  it("flags missing lot at the border but not in transit", () => {
    const noLot = { ...base, lotId: null, lotPriceUsdPerT: null, buyer: null, declaredTonnes: null };
    expect(types({ ...noLot, status: "queued" })).toEqual(["no_lot"]);
    expect(types({ ...noLot, status: "in_transit" })).toEqual([]);
  });
  it("flags skipped AGV only after crossing", () => {
    expect(types({ ...base, agvPassed: false })).toEqual(["agv_skipped"]);
    expect(types({ ...base, agvPassed: false, status: "queued" })).toEqual([]);
  });
  it("flags missing and underpaid payments, not undue ones", () => {
    expect(types({ ...base, paidUsd: null })).toEqual(["payment_missing"]);
    expect(types({ ...base, paidUsd: 3200 })).toEqual(["payment_underpaid"]);
    expect(types({ ...base, paidUsd: 3950 })).toEqual([]); // within 2%
    expect(types({ ...base, paidUsd: null, paymentDue: false })).toEqual([]);
  });
});
