import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { entrarEmpresa } from '../auth'
import { useVistaTelefono } from '../comp/movil-navegacion'
import Avatar from '../comp/Avatar'
import LogoEmpresa from '../comp/LogoEmpresa'
import LogoFom from '../../components/LogoFom'
import AccionesUsuario from '../comp/AccionesUsuario'
import repo, { DIRECTORIO_REAL } from '../datos/repo'
import { useSesion } from '../useSesion'
import { ModalCrear, ModalCambiarRol, useAccionesCuenta } from './AdminUsuarios'
import { useDatos } from '../useDatos'
import { Buscador, Cargando, ErrorCarga, Vacio } from '../comp/ui'
import * as f from '../datos/formato'
import { contarEmpresas } from '../datos/contarEmpresas'
import { etiquetaRolSesion, rolCanonico } from '../roles'
import { Icono } from '../Iconos'
import { VistaDirectorio, useVistaDirectorio } from '../comp/VistaDirectorio'

// Cada tarjeta representa una membresía. La misma persona puede gestionar varias empresas.
const POR_PAGINA = 50
const ESTADO = { active: 'Activa', suspended: 'Suspendida', invited: 'Invitada', disabled: 'Inactiva', revoked: 'Sin acceso' }
const FILTROS_ESTADO = { active: 'Activas', suspended: 'Suspendidas', invited: 'Invitadas', disabled: 'Inactivas', revoked: 'Sin acceso' }
const ROLES = [
  ['supervisor', 'Supervisores'], ['conductor', 'Conductores'],
  ['operator', 'Operadores'], ['admin_fom', 'Administradores FOM'],
]
const empresaDe = p => rolCanonico(p.rol) === 'admin_fom' ? 'Acceso global · FOM' : p.empresaNombre
const estadoDe = p => ESTADO[p.estado] ?? p.estado ?? 'Sin estado'

