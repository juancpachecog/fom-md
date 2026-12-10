import SelectorAsignacion, { ImagenOpcion } from '../comp/SelectorAsignacion'
import UnidadDirectorio from '../comp/UnidadDirectorio'
import { VistaDirectorio, useVistaDirectorio } from '../comp/VistaDirectorio'
import { coincideUnidad } from '../datos/flotaPanel'
import CatalogoUnidades from '../comp/CatalogoUnidades'
import AccionesUsuario from '../comp/AccionesUsuario'
import './usuarios-perfil.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import repo from '../datos/repo'
import { cuerpoNuevaUnidad } from '../datos/altaUnidad'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { esAdminFom } from '../auth'
import { esGestor } from '../roles'
import { VistaModelo } from '../comp/VistaModelo'
import { nombreUnidad, etiquetaUnidad } from '../datos/nombreUnidad'
import { normalizarPlaca } from '../datos/placas'
import { LIMITES_UNIDAD } from '../datos/unidadEnEmpresa'
import {
  Campo, Cargando, Vacio, ErrorCarga, Buscador, Modal,
} from '../comp/ui'
import { Icono } from '../Iconos'
import * as f from '../datos/formato'
import { etiqueta } from '../datos/catalogos'
import { atencionDeUnidad } from '../datos/atencionUnidad'
import { esCallada, estadoSenal, ordenarSinSenal, useMinuto, useUnidadesAlDia } from '../datos/sinSenal'
import '../../styles/movil-modulos.css'
import './flota-controles.css'
import { useVistaTelefono } from '../comp/movil-navegacion'
import { ListaVirtualMovil } from './FlotaMovil'

// ============================================================
// FLOTA — listado maestro de unidades
// ------------------------------------------------------------
// Tarjetas y lista comparten los filtros, el orden y la exportación CSV.
// ============================================================

/** Una unidad requiere atención si tiene papeles en riesgo o nadie a cargo (la regla vive en datos/atencionUnidad.js). */
const requiereAtencion = (v) => atencionDeUnidad(v).requiere

function nombreConductor(v) {
  return v.conductorPrincipalId ? v.conductorNombre : 'Sin conductor'
}

/** Campos disponibles en el selector de orden. */
const COLUMNAS = [
  { k: 'unidad', t: 'Unidad' },
  { k: 'placa', t: 'Placa' },
  { k: 'area', t: 'Área' },
  { k: 'conductor', t: 'Conductor' },
  { k: 'estado', t: 'Estado' },
  { k: 'documentos', t: 'Documentos' },
  { k: 'indice', t: 'Índice' },
  { k: 'km', t: 'Km' },
]

/** Valor comparable de cada columna. Los documentos ordenan por gravedad. */
function valorOrden(v, k) {
  switch (k) {
    case 'placa': return v.placa
    case 'area': return v.areaNombre
    case 'conductor': return nombreConductor(v)
    case 'estado': return RANGO_ESTADO[grupoEstado(v)] ?? 0
    case 'documentos': return v.docsVencidos * 100 + v.docsPorVencer
    case 'indice': return v.indiceSeguro
    case 'km': return v.km
    default: return v.alias
  }
}



// La misma distinción entre Sin GPS y Sin señal que en el Centro de control.
const grupoEstado = v => v.senal?.marcha ?? v.senal?.clave ?? 'sin_gps'
/** Al ordenar por estado: primero las que van rodando, al final las calladas. */
const RANGO_ESTADO = { en_marcha: 3, parada: 2, reportando: 1, sin_ubicacion: 1, sin_senal: 0, sin_gps: 0 }

