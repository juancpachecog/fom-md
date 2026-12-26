import { useEffect, useMemo, useRef, useState } from 'react'
import { claveSeguimiento } from '../datos/seguimiento'
import { Link, useNavigate } from 'react-router-dom'
import { Icono } from '../Iconos'
import Mapa from '../comp/Mapa'
import MiniFoto from '../comp/MiniFoto'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import { numero } from '../datos/formato'
import EstadoFlota, { estadosVisibles } from '../comp/EstadoFlota'
import { agruparFlota, grupoResumen } from '../datos/flotaPanel'
import { ACCESOS_PENDIENTES } from '../datos/pendientesPanel'
import './resumen-telefono.css'

const conPosicion = u => Number.isFinite(u.lat) && Number.isFinite(u.lng)

function Pendiente({ ruta, icono, titulo, nota, valor }) {
  return <Link className="rt-ordenes" to={'/panel/' + ruta}>
    <i><Icono nombre={icono} tam={20}/></i>
    <span><b>{titulo}</b><small>{nota}</small></span>
    <strong>{valor == null ? '—' : numero(valor)}</strong><Icono nombre="volver" tam={18}/>
  </Link>
}

// Esperar el segundo toque antes de desplazar la lista hacia el mapa.
function useToqueUnidad(id, elegir, abrir) {
  const pendiente = useRef(null)
  useEffect(() => () => {
    clearTimeout(pendiente.current)
    pendiente.current = null
  }, [id])
  return evento => {
    const segundo = pendiente.current !== null
    clearTimeout(pendiente.current)
    pendiente.current = null
    if (evento.detail === 0) return elegir()
    if (segundo) return abrir(id)
    pendiente.current = setTimeout(() => {
      pendiente.current = null
      elegir()
    }, 320)
  }
}

function FilaUnidad({ unidad: u, activa, elegir }) {
  const navegar = useNavigate()
  const activar = useToqueUnidad(u.id, elegir, id => navegar('/panel/mapa?unidad=' + encodeURIComponent(id) + '&vista=ficha'))
  const { marcha, velocidadKmh, etiqueta, hace } = u.senal
  const placa = u.placa || etiquetaUnidad(u)
  const modelo = [u.marca, u.modelo].filter(Boolean).join(' ') || u.alias
  const estado = marcha === 'en_marcha' ? 'En marcha' : marcha === 'parada' ? 'Detenido' : etiqueta
  return <li className="rt-unidad" data-estado={grupoResumen(u)} data-activa={activa}>
    <button type="button" className="rt-seleccion" onClick={activar} aria-pressed={activa}>
      <span className="rt-foto"><MiniFoto unidad={u} ancho="100%" alto={48}><Icono nombre="camion" tam={30} /></MiniFoto></span>
      <span className="rt-nombre"><b>{placa}</b><small>{modelo}</small></span>
      <span className="rt-estado"><strong>{estado}</strong><small>{velocidadKmh != null ? numero(velocidadKmh) + ' km/h' : hace || 'Sin velocidad'}</small></span>
    </button>
    {activa && <div className="rt-detalle">
      <span><Icono nombre="gente" tam={15} />{u.conductorNombre || 'Sin conductor'}</span>
      <Link to={'/panel/flota/' + encodeURIComponent(u.id)}>Ver ficha <Icono nombre="volver" tam={15} /></Link>
    </div>}
  </li>
}

