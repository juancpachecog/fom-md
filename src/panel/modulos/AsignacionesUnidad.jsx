import { useRef, useState } from 'react'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { Campo, Cargando, ErrorCarga, Tarjeta } from '../comp/ui'
import { desasignarUnidad } from '../datos/desasignarUnidad'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import './expediente-unidad.css'

export default function AsignacionesUnidad({ unidad, alCambiar }) {
  const datos = useDatos(() => repo.vehiculos.asignacionesOperativas(unidad.id), [unidad.id])
  const bloqueo = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [incierto, setIncierto] = useState(false)
  const [seleccion, setSeleccion] = useState(null)
  const [motivo, setMotivo] = useState('')

  async function actualizar() {
    setMensaje('')
    setError('')
    setSeleccion(null)
    await datos.recargar()
    setIncierto(false)
  }

  function preparar(item, tipo) {
    setSeleccion({ ...item, tipo })
    setMotivo('')
    setError('')
    setMensaje('')
  }

  async function quitar(e) {
    // El diálogo de archivo tiene su propio formulario. El botón de esta
    // confirmación opera solo sobre la asignación seleccionada.
    e.preventDefault()
    if (!seleccion || !motivo.trim() || bloqueo.current || incierto) return
    bloqueo.current = true
    setOcupado(true)
    setError('')
    try {
      await desasignarUnidad(unidad.id, seleccion, motivo, {
        leer: id => repo.vehiculos.asignacionesOperativas(id),
        quitarGps: (id, motivo) => repo.admin.gps.desmontar(id, motivo),
        quitarConductor: (id, motivo) => repo.vehiculos.revocarAsignacion(id, motivo),
      })
      await datos.recargar()
      await alCambiar?.()
      setSeleccion(null)
      setMensaje('Asignación terminada y comprobada. El historial se conserva.')
    } catch (e) {
      setError(e.message)
      setIncierto(true)
    } finally {
      bloqueo.current = false
      setOcupado(false)
    }
  }
  const accionesBloqueadas = ocupado || incierto || Boolean(seleccion)
  return <Tarjeta titulo="Asignaciones de la unidad" accion={<button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={actualizar}>Actualizar</button>}>
    {datos.estado === 'cargando' && <Cargando filas={2} />}
    {datos.estado === 'error' && <ErrorCarga error={datos.error} onReintentar={actualizar} />}
    {datos.estado === 'ok' && <div className="eu-desasignaciones">
      {datos.datos.gps.map(g => <div className="eu-desasignacion" key={`gps-${g.id}`}><div><b>GPS · {g.nombre}</b><span>Instalación vigente</span></div><button type="button" className="pnl-btn sutil" disabled={accionesBloqueadas || !g.id} onClick={() => preparar(g, 'gps')}>Desasignar GPS</button></div>)}
      {!datos.datos.gps.length && <p className="eu-nota">Sin GPS instalado.</p>}
      {datos.datos.conductores.map(c => <div className="eu-desasignacion" key={`conductor-${c.id}`}><div><b>{c.nombre}</b><span>Conductor {c.rol === 'principal' ? 'principal' : 'secundario'}</span></div><button type="button" className="pnl-btn sutil" disabled={accionesBloqueadas || !c.id} onClick={() => preparar(c, 'conductor')}>Desasignar conductor</button></div>)}
      {!datos.datos.conductores.length && <p className="eu-nota">Sin conductores asignados.</p>}
    </div>}
    {mensaje && <p className="eu-nota" role="status">{mensaje}</p>}
    {error && <p className="pnl-error" role="alert">{error} Comprueba el estado con Actualizar antes de intentarlo otra vez.</p>}
    {seleccion && <div className="eu-etiquetas-historial">
      <strong>{seleccion.tipo === 'gps' ? 'Desasignar GPS' : 'Desasignar conductor'}</strong>
      <p className="eu-nota">
        {seleccion.nombre} dejará de estar asignado a {etiquetaUnidad(unidad)}.
        {seleccion.tipo === 'gps' ? ' El equipo volverá al inventario.' : ' La cuenta del usuario permanece disponible.'}
      </p>
      <Campo etiqueta="Motivo de la desasignación">
        <textarea className="pnl-input" value={motivo} maxLength={300} disabled={ocupado || incierto}
          onChange={e => setMotivo(e.target.value)} />
      </Campo>
      <div className="eu-etiquetas-acciones">
        <button type="button" className="pnl-btn primario peligro" disabled={!motivo.trim() || ocupado || incierto} onClick={quitar}>
          {ocupado ? 'Comprobando…' : 'Confirmar desasignación'}
        </button>
        <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => setSeleccion(null)}>Cancelar</button>
      </div>
    </div>}
  </Tarjeta>
}
