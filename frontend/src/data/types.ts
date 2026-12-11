export type ShipmentStatus = "loading" | "in_transit" | "queued" | "crossed";
export type MismatchType =
  | "weight_drift"
  | "wrong_goods"
  | "no_lot"
  | "agv_skipped"
  | "payment_missing"
  | "payment_underpaid";
export type Severity = "critical" | "warning" | "info";

export interface Mine { id: string; name: string; company: string; lat: number; lng: number }
export interface Border { id: string; name: string; lat: number; lng: number }

/** One coal consignment from stockpile to customs, with the records that must agree. */
export interface Shipment {
  id: string;
  mineId: string;
  borderId: string;
  truckPlate: string;
  carrier: string;
  ticketId: string;
  ticketTonnes: number; // mine weighbridge
  lotId: string | null; // exchange lot; null = none
  buyer: string | null;
  lotPriceUsdPerT: number | null;
  customsId: string;
  declaredTonnes: number | null; // null until customs declaration filed
  hsCode: string;
  agvPassed: boolean;
  paymentDue: boolean;
  paidUsd: number | null;
  status: ShipmentStatus;
  progress: number; // 0..1 mine -> border
  departedAt: string;
}

export interface Mismatch { type: MismatchType; severity: Severity; detail: string }

export interface Alert {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  at: string;
  ref?: string; // shipment id
}
