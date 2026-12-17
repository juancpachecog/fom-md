import MiniFoto from '../comp/MiniFoto'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { miAsignacion } from '../datos/asignacion-conductor'
export { miAsignacion } from '../datos/asignacion-conductor'
import { Cabecera, Cargando, Datos, ErrorCarga, Tag, Tarjeta, Vacio } from '../comp/ui'
import Mapa from '../comp/Mapa'
import * as f from '../datos/formato'
import { masNuevoPrimero } from '../datos/orden'
import { color, etiqueta } from '../datos/catalogos'
import { estaSinResolver } from '../datos/odtGrupos'
import { conSenalAlDia, estadoSenal, useMinuto } from '../datos/sinSenal'
import { Icono } from '../Iconos'
import FichaUnidad from '../comp/FichaUnidad'
import ManejoConductor from '../comp/ManejoConductor'
import { useVistaTelefono } from '../comp/movil-navegacion'
import MiUnidadMovil from './MiUnidadMovil'
import './sos-conductor.css'

// ============================================================
// MI UNIDAD — el inicio del conductor
// ------------------------------------------------------------
// Copia la pantalla de inicio del conductor de la app (`(driver)/index`): la
// unidad que tiene asignada, dónde está, cómo está, la inspección del día y
// lo que hay pendiente de mantenimiento. Nada más: un conductor no ve la
// flota entera, ni la gente, ni los reportes — eso es del panel operativo.
//
// La composición es la «Opción C · Ficha del conductor» elegida por Marco:
// una franja de identidad arriba, el mapa en medio con los números encima, y
// abajo «Hoy» como lista de tareas junto a la ficha.
//
// La inspección del día se hace en la web (T-167a), en «Inspección del día»;
// reportar una falla, en Mantenimiento. El SOS está a un toque, arriba a la
// derecha y en el menú (T-167b), como el botón rojo de la app.
// ============================================================

/**
 * Encuentra la asignación del conductor que ha entrado.
 *
 * La sesión web trae el correo y el nombre pero no el identificador, y la
 * lista de conductores trae el identificador y el nombre pero no el correo.
 * Mientras el servidor no mande el identificador en la sesión, se empareja
 * por nombre; cuando lo mande, `perfil.userId` manda y el nombre sobra.
 */
