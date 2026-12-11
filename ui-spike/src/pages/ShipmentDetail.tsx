import { Button, Dialog, DialogBody, DialogFooter, FormGroup, H3, H5, Tag, TextArea } from '@blueprintjs/core'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { borders, mines, shipments } from '../mock/data'
import { byId, detect, lotOf, stages, ticketOf } from '../mock/derive'
import { dt, MISMATCH_LABEL, tn } from '../fmt'
import { useI18n } from '../i18n'
import { useStore } from '../store'

export default function ShipmentDetail() {
  const { id } = useParams(), { t } = useI18n(), { marks, act } = useStore()
  const s = shipments.find(x => x.id === id)
  const [dlg, setDlg] = useState<null | 'flagged' | 'resolved'>(null)
  const [reason, setReason] = useState('')
  if (!s) return <H3>Not found</H3>
  const mm = detect(s), tk = ticketOf(s), lot = lotOf(s)
  const chips: [string, string, string][] = [['Mine', byId(mines, s.mineId)!.name, `/explorer?o=${s.mineId}`], ['Ticket', tk.id, `/explorer?o=${tk.id}`], ['Truck', s.truckId, `/explorer?o=${s.truckId}`],
    ['Border', byId(borders, s.borderId)!.name, `/explorer?o=${s.borderId}`], ...(lot ? [['Lot', lot.id, `/explorer?o=${lot.id}`] as [string, string, string]] : [])]
  const submit = () => { act(s.id, dlg === 'flagged' ? 'Flagged for investigation' : 'Resolved mismatch', dlg!, reason.trim()); setDlg(null); setReason('') }
  return (<>
    <H3>{t('detail')} {s.id} {marks[s.id] && <Tag intent={marks[s.id] === 'flagged' ? 'warning' : 'success'}>{marks[s.id]}</Tag>}</H3>
    <div className="row">
      <Button icon="flag" intent="warning" onClick={() => setDlg('flagged')}>Flag for investigation</Button>
      <Button icon="tick" intent="success" disabled={!mm.length} onClick={() => setDlg('resolved')}>Resolve mismatch</Button>
      {mm.map(m => <Tag key={m} intent="danger">{MISMATCH_LABEL[m]}</Tag>)}
    </div>
    <div className="grid2">
      <div className="panel"><H5>{t('timeline')}</H5>
        {stages(s).map(g => <div className="stage" key={g.key}><div className={`dot ${g.pending ? 'pend' : g.ok ? 'ok' : 'bad'}`} />
          <div><b>{g.key}</b> {g.at && <span className="bp6-text-muted">{dt(g.at)}</span>}<div>{g.detail}</div></div></div>)}
      </div>
      <div>
        <div className="panel" style={{ marginBottom: 14 }}><H5>{t('props')}</H5>
          <table>{Object.entries({ Status: s.status, 'Ticket weight': tn(tk.tonnes), 'Declared weight': tn(s.declaredTonnes), 'Declared goods': s.declaredGoods, 'Customs decl.': s.customsDeclId, 'Lot price': lot ? `$${lot.priceUsdPerT}/t` : '-' }).map(([k, v]) =>
            <tr key={k}><td className="bp6-text-muted" style={{ paddingRight: 12 }}>{k}</td><td>{v}</td></tr>)}</table></div>
        <div className="panel"><H5>{t('linked')}</H5>
          <div className="row">{chips.map(([k, v, to]) => <Link key={to} to={to}><Tag interactive large>{k}: {v}</Tag></Link>)}</div></div>
      </div>
    </div>
    <Dialog isOpen={!!dlg} onClose={() => setDlg(null)} title={dlg === 'flagged' ? 'Flag for investigation' : 'Resolve mismatch'}>
      <DialogBody><FormGroup label="Reason (required)"><TextArea fill value={reason} onChange={e => setReason(e.target.value)} /></FormGroup></DialogBody>
      <DialogFooter actions={<Button intent="primary" disabled={!reason.trim()} onClick={submit}>Confirm</Button>} />
    </Dialog>
  </>)
}