export default function Plataforma() {
  const vista = useVistaDirectorio('usuarios')
  const navegar = useNavigate()
  const [abriendoPerfil, setAbriendoPerfil] = useState(null)
  const [errorPerfil, setErrorPerfil] = useState('')
  const sesion = useSesion()
  const [creando, setCreando] = useState(false)
  const [editandoRol, setEditandoRol] = useState(null)
  const [empresaId, setEmpresaId] = useState('')
  const [rol, setRol] = useState('')
  const [estado, setEstado] = useState('')
  const telefono = useVistaTelefono()
  const [filtros, mostrarFiltros] = useState(false)
  const empresas = useDatos(() => repo.admin.empresas.listar({}), [])
  const [q, setQ] = useState('')
  const [desde, setDesde] = useState(0)
  const empresa = (empresas.datos ?? []).find((e) => e.id === empresaId)
  const personas = useDatos(() => repo.admin.plataforma.personas({ q, limite: POR_PAGINA, desde, empresa }), [q, desde, empresa])
  // Restablecer la clave: la misma acción (y el mismo modal con la clave) que Usuarios de una empresa.
  const cuenta = useAccionesCuenta({ actor: sesion?.perfil, alCambiar: personas.recargar })
  const total = personas.datos?.pagina?.total ?? null
  const paginas = total == null ? 1 : Math.max(1, Math.ceil(total / POR_PAGINA))
  const actual = Math.floor(desde / POR_PAGINA) + 1

  const lista = useMemo(() => personas.datos ?? [], [personas.datos])
  const porRol = rol ? lista.filter(p => rolCanonico(p.rol) === rol) : lista
  const estados = [...new Set(['active', 'revoked', ...lista.map(p => p.estado), estado].filter(Boolean))]
  const visibles = estado ? porRol.filter(p => p.estado === estado) : porRol
  const soyAdmin = rolCanonico(sesion?.perfil?.rol) === 'admin_fom'
  const puedeCambiarRol = (p) => soyAdmin && rolCanonico(p.rol) !== 'admin_fom' && p.email !== sesion?.perfil?.correo && p.estado !== 'revoked'
  async function abrirPerfil(persona) {
    if (abriendoPerfil || !persona?.empresaId || !persona?.userId) return
    setAbriendoPerfil(persona.id)
    setErrorPerfil('')
    try {
      const destino = (empresas.datos ?? []).find(e => e.id === persona.empresaId)
      if (!destino) throw new Error('No se pudo resolver la empresa de este acceso. Recarga la lista de empresas.')
      await entrarEmpresa(destino)
      navegar(`/panel/personal/${encodeURIComponent(persona.userId)}?origen=plataforma`)
    } catch (e) { setErrorPerfil(e.message || 'No se pudo abrir el perfil.') }
    finally { setAbriendoPerfil(null) }
  }

  const nFiltros = [empresaId, rol, estado].filter(Boolean).length
  function reiniciar() {
    setQ('')
    setEmpresaId('')
    setDesde(0)
    setRol('')
    setEstado('')
    setErrorPerfil('')
  }

  return (
    <div className="dg-root">
      <section className="dg-directorio" aria-label="Directorio de usuarios">
        <div className="dg-controles">
          <div className="dg-barra">
            <Buscador valor={q} alCambiar={v => { setQ(v); setDesde(0); setErrorPerfil('') }}
              placeholder={telefono ? 'Nombre, correo, empresa o código' : 'Buscar por nombre, correo, empresa o código'} />
            <button type="button" className="dg-filtro" aria-expanded={filtros} aria-controls="dg-opciones"
              onClick={() => mostrarFiltros(!filtros)}>
              <Icono nombre="filtro" tam={17}/>Filtros{nFiltros > 0 && <b>{nFiltros}</b>}
            </button>
            <button type="button" onClick={() => setCreando(true)} className="pnl-btn primario" aria-label="Nuevo usuario">
              <Icono nombre="mas" tam={17}/>Nuevo usuario
            </button>
          </div>
          <div id="dg-opciones" hidden={!filtros}>
            <label>Empresa<select value={empresaId} onChange={e => { setEmpresaId(e.target.value); setDesde(0); setErrorPerfil('') }}>
              <option value="">Todas las empresas</option>
              {(empresas.datos ?? []).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></label>
            <label>Rol<select value={rol} onChange={e => { setRol(e.target.value); setErrorPerfil('') }}>
              <option value="">Todos los roles</option>
              {ROLES.map(([valor, texto]) => <option key={valor} value={valor}>{texto} ({lista.filter(p => rolCanonico(p.rol) === valor).length})</option>)}
            </select></label>
            <label>Estado<select value={estado} onChange={e => { setEstado(e.target.value); setErrorPerfil('') }}>
              <option value="">Todos los estados</option>
              {estados.map(valor => <option key={valor} value={valor}>{FILTROS_ESTADO[valor] || valor} ({porRol.filter(p => p.estado === valor).length})</option>)}
            </select></label>
            {paginas > 1 && <small>Los filtros de rol y estado se aplican a esta página.</small>}
          </div>
        </div>
        <div className="dg-total">
          <h2 aria-live="polite">{personas.estado === 'ok' ? f.cantidad(rol || estado ? visibles.length : total ?? lista.length, 'membresía', 'membresías') : 'Directorio'}
            {!q && !nFiltros && empresas.estado === 'ok' && <small>{f.cantidad(contarEmpresas(empresas.datos).operativas, 'empresa', 'empresas')}</small>}
          </h2>
          <VistaDirectorio {...vista}/>
          {!!(q || nFiltros) && <button type="button" onClick={reiniciar}>Limpiar filtros</button>}
        </div>
        {empresas.estado === 'error' && <ErrorCarga error={empresas.error} onReintentar={empresas.recargar}/>}
        {(errorPerfil || cuenta.aviso) && <p className="pnl-campo-error" role="alert">{errorPerfil || cuenta.aviso}</p>}
        {personas.estado === 'cargando' && <Cargando filas={7}/>}
        {personas.estado === 'error' && <ErrorCarga onReintentar={personas.recargar} error={personas.error}/>}
        {personas.estado === 'ok' && <>
          {visibles.length ? <ul className={vista.lista ? "dg-listado" : "dg-galeria"} aria-label="Contactos">
            {visibles.map(p => {
              const global = rolCanonico(p.rol) === 'admin_fom'
              const tienePerfil = !!(p.empresaId && p.userId)
              const Nombre = tienePerfil ? 'button' : 'span'
              return <li key={p.id} className="dg-contacto" data-rol={rolCanonico(p.rol)}>
                <span className="dg-estado"><i className="dg-punto" data-estado={p.estado}/>{estadoDe(p)}</span>
                <Nombre className="dg-persona" {...(tienePerfil ? {
                  type: 'button', disabled: !!abriendoPerfil, onClick: () => abrirPerfil(p),
                  title: 'Abrir perfil completo de ' + p.nombre,
                } : {})}>
                  <Avatar userId={p.userId} iniciales={f.iniciales(p.nombre)} clase="dg-avatar" tam={144}/>
                  <b>{abriendoPerfil === p.id ? 'Abriendo perfil…' : p.nombre}</b>
                </Nombre>
                {p.email && <a className="dg-correo" href={'mailto:' + p.email}>{p.email}</a>}
                <div className="dg-empresa">
                  <span className="dg-logo" aria-hidden="true">
                    {global ? <LogoFom simbolo decorativo/> :
                      <LogoEmpresa empresaId={p.empresaId} codigo={p.empresaCodigo}
                        respaldo={<Icono nombre="empresa" tam={18}/>}/>}
                  </span>
                  <span><b>{empresaDe(p)}</b>
                    {!global && p.empresaCodigo && <small>{p.empresaCodigo}</small>}
                  </span>
                  <span className="dg-rol">{etiquetaRolSesion(rolCanonico(p.rol))}</span>
                </div>
                <AccionesUsuario nombre={p.nombre}>
                  <div className="dg-menu">
                    {tienePerfil && <button type="button" disabled={!!abriendoPerfil} onClick={() => abrirPerfil(p)}><Icono nombre="ver" tam={16}/>Abrir perfil completo</button>}
                    {puedeCambiarRol(p) && <button type="button" onClick={() => setEditandoRol(p)}><Icono nombre="editar" tam={16}/>Cambiar rol</button>}
                    {!global && p.userId && <button type="button" onClick={() => cuenta.restablecerClave({ ...p, id: p.userId })}><Icono nombre="escudo" tam={16}/>Restablecer clave</button>}
                    <Link to="/panel/admin/transferencias"><Icono nombre="comparar" tam={16}/>Transferir a otra empresa</Link>
                    <Link to="/panel/admin/auditoria"><Icono nombre="auditoria" tam={16}/>Ver auditoría</Link>
                    <Link to="/panel/admin/empresas"><Icono nombre="empresa" tam={16}/>Ver empresas</Link>
                  </div>
                </AccionesUsuario>
              </li>
            })}
          </ul> : <Vacio icono="buscar" titulo="Sin resultados" texto="Prueba con otro nombre o cambia los filtros."/>}
          {paginas > 1 && <div className="dg-paginas">
            <span>Página {actual} de {paginas}</span>
            <button type="button" className="pnl-btn sutil" disabled={!desde} onClick={() => setDesde(desde - POR_PAGINA)}>Anterior</button>
            <button type="button" className="pnl-btn sutil" disabled={actual >= paginas} onClick={() => setDesde(desde + POR_PAGINA)}>Siguiente</button>
          </div>}
        </>}
      </section>
      {creando && <ModalCrear abierto global empresaInicial={empresaId} empresas={empresas.datos ?? []} actor={sesion?.perfil} directorioReal={DIRECTORIO_REAL} alCerrar={() => setCreando(false)} alGuardar={personas.recargar} />}
      {cuenta.modalClave}
      {editandoRol && <ModalCambiarRol key={editandoRol.id} persona={editandoRol} alCerrar={() => setEditandoRol(null)} alGuardar={personas.recargar} />}
    </div>
  )
}
