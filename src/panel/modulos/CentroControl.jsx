import ListaFlotaMapa from '../comp/ListaFlotaMapa'
import * as React from 'react'
import { useParadas } from '../datos/paradasRecorrido'
import '../comp/paradasRecorrido.css'
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { agruparFlota } from '../datos/flotaPanel'
import { useSearchParams } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { conPosicionPorRecepcion, orientarSeleccion, procedenciaMapa } from '../datos/posicionMapa'
import { suspenderInactividadEnMonitor } from '../auth'
import { lecturaKmSeleccionado } from '../datos/kmHoy'
import {
  Buscador, Cargando, ErrorCarga, Vacio,
} from '../comp/ui'
import Mapa from '../comp/Mapa'
import FichaUnidad from '../comp/FichaUnidad'
import EstadoFlota, { estadosVisibles } from '../comp/EstadoFlota'
import PanelRecorrido from '../comp/PanelRecorrido'
import { analizar, COLA_MIN, colaReciente } from '../datos/recorrido'
import { useUnidadesAlDia } from '../datos/sinSenal'
import { leerEnlaceEvento } from '../datos/eventosManejo'
import { BloqueManejoBrusco, useConductoresDeUnidad, useManejoBrusco } from '../comp/ManejoBrusco'
import * as f from '../datos/formato'
import { Icono } from '../Iconos'
import MarcaEmpresa from '../comp/MarcaEmpresa'
import { esAdminFom } from '../roles'
import { useSesion } from '../useSesion'
import SeleccionEmpresa from './SeleccionEmpresa'
import { useMovil } from '../comp/movil-navegacion'
import '../../styles/control-map.css'
import '../../styles/centro-escritorio.css'
import '../../styles/centro-herramientas.css'

function MonitorMapa() {
  const [activo, setActivo] = useState(false)
  const [aviso, setAviso] = useState('')
  const reanudarInactividad = useRef(null)
  function detenerMonitor() {
    const reanudar = reanudarInactividad.current
    reanudarInactividad.current = null
    reanudar?.()
  }
  useEffect(() => {
    if (!activo) return
    let vigente = true
    let bloqueo
    function liberarPantalla() {
      const anterior = bloqueo
      bloqueo = null
      anterior?.release().catch(() => { /* El navegador puede haberlo liberado. */ })
    }
    async function mantenerPantalla() {
      if (document.visibilityState !== 'visible' || (bloqueo && !bloqueo.released)) return
      try {
        const nuevo = await navigator.wakeLock.request('screen')
        if (!vigente || document.visibilityState !== 'visible' || (bloqueo && !bloqueo.released)) {
          await nuevo.release()
          return
        }
        bloqueo = nuevo
        setAviso('')
      } catch {
        if (vigente) setAviso('El navegador no pudo mantener la pantalla encendida.')
      }
    }
    const alSalir = () => {
      vigente = false
      liberarPantalla()
      detenerMonitor()
      setActivo(false)
    }
    mantenerPantalla()
    document.addEventListener('visibilitychange', mantenerPantalla)
    window.addEventListener('pagehide', alSalir)
    return () => {
      vigente = false
      document.removeEventListener('visibilitychange', mantenerPantalla)
      window.removeEventListener('pagehide', alSalir)
      liberarPantalla()
      detenerMonitor()
    }
  }, [activo])

  function alternarMonitor() {
    setAviso('')
    if (activo) {
      detenerMonitor()
      setActivo(false)
      return
    }
    const reanudar = suspenderInactividadEnMonitor()
    if (!reanudar) {
      setAviso('Modo monitor no disponible para esta sesión.')
      return
    }
    reanudarInactividad.current = reanudar
    setActivo(true)
  }

  return <div className="control-live control-monitor">
    <div><Icono nombre="reloj" tam={15} />Actualización cada 15 s</div>
    <button type="button" className="pnl-btn sutil" role="switch" aria-checked={activo}
      onClick={alternarMonitor}>
      <Icono nombre={activo ? 'check' : 'mapa'} tam={15} />Modo monitor
    </button>
    {aviso && <small role="status">{aviso}</small>}
  </div>
}