function UnidadEmpresa({ v, ahora, lista, abrir, mover }) {
  const { vencidos, porVencer, novedad } = atencionDeUnidad(v)
  return <>
    <UnidadDirectorio unidad={v} ahora={ahora} lista={lista} alAbrir={() => abrir(v.id)}>
    <span className="dg-empresa">
      <span className="dg-logo"><Icono nombre="gente" tam={17}/></span>
      <span>
        <b>{nombreConductor(v)}</b>
        <small>{v.areaNombre || 'Sin área'}{(vencidos > 0 || porVencer > 0) && <strong className="dg-aviso-doc"> · {novedad.t}</strong>}</small>
      </span>
      <Icono nombre="volver" tam={16}/>
    </span>
    </UnidadDirectorio>
    {mover && <AccionesUsuario nombre={nombreUnidad(v)}>
      <div className="dg-menu">
        <button type="button" onClick={() => abrir(v.id)}><Icono nombre="ver" tam={16}/>Ver expediente</button>
        <button type="button" onClick={() => mover(v)}><Icono nombre="pin" tam={16}/>Cambiar área</button>
      </div>
    </AccionesUsuario>}
  </>
}

/** Descarga la tabla tal como se ve, sin librerías: Blob + enlace temporal. */
function exportarCSV(filas, ahora = Date.now()) {
  const cabeceras = [
    'Unidad', 'Número', 'Placa', 'Marca', 'Modelo', 'Año', 'Tipo', 'Área', 'Conductor',
    'Estado', 'Velocidad (km/h)', 'Kilometraje', 'Índice seguro', 'Documentos vencidos',
    'Documentos por vencer', 'Ubicación', 'Último reporte',
  ]
  const celda = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`
  const lineas = [
    cabeceras.map(celda).join(';'),
    ...filas.map((v) =>
      [
        v.alias, v.numero, v.placa, v.marca, v.modelo, v.anio,
        etiqueta('vehiculo_tipo', v.tipo), v.areaNombre, nombreConductor(v),
        // La regla única: el estado de la pastilla; velocidad y km vacíos si no hay dato (nunca 0).
        estadoSenal(v, ahora).texto, estadoSenal(v, ahora).velocidadKmh ?? '',
        Number.isFinite(v.km) ? Math.round(v.km) : '', v.indiceSeguro, v.docsVencidos, v.docsPorVencer,
        v.ubicacionTexto, f.fechaHora(v.ultimoReporte),
      ]
        .map(celda)
        .join(';')
    ),
  ]
  // El BOM hace que Excel en español abra las tildes correctamente.
  const blob = new Blob([`\ufeff${lineas.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `flota-fom-${f.hoyISO()}.csv`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}

export default function Flota({ vehiculos }) {
  const navegar = useNavigate()
  const sesion = useSesion()
  const esAdmin = esAdminFom(sesion?.perfil)
  const esGestorDeFlota = esGestor(sesion?.perfil)
  const [catalogo, setCatalogo] = useState(false)
  const acciones = useRef(null)
  const [creandoArea, setCreandoArea] = useState(false)
  const [asignando, setAsignando] = useState(null) // { area } cuando se abre «Agregar vehículos a un área»
  const [moviendo, setMoviendo] = useState(null) // la unidad cuya área se cambia desde su fila
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const vista = useVistaDirectorio('flota-empresa')
  const [filtros, abrirFiltros] = useState(false)
  const esMovil = useVistaTelefono()
  const [areaId, setAreaId] = useState('')
  const nFiltros = Number(filtro !== 'todas') + Number(Boolean(areaId))
  const [orden, setOrden] = useState({ k: 'unidad', dir: 'asc' })
  const [creando, setCreando] = useState(false)
  // Desde «Vehículos generales» el administrador llega ya dentro de la empresa para dar de alta una unidad.
  const ubicacion = useLocation()
  useEffect(() => { if (esAdmin && ubicacion.state?.nuevaUnidad) setCreando(true) }, [esAdmin, ubicacion.state])

  // La pantalla dice «estado en vivo»: se vuelve a leer cada 30 s, en silencio.
  const areas = useDatos(() => repo.areas(), [])
  // «Sin señal · hace …» corre solo cada minuto, sin volver a pedir la flota, y con el mismo
  // reloj se recalcula la señal: a los 5 min sin reportar la unidad pasa sola a «Sin señal».
  const ahora = useMinuto()

  const lista = useUnidadesAlDia(vehiculos.datos)
  const estado = vehiculos.estado === 'error' || areas.estado === 'error'
    ? 'error'
    : vehiculos.estado === 'ok' && areas.estado === 'ok'
      ? 'ok'
      : 'cargando'

  // Base: búsqueda de texto (los chips cuentan sobre esta base)
  const buscadas = useMemo(() => lista.filter((v) => coincideUnidad(v, q)), [lista, q])
  const porArea = useMemo(
    () => (areaId ? buscadas.filter((v) => v.areaId === areaId) : buscadas),
    [buscadas, areaId]
  )

  const filtradas = useMemo(() => {
    if (Object.hasOwn(RANGO_ESTADO, filtro)) return porArea.filter((v) => grupoEstado(v) === filtro)
    if (filtro === 'sin_conductor') return porArea.filter(v => !v.conductorPrincipalId)
    if (filtro === 'atencion') return porArea.filter(requiereAtencion)
    return porArea
  }, [porArea, filtro])

  const ordenadas = useMemo(() => {
    const dir = orden.dir === 'asc' ? 1 : -1
    const lista = [...filtradas].sort((a, b) => {
      const va = valorOrden(a, orden.k)
      const vb = valorOrden(b, orden.k)
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va).localeCompare(String(vb), 'es', { numeric: true }) * dir
    })
    // Al ordenar por estado, dentro de su grupo las sin señal van de más tiempo callada a menos.
    return orden.k === 'estado' ? ordenarSinSenal(lista, (v) => esCallada(v.senal), ahora) : lista
  }, [filtradas, orden, ahora])

  const chipsEstado = [
    { v: 'todas', t: 'Todos los estados', n: porArea.length },
    { v: 'en_marcha', t: 'En marcha', n: porArea.filter((v) => grupoEstado(v) === 'en_marcha').length },
    { v: 'parada', t: 'Detenidas', n: porArea.filter((v) => grupoEstado(v) === 'parada').length },
    { v: 'sin_ubicacion', t: 'Sin ubicación', n: porArea.filter((v) => grupoEstado(v) === 'sin_ubicacion').length },
    { v: 'sin_senal', t: 'Sin señal', n: porArea.filter((v) => grupoEstado(v) === 'sin_senal').length },
    { v: 'sin_gps', t: 'Sin GPS', n: porArea.filter(v => grupoEstado(v) === 'sin_gps').length },
    { v: 'reportando', t: 'Sin velocidad GPS', n: porArea.filter(v => grupoEstado(v) === 'reportando').length },
    { v: 'sin_conductor', t: 'Sin conductor', n: porArea.filter(v => !v.conductorPrincipalId).length },
    { v: 'atencion', t: 'Requieren atención', n: porArea.filter(requiereAtencion).length },
  ]

  const chipsArea = [
    { v: '', t: 'Todas las áreas', n: buscadas.length },
    ...(areas.datos ?? []).map((a) => ({
      v: a.id,
      t: a.nombre,
      n: buscadas.filter((v) => v.areaId === a.id).length,
    })),
  ]

  function limpiar() {
    setQ('')
    setAreaId('')
    setFiltro('todas')
  }

  const abrir = useCallback((id) => navegar(`/panel/flota/${id}`), [navegar])

  return (
    <>
      <CatalogoUnidades controlado={catalogo} alCambiar={setCatalogo} />

      {esGestorDeFlota && (
        <ModalAsignarArea
          abierto={Boolean(asignando)}
          areas={areas.datos ?? []}
          vehiculos={lista}
          areaInicial={asignando?.area ?? ''}
          alCerrar={() => setAsignando(null)}
          alGuardar={vehiculos.recargar}
        />
      )}
      {esGestorDeFlota && (
        <ModalMoverUnidad
          unidad={moviendo}
          areas={areas.datos ?? []}
          alCerrar={() => setMoviendo(null)}
          alGuardar={vehiculos.recargar}
        />
      )}
      {esAdmin && (
        <ModalNuevaUnidad
          abierto={creando}
          areas={areas.datos ?? []}
          alCerrar={() => setCreando(false)}
          alGuardar={() => vehiculos.recargar()}
          actor={sesion?.perfil}
        />
      )}

      <div className="dg-root">
        {estado === 'cargando' && <Cargando filas={8} />}
        {estado === 'error' && (
          <ErrorCarga
            onReintentar={() => { vehiculos.recargar(); areas.recargar() }}
            error={vehiculos.error ?? areas.error}
          />
        )}

        {estado === 'ok' && (
          <section className="dg-directorio dg-flota" aria-label="Vehículos de la empresa">
            <div className="dg-controles">
              <div className="dg-barra dg-barra-equipo">
                <Buscador valor={q} alCambiar={setQ} placeholder="Buscar placa, modelo, conductor o área"/>
                <button type="button" className="dg-filtro" aria-controls="dg-opciones" aria-expanded={filtros} onClick={() => abrirFiltros(!filtros)}>
                  <Icono nombre="filtro" tam={17}/>Filtros{nFiltros > 0 && <b>{nFiltros}</b>}
                </button>
                <details ref={acciones} className="fl-acciones"
                  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}
                  onKeyDown={e=>{if(e.key==='Escape'){acciones.current.open=false;acciones.current.querySelector('summary').focus()}}}>
                  <summary>Acciones <Icono nombre="volver" tam={15}/></summary>
                  <div onClick={()=>{acciones.current.open=false}}>
                    <Link to="/panel/mapa"><Icono nombre="mapa"/>Centro de control</Link>
                    <button type="button" onClick={()=>setCatalogo(true)}><Icono nombre="ver"/>Catálogo de fotos</button>
                    <button type="button" onClick={()=>exportarCSV(ordenadas,ahora)} disabled={!ordenadas.length}><Icono nombre="descargar"/>Exportar CSV</button>
                    {esGestorDeFlota && <>
                      <button type="button" onClick={()=>setCreandoArea(true)}><Icono nombre="pin"/>Nueva área</button>
                      <button type="button" onClick={()=>setAsignando({area:areaId})}><Icono nombre="camion"/>Asignar vehículos a un área</button>
                    </>}
                  </div>
                </details>
                {esAdmin && <button type="button" className="pnl-btn primario" aria-label="Nueva unidad" onClick={() => setCreando(true)}>
                  <Icono nombre="mas" tam={16}/>{esMovil ? 'Nueva' : 'Nueva unidad'}
                </button>}
              </div>
              <div id="dg-opciones" hidden={!filtros}>
                <label>Estado<select value={filtro} onChange={e => setFiltro(e.target.value)}>
                  {chipsEstado.map(o => <option key={o.v} value={o.v}>{o.t} ({o.n})</option>)}
                </select></label>
                <label>Área<select value={areaId} onChange={e => setAreaId(chipsArea.find(o => String(o.v) === e.target.value)?.v ?? '')}>
                  {chipsArea.map(o => <option key={o.v} value={o.v}>{o.t} ({o.n})</option>)}
                </select></label>
                <label>Ordenar por<select value={orden.k + ':' + orden.dir} onChange={e => {
                  const [k, dir] = e.target.value.split(':')
                  setOrden({k, dir})
                }}>
                  {COLUMNAS.flatMap(c => ['asc','desc'].map(dir => <option key={c.k + dir} value={c.k + ':' + dir}>{c.t} · {dir === 'asc' ? 'Ascendente' : 'Descendente'}</option>))}
                </select></label>
              </div>
            </div>
            <div className="dg-total">
              <h2 aria-live="polite">{f.cantidad(ordenadas.length, 'unidad', 'unidades')}<small>{ordenadas.filter(v => grupoEstado(v) === 'en_marcha').length} en marcha</small></h2>
              {!!(q || nFiltros) && <button type="button" onClick={limpiar}>Limpiar filtros</button>}
              <VistaDirectorio {...vista}/>
            </div>
              {!lista.length && (
                <Vacio
                  icono="camion"
                  titulo="Todavía no hay unidades"
                  texto="Cuando registres vehículos en FOM, aparecerán aquí con su estado en vivo."
                />
              )}

              {lista.length > 0 && !ordenadas.length && (
                <Vacio
                  icono="buscar"
                  titulo="Sin resultados"
                  texto={
                    q.trim()
                      ? `Ninguna unidad coincide con «${q.trim()}».`
                      : 'Ninguna unidad cumple con los filtros seleccionados.'
                  }
                />
              )}
              {ordenadas.length > 0 && (
                esMovil && vista.lista ? (
                  <ListaVirtualMovil unidades={ordenadas} renderUnidad={v => <UnidadEmpresa v={v} ahora={ahora} lista abrir={abrir} mover={esGestorDeFlota ? setMoviendo : null}/>}/>
                ) : (
                  <ul className={vista.lista ? 'dg-listado' : 'dg-galeria'} aria-label="Unidades">
                    {ordenadas.map(v => <li key={v.id}><UnidadEmpresa v={v} ahora={ahora} lista={vista.lista} abrir={abrir} mover={esGestorDeFlota ? setMoviendo : null}/></li>)}
                  </ul>
                )
              )}
          </section>
        )}
      </div>
      <ModalArea abierto={creandoArea} tenantId={sesion?.perfil?.empresaId ?? null} alCerrar={() => setCreandoArea(false)} alGuardar={() => { vehiculos.recargar(); areas.recargar() }} />
    </>
  )
}

