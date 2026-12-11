import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@blueprintjs/core/lib/css/blueprint.css'
import '@blueprintjs/icons/lib/css/blueprint-icons.css'
import 'leaflet/dist/leaflet.css'
import './index.css'
import App from './App'
import { I18n } from './i18n'
import { Store } from './store'

document.body.classList.add('bp6-dark')
createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><I18n><Store><App /></Store></I18n></HashRouter></StrictMode>,
)