/**
 * Conserva el MISMO objeto mientras su contenido no cambie. Cada refresco trae objetos nuevos aunque
 * los datos sean iguales; sin esto el mapa borra y vuelve a dibujar la ruta, cierra los globos que el
 * usuario abrió y parpadea cada 15 s. Con esto, lo que no cambió no se toca.
 */
function useEstable(valor, firma) {
  const guardado = useRef({ f: undefined, v: valor })
  const f = valor == null ? null : firma(valor)
  if (f !== guardado.current.f) guardado.current = { f, v: valor }
  return guardado.current.v
}
// El conductor entra en la firma: el buscador también filtra por su nombre.
const firmaFlota = (lista) => lista.map((v) => `${v.id}:${v.placa}:${v.alias}:${v.numero}:${v.areaId}:${v.marca}:${v.modelo}:${v.tipo}:${v.color}:${v.rumbo}:${v.lat}:${v.lng}:${v.ubicacionTexto}:${v.estadoMarcha}:${v.velocidadKmh}:${v.ignition}:${v.ultimoReporte}:${v.posicionEn}:${v.recepcionGpsAt}:${v.conductorNombre}:${JSON.stringify(v.recepcionMapa ?? null)}`).join('|') + (lista.incompleta ? '|incompleta' : '') + (lista.conductoresFallo ? '|sinconductores' : '')
const firmaPuntos = (p) => `${p.length}|${p[0]?.hora}|${p.at(-1)?.hora}|${p.at(-1)?.lat}|${p.at(-1)?.lng}`
const firmaAnalisis = (a) => `${firmaPuntos(a.puntos)}|${a.viajes.length}|${a.paradas.length}`

// El inventario de equipos GPS casi no cambia: se guarda unos minutos para que abrir la ficha de
// una unidad tras otra no pida la lista entera cada vez. Si dos fichas lo piden a la vez, comparten
// la misma petición.
const VIGENCIA_INVENTARIO_MS = 5 * 60_000
let inventarioGps = null // { contexto, en, equipos } | { contexto, promesa }
/**
 * Los equipos GPS, o `null` si esta cuenta no tiene permiso para verlos (403): eso no es un error,
 * la ficha sale sin la sección del GPS. Cualquier otro fallo SÍ llega a la pantalla (con «Reintentar»).
 */
function equiposGps(contexto) {
  if (inventarioGps?.contexto === contexto) {
    if (inventarioGps.promesa) return inventarioGps.promesa
    if (Date.now() - inventarioGps.en < VIGENCIA_INVENTARIO_MS) return Promise.resolve(inventarioGps.equipos)
  }
  const promesa = repo.admin.gps.listar()
    .then((equipos) => {
      if (inventarioGps?.promesa === promesa) inventarioGps = { contexto, en: Date.now(), equipos }
      return equipos
    })
    .catch((e) => {
      if (e?.estado === 403) {
        if (inventarioGps?.promesa === promesa) inventarioGps = { contexto, en: Date.now(), equipos: null }
        return null
      }
      if (inventarioGps?.promesa === promesa) inventarioGps = null
      throw e
    })
  inventarioGps = { contexto, promesa }
  return promesa
}

