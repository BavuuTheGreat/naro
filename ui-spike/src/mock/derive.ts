import { borders, lots, mines, payments, shipments, stockpiles, tickets, trucks, NOW } from './data'
import type { MismatchType, ObjectType, Shipment } from './types'

export const byId = <T extends { id: string }>(a: T[], id: string | null) => (id ? a.find(x => x.id === id) : undefined)
export const ticketOf = (s: Shipment) => byId(tickets, s.ticketId)!
export const lotOf = (s: Shipment) => byId(lots, s.lotId)
export const paymentOf = (lotId: string | null) => payments.find(p => p.lotId === lotId)

// Mismatch detection is derived from the data, never stored.
export function detect(s: Shipment): MismatchType[] {
  const out: MismatchType[] = []
  const t = ticketOf(s), lot = lotOf(s)
  if (s.status === 'crossed' || s.status === 'queued_at_border') {
    if (Math.abs(s.declaredTonnes - t.tonnes) / t.tonnes > 0.02) out.push('weight_drift')
  }
  if (!s.declaredGoods.startsWith('Coal')) out.push('wrong_goods')
  if (!lot) out.push('no_lot')
  if (s.status === 'crossed' && !s.agvPassTime) out.push('agv_skipped')
  if (lot) {
    const due = new Date(t.time).getTime() < NOW - 2 * 24 * 3600_000
    const p = paymentOf(lot.id)
    if (due && (!p || p.amountUsd < lot.tonnes * lot.priceUsdPerT * 0.98)) out.push('payment')
  }
  return out
}

export type StageKey = 'ticket' | 'lot' | 'truck' | 'checkpoint' | 'customs' | 'payment'
export interface Stage { key: StageKey; ok: boolean; pending: boolean; detail: string; at?: string }
export function stages(s: Shipment): Stage[] {
  const t = ticketOf(s), lot = lotOf(s), p = paymentOf(s.lotId), m = detect(s)
  const reached = s.status === 'crossed'
  return [
    { key: 'ticket', ok: true, pending: false, detail: `${t.tonnes} t on mine scale`, at: t.time },
    { key: 'lot', ok: !!lot, pending: false, detail: lot ? `${lot.id} - ${lot.buyer}` : 'No exchange lot linked' },
    { key: 'truck', ok: true, pending: false, detail: `${byId(trucks, s.truckId)!.plate}` },
    { key: 'checkpoint', ok: !!s.agvPassTime, pending: !reached && !s.agvPassTime && m.indexOf('agv_skipped') < 0, detail: s.agvPassTime ? 'AGV pass recorded' : reached ? 'AGV checkpoint skipped' : 'Not yet reached', at: s.agvPassTime ?? undefined },
    { key: 'customs', ok: !m.includes('weight_drift') && !m.includes('wrong_goods'), pending: !reached && s.status !== 'queued_at_border', detail: `${s.declaredTonnes} t - ${s.declaredGoods}`, at: s.crossedAt ?? undefined },
    { key: 'payment', ok: !!p && !m.includes('payment'), pending: !p && !m.includes('payment'), detail: p ? `$${p.amountUsd.toLocaleString('en-US')}${m.includes('payment') ? ' (underpaid)' : ''}` : m.includes('payment') ? 'Payment missing' : 'Not yet due', at: p?.paidAt },
  ]
}

// generic object registry for the explorer
export interface Obj { type: ObjectType; id: string; title: string; props: Record<string, string | number>; links: { label: string; type: ObjectType; id: string }[] }
export function allObjects(): Obj[] {
  const o: Obj[] = []
  for (const m of mines) o.push({ type: 'Mine', id: m.id, title: m.name, props: { company: m.company, lat: m.lat, lng: m.lng }, links: [...stockpiles.filter(s => s.mineId === m.id).map(s => ({ label: 'Stockpile', type: 'Stockpile' as const, id: s.id })), ...shipments.filter(s => s.mineId === m.id).map(s => ({ label: 'Shipment', type: 'Shipment' as const, id: s.id }))] })
  for (const s of stockpiles) o.push({ type: 'Stockpile', id: s.id, title: s.name, props: { tonnes: s.tonnes }, links: [{ label: 'Mine', type: 'Mine', id: s.mineId }, ...tickets.filter(t => t.stockpileId === s.id).map(t => ({ label: 'Ticket', type: 'WeighbridgeTicket' as const, id: t.id }))] })
  for (const t of tickets) o.push({ type: 'WeighbridgeTicket', id: t.id, title: `Ticket ${t.id}`, props: { tonnes: t.tonnes, time: t.time }, links: [{ label: 'Stockpile', type: 'Stockpile', id: t.stockpileId }, ...shipments.filter(s => s.ticketId === t.id).map(s => ({ label: 'Shipment', type: 'Shipment' as const, id: s.id }))] })
  for (const l of lots) o.push({ type: 'ExchangeLot', id: l.id, title: `${l.id} (${l.buyer})`, props: { buyer: l.buyer, 'USD/t': l.priceUsdPerT, tonnes: l.tonnes }, links: [...shipments.filter(s => s.lotId === l.id).map(s => ({ label: 'Shipment', type: 'Shipment' as const, id: s.id })), ...payments.filter(p => p.lotId === l.id).map(p => ({ label: 'Payment', type: 'Payment' as const, id: p.id }))] })
  for (const t of trucks) o.push({ type: 'Truck', id: t.id, title: t.plate, props: { carrier: t.carrier }, links: shipments.filter(s => s.truckId === t.id).map(s => ({ label: 'Shipment', type: 'Shipment' as const, id: s.id })) })
  for (const b of borders) o.push({ type: 'BorderCrossing', id: b.id, title: b.name, props: { lat: b.lat, lng: b.lng }, links: shipments.filter(s => s.borderId === b.id).map(s => ({ label: 'Shipment', type: 'Shipment' as const, id: s.id })) })
  for (const p of payments) o.push({ type: 'Payment', id: p.id, title: `Payment ${p.id}`, props: { 'amount USD': p.amountUsd, paidAt: p.paidAt }, links: [{ label: 'Lot', type: 'ExchangeLot', id: p.lotId }] })
  for (const s of shipments) o.push({ type: 'Shipment', id: s.id, title: `Shipment ${s.id}`, props: { status: s.status, 'declared t': s.declaredTonnes, goods: s.declaredGoods, customs: s.customsDeclId }, links: [{ label: 'Ticket', type: 'WeighbridgeTicket', id: s.ticketId }, ...(s.lotId ? [{ label: 'Lot', type: 'ExchangeLot' as const, id: s.lotId }] : []), { label: 'Truck', type: 'Truck', id: s.truckId }, { label: 'Border', type: 'BorderCrossing', id: s.borderId }, { label: 'Mine', type: 'Mine', id: s.mineId }] })
  return o
}
