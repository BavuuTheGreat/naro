import { HTMLSelect, HTMLTable, H3, Tag } from '@blueprintjs/core'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { borders, mines, shipments } from '../mock/data'
import { byId, detect, ticketOf } from '../mock/derive'
import { MISMATCH_LABEL, tn } from '../fmt'
import { useI18n } from '../i18n'

const any = { value: '', label: 'All' }
export default function Shipments() {
  const { t } = useI18n(), nav = useNavigate()
  const [f, setF] = useState({ mine: '', status: '', border: '', mm: '' })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const rows = shipments.filter(s => (!f.mine || s.mineId === f.mine) && (!f.status || s.status === f.status) && (!f.border || s.borderId === f.border) &&
    (!f.mm || (f.mm === 'any' ? detect(s).length > 0 : detect(s).includes(f.mm as never))))
  return (<>
    <H3>{t('shipments')} ({rows.length})</H3>
    <div className="row">
      <HTMLSelect value={f.mine} onChange={set('mine')} options={[{ ...any, label: 'Mine: all' }, ...mines.map(m => ({ value: m.id, label: m.name }))]} />
      <HTMLSelect value={f.status} onChange={set('status')} options={[{ ...any, label: 'Status: all' }, 'loading', 'in_transit', 'queued_at_border', 'crossed']} />
      <HTMLSelect value={f.border} onChange={set('border')} options={[{ ...any, label: 'Border: all' }, ...borders.map(b => ({ value: b.id, label: b.name }))]} />
      <HTMLSelect value={f.mm} onChange={set('mm')} options={[{ ...any, label: 'Mismatch: all' }, { value: 'any', label: 'Any mismatch' }, ...Object.entries(MISMATCH_LABEL).map(([value, label]) => ({ value, label }))]} />
    </div>
    <HTMLTable compact interactive striped style={{ width: '100%' }}>
      <thead><tr><th>ID</th><th>Mine</th><th>Ticket t</th><th>Declared t</th><th>Border</th><th>Status</th><th>Mismatch</th></tr></thead>
      <tbody>{rows.map(s => <tr key={s.id} className="click" onClick={() => nav(`/shipments/${s.id}`)}>
        <td>{s.id}</td><td>{byId(mines, s.mineId)!.name}</td><td>{tn(ticketOf(s).tonnes)}</td><td>{tn(s.declaredTonnes)}</td><td>{byId(borders, s.borderId)!.name}</td><td>{s.status}</td>
        <td>{detect(s).map(m => <Tag key={m} intent="danger" minimal style={{ marginRight: 4 }}>{MISMATCH_LABEL[m]}</Tag>)}</td></tr>)}</tbody>
    </HTMLTable>
  </>)
}