export default function ResumenMovil({ seguirId, unidades, seleccion, alSeleccionar, numeros, enRevision, conDiaria, vencidos, porVencer, consulta, buscar }) {
  const [marcha, filtrar] = useState('')
  const [limite, mostrar] = useState(4)
  const mapa = useRef(null)
  const grupos = useMemo(() => agruparFlota(unidades, {consulta}), [unidades, consulta])
  const visibles = grupos.get(marcha) ?? grupos.get('')
  const filtroActivo = estadosVisibles(grupos, marcha).find(e => e.v === marcha)?.t
  const notas = {
    mantenimiento: enRevision == null ? 'Ver órdenes' : numero(enRevision) + ' en revisión',
    alertas: 'Pendientes de leer',
    inspecciones: conDiaria == null ? 'Ver inspecciones' : numero(conDiaria) + (conDiaria === 1 ? ' completada hoy' : ' completadas hoy'),
    documentos: vencidos == null && porVencer == null ? 'Ver vencimientos'
      : (vencidos ?? '—') + (vencidos === 1 ? ' vencido' : ' vencidos') + ' · ' + (porVencer ?? '—') + ' por vencer',
  }
  const activa = visibles.find(u => u.id === seleccion?.id) ?? visibles.find(conPosicion) ?? visibles[0]
  const filas = visibles.slice(0, limite)
  if (activa && !filas.includes(activa)) filas.unshift(activa)
  const hayPosicion = visibles.some(conPosicion)

  function elegir(u) {
    alSeleccionar(u.id)
    if (conPosicion(u)) mapa.current?.scrollIntoView({
      block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    })
  }

  return <div className="rt-vivo">
    <section className="rt-grafica" aria-label="Estado de la flota">
      <EstadoFlota grupos={grupos} estado={marcha} elegir={valor=>{filtrar(valor);mostrar(4)}} />
    </section>
    <section className="rt-tareas" aria-label="Por atender">
      <h2>Por atender</h2>
      {ACCESOS_PENDIENTES.map(acceso => <Pendiente key={acceso.ruta} {...acceso}
        valor={numeros?.[acceso.ruta]} nota={notas[acceso.ruta]} />)}
    </section>
    <section className="rt-ubicacion" ref={mapa}>
      <div className="rt-cab">
        {marcha ? <button type="button" className="rt-quitar" onClick={() => filtrar('')}>
          {filtroActivo} · {numero(visibles.length)} <Icono nombre="cerrar" tam={15} />
        </button> : <h2>Mapa de flota</h2>}
        <Link className="rt-ampliar" to="/panel/mapa">
          Ampliar
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3h7v7M3 14v7h7" />
          </svg>
        </Link>
      </div>
      <div id="rt-mapa" className="rt-mapa">
        <Mapa seguimiento={claveSeguimiento(seguirId, activa)} vehiculos={visibles} seleccionado={activa?.id} alSeleccionar={alSeleccionar} alto="100%" leyenda={false} ficha={false} />
        {!hayPosicion && <span role="status" className="rt-sin-posicion">{visibles.length ? 'Sin ubicación disponible' : 'Sin unidades en el mapa'}</span>}
      </div>
      <div className="rt-pie-mapa">
        <span><Icono nombre="sync" tam={14} /> Cada 30 s</span>
        <Link to="/panel/mapa">Centro de control <Icono nombre="volver" tam={16} /></Link>
      </div>
    </section>
    <section className="rt-hoja" aria-label="Control de flota">
      {marcha && <button type="button" className="rt-quitar" onClick={() => filtrar('')}>
        {filtroActivo} <Icono nombre="cerrar" tam={15} />
      </button>}
      <div className="rt-cab"><h2>Unidades <span aria-live="polite">{visibles.length}</span></h2>
        <Link to="/panel/flota">Ver flota</Link>
      </div>
      <label className="rt-buscar"><Icono nombre="buscar" tam={18}/>
        <input type="search" value={consulta} onChange={e=>{buscar(e.target.value);mostrar(4)}} placeholder="Placa, modelo o conductor" aria-label="Buscar unidades"/>
      </label>
      <ul className="rt-lista">{filas.map(u => <FilaUnidad key={u.id} unidad={u} activa={u.id === activa?.id} elegir={() => elegir(u)} />)}</ul>
      {!filas.length && <p className="rt-vacio" role="status">{unidades.length ? 'No hay unidades con estos filtros.' : 'Sin unidades registradas'}</p>}
      {visibles.length > filas.length && <button className="rt-mas" onClick={() => mostrar(limite + 10)}>Ver más unidades ({visibles.length - filas.length})</button>}
      {limite > 4 && visibles.length <= filas.length && <button className="rt-mas" onClick={() => mostrar(4)}>Mostrar menos</button>}
    </section>
  </div>
}
