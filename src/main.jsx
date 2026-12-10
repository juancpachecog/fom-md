import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/global.css'
import './styles/cinematic.css'
import './styles/sections.css'
import './styles/pages.css'
import './styles/mockups.css'
import './styles/panel.css'
import './styles/login.css'
import './styles/redesign.css'

async function abrirPresentacion() {
  const { CUENTAS_DEMO, iniciarSesion, sesionActual } = await import('./panel/auth')
  const supervisor = CUENTAS_DEMO.find(cuenta => cuenta.rol === 'Supervisor')
  if (supervisor && !sesionActual()?.perfil) await iniciarSesion({ ...supervisor, recordar: false })
}

function montar() {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  )
}

// Solo la presentación sin API abre una sesión de demostración automáticamente.
if (import.meta.env.MODE === 'demo' && import.meta.env.VITE_FOM_PRESENTACION === '1' &&
    !import.meta.env.VITE_FOM_API && /^\/panel(?:\/|$)/.test(location.pathname)) {
  abrirPresentacion().then(montar, montar)
} else {
  montar()
}
