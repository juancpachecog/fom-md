import { procedenciaMapa, orientarSeleccion } from '../datos/posicionMapa'
import { useMemo, useState } from 'react'
import { claveSeguimiento } from '../datos/seguimiento'
import { Link, useNavigate } from 'react-router-dom'
import { etiquetaUnidad, nombreUnidad } from '../datos/nombreUnidad'
import { ACCESOS_PENDIENTES } from '../datos/pendientesPanel'
import { agruparFlota } from '../datos/flotaPanel'
import EstadoFlota from '../comp/EstadoFlota'
import ListaFlotaMapa from '../comp/ListaFlotaMapa'
import { Cabecera, Cargando, ErrorCarga } from '../comp/ui'
import MiniFoto from '../comp/MiniFoto'
import Mapa from '../comp/Mapa'
import * as f from '../datos/formato'
import { useUnidadesAlDia } from '../datos/sinSenal'
import { Icono } from '../Iconos'
import ResumenMovil from './ResumenMovil'
import { useVistaTelefono } from '../comp/movil-navegacion'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { colaReciente, largo, COLA_MIN } from '../datos/recorrido'
import './resumen-mapa.css'

const num = n => n == null ? '—' : f.numero(n)
const nombreDeModelo = u => [u.marca, u.modelo, u.anio].filter(Boolean).join(' ')
const conPosicion = u => Number.isFinite(u.lat) && Number.isFinite(u.lng)

export default function Resumen({ panel }) {
  const telefono = useVistaTelefono()
  const { vehiculos, resumen, numeros } = panel
  // El mapa se puede consultar incluso si algún contador no está disponible.
  return <>
    {telefono && <Cabecera titulo="Resumen" className="rt-titulo">
      <Link to="/panel/reportes" aria-label="Generar un reporte" title="Reporte">
        <Icono nombre="reporte" tam={19} />
      </Link>
    </Cabecera>}
    <div className="pnl-cuerpo">
      {vehiculos.estado === 'cargando' && <Cargando filas={6} />}
      {vehiculos.estado === 'error' && <ErrorCarga onReintentar={vehiculos.recargar} error={vehiculos.error} />}
      {vehiculos.estado === 'ok' && <Tablero telefono={telefono} vehiculos={vehiculos.datos}
        numeros={numeros} resumen={resumen.datos ?? {}} />}
    </div>
  </>
}

function Tablero({ telefono, numeros, resumen: r, vehiculos }) {
  const [seleccionado, alSeleccionar] = useState(null)
  const [consulta, buscar] = useState('')
  const [filtro, filtrar] = useState('')
  const unidades = useUnidadesAlDia(vehiculos)
  const grupos = useMemo(() => telefono ? null : agruparFlota(unidades, { consulta }), [telefono, unidades, consulta])
  const visibles = grupos?.get(filtro) ?? unidades
  const seleccion = visibles.find(u => u.id === seleccionado) ??
    visibles.find(u => u.senal.marcha === 'en_marcha' && conPosicion(u)) ?? visibles.find(conPosicion) ?? visibles[0]

  if (telefono) return <div className="pnl-resumen">
    <ResumenMovil seguirId={seleccionado} unidades={unidades} seleccion={seleccion} alSeleccionar={alSeleccionar}
      numeros={numeros} enRevision={r.odtEnRevision}
      conDiaria={numeros.inspecciones == null ? null : unidades.length - numeros.inspecciones}
      vencidos={r.docsVencidos} porVencer={r.docsPorVencer} consulta={consulta} buscar={buscar} />
  </div>

  return <Escritorio seguirId={seleccionado} {...{grupos, unidades, visibles, seleccion, alSeleccionar, numeros, filtro, filtrar, consulta, buscar}} />
}

