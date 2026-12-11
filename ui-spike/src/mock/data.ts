import type { AuditEntry, BorderCrossing, ExchangeLot, Mine, Payment, Shipment, Stockpile, Truck, WeighbridgeTicket } from './types'

export const NOW = new Date('2026-12-10T12:00:00Z').getTime()
const H = 3600_000
const iso = (t: number) => new Date(t).toISOString()

let seed = 42
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]

export const mines: Mine[] = [
  { id: 'MINE-TTE', name: 'Tavan Tolgoi East pit', company: 'Gobi Coal LLC', lat: 43.6, lng: 105.5 },
  { id: 'MINE-UKH', name: 'Ukhaa Khudag', company: 'Khan Uul Mining LLC', lat: 43.55, lng: 105.35 },
  { id: 'MINE-NAR', name: 'Nariin Sukhait South', company: 'Altan Gobi Resources LLC', lat: 43.0, lng: 106.0 },
]
export const borders: BorderCrossing[] = [
  { id: 'BRD-GSH', name: 'Gashuunsukhait', lat: 42.25, lng: 106.0 },
  { id: 'BRD-SHV', name: 'Shiveekhuren', lat: 42.6, lng: 103.3 },
]
export const stockpiles: Stockpile[] = mines.flatMap((m, i) => [1, 2].map(n => ({ id: `SP-${m.id.slice(5)}-${n}`, mineId: m.id, name: `${m.name} stockpile ${n}`, tonnes: 8000 + i * 1500 + n * 900 })))
const buyers = ['Northern Steel Trading Co', 'Eastern Coke Works Ltd', 'Red River Metals Import', 'Bohai Energy Partners']
const carriers = ['Steppe Haulage LLC', 'Altai Transport LLC', 'Gobi Freight LLC', 'Khangai Logistics LLC']

export const trucks: Truck[] = []
export const tickets: WeighbridgeTicket[] = []
export const lots: ExchangeLot[] = []
export const payments: Payment[] = []
export const shipments: Shipment[] = []

// anomaly injected per shipment index (8 of 60)
const anomalies: Record<number, string> = { 3: 'weight', 11: 'goods', 17: 'nolot', 24: 'agv', 31: 'pay_missing', 38: 'weight', 45: 'pay_low', 52: 'goods' }

for (let i = 0; i < 60; i++) {
  const mine = mines[i % 3]
  const sp = stockpiles.filter(s => s.mineId === mine.id)[i % 2]
  const border = borders[i % 4 === 0 ? 1 : 0]
  const tonnes = Math.round((38 + rnd() * 10) * 10) / 10
  const t0 = NOW - (13 - Math.floor(i / 4.6)) * 24 * H + rnd() * 10 * H
  const truck: Truck = { id: `TRK-${100 + i}`, plate: `${String(1000 + Math.floor(rnd() * 8999))} УБА`, carrier: pick(carriers) }
  trucks.push(truck)
  const ticket: WeighbridgeTicket = { id: `WT-${5000 + i}`, stockpileId: sp.id, mineId: mine.id, tonnes, time: iso(t0) }
  tickets.push(ticket)
  const an = anomalies[i]
  const price = 90 + Math.round(rnd() * 20)
  const lot: ExchangeLot = { id: `MSE-LOT-${2200 + i}`, mineId: mine.id, buyer: pick(buyers), priceUsdPerT: price, tonnes }
  if (an !== 'nolot') {
    lots.push(lot)
    if (an !== 'pay_missing' && t0 < NOW - 2 * 24 * H) {
      const amt = Math.round(tonnes * price * (an === 'pay_low' ? 0.8 : 1))
      payments.push({ id: `PAY-${7000 + i}`, lotId: lot.id, amountUsd: amt, paidAt: iso(t0 + 3 * 24 * H) })
    } else if (an !== 'pay_missing') {
      // recent lots: payment not due yet -> treated as pending, no mismatch (see derive.ts)
    }
  }
  const age = NOW - t0
  const status = age > 30 * H ? 'crossed' : age > 20 * H ? 'queued_at_border' : age > 6 * H ? 'in_transit' : 'loading'
  const crossedAt = status === 'crossed' ? iso(t0 + (14 + rnd() * 16) * H) : null
  const drift = an === 'weight' ? 1.06 : 1 + (rnd() - 0.5) * 0.02
  shipments.push({
    id: `SHP-${1000 + i}`, ticketId: ticket.id, lotId: an === 'nolot' ? null : lot.id, truckId: truck.id, borderId: border.id, mineId: mine.id,
    status, progress: status === 'loading' ? 0.05 : status === 'in_transit' ? 0.2 + rnd() * 0.6 : 1,
    agvPassTime: an === 'agv' || status === 'loading' || status === 'in_transit' ? null : iso(t0 + 14 * H),
    customsDeclId: `CD-${border.id.slice(4)}-${90000 + i}`,
    declaredTonnes: Math.round(tonnes * drift * 10) / 10,
    declaredGoods: an === 'goods' ? 'Passenger vehicle' : 'Coal (HS 2701)',
    crossedAt,
  })
}
// in_transit / loading shipments have not reached AGV yet: not a skip
export const auditSeed: AuditEntry[] = [
  { id: 1, who: 'a.batbayar', action: 'Flagged for investigation', objectId: 'SHP-1003', purpose: 'Weight drift above 2% vs mine ticket', at: iso(NOW - 30 * H) },
  { id: 2, who: 's.oyunaa', action: 'Resolved mismatch', objectId: 'SHP-1011', purpose: 'Customs corrected declaration to coal, confirmed with broker', at: iso(NOW - 12 * H) },
]
