import { Icon, HTMLSelect } from '@blueprintjs/core'
import type { IconName } from '@blueprintjs/icons'
import { NavLink, Route, Routes } from 'react-router-dom'
import { useI18n, type Key, type Locale } from './i18n'
import Overview from './pages/Overview'
import Shipments from './pages/Shipments'
import ShipmentDetail from './pages/ShipmentDetail'
import MapPage from './pages/MapPage'
import Explorer from './pages/Explorer'
import Audit from './pages/Audit'

const nav: { to: string; k: Key; icon: IconName }[] = [
  { to: '/', k: 'overview', icon: 'dashboard' }, { to: '/shipments', k: 'shipments', icon: 'truck' }, { to: '/map', k: 'map', icon: 'map' },
  { to: '/explorer', k: 'explorer', icon: 'diagram-tree' }, { to: '/audit', k: 'audit', icon: 'history' },
]
export default function App() {
  const { t, locale, setLocale } = useI18n()
  return (
    <div className="shell">
      <nav className="nav">
        <div style={{ padding: '4px 10px 12px', fontWeight: 600 }}>Foundry-MN <span style={{ color: '#f6b13c', fontSize: 10 }}>SPIKE</span></div>
        {nav.map(n => <NavLink key={n.to} to={n.to} end={n.to === '/'}><Icon icon={n.icon} />{t(n.k)}</NavLink>)}
        <div style={{ marginTop: 'auto' }}><HTMLSelect value={locale} onChange={e => setLocale(e.target.value as Locale)} options={[{ value: 'en', label: 'English' }, { value: 'mn', label: 'Монгол' }]} /></div>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/shipments" element={<Shipments />} />
          <Route path="/shipments/:id" element={<ShipmentDetail />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/explorer" element={<Explorer />} />
          <Route path="/audit" element={<Audit />} />
        </Routes>
      </main>
    </div>
  )
}
