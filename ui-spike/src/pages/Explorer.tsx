import { HTMLSelect, HTMLTable, InputGroup, H3, H5, Tag } from '@blueprintjs/core'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { allObjects } from '../mock/derive'
import type { ObjectType } from '../mock/types'
import { useI18n } from '../i18n'

const objs = allObjects()
const types: ObjectType[] = ['Mine', 'Stockpile', 'WeighbridgeTicket', 'ExchangeLot', 'Truck', 'Shipment', 'BorderCrossing', 'Payment']
export default function Explorer() {
  const { t } = useI18n()
  const [sp, setSp] = useSearchParams()
  const [type, setType] = useState<ObjectType>('Shipment')
  const [q, setQ] = useState('')
  const sel = objs.find(o => o.id === sp.get('o'))
  const list = objs.filter(o => o.type === type && (o.id + o.title).toLowerCase().includes(q.toLowerCase())).slice(0, 100)
  const open = (id: string) => setSp({ o: id })
  return (<>
    <H3>{t('explorer')}</H3>
    <div className="grid2" style={{ gridTemplateColumns: '1fr 1fr' }}>
      <div className="panel">
        <div className="row"><HTMLSelect value={type} onChange={e => setType(e.target.value as ObjectType)} options={types} /><InputGroup leftIcon="search" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <HTMLTable compact interactive style={{ width: '100%' }}><tbody>{list.map(o => <tr key={o.id} className="click" onClick={() => open(o.id)}><td>{o.id}</td><td>{o.title}</td></tr>)}</tbody></HTMLTable>
      </div>
      <div className="panel">{sel ? <>
        <H5>{sel.title} <Tag minimal>{sel.type}</Tag></H5>
        <table>{Object.entries(sel.props).map(([k, v]) => <tr key={k}><td className="bp6-text-muted" style={{ paddingRight: 12 }}>{k}</td><td>{String(v)}</td></tr>)}</table>
        <H5 style={{ marginTop: 12 }}>{t('linked')}</H5>
        <div className="row">{sel.links.slice(0, 40).map(l => <Tag key={l.id} interactive onClick={() => { setType(l.type); open(l.id) }}>{l.label}: {l.id}</Tag>)}</div>
        {sel.type === 'Shipment' && <Link to={`/shipments/${sel.id}`}>Open object view</Link>}
      </> : <span className="bp6-text-muted">Select an object</span>}</div>
    </div>
  </>)
}
