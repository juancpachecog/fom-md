import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { nombreUnidad } from '../datos/nombreUnidad'
import * as f from '../datos/formato'
import { Icono } from '../Iconos'
import { estadoUnidad } from '../datos/estadoUnidad'
import { soloRecepcion, textoMotor, textoUltimoReporte, useMinuto } from '../datos/sinSenal'
import FotoUnidad from './FotoUnidad'
import { AccesoSensoresGps } from './FuncionesGpsUnidad'
import { PastillaConductor } from './ManejoConductor'
import { useSesion } from '../useSesion'
import { esGestor } from '../roles'
import { locationStatus } from '../meitrack/location-status.js'
import '../../styles/fleet-map.css'
import './ficha-control.css'
export { estadoUnidad } from '../datos/estadoUnidad'

const escritorio = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1025px)')
function observarAncho(actualizar) {
  escritorio?.addEventListener?.('change', actualizar)
  return () => escritorio?.removeEventListener?.('change', actualizar)
}
const anchoActual = () => Boolean(escritorio?.matches)
const sinEscritorio = () => false
const sinEscritorioSuscribir = () => () => {}

function KmHoy({ lectura }) {
  if (!lectura) return null
  const metrica = lectura.metrica
  const texto = lectura.estado === 'cargando' ? 'Cargando…'
    : lectura.estado === 'error' ? 'No disponible'
      : metrica ? `${f.numero(metrica.km, 1)} km` : 'Sin dato'
  return <div className="fleet-km-hoy" role="status" aria-label={`Kilómetros de hoy: ${texto}${metrica?.parcial ? ', parcial' : ''}`}
    title={metrica ? `${metrica.fecha} · ${metrica.zona}` : 'Acumulado diario del servidor'}>
    <small>Hoy{metrica?.parcial ? ' · parcial' : ''}</small>
    <b>{texto}</b>
  </div>
}

