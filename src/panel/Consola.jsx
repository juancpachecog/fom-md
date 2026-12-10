import { createPortal } from 'react-dom'
import LogoFom from '../components/LogoFom'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { cerrarSesion, esAdminFom, salirEmpresa, sesionActual } from './auth'
import SesionFinalizada from './SesionFinalizada'
import { areaDe, esGestor } from './roles'
import { reorganizarMenu } from './hardware-navegacion'
import { useSesion } from './useSesion'
import { useConfirmar } from './comp/Confirmar'
import MarcaEmpresa from './comp/MarcaEmpresa'
import { useApariencia } from './useApariencia'
import { fondoPorId } from './apariencia-store'
import FondoPanel from './comp/FondoPanel'
import { ACCESOS_PENDIENTES, usePendientesPanel } from './datos/pendientesPanel'
import { useAlertasSinLeer } from './datos/useAlertasSinLeer'
import { Icono } from './Iconos'
import { CONECTADO } from './datos/repo'
import { useAvisosConductor } from './datos/useAvisosConductor'
import '../styles/apariencia.css'
import { accesosDe, esPestana, MovilContexto, pestanasDe, tituloDe, useEsMovil } from './comp/movil-navegacion'
import { MovilEncabezado, MovilPantalla } from './comp/movil-piezas'

import { Cargando } from './comp/ui'
import { ReceptorMenu } from './comp/GpsPiezas'
// Los estilos de los módulos, fijos y en su orden de siempre (ver el archivo).
import './estilos-consola'
// Al final: el teléfono manda sobre los estilos de escritorio de los módulos.
import '../styles/movil-app.css'
// El movimiento de toda la consola (T-184), después de todo lo demás.
import '../styles/movimiento.css'
// El fondo elegido (docs/FONDOS.md): solo la capa de atrás; tarjetas y colores son del diseño.
import '../styles/apariencia-fondos.css'
// El vidrio de las tarjetas (docs/FONDOS.md › Vidrio): opacidad y desenfoque de las superficies del diseño.
import '../styles/apariencia-vidrio.css'
import '../styles/consola-glass.css'
import '../styles/telefono.css'

// Cada módulo se baja cuando se entra a su pantalla (o un poco antes, en los
// ratos libres): el primer pintado de la consola ya no carga Reportes, Admin,
// GPS, Planes... de quien solo viene a ver su unidad. Los `import()` quedan en
// una tabla para poder pedirlos por adelantado sin duplicar la ruta.
const CARGADORES = {
  Resumen: () => import('./modulos/Resumen'),
  CentroControl: () => import('./modulos/CentroControl'),
  Flota: () => import('./modulos/Flota'),
  ExpedienteVehiculo: () => import('./modulos/ExpedienteVehiculo'),
  Mantenimiento: () => import('./modulos/Mantenimiento'),
  MantenimientoConductor: () => import('./modulos/MantenimientoConductor'),
  Inspecciones: () => import('./modulos/Inspecciones'),
  ExpedienteConductor: () => import('./modulos/ExpedienteConductor'),
  Alertas: () => import('./modulos/Alertas'),
  Documentos: () => import('./modulos/Documentos'),
  Reportes: () => import('./modulos/Reportes'),
  AdminEmpresas: () => import('./modulos/AdminEmpresas'),
  AdminCicloDatos: () => import('./modulos/AdminCicloDatos'),
  CatalogoFunciones: () => import('./modulos/CatalogoFunciones'),
  HardwareTelemetria: () => import('./modulos/HardwareTelemetria'),
  AdminPagos: () => import('./modulos/AdminPagos'),
  AdminGps: () => import('./modulos/AdminGps'),
  AdminUsuarios: () => import('./modulos/AdminUsuarios'),
  AdminAuditoria: () => import('./modulos/AdminAuditoria'),
  MiUnidad: () => import('./modulos/MiUnidad'),
  MapaConductor: () => import('./modulos/MapaConductor'),
  InspeccionConductor: () => import('./modulos/InspeccionConductor'),
  SosConductor: () => import('./modulos/SosConductor'),
  OtraUnidad: () => import('./modulos/OtraUnidad'),
  MiPerfil: () => import('./modulos/MiPerfil'),
  Configuracion: () => import('./modulos/Configuracion'),
  Seguridad: () => import('./modulos/Seguridad'),
  Jornadas: () => import('./modulos/Jornadas'),
  Transferencias: () => import('./modulos/Transferencias'),
  Plataforma: () => import('./modulos/Plataforma'),
  AdminVehiculos: () => import('./modulos/AdminVehiculos'),
}
const Resumen = lazy(CARGADORES.Resumen)
const CentroControl = lazy(CARGADORES.CentroControl)
const Flota = lazy(CARGADORES.Flota)
const ExpedienteVehiculo = lazy(CARGADORES.ExpedienteVehiculo)
const Mantenimiento = lazy(CARGADORES.Mantenimiento)
const MantenimientoConductor = lazy(CARGADORES.MantenimientoConductor)
const Inspecciones = lazy(CARGADORES.Inspecciones)
const ExpedienteConductor = lazy(CARGADORES.ExpedienteConductor)
const Alertas = lazy(CARGADORES.Alertas)
const Documentos = lazy(CARGADORES.Documentos)
const Reportes = lazy(CARGADORES.Reportes)
const AdminEmpresas = lazy(CARGADORES.AdminEmpresas)
const AdminCicloDatos = lazy(CARGADORES.AdminCicloDatos)
const CatalogoFunciones = lazy(CARGADORES.CatalogoFunciones)
const HardwareTelemetria = lazy(CARGADORES.HardwareTelemetria)
const AdminPagos = lazy(CARGADORES.AdminPagos)
const AdminGps = lazy(CARGADORES.AdminGps)
const AdminUsuarios = lazy(CARGADORES.AdminUsuarios)
const AdminAuditoria = lazy(CARGADORES.AdminAuditoria)
const MiUnidad = lazy(CARGADORES.MiUnidad)
const MapaConductor = lazy(CARGADORES.MapaConductor)
const InspeccionConductor = lazy(CARGADORES.InspeccionConductor)
const SosConductor = lazy(CARGADORES.SosConductor)
const OtraUnidad = lazy(CARGADORES.OtraUnidad)
const MiPerfil = lazy(CARGADORES.MiPerfil)
const Configuracion = lazy(CARGADORES.Configuracion)
const Seguridad = lazy(CARGADORES.Seguridad)
const Jornadas = lazy(CARGADORES.Jornadas)
const Transferencias = lazy(CARGADORES.Transferencias)
const Plataforma = lazy(CARGADORES.Plataforma)
const AdminVehiculos = lazy(CARGADORES.AdminVehiculos)

