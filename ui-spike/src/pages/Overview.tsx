import { Tag, H3, H5 } from '@blueprintjs/core'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { NOW, shipments } from '../mock/data'
import { detect, lotOf, ticketOf } from '../mock/derive'
import { MISMATCH_LABEL, tn } from '../fmt'
import { useI18n } from '../i18n'
import { useStore } from '../store'

const D = 24 * 3600_000
const day = (iso: string) => iso.slice(5, 10)
export default function Overview() {
  const { t } = useI18n()
  const { marks } = useStore()
  const wk = NOW - 7 * D
  const inWk = (iso: string | null) => !!iso && new Date(iso).getTime() > wk
  const mined = shipments.filter(s => inWk(ticketOf(s).time)).reduce((a, s) => a + ticketOf(s).tonnes, 0)
  const sold = shipments.filter(s => inWk(ticketOf(s).time) && lotOf(s)).reduce((a, s) => a + lotOf(s)!.tonnes, 0)
  const crossed = shipments.filter(s => inWk(s.crossedAt)).reduce((a, s) => a + s.declaredTonnes, 0)
  const alerts = shipments.flatMap(s => detect(s).map(m => ({ s, m }))).filter(a => marks[a.s.id] !== 'resolved')
  const open = new Set(alerts.map(a => a.s.id)).size
  const waits = shipments.filter(s => s.crossedAt && s.agvPassTime).map(s => (new Date(s.crossedAt!).getTime() - new Date(s.agvPassTime!).getTime()) / 3600_000)
  const wait = waits.reduce((a, b) => a + b, 0) / waits.length
  const chart = Array.from({ length: 14 }, (_, i) => {
    const d = day(new Date(NOW - (13 - i) * D).toISOString())
    const sum = (f: (s: typeof shipments[0]) => [string | null, number]) => Math.round(shipments.reduce((a, s) => { const [k, v] = f(s); return k && day(k) === d ? a + v : a }, 0))
    return { d, Mined: sum(s => [ticketOf(s).time, ticketOf(s).tonnes]), Sold: sum(s => [lotOf(s) ? ticketOf(s).time : null, lotOf(s)?.tonnes ?? 0]), Crossed: sum(s => [s.crossedAt, s.declaredTonnes]) }
  })
  return (<>
    <H3>{t('title')}</H3>
    <div className="kpis">
      {([['mined', tn(mined)], ['sold', tn(sold)], ['crossed', tn(crossed)], ['open', String(open)], ['wait', wait.toFixed(1)]] as const).map(([k, v]) =>
        <div className="kpi" key={k}><b style={k === 'open' ? { color: '#e76a6e' } : undefined}>{v}</b><span>{t(k)}</span></div>)}
    </div>
    <div className="grid2">
      <div className="panel"><H5>{t('daily')}</H5>
        <ResponsiveContainer width="100%" height={300}><BarChart data={chart}><CartesianGrid stroke="#394b59" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#abb3bf" /><YAxis stroke="#abb3bf" /><Tooltip contentStyle={{ background: '#111418', border: 0 }} /><Legend />
          <Bar dataKey="Mined" fill="#4c90f0" /><Bar dataKey="Sold" fill="#32a467" /><Bar dataKey="Crossed" fill="#ec9a3c" /></BarChart></ResponsiveContainer></div>
      <div className="panel"><H5>{t('alerts')}</H5>
        {alerts.slice(0, 8).map(a => <div key={a.s.id + a.m} style={{ padding: '4px 0' }}><Link to={`/shipments/${a.s.id}`}>{a.s.id}</Link> <Tag intent="danger" minimal>{MISMATCH_LABEL[a.m]}</Tag></div>)}
      </div>
    </div>
  </>)
}