/** Distancia en km entre dos puntos (haversine). Suficiente para sumar un recorrido. */
function distanciaKm(a, b) {
  const R = 6371
  const rad = (g) => (g * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * Kilómetros recorridos HOY según los puntos GPS del día. La base no guarda
 * odómetro ni velocidad, así que esto es lo único que se puede decir con
 * honestidad sobre cuánto se movió la unidad; si hoy no hay puntos, null.
 */
function kmDeHoy(recorrido, hoy) {
  const puntos = (recorrido ?? []).filter((p) => String(p.hora ?? '').slice(0, 10) === hoy)
  if (puntos.length < 2) return puntos.length ? 0 : null
  let total = 0
  for (let i = 1; i < puntos.length; i += 1) total += distanciaKm(puntos[i - 1], puntos[i])
  return total
}

/**
 * Pone la última posición encima de la ficha. La ficha (placa, modelo,
 * equipo) se pide una sola vez porque cuesta unos 8 pedidos; lo que cambia
 * —dónde está, a qué velocidad, cuándo reportó— sale de un pedido pequeño de
 * posiciones que sí se repite. También lo usa el mapa del conductor.
 */
export function conPosicionFresca(unidad, punto) {
  if (!unidad || !punto) return unidad
  const conPunto = { ...unidad, lat: punto.lat, lng: punto.lng }
  // Solo si el punto LLEGÓ después de la última posición que ya decía la ficha (hora de
  // recepción, como `lastPositionAt`): un punto viejo no debe pisar algo más reciente.
  const llego = punto.recibido ?? punto.hora
  const nuevo = !unidad.posicionEn || Date.parse(llego) > Date.parse(unidad.posicionEn)
  if (!nuevo && Number.isFinite(unidad.lat) && Number.isFinite(unidad.lng)) return unidad
  if (!nuevo) return conPunto
  const masNueva = !unidad.ultimoReporte || Date.parse(llego) > Date.parse(unidad.ultimoReporte)
  return {
    ...conPunto,
    // Un latido posterior al punto no se pisa: el último mensaje es el más nuevo de los dos.
    ultimoReporte: masNueva ? llego : unidad.ultimoReporte,
    posicionEn: llego,
    velocidadKmh: punto.velocidadKmh ?? null,
    rumbo: punto.rumbo ?? unidad.rumbo ?? null,
    ignition: 'ignition' in punto ? punto.ignition : unidad.ignition,
    // La marcha que dijo el servidor era de una lectura anterior: ahora manda la velocidad del
    // punto. Si hay señal y cuál es la marcha lo decide estadoSenal (sinSenal.js).
    estadoMarcha: null,
  }
}

/** Una cifra sobre el mapa: etiqueta pequeña arriba, valor tabular debajo. */
function Cifra({ etiqueta: k, valor, tono = '' }) {
  return (
    <div className="pnl-cifra">
      <span className="pnl-cifra-k">{k}</span>
      <span className={`pnl-cifra-v${tono ? ` ${tono}` : ''}`}>{valor}</span>
    </div>
  )
}

export default function MiUnidad() {
  const sesion = useSesion()
  const perfil = sesion?.perfil

  // `repo.conductores()` devuelve las asignaciones vigentes de la empresa:
  // { id, nombre, rol, vehiculoId, vehiculo, desde }.
  // Se vuelve a preguntar cada 5 minutos: quien deja la pantalla abierta se
  // entera solo de que le asignaron una unidad —o se la quitaron—, y una
  // asignación cambia pocas veces al día; preguntar cada minuto era cupo
  // del servidor gastado en la misma respuesta.
  const CINCO_MINUTOS = 5 * 60_000
  const asignaciones = useDatos(() => repo.conductores(), [], CINCO_MINUTOS)
  // Sin señal, «hace …» corre solo cada minuto sin pedir nada al servidor.
  const ahora = useMinuto()

  const asignacion = useMemo(
    () => miAsignacion(perfil, asignaciones.datos ?? []),
    [perfil, asignaciones.datos],
  )
  const vehiculoId = asignacion?.vehiculoId ?? null
  // Solo SU unidad. Listar la flota entera descargaría la posición de todos
  // los vehículos de la empresa para un conductor que solo necesita el suyo:
  // más tráfico, y más de lo que le toca ver.
  // El expediente se pide UNA vez por unidad: ya trae sus órdenes e
  // inspecciones (filtradas por la unidad), así que no se vuelven a pedir.
  const vehiculos = useDatos(
    () => (vehiculoId ? repo.vehiculos.obtener(vehiculoId) : Promise.resolve(null)),
    [vehiculoId],
  )
  // Lo vivo —dónde está y por dónde ha ido hoy— sale de UN pedido de
  // posiciones cada 30 s: da el punto del mapa, el trazo y los km de hoy.
  const vivo = useDatos(
    async () => ({ vehiculoId, recorrido: vehiculoId ? await repo.recorrido(vehiculoId) : [] }),
    [vehiculoId],
    30_000,
  )
  const ficha = vehiculos.datos ?? null
  const recorridoVivo = ficha && vivo.datos?.vehiculoId === ficha.id ? vivo.datos.recorrido : null
  const unidad = useMemo(() => {
    if (!ficha) return null
    // La señal se recalcula con el reloj de cada minuto: pasa sola a «Sin señal» a los 5 min.
    if (!recorridoVivo?.length) return conSenalAlDia(ficha, ahora)
    return conSenalAlDia(conPosicionFresca({ ...ficha, recorrido: recorridoVivo }, recorridoVivo.at(-1)), ahora)
  }, [ficha, recorridoVivo, ahora])

  // El expediente no trae coordenadas; el recorrido sí. El último punto es
  // donde está la unidad, y es lo que el mapa necesita para pintarla.
  const enMapa = useMemo(() => {
    if (!unidad) return []
    const ultimo = (unidad.recorrido ?? []).at(-1) ?? null
    const lat = unidad.lat ?? ultimo?.lat ?? null
    const lng = unidad.lng ?? ultimo?.lng ?? null
    return lat != null && lng != null ? [{ ...unidad, lat, lng }] : []
  }, [unidad])

  // «Cargando» también mientras la unidad que llegó no es la de la
  // asignación actual: el hook conserva el estado «ok» anterior al cambiar de
  // dependencias, y sin esto se ve un «no tienes unidad» falso durante la
  // carga del expediente.
  const cargando =
    asignaciones.estado === 'cargando' ||
    vehiculos.estado === 'cargando' ||
    (asignacion != null && vehiculos.estado !== 'error' && unidad?.id !== asignacion.vehiculoId)
  const error = asignaciones.error ?? vehiculos.error
  const abiertas = masNuevoPrimero(unidad?.odts, 'creadaEn').filter(estaSinResolver)
  const hoy = f.hoyISO()
  const inspeccionHoy = (unidad?.inspecciones ?? []).find((i) => String(i.fecha ?? '').slice(0, 10) === hoy)
  // La regla única de la señal (estadoSenal): la misma que el mapa y la flota.
  const senal = unidad ? estadoSenal(unidad, ahora) : null
  const reportando = senal?.clave === 'reportando'
  const kmHoy = useMemo(() => kmDeHoy(unidad?.recorrido, hoy), [unidad?.recorrido, hoy])
  const posicion = enMapa[0] ? `${enMapa[0].lat.toFixed(4)}, ${enMapa[0].lng.toFixed(4)}` : null

  // En la vista de teléfono, la pantalla «Mi unidad» de la app (MiUnidadMovil.jsx)
  // con estos mismos datos; en la computadora, la de siempre.
  const esMovil = useVistaTelefono()
  if (esMovil) {
    return (
      <MiUnidadMovil
        perfil={perfil}
        unidad={unidad}
        enMapa={enMapa}
        cargando={cargando}
        error={error}
        alReintentar={() => { asignaciones.recargar(); vehiculos.recargar() }}
        // La última lectura de la posición falló: lo que se ve es la anterior.
        posicionVieja={vivo.estado === 'error'}
        ahora={ahora}
      />
    )
  }

  return (
    <>
      <Cabecera
        titulo="Mi unidad"
        bajada={unidad ? 'Dónde está, cómo está y qué te toca hoy.' : 'La unidad que tienes asignada hoy.'}
      >
        <Link to="/panel/mapa" className="pnl-btn"><Icono nombre="mapa" tam={17}/>Abrir mapa</Link>
        <Link to="/panel/inspeccion" className="pnl-btn"><Icono nombre="check" tam={17}/>Inspección del día</Link>
        <Link to="/panel/sos" className="sos-cab-boton" aria-label="Pedir ayuda de emergencia (SOS)">
          <Icono nombre="llamar" tam={18} />SOS
        </Link>
      </Cabecera>

      {cargando && <Cargando filas={6} />}
      {!cargando && error && <ErrorCarga onReintentar={() => { asignaciones.recargar(); vehiculos.recargar() }} error={error} />}

      {!cargando && !error && !unidad && (
        <Tarjeta>
          <Vacio
            icono="camion"
            titulo="No tienes una unidad asignada"
            texto="Cuando tu supervisor te asigne un vehículo, aquí verás dónde está, su estado, la inspección del día y el mantenimiento pendiente."
          />
        </Tarjeta>
      )}

      {!cargando && !error && unidad && (
        <div className="mu mu-redesign">
          {/* --- Franja de identidad ------------------------------------ */}
          <section className="pnl-card mu-identidad" aria-label="Identidad de la unidad">
            <div className="mu-vehiculo-mini" aria-hidden="true">
              <MiniFoto unidad={unidad} ancho={100} alto={64}/>
            </div>
            <div className="mu-identidad-txt">
              <div className="mu-identidad-linea">
                <h2 className="mu-alias">{unidad.alias}</h2>
                <span className="mu-placa">{unidad.placa}</span>
                <span className="mu-modelo">{`${unidad.marca} ${unidad.modelo}`.trim()}</span>
              </div>
              <p className="mu-identidad-sub">
                {asignacion.rol === 'secundario' ? 'Conductor secundario' : 'Conductor principal'}
                {' · '}asignada desde el {f.fecha(asignacion.desde)}
              </p>
            </div>
            <div className={`mu-estado${reportando ? ' ok' : ' aviso'}`} role="status">
              <span className="mu-estado-punto" aria-hidden="true" />
              {senal.etiqueta}
              {senal.ultimoReporte && <>
                <span className="mu-estado-sep" aria-hidden="true">·</span>
                <span className="mu-estado-nota">{`${senal.tiempoPosicion ? "última posición" : "última señal"} ${senal.tiempoPosicion ?? senal.hace}`}</span>
              </>}
            </div>
          </section>

          {/* La misma pieza «Manejo» de Mi perfil y de la ficha que mira el supervisor. */}
          <ManejoConductor key={`${perfil?.id}:${perfil?.empresaId}`} propio empresa={perfil?.empresa}
            enlaceEventos="/panel/mi-perfil?vista=conduccion" />
          <div className="mu-vehicle"><Tarjeta titulo="Tu vehículo"><FichaUnidad unidad={unidad} conEnlace={false} /></Tarjeta></div>
          {/* --- Posición y cifras de la unidad -------------------------- */}
          <section className="mu-mapa" aria-label="Posición de la unidad">
            {enMapa.length > 0 ? (
              <Mapa
                vehiculos={enMapa}
                recorrido={unidad.recorrido ?? null}
                alto="clamp(400px, calc(100vh - 450px), 820px)"
                leyenda={false}
                ficha={false}
              />
            ) : (
              <div className="mu-mapa-vacio">
                <Vacio
                  icono="pin"
                  titulo="Sin posición todavía"
                  texto="Cuando el GPS de la unidad reporte, aquí verás dónde está."
                />
              </div>
            )}
            <div className="pnl-cifras" aria-label="Cifras de la unidad">
              <Cifra etiqueta="Estado" valor={senal.etiqueta} tono={reportando ? 'ok' : 'aviso'} />
              <Cifra etiqueta={senal.tiempoPosicion ? "Última posición" : "Última señal"} valor={senal.tiempoPosicion ?? senal.hace} />
              <Cifra etiqueta="Recorrido hoy" valor={kmHoy != null ? `${kmHoy.toFixed(kmHoy < 10 ? 1 : 0).replace('.', ',')} km` : '—'} />
              <Cifra etiqueta="Posición" valor={posicion ?? '—'} />
            </div>
          </section>

          {/* --- Hoy + Ficha ------------------------------------------- */}
          <div className="mu-abajo">
            <Tarjeta titulo="Hoy">
              <ul className="mu-hoy">
                <li className="mu-hoy-fila">
                  <span className={`mu-hoy-icono${inspeccionHoy ? ' ok' : ' aviso'}`} aria-hidden="true">
                    <Icono nombre="check" tam={18} />
                  </span>
                  <span className="mu-hoy-txt">
                    <b>Inspección del día</b>
                    <span>
                      {inspeccionHoy
                        ? `${etiqueta('inspeccion_resultado', inspeccionHoy.resultado)} · ya registrada hoy`
                        : <>Pendiente · <Link to="/panel/inspeccion" className="pnl-link">hazla antes de salir</Link></>}
                    </span>
                  </span>
                  <Tag color={inspeccionHoy ? 'verde' : 'ambar'}>{inspeccionHoy ? 'Hecha' : 'Pendiente'}</Tag>
                </li>
                <li className="mu-hoy-fila">
                  <span className={`mu-hoy-icono${abiertas.length > 0 ? ' aviso' : ' ok'}`} aria-hidden="true">
                    <Icono nombre="llave" tam={18} />
                  </span>
                  <span className="mu-hoy-txt">
                    <b>Mantenimiento</b>
                    <span>
                      {abiertas.length === 0
                        ? 'Sin fallas reportadas ni trabajos en taller'
                        : `${abiertas.length} ${abiertas.length === 1 ? 'orden abierta' : 'órdenes abiertas'} o en taller`}
                    </span>
                  </span>
                  <Tag color={abiertas.length > 0 ? 'ambar' : 'verde'}>{abiertas.length > 0 ? 'Pendiente' : 'Al día'}</Tag>
                </li>
                {abiertas.map((o) => (
                  <li className="mu-hoy-fila sub" key={o.id}>
                    <span className="mu-hoy-txt">
                      <b>{o.descripcion}</b>
                      <span>{o.falla ? etiqueta('tipo_falla', o.falla) : 'Sin tipo'} · {f.desde(o.creadaEn)}</span>
                    </span>
                    <Tag color={color('odt_estado_visible', o.estado)} plano>{etiqueta('odt_estado_visible', o.estado)}</Tag>
                  </li>
                ))}
              </ul>
              {/* Las dos cosas que le tocan hoy, cada una a su pantalla de la web. */}
              <p className="mu-nota">
                <Icono nombre="inspeccion" tam={16} />
                <span>
                  La inspección del día se hace en <Link to="/panel/inspeccion" className="pnl-link">Inspección del día</Link>;
                  {' '}una falla se reporta en <Link to="/panel/mantenimiento" className="pnl-link">Mantenimiento</Link>.
                </span>
              </p>
            </Tarjeta>

            <Tarjeta titulo="Ficha de la unidad">
              <Datos
                items={[
                  { etiqueta: 'Alias', valor: unidad.alias },
                  { etiqueta: 'Placa', valor: unidad.placa },
                  { etiqueta: 'Marca y modelo', valor: `${unidad.marca} ${unidad.modelo}`.trim() },
                  { etiqueta: 'Tu rol en la unidad', valor: asignacion.rol === 'secundario' ? 'Conductor secundario' : 'Conductor principal' },
                  { etiqueta: 'Asignada desde', valor: f.fecha(asignacion.desde) },
                ]}
              />
            </Tarjeta>
          </div>
        </div>
      )}
    </>
  )
}