/**
 * Qué módulo(s) pide cada ruta. Sirve para empezar a bajar la pantalla antes de
 * que se pinte (al abrir el enlace, o al pasar el dedo/ratón por el menú).
 */
const MODULOS_ADMIN = { empresas: 'AdminEmpresas', plataforma: 'Plataforma', vehiculos: 'AdminVehiculos', transferencias: 'Transferencias', pagos: 'AdminPagos', gps: 'AdminGps', auditoria: 'AdminAuditoria', usuarios: 'AdminUsuarios', 'ciclo-datos': 'AdminCicloDatos', funciones: 'CatalogoFunciones', etiquetas: 'CatalogoFunciones', hardware: 'HardwareTelemetria' }
function modulosDeRuta(pathname, area) {
  const [tramo = '', sub] = pathname.replace(/^\/panel\/?/u, '').replace(/\/+$/u, '').split('/')
  const conductor = area === 'conductor'
  switch (tramo) {
    case '': return area ? [conductor ? 'MiUnidad' : 'Resumen'] : []
    case 'mapa': return area ? [conductor ? 'MapaConductor' : 'CentroControl'] : []
    case 'alertas': return ['Alertas']
    case 'flota': return [sub ? 'ExpedienteVehiculo' : 'Flota']
    case 'seguridad': return ['Seguridad']
    case 'jornadas': return ['Jornadas']
    case 'mantenimiento': return area ? [conductor ? 'MantenimientoConductor' : 'Mantenimiento'] : []
    case 'inspecciones': return ['Inspecciones']
    case 'inspeccion': return ['InspeccionConductor']
    case 'sos': return ['SosConductor']
    case 'otra-unidad': return ['OtraUnidad']
    case 'documentos': return ['Documentos']
    case 'personal': return [sub ? 'ExpedienteConductor' : 'AdminUsuarios']
    case 'reportes': return ['Reportes']
    case 'mi-perfil': return ['MiPerfil']
    case 'configuracion': return ['Configuracion']
    case 'admin': return MODULOS_ADMIN[sub] ? [MODULOS_ADMIN[sub]] : []
    case 'funciones':
    case 'etiquetas': return ['CatalogoFunciones']
    case 'seleccionar-empresa': return ['AdminEmpresas']
    default: return []
  }
}

/** Pide ya los módulos de una ruta. Si falla, no pasa nada: se reintenta al entrar. */
function precargarRuta(pathname, area) {
  modulosDeRuta(pathname, area).forEach((k) => { CARGADORES[k]().catch(() => {}) })
}

// En los ratos libres, tras pintar la primera pantalla, se bajan los demás
// módulos que esa persona puede abrir (de uno en uno, sin competir con el
// mapa), para que cambiar de pantalla no espere a la red.
const PRECARGA_POR_AREA = {
  conductor: ['InspeccionConductor', 'MapaConductor', 'MantenimientoConductor', 'Alertas', 'MiPerfil', 'SosConductor', 'OtraUnidad', 'Configuracion'],
  operativo: ['Flota', 'CentroControl', 'Alertas', 'Seguridad', 'Mantenimiento', 'Jornadas', 'Inspecciones', 'Documentos', 'AdminUsuarios', 'MiPerfil', 'Configuracion', 'ExpedienteVehiculo', 'ExpedienteConductor', 'Reportes'],
  gerencial: ['AdminUsuarios', 'Reportes', 'ExpedienteConductor', 'MiPerfil', 'Configuracion'],
  personal: ['CentroControl', 'Alertas', 'Documentos', 'AdminUsuarios', 'MiPerfil'],
  admin: ['Plataforma', 'AdminEmpresas', 'AdminVehiculos', 'Transferencias', 'AdminPagos', 'AdminGps', 'AdminAuditoria', 'Alertas', 'MiPerfil', 'Configuracion'],
}

