import SelectorAsignacion from '../comp/SelectorAsignacion'
import { VistaDirectorio, useVistaDirectorio } from '../comp/VistaDirectorio'
import Avatar from '../comp/Avatar'
import { useState } from 'react'
import { esAdminFom, rangoRol } from '../roles'
import { retirarRegistro, revisarRetirada } from '../datos/cicloDatos'
import { REGLAS_CLAVE, validarClave, generarClaveTemporal } from '../../lib/clave'
import { Link, useSearchParams } from 'react-router-dom'
import repo, { DIRECTORIO_REAL } from '../datos/repo'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import {
  Buscador, Campo, Cargando, ErrorCarga, Modal, Vacio,
} from '../comp/ui'
import * as f from '../datos/formato'
import { ROLES_ASIGNABLES, etiquetaRol, puedeGestionarA } from '../datos/catalogos'
import { clasificarVencimiento } from '../datos/vencimientos'
import { Icono } from '../Iconos'
import AccionesUsuario from '../comp/AccionesUsuario'
import { useConfirmar } from '../comp/Confirmar'
import { useVistaTelefono } from '../comp/movil-navegacion'
import UsuariosMovil from './UsuariosMovil'
import './usuarios-perfil.css'
import '../../styles/movil-modulos.css'

// Gente pertenece a la empresa de la sesión. El directorio global vive
// en «Usuarios generales» y no se mezcla con esta vista.

/** El tipo de documento en palabras: los códigos son para agrupar, no para leer. */
function etiquetaDocumento(tipo) {
  const NOMBRES = {
    licencia_conducir: 'Licencia',
    certificado_medico: 'Certificado médico',
    rcv: 'RCV',
    cedula: 'Cédula',
  }
  return NOMBRES[tipo] ?? (tipo ? tipo.replace(/_/gu, ' ') : 'Documento')
}