export default function CentroControl({ flotaCompartida: flota }) {
  const perfil = useSesion()?.perfil
  const empresaDetalle = perfil?.empresaGestion?.id ?? perfil?.empresaId
  const contextoGps = `${perfil?.id ?? ''}:${empresaDetalle ?? ''}`
  const [selectorAbierto, setSelectorAbierto] = useState(false)
  // El ☰ va dentro de la barra flotante (abre el menú de Consola).
  const movil = useMovil()
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const [areaId, setAreaId] = useState('')
  const [menuArea, setMenuArea] = useState(false)
  const [seleccionado, setSeleccionado] = useState(null)
  const [escritorio, setEscritorio] = useState(() => window.matchMedia('(min-width: 1025px)').matches)
  const [listaAbierta, setListaAbierta] = useState(escritorio)
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1025px)')
    const ajustar = () => { setEscritorio(media.matches); setMenuArea(false) }
    media.addEventListener('change', ajustar)
    return () => media.removeEventListener('change', ajustar)
  }, [])
  const [viendoRecorrido, setViendoRecorrido] = useState(false)
  const [horas, setHoras] = useState(24)
  const [foco, setFoco] = useState(null)
  const [viajeActivo, setViajeActivo] = useState(null)
  useEffect(() => { setViendoRecorrido(false); setFoco(f => !seleccionado && f?.flota ? f : null); setViajeActivo(null) }, [seleccionado])
  // Modo «manejo brusco»: se guarda la unidad para la que se abrió, así al cambiar de unidad se
  // apaga solo y un enlace puede abrirlo junto con la unidad que elige (sin que el reinicio de
  // arriba, que corre después, lo vuelva a cerrar).
  const [manejoDe, setManejoDe] = useState(null)
  const viendoManejo = Boolean(seleccionado) && manejoDe === seleccionado

  const areas = useDatos(() => repo.areas(), [])
  const kmDia = useDatos(async () => ({
    vehiculoId: seleccionado,
    metrica: seleccionado && repo.vehiculos.kmHoy ? await repo.vehiculos.kmHoy(seleccionado) : null,
  }), [seleccionado], 60_000)
  const kmHoy = lecturaKmSeleccionado(kmDia, seleccionado)
  // La consola refresca la flota compartida cada 15 s en esta vista.
  // El área, el estado y el texto se filtran localmente.
  // La ficha solo necesita de más el IMEI del equipo, que la flota no trae: se saca del inventario
  // de equipos GPS (un solo pedido) al elegir la unidad. Antes se pedía el expediente entero (~8
  // pedidos, todas las páginas de ODT). Lo vivo (posición, velocidad, señal) ya llega con la
  // flota, y el trazo reciente con `cola`.
  const detalle = useDatos(
    () => (seleccionado
      ? equiposGps(contextoGps).then(async (equipos) => {
          // Una sola instalación inequívoca: con dos equipos para la misma unidad no se elige uno a ciegas.
          const candidatos = (equipos ?? []).filter((g) => g.vehiculoId === seleccionado && (!g.empresaId || g.empresaId === empresaDetalle))
          const e = candidatos.length === 1 ? candidatos[0] : null
          const ubicacionGps = e?.protocolo === 'meitrack-t399'
            ? await repo.admin.gps.telemetria(e.id, { limite: 1 }).then(r => r.ubicacion).catch(() => ({ state: 'unavailable' })) : null
          const avisoInstalacionGps = equipos === null ? 'Tu cuenta no tiene acceso al inventario GPS de esta empresa.'
            : candidatos.length > 1 ? 'Hay varios equipos asociados a esta unidad. No se pudo identificar una sola instalación.' : null
          return { id: seleccionado, contexto: contextoGps, ubicacionGps, instalacionGpsId: e?.instalacionId ?? null, avisoInstalacionGps,
            gps: e ? { id: e.id, protocolo: e.protocolo, instaladoEn: e.instaladoEn,
              modelo: e.modelo ?? 'Equipo GPS', imei: e.imei, linea: e.linea, verificado: e.verificado, conectado: e.conectado } : null }
        })
      : Promise.resolve(null)),
    [seleccionado, contextoGps], 30000
  )

  // Sin pedir el recorrido: los últimos minutos de camino de la unidad elegida, para saber de
  // dónde viene. Se renueva con el mismo ritmo que la flota.
  const cola = useDatos(
    async () => ({ vehiculoId: seleccionado, puntos: seleccionado ? await repo.colaReciente(seleccionado) : [] }),
    [seleccionado],
    15000
  )
  const colaActual = cola.datos?.vehiculoId === seleccionado
  const seleccionMapa = useMemo(() => conPosicionPorRecepcion(flota.datos?.find(v => v.id === seleccionado) ?? {}), [flota.datos, seleccionado])
  const colaInfo = useEstable(useMemo(() => procedenciaMapa(seleccionMapa, colaActual ? cola.datos.puntos : [], colaReciente), [seleccionMapa, colaActual, cola.datos]), (c) => `${firmaPuntos(c.puntos)}|${c.ampliada}`)
  const colaPuntos = colaInfo?.puntos ?? []
  // Al pedir el recorrido: el rango completo, con viajes, paradas y la hora de cada punto.
  const dia = useDatos(
    () => (seleccionado && viendoRecorrido ? repo.recorridoDetallado(seleccionado, { horas }) : Promise.resolve(null)),
    [seleccionado, viendoRecorrido, horas],
    60000
  )
  const baseRecorrido = useEstable(useMemo(() => (viendoRecorrido && dia.datos ? analizar(dia.datos.puntos) : null), [viendoRecorrido, dia.datos]), firmaAnalisis)
  const analisis = useParadas(React, baseRecorrido, seleccionado, horas, setFoco, setViajeActivo, viajeActivo, f.hora, f.duracion)

  const datosFlota = useEstable(flota.datos, firmaFlota)
  // Diferido: el campo responde al instante y el mapa se filtra cuando React tiene un respiro.
  const texto = useDeferredValue(q.trim().toLowerCase())
  // Cada minuto se recalcula la señal (5 min sin reportar = «Sin señal»), sin pedir nada más;
  // la pantalla solo se vuelve a pintar si alguna unidad cambió de estado (los «hace …» se
  // renuevan solos en la lista y en la ficha, que llevan su propio reloj).
  const posicionesMapa = useMemo(() => datosFlota?.map(v => orientarSeleccion(conPosicionPorRecepcion(v), seleccionado, colaPuntos)), [datosFlota, seleccionado, colaPuntos])
  const alDia = useUnidadesAlDia(posicionesMapa)
  // Área y buscador primero; sobre eso se cuentan los estados (la cifra de cada chip) y se filtra
  // por el estado elegido. El estado es el de `estadoUnidad` (regla única): la marcha solo existe
  // con señal, así que una unidad callada nunca pasa el filtro de «En marcha» ni de «Detenidas».
  const porEstado = useMemo(
    () => agruparFlota(alDia, { areaId, consulta: texto }),
    [alDia, areaId, texto],
  )
  const lista = porEstado.get(estado) ?? porEstado.get('')
  const chipsEstado = estadosVisibles(porEstado, estado)

  // Enlace de un evento de manejo (perfil, Alertas, Eventos y SOS, expediente):
  // `?unidad=…&evento=…` elige la unidad en cuanto llega la flota y se limpia de la dirección.
  const [parametros, setParametros] = useSearchParams()
  const [pedidoEvento, setPedidoEvento] = useState(null)
  useEffect(() => {
    const enlace = leerEnlaceEvento(parametros)
    if (!enlace || flota.estado !== 'ok') return
    if ((datosFlota ?? []).some((v) => v.id === enlace.unidad)) {
      setListaAbierta(false)
      setSeleccionado(enlace.unidad)
      const soloFicha = parametros.get('vista') === 'ficha'
      setManejoDe(soloFicha ? null : enlace.unidad)
      setPedidoEvento(soloFicha ? null : { ...enlace, clave: Date.now() })
    }
    setParametros({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros, flota.estado])

  // El servicio entrega los eventos por conductor. Se consultan asignaciones y jornadas,
  // además de quien indique el enlace, y se conservan los eventos de esta unidad.
  const conductorEnlace = pedidoEvento?.unidad === seleccionado ? pedidoEvento.conductor : null
  const conductorId = conductorEnlace ?? lista.find((v) => v.id === seleccionado)?.conductorPrincipalId ?? null
  const asignados = useConductoresDeUnidad(viendoManejo ? seleccionado : null, contextoGps)
  const manejo = useManejoBrusco({
    vehiculoId: seleccionado,
    userId: viendoManejo ? conductorId : null,
    userIds: asignados.ids,
    asignacionesCargando: viendoManejo && asignados.cargando,
    asignacionesNoDisponibles: viendoManejo && asignados.parcial,
    reintentarAsignaciones: asignados.recargar,
    pedido: pedidoEvento,
    // Se vuela al evento del enlace después de que el mapa encuadre la cola de la unidad.
    listoParaVolar: colaActual || cola.estado === 'error',
  })

  // El manejo brusco se mira unidad por unidad, desde su ficha («Ver manejo brusco»).
  const elegirUnidad = setSeleccionado

  // Si el usuario cambia un filtro y deja fuera la unidad abierta, se cierra el detalle. Un refresco
  // de la flota NO la cierra (antes, con un filtro activo, la ficha se cerraba sola cada 15 s en
  // cuanto la unidad dejaba de cumplirlo, p. ej. al detenerse con «En marcha» elegido).
  const listaVigente = useRef(lista)
  listaVigente.current = lista
  useEffect(() => {
    setSeleccionado((s) => (s && !listaVigente.current.some((v) => v.id === s) ? null : s))
  }, [areaId, estado, texto])
  // Y si la unidad ya no existe en la flota (la dieron de baja o la pasaron a otra empresa), se cierra.
  useEffect(() => {
    if (seleccionado && flota.estado === 'ok' && !alDia.some((v) => v.id === seleccionado)) setSeleccionado(null)
  }, [alDia, seleccionado, flota.estado])

  const opcionesArea = useMemo(
    () => [{ v: '', t: 'Todas las áreas' }].concat((areas.datos ?? []).map((a) => ({ v: a.id, t: a.nombre }))),
    [areas.datos]
  )

  const limpiar = () => {
    setQ('')
    setEstado('')
    setAreaId('')
  }
  const areaElegida = opcionesArea.find((a) => a.v === areaId) ?? opcionesArea[0]
  const cerrarMenuArea = useCallback(() => setMenuArea(false), [])
  // La flota pasó del tope de lectura: se dice, para que nadie cuente de menos sin saberlo.
  const incompleta = flota.estado === 'ok' && Boolean(datosFlota?.incompleta)

  // Si el filtro ya no la incluye pero la ficha sigue abierta, los datos vivos salen de la flota entera.
  const unidadLista = lista.find(v => v.id === seleccionado) ?? alDia.find(v => v.id === seleccionado)
  const unidadDetalle = detalle.datos?.id === seleccionado && detalle.datos?.contexto === contextoGps ? detalle.datos : null
  const avisoInstalacionGps = unidadDetalle ? unidadDetalle.avisoInstalacionGps
    : detalle.estado === 'error' ? 'No se pudo consultar el inventario GPS.' : 'Buscando la instalación GPS…'
  // La lista va encima: sus datos son de hace menos de 15 s; los del expediente, de cuando se eligió.
  const unidad = unidadLista ? { ...unidadDetalle, ...unidadLista, gps: unidadDetalle?.gps ?? unidadLista.gps,
    ubicacionGps: unidadDetalle?.ubicacionGps ?? unidadLista.ubicacionGps } : null
  const sinPunto = lista.filter(v => !Number.isFinite(v.lat) || !Number.isFinite(v.lng)).length
  const puntos = lista.filter(v => Number.isFinite(v.lat) && Number.isFinite(v.lng))
  const centrarFlota = () => {
    setSeleccionado(null)
    setFoco({ flota: true, limites: puntos.map(v => [v.lat, v.lng]) })
  }
  const alternarLista = () => {
    setListaAbierta(seleccionado ? true : !listaAbierta)
    setSeleccionado(null)
    setMenuArea(false)
  }

  // En el teléfono la ficha y la lista son hojas a lo ancho que tapan el pie del mapa. Se mide
  // cuánto tapan (`--hoja-alto`) para subir encima el logo de Mapbox, que su licencia exige ver.
  const raiz = useRef(null)
  const hayLista = lista.length > 0
  useEffect(() => {
    const seccion = raiz.current
    if (!seccion || typeof ResizeObserver === 'undefined') return undefined
    const hojas = () => seccion.querySelectorAll('.control-panel')
    const medir = () => {
      const caja = seccion.getBoundingClientRect()
      let alto = 0
      let izquierda = 0
      hojas().forEach((el) => {
        const r = el.getBoundingClientRect()
        // Las de abajo a lo ancho (teléfono) empujan el logo hacia arriba.
        if (r.width >= caja.width * 0.6 && caja.bottom - r.bottom < 120) alto = Math.max(alto, caja.bottom - r.top)
        // La ficha lateral de escritorio que llega al pie empuja el logo a su derecha.
        else if (r.left - caja.left < 130 && caja.bottom - r.bottom < 120) izquierda = Math.max(izquierda, r.right - caja.left)
      })
      seccion.style.setProperty('--hoja-alto', `${Math.round(alto)}px`)
      seccion.style.setProperty('--hoja-izq', `${Math.round(izquierda)}px`)
    }
    const observador = new ResizeObserver(medir)
    observador.observe(seccion)
    hojas().forEach((el) => observador.observe(el))
    medir()
    return () => observador.disconnect()
  }, [seleccionado, listaAbierta, viendoRecorrido, viendoManejo, flota.estado, hayLista])

  // Recorrido y manejo brusco no se mezclan: abrir uno cierra el otro. Las dos capas juntas
  // (viajes, paradas y eventos) se tapan entre sí y la hoja tendría dos listas largas.
  const alternarRecorrido = () => { setManejoDe(null); setViendoRecorrido((v) => !v) }
  const alternarManejo = () => { setViendoRecorrido(false); setManejoDe((u) => (u === seleccionado ? null : seleccionado)) }
  // Con cualquiera de los dos modos la hoja se compacta (sin foto ni datos extra) y crece.
  const enModo = viendoRecorrido || viendoManejo

  const filtrosArea = <>
          {opcionesArea.length > 1 && (
            <button type="button" className={`pnl-chip control-chip control-chip-area${areaId ? ' activo' : ''}`} id="control-area-boton"
              aria-haspopup="menu" aria-expanded={menuArea} aria-controls="control-area-menu" aria-label={`Área: ${areaElegida.t}`}
              onClick={() => setMenuArea((v) => !v)}>
              <Icono nombre="pin" tam={15}/><span>{areaElegida.t}</span><IconoAbajo />
            </button>
          )}
          {sinPunto > 0 && (
            <button type="button" className="pnl-chip control-chip control-chip-aviso" onClick={() => { setListaAbierta(true); setSeleccionado(null) }}>
              {sinPunto} sin posición · Ver
            </button>
          )}
  </>

  return (
    <section className="control-map" aria-label="Centro de control" ref={raiz}>
      <div className="control-map-canvas">
        <Mapa vehiculos={lista} seleccionado={seleccionado} alSeleccionar={elegirUnidad}
          cola={seleccionado && !viendoRecorrido ? colaPuntos : null} viajes={analisis?.viajes} paradas={analisis?.paradas} foco={foco} viajeActivo={viajeActivo} alElegirViaje={(n) => setViajeActivo((a) => (a === n ? null : n))}
          eventosManejo={viendoManejo ? manejo.visibles : null}
          eventoActivo={manejo.elegido} alElegirEvento={manejo.elegir} encuadrarEventos={false}
          alto="100%" ficha={false} leyenda={false} espacioFicha herramientas selectorVista estelaFom agruparVehiculos />
      </div>
      <div className="cc-explorador" data-vista={seleccionado ? 'ficha' : listaAbierta ? 'lista' : 'compacta'}>
      <div className="control-search">
        {movil?.abrirMenu && (
          <button type="button" className="control-menu" aria-label="Abrir menú" aria-expanded={!!movil.menuAbierto}
            aria-controls="panel-navigation" onClick={movil.abrirMenu}>
            <Icono nombre="menu" tam={22} />
          </button>
        )}
        <div className="control-search-heading">
          <h1>Centro de control</h1>
          {esAdminFom(perfil) ? <button className="control-elegir-empresa" type="button" aria-label="Cambiar empresa"
            onClick={() => setSelectorAbierto(true)}><MarcaEmpresa compacta className="control-empresa" /><IconoAbajo /></button>
            : <MarcaEmpresa compacta className="control-empresa" />}
        </div>
        <button className="cc-desplegar" type="button" aria-expanded={listaAbierta && !seleccionado}
          aria-label={seleccionado ? 'Volver a unidades' : listaAbierta ? 'Contraer unidades' : 'Mostrar unidades'}
          onClick={alternarLista}>
          {seleccionado ? <Icono nombre="volver" tam={18} /> : listaAbierta ? <IconoAbajo /> : <IconoLista />}
          <span>{seleccionado ? 'Volver a unidades' : listaAbierta ? 'Ocultar' : 'Unidades'}</span>
        </button>
        <div className="control-buscador">
          <Buscador valor={q} alCambiar={v => { setQ(v); if (v && window.matchMedia('(min-width: 1025px)').matches) { setListaAbierta(true); setSeleccionado(null) } }} placeholder="Placa, alias o conductor…" />
          <button className="control-lista-btn" type="button" aria-label="Lista de unidades" title="Lista de unidades" aria-expanded={listaAbierta && !seleccionado} aria-controls="control-unidades" onClick={alternarLista}>
            <IconoLista /><span>Unidades</span>
          </button>
        </div>
      </div>
      <div className="control-filters">
        {escritorio ? <EstadoFlota estados={chipsEstado} grupos={porEstado} estado={estado} elegir={setEstado} listo={flota.estado === 'ok'} />
          : <div className="pnl-chips control-chips" data-estados={chipsEstado.length} role="group" aria-label="Filtrar unidades por estado">
          {chipsEstado.map((e) => {
            const n = flota.estado === 'ok' ? porEstado.get(e.v).length : null
            return (
              <button key={e.v} type="button" className={`pnl-chip control-chip${estado === e.v ? ' activo' : ''}`} aria-pressed={estado === e.v} onClick={() => setEstado(e.v)}>
                {e.color && <i className={`control-punto ${e.color}`} aria-hidden="true" />}
                {e.t}{n != null && <em>{f.numero(n)}</em>}
              </button>
            )
          })}
          {filtrosArea}
        </div>}
        {escritorio && (opcionesArea.length > 1 || sinPunto > 0) && <div className="cc-ambito">{filtrosArea}</div>}
        {menuArea && <MenuArea opciones={opcionesArea} valor={areaId} alElegir={(v) => { setAreaId(v); setMenuArea(false) }} alCerrar={cerrarMenuArea} />}
        {incompleta && <p className="control-aviso" role="status">Lista incompleta: la flota es más grande de lo que se pudo leer.</p>}
        {flota.estado === 'ok' && datosFlota?.conductoresFallo && <p className="control-aviso" role="status">No se pudo leer quién conduce cada unidad. <button type="button" onClick={flota.recargar}>Reintentar</button></p>}
      </div>
      {(flota.estado !== 'ok' || lista.length === 0) && <div className="control-panel control-feedback" role="status">
        {flota.estado === 'cargando' && <Cargando filas={3} />}
        {flota.estado === 'error' && <ErrorCarga error={flota.error} onReintentar={flota.recargar} />}
        {flota.estado === 'ok' && lista.length === 0 && (
            <Vacio
              icono="buscar"
              titulo="Ninguna unidad coincide"
              texto="Prueba con otra placa o quita los filtros para ver toda la flota."
              accion={
                <button type="button" className="pnl-btn" onClick={limpiar}>
                  Limpiar filtros
                </button>
              }
            />
        )}
      </div>}
      {listaAbierta && flota.estado === 'ok' && lista.length > 0 && !seleccionado && <aside className="control-panel" id="control-unidades" aria-label="Unidades de la flota">
        <div className="control-panel-heading"><h2>Unidades <span>{lista.length}</span></h2><button type="button" aria-label="Cerrar lista de unidades" onClick={() => setListaAbierta(false)}><Icono nombre="cerrar" /></button></div>
        <ListaFlotaMapa vehiculos={lista} seleccionado={seleccionado} alSeleccionar={elegirUnidad} />
      </aside>}
      {seleccionado && <aside className={`control-panel control-unit${enModo ? ' con-ruta' : ''}`} aria-label="Detalle de la unidad">
        <FichaUnidad variante="panel cc-ficha" unidad={unidad} kmHoy={kmHoy} instalacionGpsId={unidadDetalle?.instalacionGpsId} avisoInstalacionGps={avisoInstalacionGps} alCerrar={() => setSeleccionado(null)} alVerRecorrido={alternarRecorrido} viendoRecorrido={viendoRecorrido}
          alVerManejo={alternarManejo} viendoManejo={viendoManejo} />
        {viendoManejo && <BloqueManejoBrusco m={manejo} />}
        {!enModo && colaPuntos.length > 1 && <p className="control-detail-note ruta-cola-nota" role="status">{colaInfo?.ampliada ? 'Último trayecto antes de detenerse.' : `Últimos ${COLA_MIN} min de recorrido.`}</p>}
        {!enModo && cola.estado === 'error' && <p className="control-detail-note" role="status">No se pudieron cargar los últimos 5 minutos. <button type="button" onClick={cola.recargar}>Reintentar</button></p>}
        {!enModo && cola.estado !== 'error' && (!colaActual || cola.estado === 'cargando') && <p className="control-detail-note" role="status">Cargando los últimos 5 minutos…</p>}
        {!enModo && colaActual && cola.estado === 'ok' && colaPuntos.length < 2 && <p className="control-detail-note" role="status">{cola.datos.puntos.length > 1 ? 'Sin movimiento registrado en el tramo reciente.' : 'No hay suficientes posiciones para dibujar el recorrido reciente.'} Puedes consultar el día completo en «Ver recorrido».</p>}
        {viendoRecorrido && <PanelRecorrido analisis={analisis} horas={horas} alCambiarHoras={setHoras} cargando={dia.estado === 'cargando'} truncado={dia.datos?.truncado} alEnfocar={(p) => setFoco({ ...p, clave: Date.now() })} viajeActivo={viajeActivo} alElegirViaje={setViajeActivo} />}
        {viendoRecorrido && dia.estado === 'error' && <p className="control-detail-note">No se pudo cargar el recorrido. <button onClick={dia.recargar}>Reintentar</button></p>}
        {detalle.estado === 'error' && <p className="control-detail-note">No se pudo cargar la ficha de la unidad. <button onClick={detalle.recargar}>Reintentar</button></p>}
      </aside>}
      </div>
      <button type="button" className="cc-centrar" onClick={centrarFlota} disabled={!puntos.length}
        aria-label="Centrar unidades visibles" title="Centrar unidades visibles">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>
        </svg>
        <span>Centrar</span>
      </button>
      <MonitorMapa />
      {selectorAbierto && <SeleccionEmpresa empresaId={perfil?.empresaGestion?.id} alCerrar={() => setSelectorAbierto(false)} />}
    </section>
  )
}

/** Lista (tres renglones con su viñeta): abre «Unidades». Se entiende mejor que el camión de antes. */
function IconoLista() {
  return (
    <svg className="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" />
    </svg>
  )
}
function IconoAbajo() {
  return (
    <svg className="ico control-chip-flecha" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
  )
}

/**
 * El menú del chip de área. Va fuera de la fila de chips (que se desplaza de lado y lo cortaría),
 * justo debajo. Con teclado: flechas, Inicio y Fin para moverse, Esc para cerrar (el foco vuelve
 * al chip). Un toque fuera también lo cierra.
 */
function MenuArea({ opciones, valor, alElegir, alCerrar }) {
  const caja = useRef(null)
  // Se abre justo bajo el chip (la fila puede estar desplazada), sin salirse por los lados.
  useLayoutEffect(() => {
    const menu = caja.current
    const boton = document.getElementById('control-area-boton')
    const padre = menu?.offsetParent
    if (!menu || !boton || !padre) return
    const p = padre.getBoundingClientRect()
    const b = boton.getBoundingClientRect()
    const min = Math.max(0, 12 - p.left)
    const max = window.innerWidth - 12 - menu.offsetWidth - p.left
    menu.style.left = `${Math.round(Math.max(min, Math.min(b.left - p.left, max)))}px`
    menu.style.top = `${Math.round(b.bottom - p.top + 8)}px`
  }, [])
  useEffect(() => {
    const menu = caja.current
    if (!menu) return undefined
    menu.querySelector('[aria-checked="true"]')?.focus()
    const fuera = (e) => {
      if (!menu.contains(e.target) && !e.target.closest?.('#control-area-boton')) alCerrar()
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [alCerrar])
  const teclas = (e) => {
    const items = [...caja.current.querySelectorAll('[role="menuitemradio"]')]
    const i = items.indexOf(document.activeElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      alCerrar()
      document.getElementById('control-area-boton')?.focus()
    } else if (e.key === 'Tab') {
      alCerrar()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus()
    }
  }
  return (
    <div className="control-area-menu" id="control-area-menu" role="menu" aria-label="Área de la flota" ref={caja} onKeyDown={teclas}>
      {opciones.map((a) => (
        <button key={a.v} type="button" role="menuitemradio" aria-checked={a.v === valor} tabIndex={a.v === valor ? 0 : -1} onClick={() => { alElegir(a.v); document.getElementById('control-area-boton')?.focus() }}>
          <span>{a.t}</span>{a.v === valor && <Icono nombre="check" tam={16} />}
        </button>
      ))}
    </div>
  )
}