function precargaEnReposo(claves) {
  // Con «ahorro de datos» no se baja nada que nadie haya pedido.
  if (typeof navigator === 'undefined' || navigator.connection?.saveData) return () => {}
  let vivo = true
  let reloj
  let idle
  let i = 0
  const pedir = (f) => {
    if (globalThis.requestIdleCallback) idle = globalThis.requestIdleCallback(f, { timeout: 4000 })
    else reloj = setTimeout(f, 300)
  }
  const siguiente = () => {
    if (!vivo || i >= claves.length) return
    CARGADORES[claves[i++]]().catch(() => {}).finally(() => pedir(siguiente))
  }
  reloj = setTimeout(() => pedir(siguiente), 1500)
  return () => {
    vivo = false
    clearTimeout(reloj)
    if (idle != null) globalThis.cancelIdleCallback?.(idle)
  }
}

// Si ya hay sesión guardada, la pantalla de esta ruta empieza a bajar en cuanto
// se evalúa este archivo, en paralelo con el resto del arranque.
if (typeof window !== 'undefined') {
  try {
    const guardada = sesionActual()
    precargarRuta(window.location.pathname, guardada?.perfil ? areaDe(guardada.perfil) : null)
  } catch { /* sin sesión guardada: se pedirá al pintar */ }
}

// Módulos de la consola, agrupados como en la arquitectura FOM-WEB.
const MENU = [
  {
    grupo: 'Operación',
    items: [
      { a: '/panel', icono: 'resumen', texto: 'Resumen', fin: true },
      { a: '/panel/mapa', icono: 'mapa', texto: 'Centro de control' },
      { a: '/panel/alertas', icono: 'alerta', texto: 'Alertas' },
      { a: '/panel/seguridad', icono: 'escudo', texto: 'Eventos y SOS' },
    ],
  },
  {
    grupo: 'Flota',
    items: [
      { a: '/panel/flota', icono: 'camion', texto: 'Vehículos' },
      { a: '/panel/jornadas', icono: 'reloj', texto: 'Jornadas' },
      { a: '/panel/mantenimiento', icono: 'llave', texto: 'Mantenimiento', fin: true },
      { a: '/panel/inspecciones', icono: 'check', texto: 'Inspecciones', fin: true },
      { a: '/panel/documentos', icono: 'documento', texto: 'Documentos' },
    ],
  },
  {
    grupo: 'Usuarios',
    // Una sola entrada. «Personal» y «Usuarios» eran dos pantallas para la
    // misma gente —una preguntaba «puede manejar hoy» y la otra «tiene
    // acceso»— y la primera ademas estaba vacia. Ahora es una.
    items: [{ a: '/panel/personal', icono: 'gente', texto: 'Usuarios' }],
  },
  {
    grupo: 'Análisis',
    items: [{ a: '/panel/reportes', icono: 'reporte', texto: 'Reportes' }],
  },
]

// Grupo extra que SOLO ve el Administrador FOM: la capa multiempresa.
const MENU_ADMIN = {
  grupo: 'Administración FOM',
  items: [
    { a: '/panel/admin/empresas', icono: 'empresa', texto: 'Empresas' },
    { a: '/panel/admin/plataforma', icono: 'buscar', texto: 'Usuarios generales' },
    { a: '/panel/admin/vehiculos', icono: 'camion', texto: 'Vehículos generales' },
    { a: '/panel/admin/transferencias', icono: 'comparar', texto: 'Transferencias' },
    { a: '/panel/admin/pagos', icono: 'costos', texto: 'Facturación' },
    { a: '/panel/admin/gps', icono: 'pin', texto: 'Inventario GPS' },
    { a: '/panel/admin/auditoria', icono: 'auditoria', texto: 'Auditoría' },
    { a: '/panel/admin/ciclo-datos', icono: 'documento', texto: 'Retirada y limpieza' },
  ],
}

// Lo que ve cada area. Es la misma reparticion que las carpetas de la app:
// `admin/`, `panel/`, `compania/`, `(driver)/` y `personal/`. Que el menu y
// las rutas salgan de la MISMA lista es lo que impide que una pantalla quede
// alcanzable por la barra de direcciones sin estar en el menu.
const MENU_POR_AREA = {
  admin: [MENU_ADMIN],
  operativo: MENU,
  gerencial: [
    {
      grupo: 'Contratistas',
      items: [
        { a: '/panel/personal', icono: 'gente', texto: 'Usuarios' },
        { a: '/panel/reportes', icono: 'reporte', texto: 'Reportes' },
      ],
    },
  ],
  conductor: [
    {
      grupo: 'Mi trabajo',
      items: [
        { a: '/panel', icono: 'camion', texto: 'Mi unidad', fin: true },
        // La inspección diaria se hace también desde la web (T-167a), como en la app.
        { a: '/panel/inspeccion', icono: 'inspeccion', texto: 'Inspección del día' },
        { a: '/panel/mapa', icono: 'mapa', texto: 'Mapa' },
        { a: '/panel/mantenimiento', icono: 'llave', texto: 'Mantenimiento' },
        { a: '/panel/alertas', icono: 'alerta', texto: 'Alertas' },
        // Activarse en otra unidad con el PIN (T-167b). En el teléfono se llega
        // desde Mi perfil, como en la app; en la computadora, desde aquí.
        { a: '/panel/otra-unidad', icono: 'sync', texto: 'Otra unidad', soloEscritorio: true },
        // El SOS, como en la app (T-167b). En el teléfono no va en «Accesos»:
        // allí es el botón rojo que flota sobre el mapa de Mi unidad.
        { a: '/panel/sos', icono: 'llamar', texto: 'Emergencia (SOS)', clase: 'sos-nav', soloEscritorio: true },
      ],
    },
  ],
  personal: [
    {
      grupo: 'Mi flota',
      items: [
        { a: '/panel/mapa', icono: 'mapa', texto: 'Mapa' },
        { a: '/panel/alertas', icono: 'alerta', texto: 'Alertas' },
        { a: '/panel/documentos', icono: 'documento', texto: 'Documentos' },
      ],
    },
  ],
}

