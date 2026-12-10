import * as VS from '../glass/Supervision'
import { useState } from 'react'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { Cabecera, Cargando, Chips, ErrorCarga, Kpi, Tag, Tarjeta, Vacio } from '../comp/ui'
import * as f from '../datos/formato'
import { masNuevoPrimero } from '../datos/orden'
import { Icono } from '../Iconos'
import '../../styles/movil-modulos.css'

// ============================================================
// JORNADAS DE CONDUCCIÓN
// ------------------------------------------------------------
// Quién manejó qué unidad y cuándo: cada jornada empieza cuando el
// conductor entra con su PIN en la app y termina cuando cierra. Es la
// respuesta a «¿quién llevaba el carro a esa hora?».
// ============================================================

const ORIGEN = { pin: 'PIN en la app', manual: 'Manual', system: 'Sistema' }

function duracion(inicio, fin) {
  const ms = (fin ? new Date(fin) : new Date()) - new Date(inicio)
  if (!Number.isFinite(ms) || ms < 0) return '—'
  return f.duracion(Math.round(ms / 60000))
}

export default function Jornadas() {
  const [tabla,setTabla]=useState(false)
  return <><div className="pnl-cuerpo"><div className="glass-vistas"><button aria-pressed={!tabla} onClick={()=>setTabla(false)}>Línea de tiempo</button><button aria-pressed={tabla} onClick={()=>setTabla(true)}>Lista de jornadas</button></div>
    {!tabla && <VS.Jornadas/>}</div>{tabla && <ListaJornadas/>}</>
}

function ListaJornadas() {
  const [estado, setEstado] = useState('active')
  const jornadas = useDatos(() => repo.jornadas.listar({ estado }), [estado], 60000)
  const activas = useDatos(() => repo.jornadas.listar({ estado: 'active' }), [], 60000)

  return (
    <>
      <Cabecera titulo="Jornadas de conducción" bajada="Quién está al volante ahora y quién manejó cada unidad." />
      <div className="pnl-cuerpo">
        <div className="pnl-grid k3">
          <Kpi titulo="Al volante ahora" valor={activas.datos ? f.numero(activas.datos.length) : '—'} icono="gente" tono="ok" nota="Jornadas abiertas en este momento" />
          <Kpi titulo="Con este filtro" valor={jornadas.datos ? f.numero(jornadas.datos.length) : '—'} icono="reloj" nota="Últimas 100" />
          <Kpi titulo="Cómo empiezan" valor="PIN" icono="escudo" nota="El conductor se identifica en la app con su PIN" />
        </div>

        <Tarjeta titulo="Jornadas" sinCuerpo>
          <div className="pnl-card-cuerpo">
            <Chips opciones={[{ v: 'active', t: 'Abiertas' }, { v: 'ended', t: 'Cerradas' }, { v: '', t: 'Todas' }]} valor={estado} alCambiar={setEstado} />
          </div>
          {jornadas.estado === 'cargando' && <Cargando filas={5} />}
          {jornadas.estado === 'error' && <ErrorCarga onReintentar={jornadas.recargar} error={jornadas.error} />}
          {jornadas.estado === 'ok' && (jornadas.datos.length === 0 ? (
            <div className="pnl-card-cuerpo">
              <Vacio icono="reloj" titulo="Sin jornadas" texto="Cuando un conductor entre con su PIN en la app, su jornada aparecerá aquí." />
            </div>
          ) : (
            <div className="pnl-tabla-wrap"><table className="pnl-tabla mv-lista"><thead><tr><th>Conductor</th><th>Unidad</th><th>Inicio</th><th>Fin</th><th>Duración</th><th>Estado</th></tr></thead><tbody>
              {masNuevoPrimero(jornadas.datos, 'inicio').map(j => <tr key={j.id} className={j.estado === 'active' ? 'mv-u2' : undefined}>
                <td className="mv-t"><div className="pnl-persona"><i className="pnl-avatar">{f.iniciales(j.conductor)}</i><div className="pnl-doble"><b>{j.conductor}</b><span>{j.rol === 'secundario' ? 'Conductor secundario' : 'Conductor principal'} · {ORIGEN[j.origen] ?? j.origen}</span></div></div></td>
                <td className="mv-d"><div className="pnl-doble"><b>{j.vehiculo}</b><span>{j.placa}</span></div></td>
                <td className="mv-d">{f.fechaHora(j.inicio)}</td><td>{j.fin ? f.fechaHora(j.fin) : 'En curso'}</td><td className="mv-d">{duracion(j.inicio,j.fin)}</td>
                <td className="mv-e"><Tag color={j.estado === 'active' ? 'verde' : 'gris'}>{j.estado === 'active' ? 'Al volante' : 'Cerrada'}</Tag></td>
              </tr>)}
            </tbody></table></div>
          ))}
        </Tarjeta>
      </div>
    </>
  )
}