/**
 * Alta del activo, con instalación GPS opcional e independiente (#767).
 */
export function ModalNuevaUnidad({ abierto, areas, alCerrar, alGuardar, actor }) {
  const [alias, setAlias] = useState('')
  const [numero, setNumero] = useState('')
  const [placa, setPlaca] = useState('')
  const [marca, setMarca] = useState('')
  const [modelo, setModelo] = useState('')
  const [anio, setAnio] = useState('')
  const [tipo, setTipo] = useState('camioneta')
  const [gpsId, setGpsId] = useState('')
  const [areaSel, setAreaSel] = useState('')
  const [gpsLibres, setGpsLibres] = useState(null)
  const [errorGps, setErrorGps] = useState('')
  const [resultado, setResultado] = useState(null)
  const enviado = useRef(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!abierto) return
    let vigente = true
    setGpsLibres(null); setErrorGps('')
    repo.admin.gps.disponibles().then((equipos) => {
      if (vigente) setGpsLibres(equipos)
    }).catch(() => {
      if (vigente) {
        setGpsLibres([])
        setErrorGps('No se pudo consultar el inventario. Puedes crear la unidad sin GPS y asignarlo después.')
      }
    })
    return () => { vigente = false }
  }, [abierto])

  const cerrar = () => {
    if (guardando) return
    setAlias(''); setPlaca(''); setMarca(''); setModelo(''); setAnio('')
    setNumero('')
    setTipo('camioneta'); setGpsId(''); setAreaSel(''); setError('')
    setResultado(null); enviado.current = false
    alCerrar()
  }

  const confirmar = async () => {
    if (enviado.current) return
    const datos = { alias, placa, marca, modelo, anio, tipo, gpsId, areaId: areaSel || null, numero }
    try { cuerpoNuevaUnidad(datos) } catch (e) { setError(e.message); return }
    enviado.current = true
    setGuardando(true)
    setError('')
    try {
      const r = await repo.vehiculos.crear(datos, actor)
      setResultado(r)
      try { await alGuardar() } catch { /* Recargar no repite un alta confirmada. */ }
    } catch (e) {
      // Un 4xx es que el servidor la rechazó ANTES de crear nada: se corrige y se reintenta.
      // Sin respuesta clara (red caída, 5xx, sin id) pudo haberse creado: el botón sigue bloqueado.
      const rechazada = e?.estado >= 400 && e?.estado < 500
      if (rechazada) enviado.current = false
      setError(rechazada ? e.message : `${e.message} Revisa la flota antes de volver a crear esta unidad.`)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo="Nueva unidad" abierto={abierto} alCerrar={cerrar} ancho={560}>
      {resultado ? (
        <div role="status">
          <p>Unidad creada.</p>
          {(resultado.pendientes ?? []).map((aviso) => <p key={aviso}>{aviso}</p>)}
          <p className="pnl-campo-ayuda">Puedes continuar con su expediente, mantenimiento y órdenes de trabajo. La instalación GPS se gestiona por separado.</p>
          <button type="button" className="pnl-btn primario" onClick={cerrar} disabled={guardando}>Cerrar</button>
        </div>
      ) : (
        <>
          <Campo etiqueta="Placa (opcional)" ayuda="Si no tiene placa, usa un alias o número interno." error={error}>
            <input type="text" className="pnl-input" value={placa} maxLength={LIMITES_UNIDAD.placa} onChange={(e) => setPlaca(normalizarPlaca(e.target.value))} placeholder="A12BC3D" />
          </Campo>
          <Campo etiqueta="Alias (opcional)" ayuda="Por ejemplo: Manlift 01 o Camión con brazo.">
            <input type="text" className="pnl-input" value={alias} maxLength={LIMITES_UNIDAD.alias} onChange={(e) => setAlias(e.target.value)} placeholder="Unidad 27" />
          </Campo>
          <Campo etiqueta="Número interno de flota (opcional)"><input className="pnl-input" value={numero} maxLength={LIMITES_UNIDAD.numero} onChange={e => setNumero(e.target.value)} /></Campo>
          <Campo etiqueta="Marca">
            <input type="text" className="pnl-input" value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Toyota" />
          </Campo>
          <Campo etiqueta="Modelo">
            <input type="text" className="pnl-input" value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="Hilux" />
          </Campo>
          <VistaModelo marca={marca} modelo={modelo} tipo={tipo} />
          <Campo etiqueta="Año">
            <input type="number" className="pnl-input" value={anio} onChange={(e) => setAnio(e.target.value)} placeholder="2026" />
          </Campo>
          <Campo etiqueta="Tipo">
            <select className="pnl-input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="camioneta">Camioneta</option>
              <option value="camion">Camión</option>
              <option value="auto">Automóvil</option>
              <option value="otro">Maquinaria / otro equipo</option>
            </select>
          </Campo>
          <Campo grupo etiqueta="GPS (opcional)" ayuda="Puedes asignarlo después. Instalar el equipo no certifica sus señales ni funciones.">
            {gpsLibres === null && <p role="status">Consultando inventario…</p>}
            {errorGps && <p role="alert">{errorGps}</p>}
            {!errorGps && gpsLibres?.length === 0 && <p>No hay GPS disponibles. Puedes asignar uno después.</p>}
            <SelectorAsignacion tipo="gps" nombre="GPS libre" vacio="Sin GPS · asignar después" opciones={gpsLibres}
              valor={gpsId} elegir={setGpsId} permiteQuitar/>
          </Campo>
          <Campo grupo etiqueta="Área (opcional)">
            <SelectorAsignacion tipo="area" nombre="Área" vacio="Sin asignar" opciones={areas}
              valor={areaSel} elegir={setAreaSel} permiteQuitar/>
          </Campo>

          <div className="pnl-chips">
            <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando || enviado.current}>
              <Icono nombre="check" tam={16} />
              {guardando ? 'Creando…' : 'Crear unidad'}
            </button>
            <button type="button" className="pnl-btn sutil" onClick={cerrar} disabled={guardando}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

// ---------------- Nueva área ----------------
// Igual que en la app: nombre y tipo (ubicación, sector o contrato). El empresa
// es el de la sesión; el servidor la crea bajo `tenants/:id/areas`.
const TIPOS_DE_AREA = [['ubicacion', 'Ubicación'], ['sector', 'Sector'], ['contrato', 'Contrato']]
function ModalArea({ abierto, tenantId, alCerrar, alGuardar }) {
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('ubicacion')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  async function confirmar() {
    if (nombre.trim().length < 2) return setError('Ponle nombre al área.')
    if (!tenantId) return setError('No se sabe la empresa de la sesión: vuelve a entrar.')
    setGuardando(true)
    setError('')
    try {
      await repo.areas.crear(tenantId, { nombre: nombre.trim(), tipo })
      await alGuardar()
      setNombre('')
      alCerrar()
    } catch (e) {
      setError(e?.message || 'No se pudo crear el área.')
    } finally {
      setGuardando(false)
    }
  }
  return (
    <Modal titulo="Nueva área" abierto={abierto} alCerrar={alCerrar} ancho={440}>
      <Campo etiqueta="Nombre" error={error}>
        <input className="pnl-input" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Costa oriental" />
      </Campo>
      <Campo etiqueta="Tipo">
        <select className="pnl-input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {TIPOS_DE_AREA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </Campo>
      <div className="pnl-chips">
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando}>{guardando ? 'Guardando…' : 'Crear área'}</button>
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={guardando}>Cancelar</button>
      </div>
    </Modal>
  )
}


// ---------------- Agregar vehículos a un área ----------------
// Elige el área, marca las unidades y listo. Cada cambio es el mismo que se hace desde el expediente
// de la unidad (`asignarArea`); aquí se hacen varios de una vez y se avisa de los que no se pudieron.
function ModalAsignarArea({ abierto, areas, vehiculos, areaInicial, alCerrar, alGuardar }) {
  const [destino, setDestino] = useState('')
  const [q, setQ] = useState('')
  const [marcados, setMarcados] = useState(() => new Set())
  const [progreso, setProgreso] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!abierto) return
    setDestino(areaInicial || areas[0]?.id || '')
    setQ('')
    setMarcados(new Set())
    setProgreso(null)
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, areaInicial])

  const candidatos = useMemo(() => {
    const t = q.trim().toLowerCase()
    return vehiculos
      .filter((v) => (v.areaId ?? '') !== destino)
      .filter((v) => !t || [v.alias, v.placa, v.numero, v.areaNombre, v.marca, v.modelo].join(' ').toLowerCase().includes(t))
  }, [vehiculos, destino, q])
  const nombreDestino = destino ? (areas.find((a) => a.id === destino)?.nombre ?? 'el área') : 'Sin área'
  const todosMarcados = candidatos.length > 0 && candidatos.every((v) => marcados.has(v.id))
  const trabajando = progreso !== null

  function alternar(id) {
    setMarcados((m) => {
      const n = new Set(m)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }
  function alternarTodos() {
    setMarcados((m) => {
      const n = new Set(m)
      if (todosMarcados) candidatos.forEach((v) => n.delete(v.id))
      else candidatos.forEach((v) => n.add(v.id))
      return n
    })
  }

  async function confirmar() {
    const ids = [...marcados]
    if (ids.length === 0) return setError('Marca al menos una unidad.')
    setError('')
    const fallidos = []
    for (let i = 0; i < ids.length; i++) {
      setProgreso({ hechos: i, total: ids.length })
      try {
        await repo.vehiculos.asignarArea(ids[i], destino || null)
      } catch (e) {
        fallidos.push({ id: ids[i], motivo: e?.message || 'no se pudo' })
      }
    }
    await alGuardar()
    setProgreso(null)
    if (fallidos.length) {
      setMarcados(new Set(fallidos.map((x) => x.id)))
      const nombre = (id) => vehiculos.find((x) => x.id === id)?.alias ?? 'Unidad'
      setError(`${ids.length - fallidos.length} de ${ids.length} se pasaron. No se pudo con: ${fallidos.map((x) => `${nombre(x.id)} (${x.motivo})`).join(' · ')}`)
      return
    }
    alCerrar()
  }

  return (
    <Modal titulo="Agregar vehículos a un área" abierto={abierto} alCerrar={trabajando ? () => {} : alCerrar} ancho={620}>
      <Campo grupo etiqueta="¿A qué área?">
        <SelectorAsignacion tipo="area" nombre="Área de destino" vacio="Sin área" opciones={areas}
          valor={destino} elegir={id => { setDestino(id); setMarcados(new Set()) }} disabled={trabajando} permiteQuitar/>
      </Campo>
      <Campo etiqueta="Unidades que todavía no están ahí" ayuda="Marca las que quieres pasar. Su área actual aparece a la derecha.">
        <input className="pnl-input" value={q} disabled={trabajando} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por alias, placa o área…" />
      </Campo>
      {candidatos.length === 0 ? (
        <Vacio icono="camion" titulo="No hay unidades para agregar" texto={`Todas las unidades ya están en «${nombreDestino}»${q.trim() ? ' o no coinciden con la búsqueda' : ''}.`} />
      ) : (
        <>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 4px', fontSize: 14 }}>
            <input type="checkbox" checked={todosMarcados} disabled={trabajando} onChange={alternarTodos} />
            Marcar todas las que se ven ({candidatos.length})
          </label>
          <div className="pnl-filas" style={{ maxHeight: 320, overflow: 'auto' }}>
            {candidatos.map((v) => (
              <label key={v.id} className="pnl-fila" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={marcados.has(v.id)} disabled={trabajando} onChange={() => alternar(v.id)} />
                <ImagenOpcion tipo="unidad" item={v}/>
                <div className="pnl-fila-txt">
                  <b>{etiquetaUnidad(v)}</b>
                  <span>{v.marca} {v.modelo}</span>
                </div>
                <em>{v.areaNombre}</em>
              </label>
            ))}
          </div>
        </>
      )}
      {error && <p role="alert" style={{ color: '#f87171', fontSize: 14, margin: '12px 0 0' }}>{error}</p>}
      {trabajando && <p role="status" style={{ fontSize: 14, margin: '12px 0 0' }}>Pasando {progreso.hechos + 1} de {progreso.total}…</p>}
      <div className="pnl-chips" style={{ marginTop: 16 }}>
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={trabajando || marcados.size === 0}>
          {marcados.size === 0 ? 'Agregar' : `Agregar ${marcados.size} ${marcados.size === 1 ? 'unidad' : 'unidades'} a «${nombreDestino}»`}
        </button>
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={trabajando}>Cancelar</button>
      </div>
    </Modal>
  )
}

// ---------------- Cambiar el área de una unidad (desde su fila) ----------------
function ModalMoverUnidad({ unidad, areas, alCerrar, alGuardar }) {
  const [destino, setDestino] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    setDestino(unidad?.areaId ?? '')
    setError('')
  }, [unidad])
  async function confirmar() {
    setGuardando(true)
    setError('')
    try {
      await repo.vehiculos.asignarArea(unidad.id, destino || null)
      await alGuardar()
      alCerrar()
    } catch (e) {
      setError(e?.message || 'No se pudo cambiar el área.')
    } finally {
      setGuardando(false)
    }
  }
  return (
    <Modal titulo={unidad ? `Área de ${unidad.alias}` : ''} abierto={Boolean(unidad)} alCerrar={alCerrar} ancho={460}>
      <Campo grupo etiqueta="Área" error={error} ayuda="Ubicación, sector o contrato al que responde la unidad.">
        <SelectorAsignacion tipo="area" nombre="Área" vacio="Sin área" opciones={areas}
          valor={destino} elegir={setDestino} permiteQuitar/>
      </Campo>
      <div className="pnl-chips">
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando || destino === (unidad?.areaId ?? '')}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={guardando}>Cancelar</button>
      </div>
    </Modal>
  )
}