/** Rutas alcanzables por area. Todo lo que no este aqui vuelve al inicio. */
const RUTAS_POR_AREA = {
  admin: null, // todas
  operativo: ['', 'mapa', 'alertas', 'seguridad', 'flota', 'jornadas', 'mantenimiento', 'inspecciones', 'documentos', 'personal', 'reportes', 'funciones', 'etiquetas'],
  gerencial: ['personal', 'reportes'],
  // Más el SOS y otra unidad con PIN (T-167b), que se abren desde Mi unidad y Mi perfil.
  conductor: ['', 'inspeccion', 'mapa', 'alertas', 'mantenimiento'].concat(['sos', 'otra-unidad']),
  personal: ['mapa', 'alertas', 'documentos', 'personal'],
}

/** Pantallas del conductor que no están en el menú del teléfono: su nombre en la cápsula, como el ScreenHeader de la app. */
const TITULOS_PROPIOS = {
  '/panel/admin/gps/nuevo': 'Nuevo GPS',
  '/panel/admin/gps/pruebas': 'Probar comunicación GPS',
  '/panel/sos': 'Emergencia',
  '/panel/otra-unidad': 'Usar otra unidad (PIN)',
}

function inicioDe(area) {
  if (area === 'admin') return '/panel/admin/empresas'
  if (area === 'gerencial') return '/panel/personal'
  if (area === 'personal') return '/panel/mapa'
  return '/panel'
}

/** El menú de esta persona: el mismo para el lateral y para el teléfono. */
function menuDe(perfil) {
  const menu = esAdminFom(perfil) && perfil.empresaGestion
    ? [MENU_ADMIN, ...MENU]
    : MENU_POR_AREA[areaDe(perfil)] ?? MENU_POR_AREA.conductor
  return reorganizarMenu(menu, perfil)
}