function FichaControl({ v, estado, descripcion, ubicacion, conductor, extras, puedeEditar, alCerrar, conEnlace, alVerRecorrido, alVerManejo, accesoSensores, kmHoy, children }) {
  const s = estado.senal
  const iniciales = conductor?.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
  return <article className="ficha-control" aria-label={`Vehículo ${nombreUnidad(v)}`}>
    <header className="fc-titulo">
      <div>
        <h2>{v.placa || 'Sin placa'}</h2>
        {descripcion && <p>{descripcion}</p>}
      </div>
      <div className="fc-titulo-acciones">
        <KmHoy lectura={kmHoy} />
        {alCerrar && <button type="button" aria-label="Cerrar ficha del vehículo" onClick={alCerrar}><Icono nombre="cerrar" tam={18} /></button>}
      </div>
    </header>
    <div className="fc-portada">
      <div className="fc-marcha">
        <span className={`fc-estado ${estado.color}`}>{estado.texto}</span>
        {s.velocidadKmh != null && <strong>{f.numero(s.velocidadKmh)} <small>km/h</small></strong>}
        {s.velocidadKmh == null && estado.clave !== 'reportando' && <span className="fc-sin-dato">Sin velocidad GPS</span>}
      </div>
      <FotoUnidad key={v.id} unidad={v} puedeEditar={puedeEditar} />
    </div>
    {children}
    <div className="fc-acciones">
      {alVerRecorrido && <button type="button" onClick={alVerRecorrido} aria-label="Ver recorrido" aria-pressed={false}><Icono nombre="mapa" tam={20} />Recorrido</button>}
      {alVerManejo && <button type="button" onClick={alVerManejo} aria-label="Ver manejo brusco" aria-pressed={false}><Icono nombre="velocidad" tam={20} />Manejo brusco</button>}
      {conEnlace && <Link to={`/panel/flota/${encodeURIComponent(v.id)}`} aria-label="Ver expediente"><Icono nombre="documento" tam={20} />Expediente</Link>}
      {accesoSensores}
    </div>
    <div className="fc-ubicacion">
      <Icono nombre="pin" tam={19} />
      <div><strong>{ubicacion}</strong><small>{s.clave === 'sin_ubicacion' ? s.texto : 'Última señal · ' + (s.hace || 'Sin reporte')}</small></div>
    </div>
    <div className="fc-persona">
      <span aria-hidden="true">{iniciales || <Icono nombre="gente" tam={17} />}</span>
      <div><small>Conductor</small><strong>{conductor || 'Sin conductor asignado'}</strong></div>
      {conductor && puedeEditar && v.conductorPrincipalId && <PastillaConductor userId={v.conductorPrincipalId} />}
    </div>
    <details className="fc-detalles">
      <summary><span>Datos de la unidad</span><span aria-label={v.km == null ? undefined : `Odómetro, ${f.km(v.km)}`}>{v.km == null ? 'Sin odómetro' : f.km(v.km)}</span><Icono nombre="volver" tam={15} /></summary>
      <dl>{[['GPS', s.clave === 'reportando' ? 'Con señal' : s.texto], ...extras].map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>
    </details>
  </article>
}

/** Filas de datos: se descartan las que no tienen valor. */
function datosDe(v, s) {
  const filas = [
    ['Combustible', v.combustiblePct == null ? null : `${v.combustiblePct}%`],
    ['Aceite', v.aceitePct == null ? null : `${v.aceitePct}%`],
    ['Última señal', s.ultimoReporte ? s.hace : null],
    ['Velocidad', s.velocidadKmh == null ? null : f.velocidad(s.velocidadKmh)],
    ['Odómetro', v.km == null ? null : f.km(v.km)],
    ['Conductor', v.conductorNombre && v.conductorNombre !== 'Sin asignar' ? v.conductorNombre : null],
    ['Área', v.areaNombre && v.areaNombre !== 'Sin área' ? v.areaNombre : null],
    ['Ubicación', v.ubicacionTexto || null],
    ['Temperatura', v.tempMotorC == null ? null : `${v.tempMotorC} °C`],
    ['Índice de manejo', v.indiceSeguro == null ? null : f.numero(v.indiceSeguro)],
    ['IMEI del equipo', v.gps?.imei || null],
    [
      'Coordenadas',
      v.lat != null && v.lng != null ? `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}` : null,
    ],
  ]
  return filas.filter(([, valor]) => valor != null && valor !== '')
}

export default function FichaUnidad({ unidad, variante = 'panel', conCabecera = true, alCerrar, conEnlace = true, alVerRecorrido, viendoRecorrido = false, alVerManejo, viendoManejo = false, kmHoy, instalacionGpsId, avisoInstalacionGps, children }) {
  const enControl = variante.split(' ').includes('cc-ficha')
  const esEscritorio = useSyncExternalStore(enControl ? observarAncho : sinEscritorioSuscribir, anchoActual, sinEscritorio)
  const perfil = useSesion()?.perfil
  const puedeEditar = esGestor(perfil)
  // Con la ficha abierta, «hace 12 min» avanza solo cada minuto y la unidad pasa sola a
  // «Sin señal» a los 5 min sin reportar, sin esperar otra lectura del servidor.
  const ahora = useMinuto()
  const v = unidad
  if (!v) return null
  // La regla única (estadoSenal): la pastilla, la velocidad y el GPS dicen lo mismo que el mapa.
  const estado = estadoUnidad(v, ahora)
  const s = estado.senal
  const ultimo = s.clave === 'sin_senal' ? textoUltimoReporte(s.ultimoReporte) : null
  // Lo que dice el servidor de la ubicación del Meitrack (location-status.js), si ya se pidió.
  const ubicacionGps = v.ubicacionGps ? locationStatus(v.ubicacionGps) : null
  const descripcion = [v.alias, [v.marca, v.modelo, v.anio].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
  const conductor = v.conductorNombre && v.conductorNombre !== 'Sin asignar' ? v.conductorNombre : null
  const ubicacion = v.ubicacionTexto || (Number.isFinite(v.lat) && Number.isFinite(v.lng) ? `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}` : 'Sin posición disponible')
  const motor = textoMotor(v.ignition, s, ahora)
  const extras = datosDe(v, s).filter(([k]) => !['Velocidad', 'Última señal', 'Conductor', 'Ubicación', 'Odómetro'].includes(k))
  extras.unshift(['Motor', motor || 'Sin dato'])
  const filas = [
    ['reloj', 'Última señal', s.hace],
    // El conductor actual con su pastilla de manejo (la del ranking guardado, sin una lectura por unidad).
    // Solo quien gestiona la empresa ve el ranking; al conductor le basta su tarjeta en Mi unidad.
    ['gente', 'Conductor', conductor
      ? <>{conductor}{puedeEditar && v.conductorPrincipalId && <> <PastillaConductor userId={v.conductorPrincipalId} /></>}</>
      : 'Sin conductor asignado'],
    ['pin', 'Ubicación', ubicacion],
  ]
  const avisos = <>
    {ultimo && <small className="fleet-status-nota">{ultimo}</small>}
    {v.posicionMapaRecibidaEn && <p role="status" className="fleet-status-nota">
      {v.posicionMapaCalidad === 'estimada' ? 'Ubicación estimada por recepción.' : 'Última ubicación estimada. No se ha confirmado una posición más reciente.'}
      {' '}Recibida el {f.fechaHora(v.posicionMapaRecibidaEn)}.
    </p>}
    {/* Solo la recepción del equipo está al día (la regla da «Sin ubicación»): se explica por qué el punto del mapa es viejo. */}
    {!v.posicionMapaRecibidaEn && s.clave === 'sin_ubicacion' && soloRecepcion(v, ahora) && s.posicionEn && Number.isFinite(v.lat) && Number.isFinite(v.lng) && <p role="status" className="fleet-status-nota">El GPS está reportando. La posición del mapa es histórica: recibida el {f.fechaHora(s.posicionEn)}. No hay una posición reciente para confirmar el movimiento.</p>}
    {!v.posicionMapaRecibidaEn && ubicacionGps && !ubicacionGps.available && <div role="status" className="fleet-status-nota"><strong>{ubicacionGps.title}</strong><p>{ubicacionGps.detail}</p></div>}
  </>
  const accesoSensores = enControl && <AccesoSensoresGps key={v.id} unidad={v} instalacionId={instalacionGpsId}
    avisoInstalacion={avisoInstalacionGps} className="fleet-action fleet-sensores-acceso" />
  if (enControl && esEscritorio && !viendoRecorrido && !viendoManejo) {
    return <FichaControl key={v.id} v={v} estado={estado} descripcion={descripcion} ubicacion={ubicacion} conductor={conductor} extras={extras}
      puedeEditar={puedeEditar} alCerrar={alCerrar} conEnlace={conEnlace} alVerRecorrido={alVerRecorrido} alVerManejo={alVerManejo} accesoSensores={accesoSensores} kmHoy={kmHoy}>
      {avisos}{children}
    </FichaControl>
  }
  return <article className={`fleet-card ${variante}`} aria-label={`Vehículo ${nombreUnidad(v)}`}>
    {conCabecera && <header className="fleet-card-heading"><h2>Vehículo seleccionado</h2>
      {alCerrar && <button type="button" className="fleet-card-close" aria-label="Cerrar ficha del vehículo" onClick={alCerrar}><Icono nombre="cerrar" tam={20} /></button>}
    </header>}
    <div className="fleet-card-content">
    <span className={`fleet-status ${estado.color}`}><i />{s.texto}</span>
    {avisos}
    <div className="fleet-plate-dia">
      <h3 className="fleet-plate">{v.placa || 'Sin placa'}</h3>
      <KmHoy lectura={kmHoy} />
    </div>
    {descripcion && <p className="fleet-description">{descripcion}</p>}
    <FotoUnidad key={v.id} unidad={v} puedeEditar={puedeEditar} />
    {estado.clave !== 'reportando' && <div className="fleet-speed"><Icono nombre="velocidad" tam={25} /><strong>{s.velocidadKmh == null ? 'Sin velocidad GPS' : f.numero(s.velocidadKmh)}{s.velocidadKmh != null && <small> km/h</small>}</strong></div>}
    <dl className="fleet-facts">{filas.map(([icono, etiqueta, valor]) => <div key={etiqueta}><Icono nombre={icono} tam={19} /><div><dt>{etiqueta}</dt><dd>{valor}</dd></div></div>)}</dl>
    <dl className="fleet-metrics"><div><Icono nombre="mapa" tam={22} /><div><dt>Odómetro</dt><dd>{v.km == null ? 'Sin dato' : f.km(v.km)}</dd></div></div><div><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 8a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r="1" fill="currentColor" stroke="none"/></svg><div><dt>GPS</dt><dd>{s.clave === 'reportando' ? 'Con señal' : s.texto}</dd></div></div></dl>
    {extras.length > 0 && <details className="fleet-extra"><summary>Más información</summary><dl>{extras.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl></details>}
    {/* Lo que el módulo agrega dentro de la parte que se desplaza (Mi mapa: «Manejo brusco»). */}
    {children}
    </div>
    {(conEnlace || alVerRecorrido || alVerManejo || accesoSensores) && <div className="fleet-actions">
      {conEnlace && <Link className="fleet-action primary" to={`/panel/flota/${encodeURIComponent(v.id)}`}><Icono nombre="documento" tam={18} />Ver expediente</Link>}
      {/* Las capas del mapa (recorrido y manejo brusco) van juntas, iguales y lado a lado. */}
      {(alVerRecorrido || alVerManejo) && <div className={`fleet-actions-capas${alVerRecorrido && alVerManejo ? ' par' : ''}`}>
        {alVerRecorrido && <button type="button" className="fleet-action" onClick={alVerRecorrido} aria-pressed={viendoRecorrido}><Icono nombre="mapa" tam={18} /><span>{viendoRecorrido ? 'Ocultar recorrido' : 'Ver recorrido'}</span></button>}
        {alVerManejo && <button type="button" className="fleet-action" onClick={alVerManejo} aria-pressed={viendoManejo}><Icono nombre="velocidad" tam={18} /><span>{viendoManejo ? 'Ocultar manejo brusco' : 'Ver manejo brusco'}</span></button>}
      </div>}
      {accesoSensores}
    </div>}
  </article>
}
