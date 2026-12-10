import { useState } from 'react'
import { Link } from 'react-router-dom'
import LogoFom from '../components/LogoFom'
import { Icono } from './Iconos'
import { reintentarSalida, resolverSesion } from './auth'
import './sesion-finalizada.css'

export default function SesionFinalizada({ estado, comprobando = false, errorConexion, diseno = 'azul' }) {
  const [ocupado, setOcupado] = useState(false)
  const pendiente = estado?.pendiente
  const inactiva = estado?.motivo === 'inactividad'
  const desconectada = Boolean(errorConexion || estado?.motivo === 'conexion')
  const titulo = comprobando ? 'Comprobando tu sesión' : desconectada ? 'Se perdió la conexión'
    : inactiva ? 'Tu sesión expiró' : 'Tu sesión finalizó'
  const detalle = comprobando ? 'Esto puede tomar unos segundos.'
    : pendiente ? 'Revisa tu conexión y vuelve a intentar el cierre para poder entrar de nuevo.'
      : errorConexion ? errorConexion
        : inactiva ? 'Pasaron 15 minutos sin actividad. Inicia sesión para volver a tu operación.'
          : 'Vuelve a iniciar sesión para acceder a tu operación.'
  const icono = comprobando ? 'sync' : pendiente || desconectada ? 'alerta' : inactiva ? 'reloj' : 'escudo'
  async function comprobarSalida() {
    if (ocupado) return
    setOcupado(true)
    try {
      if (errorConexion) await resolverSesion()
      else await reintentarSalida()
    } finally { setOcupado(false) }
  }
  return <main className="pnl fom-dark sesion-finalizada" data-tema="oscuro" data-diseno={diseno} id="contenido">
    <section className="sesion-finalizada-caja" aria-labelledby="sesion-finalizada-titulo" aria-live="polite" aria-busy={ocupado || comprobando}>
      <header className="sesion-finalizada-marca"><LogoFom /></header>
      <div className="sesion-finalizada-cuerpo">
        <span className="sesion-finalizada-icono" data-aviso={desconectada || pendiente ? 'true' : undefined}><Icono nombre={icono} tam={26} /></span>
        <h1 id="sesion-finalizada-titulo">{titulo}</h1>
        <p>{detalle}</p>
      </div>
      {!comprobando && <footer className="sesion-finalizada-acciones">
        {pendiente || errorConexion
          ? <button type="button" className="pnl-btn primario" disabled={ocupado} onClick={comprobarSalida}>
            <Icono nombre="sync" tam={17} />{ocupado ? 'Comprobando…' : errorConexion ? 'Reintentar conexión' : 'Reintentar salida'}
          </button>
          : <Link className="pnl-btn primario" to="/entrar" replace>Volver a iniciar sesión<span className="sesion-finalizada-continuar"><Icono nombre="volver" tam={17} /></span></Link>}
      </footer>}
    </section>
  </main>
}