/** Una celda de CSV: comillas dobles escapadas, como espera Excel. */
function celda(valor) {
  const t = String(valor ?? '').replace(/"/gu, '""')
  return `"${t}"`
}

/**
 * Descarga la lista sin librerías: Blob y enlace temporal.
 *
 * Venía de la pantalla «Personal» y se conserva al unirlas: quien la usaba
 * para pasarle el listado a alguien fuera del sistema lo seguirá necesitando,
 * y perder una función al fusionar dos pantallas es la peor forma de fusionar.
 */
function exportarCSV(lista) {
  const cabecera = [
    'Nombre', 'Cédula', 'Correo', 'Teléfono', 'Rol', 'Estado', 'Unidad',
    'Rol en la unidad', 'Perfil completo', 'Documento próximo',
    'Vence', 'Días', 'Documentos por vencer',
  ]
  const filas = lista.map((p) => [
    p.nombre,
    p.cedula ?? '',
    p.email,
    p.telefono ?? '',
    p.rolEtiqueta ?? p.rol,
    p.estado ?? '',
    p.unidadNombre ?? 'Sin unidad',
    p.rolEnUnidad ?? '',
    p.perfilCompleto ? 'Sí' : 'No',
    p.documentoTipo ? etiquetaDocumento(p.documentoTipo) : '',
    p.documentoVence ?? '',
    p.documentoDias ?? '',
    p.papelesPendientes ?? 0,
  ])
  const csv = [cabecera, ...filas].map((fila) => fila.map(celda).join(';')).join('\r\n')
  // El BOM evita que Excel rompa los acentos al abrir el archivo.
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `gente-fom-${f.hoyISO()}.csv`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}

/**
 * Búsqueda y chips de rol se aplican AQUÍ, sobre lo ya leído. Antes viajaban al
 * servidor y estaban en las dependencias de la carga: cada letra pedía de nuevo,
 * ponía «cargando», desmontaba el buscador y se perdía el foco y lo escrito.
 * Conserva el `alcance` que viaja pegado a la lista.
 */
export function filtrarGente(lista, q, rol) {
  const t = String(q ?? '').trim().toLowerCase()
  const salida = lista.filter((p) => {
    if (rol && p.rol !== rol) return false
    if (!t) return true
    return [p.nombre, p.email, p.cedula, p.empresaNombre, p.unidadNombre, p.rolEtiqueta]
      .filter(Boolean).join(' ').toLowerCase().includes(t)
  })
  salida.alcance = lista.alcance
  return salida
}

function cargar(empresaId) {
  if (DIRECTORIO_REAL) {
    // El servidor resuelve la empresa desde la sesión, sin un empresa elegible.
    return Promise.all([
      repo.admin.usuarios.listar({}),
      repo.admin.empresas.listar().catch(() => []),
    ]).then(([lista, empresas]) => ({ lista, empresas }))
  }
  if (!empresaId) return Promise.resolve({ lista: [], empresas: [] })
  return Promise.all([
    repo.admin.usuarios.listar({ empresaId }),
    repo.admin.empresas.listar({}),
  ]).then(([lista, empresas]) => ({ lista, empresas }))
}

export default function AdminUsuarios() {
  const sesion = useSesion()
  const actor = sesion?.perfil
  const [q, setQ] = useState('')
  const empresaId = actor?.empresaId
  const [rol, setRol] = useState('')
  const [parametros, setParametros] = useSearchParams()
  const [creando, setCreando] = useState(() => parametros.get('nuevo') === '1')
  const cerrarCreacion = () => {
    setCreando(false)
    if (parametros.has('nuevo')) {
      const siguientes = new URLSearchParams(parametros)
      siguientes.delete('nuevo')
      setParametros(siguientes, { replace: true })
    }
  }
  const { datos, estado, error, recargar } = useDatos(() => cargar(empresaId), [empresaId])
  const cuenta = useAccionesCuenta({ actor, alCambiar: recargar })
  const { aviso, restablecerClave, aDesempleados, eliminarDefinitivo, suspender, reactivar, revocarAcceso } = cuenta

  return (
    <>
      <div className="dg-root">
        {estado === 'cargando' && <Cargando filas={6} />}
        {estado === 'error' && <ErrorCarga onReintentar={recargar} error={error} />}
        {estado === 'ok' && (
          <Contenido
            datos={datos}
            alCrear={() => setCreando(true)}
            q={q}
            setQ={setQ}
            rol={rol}
            setRol={setRol}
            aviso={aviso}
            restablecerClave={restablecerClave}
            aDesempleados={aDesempleados}
            eliminarDefinitivo={eliminarDefinitivo}
            abrirMover={cuenta.hacer.mover}
            directorioReal={DIRECTORIO_REAL}
            actor={actor}
            suspender={suspender}
            reactivar={reactivar}
            revocarAcceso={revocarAcceso}
          />
        )}
      </div>

      {estado === 'ok' && (
        <>
          <ModalCrear
            abierto={creando}
            empresas={datos.empresas}
            alCerrar={cerrarCreacion}
            alGuardar={recargar}
            directorioReal={DIRECTORIO_REAL}
            actor={actor}
          />
          {cuenta.modalMover(datos.empresas)}
        </>
      )}

      {cuenta.modalClave}
    </>
  )
}

/**
 * LAS ACCIONES DE UNA CUENTA: clave, suspender, reactivar, revocar, mover y
 * dar salida, con sus preguntas de confirmación. Las usan el menú «⋮» de la
 * lista (computadora) y el perfil de la persona en el teléfono, que es donde
 * las tiene la app: mismas funciones, mismos permisos (`accionesDeCuenta`).
 * `alCambiar` se llama tras cada cambio para releer lo que se ve.
 */
export function useAccionesCuenta({ actor, alCambiar }) {
  const [moviendo, setMoviendo] = useState(null)
  const [claveDe, setClaveDe] = useState(null) // {nombre, clave} tras restablecer
  const [aviso, setAviso] = useState('')
  const { confirmar, dialogo, confirmando } = useConfirmar()

  const accion = async (fn) => {
    setAviso('')
    try {
      await fn()
      await alCambiar?.()
    } catch (e) {
      setAviso(e.message)
    }
  }

  const restablecerClave = async (p) => {
    const pregunta = DIRECTORIO_REAL
      ? `Se generará una clave temporal nueva para ${p.nombre}. La anterior deja de servir y sus sesiones abiertas se cierran. ¿Continuar?`
      : `¿Restablecer la clave de ${p.nombre} a la por defecto?`
    if (!await confirmar({ titulo: 'Restablecer clave', texto: pregunta, accion: 'Restablecer', peligro: true })) return
    setAviso('')
    try {
      const r = await repo.admin.usuarios.cambiarClave(p.id, actor, { empresaId: p.empresaId })
      setClaveDe({ nombre: p.nombre, clave: r.clave })
      await alCambiar?.()
    } catch (e) {
      setAviso(e.message)
    }
  }

  const aDesempleados = async (p) => {
    if (!await confirmar({ titulo: 'Dar salida', texto: `${p.nombre} saldrá de ${p.empresaNombre} y su cuenta pasará a Desempleados C.A. ¿Continuar?`, accion: 'Dar salida', peligro: true })) return
    accion(() => repo.admin.usuarios.enviarADesempleados(p.id, actor))
  }

  const eliminarDefinitivo = async (p) => {
    if (DIRECTORIO_REAL) {
      await accion(async () => {
        const ambito = p.empresaId || 'global'
        const item = { type: 'user', id: p.userId || p.id, status: p.estado }
        const previo = await revisarRetirada(ambito, item)
        if (!previo.canRetire) throw new Error(previo.message || 'No se puede retirar esta cuenta.')
        if (!await confirmar({
          titulo: 'Retirar usuario',
          texto: `${p.nombre} perderá el acceso en este ámbito. Su historial se conservará. ${previo.message || ''}`,
          accion: 'Retirar usuario',
          peligro: true,
        })) return
        await retirarRegistro(ambito, { ...item, status: previo.currentStatus }, 'Retirada de usuario desde administración', crypto.randomUUID())
        if (!(await revisarRetirada(ambito, item)).alreadyRetired) throw new Error('No se pudo verificar la retirada. Recarga el directorio antes de repetir.')
      })
      return
    }
    if (!await confirmar({ titulo: 'Eliminar cuenta', texto: `¿Eliminar DEFINITIVAMENTE la cuenta de ${p.nombre}?`, accion: 'Eliminar', peligro: true })) return
    if (!await confirmar({ titulo: 'Eliminar cuenta', texto: 'Esta acción no se puede deshacer. ¿Confirmas?', accion: 'Sí, eliminar', peligro: true })) return
    accion(() => repo.admin.usuarios.eliminarDefinitivo(p.id, actor))
  }

  // Las tres acciones que el servidor SI sabe hacer sobre una cuenta. Ninguna
  // borra: suspender se deshace, revocar es terminal pero deja el rastro.
  const suspender = async (p) => {
    if (!await confirmar({ titulo: 'Suspender cuenta', texto: `${p.nombre} no podrá entrar hasta que la reactives. ¿Suspender?`, accion: 'Suspender', peligro: true })) return
    accion(() => repo.admin.usuarios.suspender(p.id, 'Suspendida desde la consola'))
  }
  const reactivar = (p) => {
    accion(() => repo.admin.usuarios.reactivar(p.id, 'Reactivada desde la consola'))
  }
  const revocarAcceso = async (p) => {
    if (!await confirmar({ titulo: 'Revocar acceso', texto: `Revocar el acceso de ${p.nombre} es definitivo: no se puede volver a activar, aunque su historial queda. ¿Continuar?`, accion: 'Revocar', peligro: true })) return
    accion(() => repo.admin.usuarios.eliminar(p.id))
  }

  /** Lo que hace cada acción de `accionesDeCuenta`. */
  const hacer = {
    clave: restablecerClave, suspender, reactivar, revocar: revocarAcceso,
    mover: setMoviendo, eliminar: eliminarDefinitivo, salida: aDesempleados,
  }

  const modalMover = (empresas) => !DIRECTORIO_REAL && (
    <ModalMover usuario={moviendo} empresas={empresas ?? []} alCerrar={() => setMoviendo(null)} alGuardar={alCambiar} actor={actor} />
  )

  const modalClave = (
    <>
    {dialogo}
    <Modal titulo="Clave restablecida" abierto={!!claveDe} alCerrar={() => setClaveDe(null)} ancho={440}>
      {claveDe && (
        <>
          <p>
            La clave de <b>{claveDe.nombre}</b> quedó en <code>{claveDe.clave}</code>.
          </p>
          <p className="pnl-campo-ayuda">
            Entrégasela en persona: deberá cambiarla al entrar. No se volverá a mostrar.
          </p>
          <div className="pnl-chips">
            <button type="button" className="pnl-btn primario" onClick={() => setClaveDe(null)}>
              Entendido
            </button>
          </div>
        </>
      )}
    </Modal>
    </>
  )

  return { dialogoActivo: confirmando || !!claveDe, aviso, setAviso, hacer, modalMover, modalClave, restablecerClave, aDesempleados, eliminarDefinitivo, suspender, reactivar, revocarAcceso }
}

/** El nombre de cada acción en su botón. */
const TEXTO_ACCION = {
  clave: 'Clave', suspender: 'Suspender', reactivar: 'Reactivar', revocar: 'Revocar',
  mover: 'Mover', eliminar: 'Retirar usuario', salida: 'Dar salida',
}

/**
 * Qué acciones se le ofrecen a quien administra sobre esta persona, en orden.
 * En modo conectado solo las que el servidor sabe hacer, y solo sobre quien el
 * rango del actor puede administrar: ofrecer un botón que va a devolver 403 es
 * peor que no ofrecerlo. `lista` es la lectura de Usuarios (trae el alcance).
 */
export function accionesDeCuenta(p, { lista, actor, directorioReal }) {
  if (directorioReal && (lista?.alcance?.administrable ?? true) && puedeAdministrar(actor, p)) {
    return [
      'clave',
      p.estado === 'suspended' ? 'reactivar' : p.estado === 'active' ? 'suspender' : null,
      p.estado !== 'revoked' ? 'revocar' : null,
      esAdminFom(actor) && !['disabled', 'revoked'].includes(p.estado) ? 'eliminar' : null,
    ].filter(Boolean)
  }
  // En la demo, la misma regla de rango que el repositorio (puedeGestionarA): nadie se administra
  // a sí mismo ni a alguien de su rango o mayor.
  if (!directorioReal && p.rol !== 'admin' && puedeGestionarA(actor, p)) return ['mover', 'clave', p.esDesempleado ? 'eliminar' : 'salida']
  return []
}

/**
 * Las acciones de la cuenta en el PERFIL de la persona, en el teléfono: la app
 * no tiene el menú «⋮» en la lista y las pone aquí. `persona` es la ficha que ya
 * leyó el perfil (id, userId, email, rol, estado, administrable): sirve de fila
 * y de alcance, sin volver a pedir el directorio. Mismos permisos que la lista.
 * Si no se le puede hacer nada, no aparece.
 */
export function AccionesCuentaMovil({ persona, alCambiar }) {
  const sesion = useSesion()
  const actor = sesion?.perfil
  const cuenta = useAccionesCuenta({ actor, alCambiar })
  // Las empresas solo hacen falta para «Mover» (solo en la demo): se piden al abrirlo.
  const [empresas, setEmpresas] = useState(null)
  const acciones = persona
    ? accionesDeCuenta(persona, { lista: { alcance: { administrable: persona.administrable } }, actor, directorioReal: DIRECTORIO_REAL })
    : []
  if (acciones.length === 0) return null

  const hacer = async (a) => {
    if (a === 'mover' && !DIRECTORIO_REAL && !empresas) {
      cuenta.setAviso('')
      try {
        setEmpresas(await repo.admin.empresas.listar({}))
      } catch (e) {
        cuenta.setAviso(e.message)
        return
      }
    }
    cuenta.hacer[a](persona)
  }

  return (
    <section className="pnl-card usr-cuenta-movil" aria-labelledby="usr-cuenta-titulo">
      <div className="pnl-card-cab"><h2 id="usr-cuenta-titulo">Cuenta</h2></div>
      <div className="pnl-card-cuerpo">
        {cuenta.aviso && <p className="pnl-campo-error" role="alert">{cuenta.aviso}</p>}
        <div className="pnl-chips">
          {acciones.map((a) => (
            <button key={a} type="button" className={`pnl-btn sutil${['revocar', 'eliminar', 'salida', 'suspender'].includes(a) ? ' peligro' : ''}`}
              onClick={() => hacer(a)}>
              {TEXTO_ACCION[a]}
            </button>
          ))}
        </div>
      </div>
      {cuenta.modalMover(empresas)}
      {cuenta.modalClave}
    </section>
  )
}

function Contenido({
  datos, alCrear, q, setQ, rol, setRol, aviso,
  restablecerClave, aDesempleados, eliminarDefinitivo, abrirMover, directorioReal,
  actor, suspender, reactivar, revocarAcceso,
}) {
  // El filtro se aplica sobre lo leído; el ranking de manejo se decide con la lista completa
  // para que escribir en el buscador no lo vuelva a pedir.
  const lista = filtrarGente(datos.lista, q, rol)
  // Una sola lectura del ranking de manejo (7 días, guardada unos minutos) para todas las filas.
  // Si el servidor no lo da, la lista sale igual, sin pastillas.
  const hayConductores = datos.lista.some((p) => p.conduce)
  const { datos: ranking } = useDatos(() => (hayConductores ? repo.manejo.ranking({ dias: 7 }).catch(() => null) : Promise.resolve(null)), [hayConductores])
  const manejoPorId = new Map((ranking ?? []).map((m) => [m.id, m]))
  const esMovil = useVistaTelefono()
  const opcionesRol = directorioReal
    ? [
        { v: '', t: 'Todos' },
        { v: 'conductor', t: 'Conductores' },
        { v: 'supervisor', t: 'Supervisores' },
        { v: 'usuario', t: 'Usuarios' },
      ]
    : [
        { v: '', t: 'Todos' },
        { v: 'conductor', t: 'Conductores' },
        { v: 'supervisor_company', t: 'Supervisores' },
        { v: 'supervisor_personal', t: 'Personales' },
      ]

  // Las acciones de una cuenta en el menú «⋮»: las de `accionesDeCuenta`, las
  // mismas que el perfil de la persona ofrece en el teléfono.
  function accionesDe(p) {
    const permitidas = accionesDeCuenta(p, { lista, actor, directorioReal })
    if (permitidas.length === 0) return null
    const hacer = {
      clave: restablecerClave, suspender, reactivar, revocar: revocarAcceso,
      mover: abrirMover, eliminar: eliminarDefinitivo, salida: aDesempleados,
    }
    return (
      <AccionesUsuario nombre={p.nombre}>
      <div className="pnl-chips">
        {permitidas.map((a) => (
          <button key={a} type="button" className="pnl-btn sutil" onClick={() => hacer[a](p)}>
            {TEXTO_ACCION[a]}
          </button>
        ))}
      </div>
      </AccionesUsuario>
    )
  }

  const vista = useVistaDirectorio('personal-empresa')
  const [filtros, abrirFiltros] = useState(false)
  const pendientes = p => p.papelesPendientes > 0 || ['vencido', 'por_vencer'].includes(clasificarVencimiento(p.documentoDias))
  const estados = { active: 'Activa', suspended: 'Suspendida', invited: 'Invitada', disabled: 'Inactiva', revoked: 'Sin acceso' }
  const conductores = lista.filter(p => p.conduce).length
  const faltas = lista.filter(pendientes).length
  return (
    <section className="dg-directorio dg-personal" aria-label="Usuarios de la empresa">
      <div className="dg-controles">
        <div className="dg-barra dg-barra-equipo">
          <Buscador valor={q} alCambiar={setQ} placeholder="Buscar nombre, correo, cédula o unidad"/>
          <button type="button" className="dg-filtro" aria-expanded={filtros} aria-controls="dg-opciones" onClick={() => abrirFiltros(!filtros)}>
            <Icono nombre="filtro" tam={17}/>Filtros{rol && <b>1</b>}
          </button>
          <button type="button" className="pnl-btn dg-exportar" aria-label="Exportar CSV" title="Exportar CSV" onClick={() => exportarCSV(lista)} disabled={!lista.length}>
            <Icono nombre="descargar" tam={17}/><span>Exportar</span>
          </button>
          {(datos.lista.alcance?.administrable ?? true) && <button type="button" className="pnl-btn primario" onClick={alCrear} aria-label="Nuevo usuario">
            <Icono nombre="mas" tam={16}/>{esMovil ? 'Nuevo' : 'Nuevo usuario'}
          </button>}
        </div>
        <div id="dg-opciones" hidden={!filtros}>
          <label>Rol<select value={rol} onChange={e => setRol(e.target.value)}>
            {opcionesRol.map(o => <option key={o.v} value={o.v}>{o.v ? o.t : 'Todos los roles'} ({filtrarGente(datos.lista, q, o.v).length})</option>)}
          </select></label>
          <small>{f.cantidad(lista.filter(p => p.perfilCompleto).length, 'perfil completo', 'perfiles completos')} · {f.cantidad(faltas, 'persona con documentos por atender', 'personas con documentos por atender')}</small>
        </div>
      </div>
      <div className="dg-total">
        <h2 aria-live="polite">{f.cantidad(lista.length,'persona','personas')}<small>{f.cantidad(conductores,'conductor','conductores')}</small></h2>
        {!!(q || rol) && <button type="button" onClick={() => { setQ(''); setRol('') }}>Limpiar filtros</button>}
        <VistaDirectorio {...vista}/>
      </div>
      {aviso && <p className="pnl-campo-error" role="alert">{aviso}</p>}
      {!lista.length ? <Vacio icono="gente" titulo="Sin cuentas que mostrar" texto="Prueba con otro filtro o crea el primer usuario."/>
        : esMovil && vista.lista ? (
          <UsuariosMovil lista={lista} manejoPorId={manejoPorId}/>
        ) : (
          <ul className={vista.lista ? 'dg-listado' : 'dg-galeria'} aria-label="Personal">
            {lista.map(p => {
              const id = p.userId ?? p.id
              const textoUnidad = p.unidadNombre || 'Sin unidad'
              return <li className="dg-contacto" key={p.id} data-rol={p.rol}>
                <span className="dg-estado"><i className="dg-punto" data-estado={p.estado}/>{estados[p.estado] || (p.perfilCompleto ? 'Completo' : 'Incompleto')}</span>
                <Link className="dg-persona" to={`/panel/personal/${encodeURIComponent(id)}`} title={'Ver perfil de ' + p.nombre}>
                  <Avatar userId={id} iniciales={f.iniciales(p.nombre)} clase="dg-avatar" tam={144}/>
                  <b>{p.nombre}</b>
                </Link>
                {p.email && <a className="dg-correo" href={'mailto:' + p.email}>{p.email}</a>}
                <div className="dg-empresa">
                  <span className="dg-logo"><Icono nombre="camion" tam={18}/></span>
                  <span><b>{p.unidad ? <Link to={`/panel/flota/${encodeURIComponent(p.unidad)}`}>{textoUnidad}</Link> : textoUnidad}</b>
                    <small>{p.rolEnUnidad || p.empresaNombre}</small>
                  </span>
                  <span className="dg-rol">{p.rolEtiqueta}</span>
                </div>
                {(pendientes(p) || p.claveTemporal || p.esDesempleado) && <div className="dg-pendiente">
                  {pendientes(p) && <Link to="/panel/documentos">Documentos por atender</Link>}
                  {p.claveTemporal && <span>Clave temporal</span>}
                  {p.esDesempleado && <span>Sin empresa</span>}
                </div>}
                {accionesDe(p)}
              </li>
            })}
          </ul>
        )}
    </section>
  )
}

/**
 * Misma regla que `puedeAdministrarA` en el servidor: nadie se administra a si
 * mismo, nadie administra a un admin FOM, y solo se administra hacia abajo. Se
 * repite aqui para no pintar botones que el servidor va a rechazar; la que
 * manda sigue siendo la del servidor.
 */
export function ModalCambiarRol({ persona, alCerrar, alGuardar }) {
  const [rol, setRol] = useState(persona.rol)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const opciones = [{v:'supervisor',t:'Supervisor'}, {v:'conductor',t:'Conductor'}, {v:'usuario',t:'Usuario'}]
  const guardar = async () => {
    if (guardando || rol === persona.rol || !opciones.some(o => o.v === rol)) return
    setGuardando(true)
    setError('')
    try {
      if (!persona.empresaId || !persona.userId) throw new Error('Selecciona una persona y su empresa desde Usuarios generales.')
      await repo.admin.usuarios.cambiar(persona.userId, {rol, empresaId: persona.empresaId, motivo:'cambio-de-rol-desde-plataforma'})
      await alGuardar()
      alCerrar()
    } catch (e) { setError(e.message || 'No se pudo cambiar el rol.') }
    finally { setGuardando(false) }
  }
  return <Modal titulo="Cambiar rol" abierto alCerrar={() => { if (!guardando) alCerrar() }} ancho={480}>
    <p><b>{persona.nombre}</b> · {persona.email}</p>
    <p>Empresa: <b>{persona.empresaNombre}</b></p>
    <p>Rol actual: <b>{persona.rolEtiqueta || persona.rol}</b></p>
    <Campo etiqueta="Nuevo rol" error={error}>
      <select className="pnl-input" aria-label="Nuevo rol" value={rol} disabled={guardando} onChange={e => { setRol(e.target.value); setError('') }}>
        {!opciones.some(o => o.v === rol) && <option value={rol} disabled>Selecciona un rol</option>}
        {opciones.map(o => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </Campo>
    <p className="pnl-campo-ayuda">Al confirmar cambiarán sus permisos en esta empresa. El servidor valida si sus asignaciones permiten el cambio.</p>
    <div className="pnl-chips">
      <button type="button" className="pnl-btn primario" disabled={guardando || rol === persona.rol || !opciones.some(o => o.v === rol)} onClick={guardar}>{guardando ? 'Guardando…' : 'Confirmar cambio'}</button>
      <button type="button" className="pnl-btn sutil" disabled={guardando} onClick={alCerrar}>Cancelar</button>
    </div>
  </Modal>
}

function puedeAdministrar(actor, objetivo) {
  if (!actor || !objetivo) return false
  if (actor.correo && objetivo.email && actor.correo === objetivo.email) return false
  if (objetivo.rol === 'admin_fom') return false
  const rangoActor = rangoRol(actor.rol)
  if (rangoActor < 3) return false
  return rangoActor > rangoRol(objetivo.rol)
}

export function ModalCrear({ abierto, empresas, alCerrar, alGuardar, actor, directorioReal, global = false, empresaInicial = '' }) {
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [empresaDemoId, setEmpresaId] = useState(empresaInicial)
  const empresaId = directorioReal && !global ? actor?.empresaId : empresaDemoId
  const [rol, setRol] = useState('conductor')
  const [conduce, setConduce] = useState(false)
  const [clave, setClave] = useState(() => generarClaveTemporal())
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(false)
  const [creado, setCreado] = useState(null) // {nombre, clave}
  const [guardando, setGuardando] = useState(false)

  const destino = empresas.find((e) => e.id === empresaId)
  const destinos = empresas.filter((e) => !e.respaldo)

  const cerrar = () => {
    setNombre(''); setApellido(''); setEmail(''); setEmpresaId(''); setRol('conductor')
    setConduce(false); setClave(generarClaveTemporal()); setError(''); setCreado(null); setIntento(false)
    alCerrar()
  }

  const errores = {
    nombre: !nombre.trim() && 'Escribe el nombre.',
    apellido: directorioReal && !apellido.trim() && 'Escribe el apellido.',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && 'Escribe un correo válido.',
    empresa: (global || !directorioReal) && !empresaId && 'Selecciona la empresa de la persona.',
    clave: directorioReal && validarClave(clave, email.trim()),
  }

  const confirmar = async () => {
    setIntento(true)
    setError('')
    if (Object.values(errores).some(Boolean)) return
    setGuardando(true)
    try {
      const nombreCompleto = [nombre, directorioReal ? apellido : ''].filter(Boolean).join(' ').trim()
      const r = await repo.admin.usuarios.crear({
        nombre: nombreCompleto, email: email.trim(), rol, empresaId, conduce, clave,
        // La ruta «por empresa» (/tenants/:id/users) aún no está en el servidor publicado: si la empresa
        // elegida es la de la propia sesión se usa la ruta de siempre (/users), que sí existe.
        empresaDestinoId: global && empresaId !== actor?.empresaId ? empresaId : undefined,
      }, actor)
      await alGuardar()
      setCreado({ nombre: r.nombre, clave: r.clave, claveCreada: r.claveCreada !== false })
    } catch (e) {
      setError(e.message || 'No se pudo crear el usuario.')
    } finally {
      setGuardando(false)
    }
  }

  const rolesReales = actor?.rol === 'admin_fom'
    ? [
        { v: 'supervisor', t: 'Supervisor' },
        { v: 'conductor', t: 'Conductor' },
        { v: 'usuario', t: 'Usuario' },
      ]
    : [
        { v: 'conductor', t: 'Conductor' },
        { v: 'usuario', t: 'Usuario' },
      ]

  return (
    <Modal titulo="Nuevo usuario" abierto={abierto} alCerrar={cerrar} ancho={520}>
      {directorioReal && !global && !creado && <p className="pnl-campo-ayuda">La cuenta se creará en {actor?.empresa || 'la empresa de tu sesión'}.</p>}
      {creado ? (
        <>
          {creado.clave ? (
            <p><b>{creado.nombre}</b> ya puede entrar con la clave <code>{creado.clave}</code>.</p>
          ) : (
            <p><b>{creado.nombre}</b> ya pertenecía al sistema y conserva su contraseña actual.</p>
          )}
          <p className="pnl-campo-ayuda">
            Entrégasela en persona: deberá cambiarla al entrar. No se volverá a mostrar.
          </p>
          <div className="pnl-chips">
            <button type="button" className="pnl-btn primario" onClick={cerrar}>
              Entendido
            </button>
          </div>
        </>
      ) : (
        <>
          <Campo etiqueta="Nombre" error={intento && errores.nombre}>
            <input type="text" className="pnl-input" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          {directorioReal && (
            <Campo etiqueta="Apellido" error={intento && errores.apellido}>
              <input type="text" className="pnl-input" value={apellido} onChange={(e) => setApellido(e.target.value)} />
            </Campo>
          )}
          <Campo etiqueta="Correo" error={intento && errores.email}>
            <input type="email" className="pnl-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="persona@empresa.com" />
          </Campo>
          {(!directorioReal || global) && <Campo grupo etiqueta="Empresa" error={intento && errores.empresa}>
            <SelectorAsignacion tipo="empresa" nombre="Empresa" vacio="Elegir empresa" opciones={destinos} valor={empresaId} elegir={setEmpresaId}/>
          </Campo>}
          <Campo etiqueta="Rol" ayuda="Los roles disponibles dependen del tipo de empresa.">
            <select className="pnl-input" value={rol} onChange={(e) => setRol(e.target.value)}>
              {(directorioReal ? rolesReales : ROLES_ASIGNABLES.map((r) => ({ v: r, t: etiquetaRol(r, destino?.tipo) }))).map((r) => (
                <option key={r.v} value={r.v}>{r.t}</option>
              ))}
            </select>
          </Campo>
          {!directorioReal && <Campo etiqueta="Permisos">
            <label className="pnl-chip" style={{ display: 'inline-flex', gap: 8 }}>
              <input
                type="checkbox"
                checked={rol === 'conductor' ? true : conduce}
                disabled={rol === 'conductor'}
                onChange={(e) => setConduce(e.target.checked)}
              />
              Conduce vehículos
            </label>
          </Campo>}
          {directorioReal && (
            <Campo etiqueta="Contraseña temporal" error={intento && errores.clave} ayuda={`${REGLAS_CLAVE} La persona deberá cambiarla al entrar.`}>
              <div className="pnl-chips">
                <input
                  type="text"
                  className="pnl-input"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  autoComplete="new-password"
                />
                <button type="button" className="pnl-btn sutil" onClick={() => { setClave(generarClaveTemporal(email.trim())); setError('') }}>
                  Generar otra
                </button>
              </div>
            </Campo>
          )}

          {error && <p role="alert" className="pnl-campo-error">{error}</p>}
          <div className="pnl-chips">
            <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando}>
              <Icono nombre="check" tam={16} />
              {guardando ? 'Creando…' : 'Crear usuario'}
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

function ModalMover({ usuario, empresas, alCerrar, alGuardar, actor }) {
  const [empresaId, setEmpresaId] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (!usuario) return null
  const destinos = empresas.filter((e) => !e.respaldo && e.id !== usuario.empresaId)

  const cerrar = () => {
    setEmpresaId(''); setError('')
    alCerrar()
  }

  const confirmar = async () => {
    setGuardando(true)
    setError('')
    try {
      await repo.admin.usuarios.mover(usuario.id, empresaId, actor)
      await alGuardar()
      cerrar()
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={`Mover a ${usuario.nombre}`} abierto alCerrar={cerrar} ancho={460}>
      <Campo grupo etiqueta="Empresa destino" error={error} ayuda="El rol debe ser compatible con el tipo de empresa.">
        <SelectorAsignacion tipo="empresa" nombre="Empresa" vacio="Elegir empresa" opciones={destinos} valor={empresaId} elegir={setEmpresaId}/>
      </Campo>
      <div className="pnl-chips">
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando || !empresaId}>
          <Icono nombre="check" tam={16} />
          {guardando ? 'Moviendo…' : 'Mover'}
        </button>
        <button type="button" className="pnl-btn sutil" onClick={cerrar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </Modal>
  )
}
