import { H3 } from '@blueprintjs/core'
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { borders, mines, shipments } from '../mock/data'
import { byId, detect } from '../mock/derive'
import { useI18n } from '../i18n'

export default function MapPage() {
  const { t } = useI18n()
  return (<>
    <H3>{t('map')} <span className="bp6-text-muted" style={{ fontSize: 12 }}>green ok / red mismatch / grey not yet at border</span></H3>
    <MapContainer center={[43.1, 105]} zoom={7} scrollWheelZoom>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {mines.map(m => borders.map(b => <Polyline key={m.id + b.id} positions={[[m.lat, m.lng], [b.lat, b.lng]]} pathOptions={{ color: '#738091', weight: 1, dashArray: '4' }} />))}
      {mines.map(m => <CircleMarker key={m.id} center={[m.lat, m.lng]} radius={9} pathOptions={{ color: '#4c90f0', fillOpacity: 0.8 }}><Tooltip permanent direction="left">{m.name}</Tooltip></CircleMarker>)}
      {borders.map(b => <CircleMarker key={b.id} center={[b.lat, b.lng]} radius={9} pathOptions={{ color: '#ec9a3c', fillOpacity: 0.8 }}><Tooltip permanent direction="right">{b.name}</Tooltip></CircleMarker>)}
      {shipments.map(s => {
        const m = byId(mines, s.mineId)!, b = byId(borders, s.borderId)!, p = s.progress
        const bad = detect(s).length > 0
        const color = bad ? '#e76a6e' : s.status === 'crossed' ? '#32a467' : s.status === 'queued_at_border' ? '#32a467' : '#738091'
        return <CircleMarker key={s.id} center={[m.lat + (b.lat - m.lat) * p + ((s.id.charCodeAt(5) % 5) - 2) * 0.01, m.lng + (b.lng - m.lng) * p]} radius={4} pathOptions={{ color, fillOpacity: 0.9 }}>
          <Popup><Link to={`/shipments/${s.id}`}>{s.id}</Link><br />{s.status}</Popup></CircleMarker>
      })}
    </MapContainer>
  </>)
}