function Escritorio({ seguirId, grupos, unidades, visibles, seleccion, alSeleccionar, numeros, filtro, filtrar, consulta, buscar }) {
  const navegar = useNavigate()
  const id = seleccion && seleccion.senal.clave !== 'sin_gps' && conPosicion(seleccion) ? seleccion.id : null
  const ruta = useDatos(async () => {
    if (!id) return null
    return { id, puntos: await repo.colaReciente(id) }
  }, [id], 15000)
  const tramo = useMemo(() => {
    if (!id || (!seleccion.posicionMapaRecibidaEn && (ruta.datos?.id !== id || ruta.estado === 'error'))) return null
    const cola = procedenciaMapa(seleccion, ruta.datos?.puntos ?? [], colaReciente)
    return { ...cola, metros: largo(cola.puntos) }
  }, [id, seleccion, ruta.datos, ruta.estado])
  const orientadas = useMemo(() => visibles.map(v => orientarSeleccion(v, id, tramo?.puntos ?? [])), [visibles, id, tramo])
  const distancia = tramo?.metros > 0
    ? (tramo.metros < 1000 ? num(Math.round(tramo.metros)) + ' m' : f.numero(tramo.metros / 1000, 1) + ' km') : '—'
  const velocidad = seleccion?.senal.velocidadKmh
  const mapa = id ? '/panel/mapa?unidad=' + encodeURIComponent(id) : '/panel/mapa'
  const limpiar = () => { filtrar(''); buscar('') }
  return <div className="pnl-resumen rs-tablero">
    <section className="rs-unidades" aria-label="Unidades">
      <h2>Unidades <small aria-live="polite">{visibles.length}</small></h2>
      <label><Icono nombre="buscar" tam={16}/>
        <input type="search" value={consulta} onChange={e=>buscar(e.target.value)} placeholder="Buscar placa, modelo o conductor" aria-label="Buscar unidades"/>
      </label>
      <EstadoFlota grupos={grupos} estado={filtro} elegir={filtrar}/>
      <ListaFlotaMapa vehiculos={visibles} seleccionado={seleccion?.id} alSeleccionar={alSeleccionar}
        alAbrir={unidad => navegar('/panel/mapa?unidad=' + encodeURIComponent(unidad) + '&vista=ficha')} />
      {!visibles.length && <p>{unidades.length ? 'Sin coincidencias' : 'Sin unidades registradas'}</p>}
    </section>
    {seleccion ? <Link className="rs-ficha" to={'/panel/flota/'+encodeURIComponent(seleccion.id)} aria-label={'Ver expediente de '+etiquetaUnidad(seleccion)}>
      <div><h2>{seleccion.placa || nombreUnidad(seleccion)}</h2><small>{nombreDeModelo(seleccion)}</small></div>
      <span className="rs-abrir" aria-hidden="true">↗</span>
      <div className="rs-lugar"><Icono nombre="pin" tam={16}/>{seleccion.ubicacionTexto || (id ? 'Ubicación en el mapa' : 'Sin ubicación')}</div>
      <div className="rs-foto"><MiniFoto key={seleccion.id} unidad={seleccion} ancho="100%" alto={96}/></div>
      <div className="rs-conductor"><i>{seleccion.conductorNombre ? f.iniciales(seleccion.conductorNombre) : <Icono nombre="gente" tam={16}/>}</i>
        <b>{seleccion.conductorNombre || 'Sin conductor'}</b><small>Conductor</small>
      </div>
    </Link> : <div className="rs-vacia"><p>Sin unidad seleccionada</p><button type="button" className="pnl-btn" onClick={limpiar}>Limpiar filtros</button></div>}
    <section className="rs-mapa" aria-label="Mapa de la flota">
      <Mapa seguimiento={claveSeguimiento(seguirId, seleccion)} vehiculos={orientadas} seleccionado={seleccion?.id} alSeleccionar={alSeleccionar} alto="100%" leyenda={false} ficha={false} cola={tramo?.puntos} estelaFom />
      <Link className="rs-ampliar" to={mapa} title="Abrir Centro de control" aria-label="Ampliar mapa">
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none"><path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"/></svg>
      </Link>
      {seleccion && <div className="rs-tramo">
        {ruta.estado === 'error' && id ? <button type="button" onClick={ruta.recargar}>Reintentar recorrido</button> :
          !id ? 'Sin posición GPS' : tramo?.puntos.length ? <><i/>{tramo.ampliada ? 'Último trayecto' : 'Recorrido · últimos '+COLA_MIN+' min'}</> :
          ruta.estado === 'cargando' ? 'Cargando recorrido…' : 'Sin recorrido reciente'}
      </div>}
      {seleccion && <div className="rs-lecturas">
        {[['velocidad','Velocidad',velocidad == null ? '—' : f.velocidad(velocidad)],['mapa','Recorrido',distancia],['reloj',seleccion.senal.tiempoPosicion ? 'Última posición' : 'Última señal',(seleccion.senal.tiempoPosicion ?? seleccion.senal.hace)?.replace(/^hace /,'') || '—']].map(([icono,titulo,valor])=>
          <div key={titulo}><Icono nombre={icono} tam={21}/><div><small>{titulo}</small><b>{valor}</b></div></div>)}
      </div>}
    </section>
    <section className="rs-pendientes" aria-label="Por atender">
      <h2>Por atender</h2>
      {ACCESOS_PENDIENTES.map(({ruta,icono,titulo})=>
        <Link key={ruta} to={'/panel/'+ruta}>
          <Icono nombre={icono} tam={18}/><span>{titulo}</span>
          <b data-aviso={numeros[ruta]>0}>{num(numeros[ruta])}</b>
        </Link>)}
    </section>
  </div>
}
