import { HTMLTable, H3 } from '@blueprintjs/core'
import { Link } from 'react-router-dom'
import { dt } from '../fmt'
import { useI18n } from '../i18n'
import { useStore } from '../store'

export default function Audit() {
  const { t } = useI18n(), { audit } = useStore()
  return (<>
    <H3>{t('audit')}</H3>
    <HTMLTable compact striped style={{ width: '100%' }}>
      <thead><tr><th>When (UTC)</th><th>Who</th><th>Action</th><th>Object</th><th>Stated purpose</th></tr></thead>
      <tbody>{audit.map(a => <tr key={a.id}><td>{dt(a.at)}</td><td>{a.who}</td><td>{a.action}</td><td><Link to={`/shipments/${a.objectId}`}>{a.objectId}</Link></td><td>{a.purpose}</td></tr>)}</tbody>
    </HTMLTable>
  </>)
}
