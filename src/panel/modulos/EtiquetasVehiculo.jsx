import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDatos } from '../useDatos'
import { Campo, Cargando, ErrorCarga, Tag, Tarjeta } from '../comp/ui'
import { claveIdempotente } from '../datos/api'
import { fechaHora } from '../datos/formato'
import {
  catalogoEtiquetasEmpresa, guardarEtiquetaVehiculo, historialEtiquetaVehiculo, leerEtiquetasVehiculo,
} from '../datos/etiquetasVehiculo'
import './expediente-unidad.css'

function estadoEtiqueta(item) {
  if (item.status === 'retired') return 'Retirada del catálogo'
  return item.selected ? 'Asignada' : 'Retirada del vehículo'
}

export default function EtiquetasVehiculo({ vehicleId }) {
  const etiquetas = useDatos(() => leerEtiquetasVehiculo(vehicleId), [vehicleId])
  const empresaId = etiquetas.datos?.tenantId
  const catalogo = useDatos(() => empresaId ? catalogoEtiquetasEmpresa(empresaId) : Promise.resolve(null), [empresaId])
  const [formulario, setFormulario] = useState(null)
  const [historial, setHistorial] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const bloqueo = useRef(false)
  const intento = useRef(null)
  const items = etiquetas.datos?.items ?? []
  const disponibles = (catalogo.datos?.items ?? []).filter(
    etiqueta => etiqueta.status === 'active' && !items.some(item => item.entryId === etiqueta.id)
  )

  function editar(item) {
    setFormulario({
      entryId: item?.entryId ?? '',
      expectedVersion: item?.version ?? 0,
      selected: item ? !item.requestedSelection : true,
      reason: '',
    })
    intento.current = null
    setError('')
    setMensaje('')
  }

  async function ejecutar(accion) {
    if (bloqueo.current) return
    bloqueo.current = true
    setOcupado(true)
    setError('')
    try {
      await accion()
    } catch (e) {
      setError(e.message)
    } finally {
      bloqueo.current = false
      setOcupado(false)
    }
  }

  function guardar(e) {
    e.preventDefault()
    ejecutar(async () => {
      const { entryId, expectedVersion, selected, reason } = formulario
      const body = { selected, expectedVersion, reason: reason.trim() }
      if (!entryId || body.reason.length < 5) throw new Error('Elige una etiqueta y escribe el motivo del cambio.')
      const huella = JSON.stringify([entryId, body])
      if (intento.current?.huella !== huella) intento.current = { huella, token: claveIdempotente() }
      await guardarEtiquetaVehiculo(vehicleId, entryId, body, intento.current.token)
      setFormulario(null)
      intento.current = null
      setMensaje(selected ? 'Etiqueta asignada.' : 'Etiqueta retirada.')
      await etiquetas.recargar()
    })
  }

  function leerHistorial(item, anterior = null) {
    ejecutar(async () => {
      const pagina = await historialEtiquetaVehiculo(vehicleId, item.entryId, anterior?.nextBeforeVersion)
      setHistorial({
        ...pagina,
        entryId: item.entryId,
        name: item.name,
        items: [...(anterior?.items ?? []), ...pagina.items],
      })
    })
  }

  return <div className="eu-etiquetas">
    <Tarjeta titulo="Etiquetas del vehículo" accion={
      <button type="button" className="pnl-btn primario" disabled={ocupado || !disponibles.length} onClick={() => editar(null)}>
        Asignar etiqueta
      </button>
    }>
      <div className="eu-etiquetas-titulo"><Link className="pnl-link" to="/panel/etiquetas">Abrir catálogo de etiquetas</Link></div>
      {etiquetas.estado === 'cargando' && <Cargando filas={2} />}
      {etiquetas.error && <ErrorCarga error={etiquetas.error} onReintentar={etiquetas.recargar} />}
      {catalogo.error && <ErrorCarga error={catalogo.error} onReintentar={catalogo.recargar} />}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p className="pnl-campo-error" role="alert">{error}</p>}
      {etiquetas.estado === 'ok' && !items.length && <p className="eu-nota">La unidad aún no tiene etiquetas.</p>}
      {!disponibles.length && catalogo.datos && <p className="eu-nota">Todas las etiquetas disponibles aparecen en la ficha.</p>}
      {items.map(item => <div className="eu-etiqueta-fila" key={item.entryId}>
        <div><strong>{item.name}</strong><span className="eu-etiqueta-meta">Versión {item.version}</span></div>
        <Tag color={item.selected ? 'azul' : 'gris'}>{estadoEtiqueta(item)}</Tag>
        <div className="eu-etiquetas-acciones">
          <button type="button" className="pnl-btn sutil" disabled={ocupado || (item.status === 'retired' && !item.requestedSelection)} onClick={() => editar(item)}>
            {item.requestedSelection ? 'Retirar etiqueta' : 'Volver a asignar'}
          </button>
          <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => leerHistorial(item)}>Historial</button>
        </div>
      </div>)}
      {formulario && <form className="eu-etiquetas-historial" onSubmit={guardar}>
        <fieldset className="eu-editar-grupo" disabled={ocupado}>
          <legend>{formulario.selected ? 'Asignar etiqueta' : 'Retirar etiqueta'}</legend>
          <Campo etiqueta="Etiqueta">
            <select className="pnl-select" required disabled={formulario.expectedVersion > 0} value={formulario.entryId}
              onChange={e => setFormulario(previo => ({ ...previo, entryId: e.target.value }))}>
              {formulario.expectedVersion > 0
                ? <option value={formulario.entryId}>{items.find(t => t.entryId === formulario.entryId)?.name}</option>
                : <><option value="">Elige la etiqueta</option>{disponibles.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</>}
            </select>
          </Campo>
          <Campo etiqueta="Motivo">
            <textarea className="pnl-input" required minLength={5} maxLength={300} value={formulario.reason}
              onChange={e => setFormulario(previo => ({ ...previo, reason: e.target.value }))} />
          </Campo>
        </fieldset>
        <div className="eu-etiquetas-acciones">
          <button type="submit" className="pnl-btn primario" disabled={ocupado}>Guardar etiqueta</button>
          <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => setFormulario(null)}>Cancelar</button>
        </div>
      </form>}
      {historial && <section className="eu-etiquetas-historial" aria-label="Historial de etiqueta">
        <h3>{historial.name} · Historial</h3>
        <ol>{historial.items.map(r => <li key={r.version}>
          <strong>{r.requestedSelection ? 'Asignación' : 'Retirada'} · versión {r.version}</strong>
          <p className="eu-nota">{fechaHora(r.effectiveFrom)}{r.reason && ` · ${r.reason}`}</p>
        </li>)}</ol>
        <div className="eu-etiquetas-acciones">
          {historial.nextBeforeVersion && <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => leerHistorial(historial, historial)}>
            Cargar revisiones anteriores
          </button>}
          <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => setHistorial(null)}>Cerrar historial</button>
        </div>
      </section>}
    </Tarjeta>
  </div>
}
