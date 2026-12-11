// Ontology: object types + links (ids are the link keys)
export interface Mine { id: string; name: string; company: string; lat: number; lng: number }
export interface Stockpile { id: string; mineId: string; name: string; tonnes: number }
export interface WeighbridgeTicket { id: string; stockpileId: string; mineId: string; tonnes: number; time: string }
export interface ExchangeLot { id: string; mineId: string; buyer: string; priceUsdPerT: number; tonnes: number }
export interface Truck { id: string; plate: string; carrier: string }
export interface BorderCrossing { id: string; name: string; lat: number; lng: number }
export interface Payment { id: string; lotId: string; amountUsd: number; paidAt: string }
export type MismatchType = 'weight_drift' | 'wrong_goods' | 'no_lot' | 'agv_skipped' | 'payment'
export type ShipmentStatus = 'loading' | 'in_transit' | 'queued_at_border' | 'crossed'
export interface Shipment {
  id: string
  ticketId: string
  lotId: string | null // null = crossed with no exchange lot
  truckId: string
  borderId: string
  mineId: string
  status: ShipmentStatus
  progress: number // 0..1 along mine -> border route (map only)
  agvPassTime: string | null // null = AGV checkpoint skipped
  customsDeclId: string
  declaredTonnes: number
  declaredGoods: string
  crossedAt: string | null
}
export type ObjectType = 'Mine' | 'Stockpile' | 'WeighbridgeTicket' | 'ExchangeLot' | 'Truck' | 'Shipment' | 'BorderCrossing' | 'Payment'
export interface AuditEntry { id: number; who: string; action: string; objectId: string; purpose: string; at: string }