function Lateral({ perfil, abierto, cerrar, abrir, alSalir, pendientes: contadores, sinLeer }) {
  const pendientes = { ...contadores, alertas: sinLeer }
  const menu = menuDe(perfil)
  const acceso = it => ACCESOS_PENDIENTES.find(p => '/panel/' + p.ruta === it.a)
  const { pathname } = useLocation()
  const actual = menu.find(g => g.items.some(it =>
    it.a === pathname || (it.a !== '/panel' && pathname.startsWith(it.a + '/'))
  ))?.grupo ?? menu[0]?.grupo
  const [desplegada, desplegar] = useState(actual)
  const [consulta, buscar] = useState('')
  const [pista, mostrarPista] = useState(null)
  const normalizar = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const termino = normalizar(consulta)
  const grupos = !abierto || !termino ? menu : menu.map(g => ({
    ...g, items: g.items.filter(it => normalizar(g.grupo + ' ' + it.texto).includes(termino)),
  })).filter(g => g.items.length)
  function indicar(e, texto) {
    if (abierto || !window.matchMedia('(min-width:1025px)').matches) return
    const r = e.currentTarget.getBoundingClientRect()
    mostrarPista({ texto, top: r.top + r.height / 2, left: r.right + 19 })
  }
  useEffect(() => { buscar(''); mostrarPista(null) }, [abierto, pathname])
  useEffect(() => { desplegar(actual) }, [actual, abierto])
  const area = areaDe(perfil)
  return (
    <aside id="panel-navigation" className={`pnl-side${abierto ? ' abierto' : ''}`} onKeyDown={e => { if (e.key === 'Escape') cerrar() }}>
      <div className="pnl-side-top">
        <NavLink to="/panel" end className="pnl-marca" onClick={cerrar}>
          <LogoFom /><img className="simbolo-rail" src="/brand/fom-symbol.svg" alt="FOM" />
          <em>{esAdminFom(perfil) ? 'Administración' : 'Operación conectada'}</em>
        </NavLink>
        <button type="button" className="pnl-side-cerrar" aria-label="Cerrar navegación" onClick={cerrar}><Icono nombre="volver" tam={20} /></button>
      </div>

      <div className={`pnl-empresa${esAdminFom(perfil) ? ' es-admin' : ''}`}>
        <b>{perfil.empresaGestion?.nombre || (esAdminFom(perfil) ? 'Administración FOM' : perfil.empresa)}</b>
        <span>{perfil.empresaGestion ? 'Gestionando como administrador FOM' : esAdminFom(perfil) ? 'Acceso global · Todas las empresas' : perfil.sede}</span>
        {perfil.empresaGestion && <Link className="pnl-btn sutil" to="/panel/admin/empresas" onClick={() => { salirEmpresa(); cerrar() }}>Salir de empresa</Link>}
      </div>

      <button className="rail-abrir" aria-label="Mostrar secciones" aria-expanded={abierto} onClick={abrir}><Icono nombre="volver" tam={17}/></button>
      {abierto && <label className="rail-buscar"><Icono nombre="buscar" tam={16}/>
        <input type="search" placeholder="Buscar sección" aria-label="Buscar sección" value={consulta} onChange={e => buscar(e.target.value)}/>
      </label>}
      <nav className="pnl-nav" aria-label="Módulos" onScroll={() => mostrarPista(null)}>
        {!grupos.length && <p role="status">Sin coincidencias</p>}
        {grupos.map((g, indice) => {
          const expandido = !!termino || g.grupo === desplegada
          const id = 'panel-grupo-' + indice
          const avisos = g.items.map(acceso).filter(tipo => tipo && pendientes[tipo.ruta] > 0)
          const enlaces = g.items.map((it) => {
            const tipo = acceso(it)
            const cantidad = pendientes[tipo?.ruta]
            return (
              <NavLink
                key={it.a}
                aria-label={it.texto}
                aria-description={cantidad > 0 ? cantidad + ' pendientes' : undefined}
                data-pendiente={tipo?.ruta}
                to={it.a}
                end={it.fin}
                onClick={cerrar}
                onPointerEnter={e => { precargarRuta(it.a, area); indicar(e, it.texto) }}
                onPointerLeave={() => mostrarPista(null)}
                onFocus={e => { precargarRuta(it.a, area); indicar(e, it.texto) }}
                onBlur={() => mostrarPista(null)}
                className={({ isActive }) => `pnl-nav-item${it.clase ? ` ${it.clase}` : ''}${isActive ? ' activo' : ''}`}
              >
                <Icono nombre={tipo?.icono ?? it.icono} />
                <span className="nombre-modulo">{it.texto}</span>
                {cantidad > 0 && <em className="pnl-nav-globo">{cantidad}</em>}
              </NavLink>
            )
          })
          return <div className="pnl-nav-grupo" key={g.grupo}>
            {abierto ? <>
              <button className="pnl-categoria" type="button" aria-expanded={expandido}
                aria-label={g.grupo} aria-description={!expandido && avisos.length ? avisos.map(a => a.titulo + ': ' + pendientes[a.ruta]).join(', ') : undefined}
                aria-controls={id} onClick={() => { buscar(''); desplegar(termino || !expandido ? g.grupo : null) }}>
                <Icono nombre={acceso(g.items[0])?.icono ?? g.items[0].icono} tam={19} />
                <span className="rail-grupo">{g.grupo}</span>
                {!expandido && avisos.length > 0 && <span className="rail-avisos">
                  {avisos.map(({ ruta, icono, titulo }) => <span key={ruta} data-pendiente={ruta}
                    title={titulo + ' · ' + pendientes[ruta]}>
                    <Icono nombre={icono} tam={16} />
                    <b aria-hidden="true">{pendientes[ruta]}</b>
                  </span>)}
                </span>}
                <Icono nombre="volver" tam={17} />
              </button>
              <div id={id} className="pnl-opciones" hidden={!expandido}>{enlaces}</div>
            </> : <>
              <span className="pnl-nav-titulo">{g.grupo}</span>
              {enlaces}
            </>}
          </div>
        })}
      </nav>

      {pista && !abierto && createPortal(<span className="rail-pista" aria-hidden="true" style={{ left: pista.left, top: pista.top }}>{pista.texto}</span>, document.body)}
      {!abierto && <div className="rail-cuenta">
        <NavLink to="/panel/configuracion" aria-label="Configuración" title="Configuración"><Icono nombre="ajustes" tam={19}/></NavLink>
        <NavLink to="/panel/mi-perfil" aria-label="Mi perfil" title={perfil.nombre}><i className="pnl-avatar">{perfil.iniciales}</i></NavLink>
        <button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={alSalir}>
          <Icono nombre="salir" tam={19}/>
        </button>
      </div>}
      <div className="pnl-side-pie">
        {/* Estado del receptor GPS: solo para el Administrador FOM y solo si el servidor lo publica. */}
        {esAdminFom(perfil) && <ReceptorMenu />}
        <NavLink to="/panel/mi-perfil" className="pnl-usuario" aria-label="Abrir mi perfil" onClick={cerrar}>
          <i className="pnl-avatar">{perfil.iniciales}</i>
          <div>
            <b>{perfil.nombre}</b>
            <span>{perfil.rolNombre}</span>
          </div>
        </NavLink>
        <NavLink to="/panel/mi-perfil" className={({ isActive }) => `pnl-salir mp-enlace${isActive ? ' activo' : ''}`} onClick={cerrar}><Icono nombre="gente" />Mi perfil</NavLink>
        <NavLink to="/panel/configuracion" className={({ isActive }) => `pnl-salir mp-enlace${isActive ? ' activo' : ''}`} onClick={cerrar}><Icono nombre="ajustes" />Configuración</NavLink>
        <Link to="/" className="pnl-salir">
          <Icono nombre="volver" />
          Ir al sitio
        </Link>
        <button type="button" className="pnl-salir" onClick={alSalir}>
          <Icono nombre="salir" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}

export default function Consola() {
  const sesion = useSesion()
  const { diseno, fondo, vidrioAtributo } = useApariencia(sesion?.perfil)
  const tonoFondo = fondoPorId(fondo).tono
  const { pathname } = useLocation()
  const navegar = useNavigate()
  const esMovil = useEsMovil()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const { confirmar, dialogo: dialogoSalida } = useConfirmar()
  async function pedirSalida() {
    setMenuAbierto(false)
    const acepta = await confirmar({
      titulo: '¿Cerrar sesión?',
      texto: 'Para volver a entrar a FOM en este navegador necesitarás tu correo y contraseña.',
      accion: 'Cerrar sesión',
      peligro: true,
    })
    if (acepta) await cerrarSesion()
  }
  // Al conductor la campana le cuenta SUS avisos (su unidad, sus órdenes y sus
  // papeles), como la app y como la campana del teléfono; no los de toda la
  // empresa. Los demás roles, sin cambios.
  const activo = sesion?.comprobandoConexion ? null : sesion?.perfil
  const esConductor = areaDe(activo) === 'conductor' && !activo?.empresaGestion
  const suyos = useAvisosConductor(activo, { activo: esConductor, refresco: pathname })
  useEffect(() => {
    const raiz = document.documentElement
    const anterior = raiz.getAttribute('data-tema')
    raiz.setAttribute('data-tema', 'oscuro')
    return () => {
      if (anterior) raiz.setAttribute('data-tema', anterior)
      else raiz.removeAttribute('data-tema')
    }
  }, [])

  useEffect(() => {
    setMenuAbierto(false)
  }, [pathname])

  // Contador del globo de alertas: una sola cuenta (useAlertasSinLeer), la misma de la bandeja y de Resumen.
  const sinLeer = useAlertasSinLeer({
    activo: Boolean(activo) && !esConductor && !(esAdminFom(activo) && !activo.empresaGestion),
    clave: `${pathname}|${activo?.id}|${activo?.empresaGestion?.id}`,
  })

  const empresaOperativa = activo && !sesion.debeCambiarClave && !sesion.errorConexion &&
    (areaDe(activo) === 'operativo' || (esAdminFom(activo) && activo.empresaGestion))
  const rutaPanel = pathname.replace(/\/+$/, '')
  const mapaPersonal = activo && !sesion.debeCambiarClave && !sesion.errorConexion &&
    areaDe(activo) === 'personal' && rutaPanel === '/panel/mapa'
  const clavePendientes = empresaOperativa || mapaPersonal
    ? JSON.stringify([activo.id, activo.empresaGestion?.id, activo.empresaId, activo.empresa, areaDe(activo)])
    : null
  const avisos = esConductor ? suyos.noLeidas : sinLeer
  const panel = usePendientesPanel(clavePendientes, avisos, rutaPanel, !!empresaOperativa)

  // Tras la primera pantalla, el resto de módulos de su rol se baja en reposo.
  const areaPrecarga = sesion?.perfil ? areaDe(sesion.perfil) : null
  const gestionando = Boolean(sesion?.perfil?.empresaGestion)
  useEffect(() => {
    if (!areaPrecarga) return undefined
    const claves = [...(PRECARGA_POR_AREA[areaPrecarga] ?? PRECARGA_POR_AREA.conductor)]
    if (areaPrecarga === 'admin' && gestionando) claves.push(...PRECARGA_POR_AREA.operativo)
    return precargaEnReposo([...new Set(claves)])
  }, [areaPrecarga, gestionando])

  useEffect(() => {
    document.title = 'Consola FOM'
    return () => {
      document.title = 'FOM — Control total de tu flota'
    }
  }, [])

  // `undefined` = todavía se le está preguntando al servidor si hay sesión.
  // Redirigir aquí mandaría a /entrar a quien sí tiene sesión abierta.
  if (sesion === undefined) {
    return (
      <div className="pnl-cargando-sesion" role="status">
        Comprobando tu sesión…
      </div>
    )
  }
  if (!sesion) return <Navigate to="/entrar" replace />
  if (sesion.finalizada || sesion.comprobandoConexion || sesion.errorConexion) {
    return <SesionFinalizada estado={sesion.finalizada} comprobando={sesion.comprobandoConexion} errorConexion={sesion.errorConexion} diseno={diseno} />
  }
  if (sesion.debeCambiarClave) return <Navigate to="/cambiar-clave-inicial" replace />

  const { perfil } = sesion
  const area = areaDe(perfil)
  const permitidas = RUTAS_POR_AREA[area]
  // La primera parte de la ruta tras /panel/ decide si esta area la alcanza.
  // `pathname` viene del router, no del `window`: asi la guarda vuelve a
  // evaluarse en cada navegacion y no solo al cargar la pagina.
  const primerTramo = pathname.replace(/^\/panel\/?/u, '').split('/')[0]
  if (area === 'admin' && !perfil.empresaGestion && !['admin', 'mi-perfil', 'configuracion', 'alertas', 'seleccionar-empresa'].includes(primerTramo)) {
    return <Navigate to="/panel/admin/empresas" replace />
  }
  if (!['mi-perfil', 'configuracion'].includes(primerTramo) && permitidas && !permitidas.includes(primerTramo)) {
    return <Navigate to={inicioDe(area)} replace />
  }

  // El menú superior da acceso a todas las secciones. Las fichas conservan Volver.
  const menu = menuDe(perfil)
  const pestanas = pestanasDe(perfil, area)
  const rutaActual = pathname.replace(/\/+$/u, '')
  const esSeccion = esPestana(pathname, pestanas) || menu.some(g => g.items.some(it => it.a === rutaActual && !it.soloEscritorio))
  const titulo = TITULOS_PROPIOS[rutaActual] ?? tituloDe(pathname, menu, esMovil ? pestanas : [])
  const etiquetaCampana = esAdminFom(perfil) && !perfil.empresaGestion ? 'Alertas: elegir empresa' : `Alertas: ${avisos} sin leer`
  // Sin historial (se abrió el enlace directo) atrás lleva al inicio: nadie se queda encerrado.
  const volver = () => (window.history.state?.idx > 0 ? navegar(-1) : navegar(inicioDe(area)))
  // Lo que es solo de la computadora (el SOS del menú) no va a «Accesos» del teléfono.
  const menuTelefono = menu.map((g) => ({ ...g, items: g.items.filter((it) => !it.soloEscritorio) }))
  const movil = { esMovil, accesos: accesosDe(menuTelefono, pestanas), sinLeer: avisos, perfil, menuAbierto, abrirMenu: () => setMenuAbierto(true) }
  // La barra del teléfono: la empresa bajo el título (el conductor no: su empresa está en Mi
  // perfil). El administrador FOM sin empresa elegida ve la marca FOM global.
  const vistaGlobal = esAdminFom(perfil) && (!perfil.empresaGestion || rutaActual.startsWith('/panel/admin/'))
  const cambiarEmpresa = Boolean(perfil.empresaGestion) && !vistaGlobal
  const marca = <MarcaEmpresa compacta global={vistaGlobal} />
  const contextoEmpresa = cambiarEmpresa
    ? <Link to="/panel/admin/empresas" className="pnl-empresa-enlace" aria-label={`Cambiar empresa · ${perfil.empresaGestion.nombre}`} title="Cambiar empresa">
        {marca}<Icono nombre="volver" tam={14} />
      </Link>
    : marca
  const marcaMovil = area === 'conductor'
    ? (perfil.empresa && <span className="mv-barra-texto">{perfil.empresa}</span>)
    : contextoEmpresa
  const sobreMapa = pathname.replace(/\/+$/u, '') === '/panel/mapa'

  return (
    <MovilContexto.Provider value={movil}>
    <div className="pnl fom-dark panel-actual" data-diseno={diseno} data-vidrio={vidrioAtributo} data-fondo={tonoFondo ? fondo : undefined} data-fondo-tono={tonoFondo || undefined} data-area={area} data-screen={pathname.replace('/panel', '') || '/resumen'} data-movil={esMovil ? (esSeccion ? 'seccion' : 'pila') : undefined}>
      <Lateral
        perfil={perfil}
        abierto={menuAbierto}
        alSalir={pedirSalida}
        abrir={()=>setMenuAbierto(true)}
        cerrar={() => setMenuAbierto(false)}
        pendientes={panel.numeros}
        sinLeer={avisos}
      />
      {menuAbierto && (
        <button
          type="button"
          className="pnl-velo"
          aria-label="Cerrar menú"
          onClick={() => setMenuAbierto(false)}
        />
      )}

      <main className="pnl-main" id="contenido">
        <header className="pnl-topbar">
          <div className="pnl-topbar-contexto">
            <button type="button" className="pnl-topbar-menu" aria-label="Abrir menú" aria-expanded={menuAbierto} aria-controls="panel-navigation" onClick={() => setMenuAbierto(true)}><Icono nombre="menu" tam={22} /></button>
            <h1 className="glass-seccion">{titulo}</h1>
          </div>
          <div className="pnl-topbar-derecha">
            <div className="pnl-contexto">{contextoEmpresa}</div>
            <span className="pnl-fuente">{CONECTADO ? 'Operación conectada' : 'Datos de demostración'}</span>
            <Link to="/panel/alertas" className="pnl-notificaciones" aria-label={etiquetaCampana}>
              <Icono nombre="campana" tam={21} />
              {avisos > 0 && <span>{avisos}</span>}
            </Link>
            <Link to="/panel/mi-perfil" className="pnl-topbar-perfil" aria-label="Mi perfil"><span className="pnl-topbar-identidad"><b>{perfil.nombre}</b><small>{perfil.rolNombre}</small></span><i className="pnl-avatar">{perfil.iniciales}</i></Link>
          </div>
        </header>
        <button
          type="button"
          className="pnl-menu-btn"
          aria-label="Abrir menú"
          aria-expanded={menuAbierto}
          aria-controls="panel-navigation"
          onClick={() => setMenuAbierto(true)}
        >
          <Icono nombre="menu" />
        </button>
        {esMovil && (esSeccion
          ? <MovilEncabezado
              seccion={titulo}
              marca={marcaMovil}
              sinLeer={avisos}
              etiquetaCampana={etiquetaCampana}
              flotante={sobreMapa}
            />
          : <MovilPantalla
              titulo={titulo}
              marca={marcaMovil}
              alVolver={volver}
              flotante={sobreMapa}
            />)}

        {/* Cada pantalla llega en su propio trozo; mientras baja, el esqueleto de siempre
            (espera 120 ms antes de asomarse, ver movimiento.css). */}
        <Suspense fallback={<div className="pnl-cuerpo"><Cargando filas={4} /></div>}>
        <Routes key={perfil.empresaGestion?.id || 'global'}>
          <Route path="mi-perfil" element={<MiPerfil alSalir={pedirSalida} />} />
          <Route path="configuracion" element={<Configuracion />} />
          {/* El inicio depende del area: el conductor abre en SU unidad, no en
              el resumen de toda la flota. */}
          <Route index element={area === 'conductor' ? <MiUnidad /> : <Resumen panel={panel} />} />
          <Route path="mapa" element={area === 'conductor' ? <MapaConductor /> : <CentroControl flotaCompartida={panel.vehiculos} />} />
          <Route path="alertas" element={<Alertas />} />
          <Route path="flota" element={<Flota vehiculos={panel.vehiculos} />} />
          <Route path="flota/:id" element={<ExpedienteVehiculo />} />
          <Route path="seguridad" element={<Seguridad />} />
          <Route path="jornadas" element={<Jornadas />} />
          <Route path="mantenimiento" element={area === 'conductor' ? <MantenimientoConductor /> : <Mantenimiento />} />
          <Route path="mantenimiento/planes" element={<Navigate to="/panel/mantenimiento?vista=planes" replace />} />
          <Route path="inspecciones" element={<Inspecciones panel={panel} />} />
          {/* La diaria del conductor; quien gestiona la flota las ve todas en Inspecciones. */}
          <Route path="inspeccion" element={area === 'conductor' ? <InspeccionConductor /> : <Navigate to="/panel/inspecciones" replace />} />
          {/* El SOS y otra unidad con PIN: del conductor, como en la app (T-167b). */}
          <Route path="sos" element={area === 'conductor' ? <SosConductor /> : <Navigate to="/panel/seguridad" replace />} />
          <Route path="otra-unidad" element={area === 'conductor' ? <OtraUnidad /> : <Navigate to="/panel" replace />} />
          <Route path="inspecciones/programa" element={<Navigate to="/panel/inspecciones?vista=plantillas" replace />} />
          <Route path="documentos" element={<Documentos />} />
          <Route path="personal" element={<AdminUsuarios />} />
          <Route path="personal/:id" element={<ExpedienteConductor />} />
          <Route path="reportes" element={<Reportes />} />
          {/* La capa multiempresa: solo existe para el Administrador FOM. */}
          {esAdminFom(perfil) && (
            <>
              <Route path="admin/empresas" element={<AdminEmpresas />} />
              <Route path="seleccionar-empresa" element={<Navigate to="/panel/admin/empresas" replace />} />
              <Route path="admin/ciclo-datos" element={<AdminCicloDatos />} />
              <Route path="admin/funciones" element={<CatalogoFunciones key="admin-variables" categoria="variable" />} />
              <Route path="admin/etiquetas" element={<CatalogoFunciones key="admin-etiquetas" categoria="tag" />} />
              <Route path="admin/hardware/pruebas" element={<HardwareTelemetria vista="pruebas" />} />
              <Route path="admin/hardware/perfiles" element={<HardwareTelemetria vista="perfiles" />} />
              <Route path="admin/plataforma" element={<Plataforma />} />
              <Route path="admin/vehiculos" element={<AdminVehiculos />} />
              <Route path="admin/transferencias" element={<Transferencias />} />
              <Route path="admin/pagos" element={<AdminPagos />} />
              <Route path="admin/gps/*" element={<AdminGps />} />
              <Route path="admin/auditoria" element={<AdminAuditoria />} />
            </>
          )}
          {esGestor(perfil) && <Route path="admin/usuarios" element={<AdminUsuarios />} />}
          {esGestor(perfil) && <Route path="funciones" element={<CatalogoFunciones key="variables" categoria="variable" />} />}
          {esGestor(perfil) && <Route path="etiquetas" element={<CatalogoFunciones key="etiquetas" categoria="tag" />} />}
          <Route path="*" element={<Navigate to="/panel" replace />} />
        </Routes>
        </Suspense>
      </main>
      {dialogoSalida}
      {/* El fondo elegido, detrás de todo; en el Centro de control manda el mapa. */}
      {tonoFondo && !sobreMapa && <FondoPanel fondo={fondo} />}
    </div>
    </MovilContexto.Provider>
  )
}
