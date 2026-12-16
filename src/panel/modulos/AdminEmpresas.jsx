import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { pedir } from '../datos/api'
import { entrarEmpresa } from '../auth'
import { retirarRegistro, revisarRetirada } from '../datos/cicloDatos'
import repo, { DIRECTORIO_REAL } from '../datos/repo'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import {
  Buscador, Campo, Cargando, ErrorCarga, Modal, Vacio,
} from '../comp/ui'
import * as f from '../datos/formato'
import { COMPANY_TIPO, etiqueta } from '../datos/catalogos'
import { contarEmpresas, soloOperativas } from '../datos/contarEmpresas'
import { Icono } from '../Iconos'
import LogoEmpresa from '../comp/LogoEmpresa'
import { useConfirmar } from '../comp/Confirmar'
import { subirLogoDeEmpresa } from '../datos/logos'
import {
  armarUsuarioResponsable, generarClaveTemporal, normalizarTelefono, problemaDelResponsable, textoDeError,
} from '../datos/responsableEmpresa'
import { useEsMovil } from '../comp/movil-navegacion'
import { VistaDirectorio, useVistaDirectorio } from '../comp/VistaDirectorio'
import './empresas.css'
import './empresas-glass.css'

// ============================================================
// EMPRESAS (solo Administrador FOM)
// La capa multiempresa: cada empresa del sistema con su gente, su flota,
// su deuda y el estado del servicio.
// ============================================================

function cargar(q, tipo) {
  return repo.admin.empresas.listar({ q, tipo })
}

export default function AdminEmpresas() {
  const navegar = useNavigate()
  const sesion = useSesion()
  const actor = sesion?.perfil
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [editando, editar] = useState(null)
  const [creando, setCreando] = useState(false)
  const [predeDe, setPredeDe] = useState(null) // empresa cuyo listado de compañías se edita
  const [aviso, setAviso] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [seleccionId, setSeleccionId] = useState(null)
  const [servicio, setServicio] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [confirmacion, setConfirmacion] = useState('')
  const { confirmar, dialogo, confirmando } = useConfirmar()

  const seleccionarEmpresa = (id) => {
    setSeleccionId(id)
    setAviso('')
  }

  const gestionar = async (empresa, destino = '/panel') => {
    if (entrando || ocupado) return
    setEntrando(true)
    setAviso('')
    try {
      await entrarEmpresa(empresa)
      navegar(destino)
    } catch (e) {
      setAviso(textoDeError(e))
    } finally {
      setEntrando(false)
    }
  }

  const { datos, estado, error, recargar } = useDatos(() => cargar('', ''), [])
  const lista = useMemo(() => (datos ?? []).filter(e =>
    (!tipo || e.tipo === tipo) &&
    (servicio === 'archivo' ? e.estado === 'archived' : e.estado !== 'archived' && (!servicio || !e.respaldo && (servicio === 'activo' ? e.servicioActivo === true : e.servicioActivo === false))) &&
    (!q.trim() || [e.nombre, e.rif, e.contacto, e.email, e.telefono].some(v => String(v ?? '').toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())))
  ), [datos, q, tipo, servicio])

  const accion = async (fn, mensaje) => {
    if (ocupado || entrando) return
    setOcupado(true)
    setAviso('')
    setConfirmacion('')
    try {
      if (await fn() === false) return
      await recargar()
      setConfirmacion(mensaje)
    } catch (e) {
      setAviso(textoDeError(e))
    } finally { setOcupado(false) }
  }
  // Cada empresa tiene su logo y se ve de una vez al entrar; FOM Operations usa el de FOM.
  const subirLogo = (e, archivo) => accion(() => subirLogoDeEmpresa(e.id, archivo), `Logo de ${e.nombre} guardado.`)

  const alternarServicio = async (e) => {
    const suspender = e.servicioActivo
    const verbo = suspender ? 'suspender' : 'reactivar'
    if (!await confirmar({
      titulo: suspender ? 'Suspender servicio' : 'Reactivar servicio',
      texto: `¿Seguro que quieres ${verbo} el servicio de ${e.nombre}?`,
      accion: suspender ? 'Suspender' : 'Reactivar',
      peligro: suspender,
    })) return
    accion(() => repo.admin.empresas.setServicio(e.id, !e.servicioActivo, actor), `Servicio ${e.servicioActivo ? 'suspendido' : 'reactivado'} para ${e.nombre}.`)
  }

  const borrar = e => accion(async () => {
    if (!DIRECTORIO_REAL || e.respaldo || e.codigo === 'fom-operations') throw new Error('Empresa protegida.')
    const base = '/api/v1/console/lifecycle/tenants/' + encodeURIComponent(e.id)
    const plan = await pedir(base + '/empty-check', { empresaContexto: null })
    if (!plan.canDelete) throw new Error(plan.message || 'La empresa tiene datos vinculados.')
    if (plan.name !== e.nombre || !plan.revision) throw new Error('La empresa cambió. Actualiza el listado.')
    if (!await confirmar({
      titulo: 'Eliminar definitivamente',
      texto: `¿Eliminar definitivamente «${e.nombre}»? Se verificó que está vacía. Esta acción no se puede deshacer desde el panel.`,
      accion: 'Eliminar definitivamente', peligro: true,
    })) return false
    await pedir(base + '/delete-empty', { metodo: 'POST', empresaContexto: null,
      cuerpo: { name: plan.name, revision: plan.revision } })
    if ((await cargar('', '')).some(item => item.id === e.id)) throw new Error('No se verificó la eliminación. Actualiza antes de repetir.')
    setSeleccionId(null)
  }, `Se eliminó la empresa vacía «${e.nombre}».`)

  const eliminar = async (e) => {
    if (DIRECTORIO_REAL) {
      await accion(async () => {
        const item = { type: 'tenant', id: e.id, status: e.estado }
        const previo = await revisarRetirada(e.id, item)
        if (!previo.canRetire) throw new Error(previo.message || 'Resuelve las dependencias antes de retirar la empresa.')
        if (!await confirmar({
          titulo: 'Archivar empresa',
          texto: `¿Archivar ${e.nombre}? Su historial se conservará. ${previo.message || ''}`,
          accion: 'Archivar empresa',
          peligro: true,
        })) return false
        await retirarRegistro(e.id, { ...item, status: previo.currentStatus ?? item.status }, 'Retirada de empresa desde administración', crypto.randomUUID())
        if (!(await revisarRetirada(e.id, item)).alreadyRetired) throw new Error('No se pudo verificar la retirada. Consulta el estado de la empresa antes de repetir.')
      }, `${e.nombre} se retiró de operación. Su historial se conserva.`)
      return
    }
    if (!await confirmar({
      titulo: 'Retirar de operación',
      texto: `¿Retirar de operación ${e.nombre}? Se suspenderá su servicio y se conservará el historial.`,
      accion: 'Retirar',
      peligro: true,
    })) return
    accion(() => repo.admin.empresas.eliminar(e.id, actor), `${e.nombre} se retiró de operación. Su historial se conserva.`)
  }

  return (
    <div className="dg-root">
      <section className="dg-directorio" aria-label="Directorio de empresas">
        {aviso && <p className="emp-error" role="alert">{aviso}</p>}
        {confirmacion && <p className="emp-confirmacion" role="status"><Icono nombre="check" tam={18} />{confirmacion}</p>}
        {estado === 'cargando' && datos === null && <Cargando filas={6} />}
        {estado === 'error' && <ErrorCarga onReintentar={recargar} error={{ message: textoDeError(error, 'No pudimos cargar las empresas. Inténtalo de nuevo.') }} />}
        {datos !== null && (
          <Contenido nueva={() => setCreando(true)} aviso={aviso} confirmacion={confirmacion} fichaSecundaria={!!(editando || predeDe || confirmando)} editar={editar} subirLogo={subirLogo}
            lista={lista}
            todas={datos}
            q={q}
            setQ={setQ}
            tipo={tipo}
            setTipo={setTipo}
            servicio={servicio}
            setServicio={setServicio}
            ocupado={ocupado || entrando || estado !== 'ok'}
            alternarServicio={alternarServicio}
            eliminar={eliminar} borrar={borrar}
            abrirPredefinidas={setPredeDe}
            gestionar={gestionar}
            entrando={entrando}
            seleccionId={seleccionId}
            setSeleccionId={seleccionarEmpresa}
          />
        )}
      </section>

      {dialogo}
      {editando && <EditarEmpresa empresa={editando} actor={actor} alCerrar={()=>editar(null)}
        alGuardar={()=>{editar(null);setConfirmacion('Datos de la empresa actualizados.');recargar()}}/>}
      <ModalNueva abierto={creando} alCerrar={() => setCreando(false)} alGuardar={recargar} actor={actor} />
      <ModalPredefinidas empresa={predeDe} alCerrar={() => setPredeDe(null)} alGuardar={recargar} actor={actor} />
    </div>
  )
}

function Contenido({ nueva, aviso, confirmacion, fichaSecundaria, editar, lista, todas, q, setQ, tipo, setTipo, servicio, setServicio, ocupado, alternarServicio, eliminar, borrar, abrirPredefinidas, gestionar, entrando, seleccionId, setSeleccionId, subirLogo }) {
  const modo = useVistaDirectorio('empresas')
  const movil = useEsMovil()
  const [filtrando,filtrar] = useState(false)
  const [orden,ordenar] = useState('nombre')
  const [vista,ver] = useState('operacion')
  const ordenadas = [...lista].sort((a,b) => {
    if (orden==='recientes') return (b.creadoEn || '').localeCompare(a.creadoEn || '')
    if (orden==='servicio' && a.servicioActivo!==b.servicioActivo) return Number(b.servicioActivo)-Number(a.servicioActivo)
    return a.nombre.localeCompare(b.nombre,'es',{numeric:true,sensitivity:'base'})
  })
  const seleccion = lista.find(e => e.id === seleccionId)
  const operativas = soloOperativas(todas)
  const { activas, suspendidas } = contarEmpresas(todas)
  const deuda = operativas.length && operativas.every(e => Number.isFinite(e.deuda)) ? operativas.reduce((a, e) => a + e.deuda, 0) : null
  const limpiar = () => { setQ(''); setTipo(''); setServicio(''); ordenar('nombre') }
  const fichaProps = { editar, subirLogo, ocupado, alternarServicio, eliminar, borrar, abrirPredefinidas, gestionar, entrando, vista, ver }
  const abrir = id => {setSeleccionId(id);ver('operacion')}
  const nFiltros = [tipo, servicio, orden !== 'nombre'].filter(Boolean).length
  return <>
    <div className="dg-controles">
      <div className="dg-barra">
        <Buscador valor={q} alCambiar={setQ} placeholder="Buscar nombre, RIF o contacto"/>
        <button type="button" className="dg-filtro" aria-expanded={filtrando} aria-controls="dg-opciones" onClick={()=>filtrar(!filtrando)}>
          <Icono nombre="filtro" tam={17}/>Filtros{nFiltros > 0 && <b>{nFiltros}</b>}
        </button>
        <button type="button" className="pnl-btn primario" disabled={ocupado} onClick={nueva}><Icono nombre="mas" tam={16}/>Nueva empresa</button>
      </div>
      <div id="dg-opciones" hidden={!filtrando}>
        <label>Tipo de empresa<select value={tipo} onChange={ev=>setTipo(ev.target.value)}>
          <option value="">Todos los tipos</option>
          {COMPANY_TIPO.map(t=><option key={t} value={t}>{etiqueta('company_tipo',t)} ({operativas.filter(e=>e.tipo===t).length})</option>)}
        </select></label>
        <label>Servicio<select value={servicio} onChange={ev=>setServicio(ev.target.value)}>
          <option value="">Sin archivar</option><option value="activo">Activo ({activas})</option><option value="suspendido">Suspendido ({suspendidas})</option><option value="archivo">Archivadas ({todas.filter(e=>e.estado==='archived').length})</option>
        </select></label>
        <label>Ordenar empresas<select value={orden} onChange={ev=>ordenar(ev.target.value)}>
          <option value="nombre">Nombre A–Z</option><option value="recientes">Más recientes</option><option value="servicio">Activas primero</option>
        </select></label>
      </div>
    </div>
    <div className="dg-total">
      <h2 aria-live="polite">{f.cantidad(lista.length,'empresa','empresas')}
        {!q && !tipo && !servicio && <small>{activas} activas · {suspendidas} suspendidas</small>}
      </h2>
      <VistaDirectorio {...modo}/>
      {!!(q || nFiltros) && <button type="button" onClick={limpiar}>Limpiar filtros</button>}
    </div>
    {ordenadas.length ? <ul className={modo.lista ? 'dg-listado' : 'dg-galeria'} aria-label="Empresas">
      {ordenadas.map(e => <li key={e.id}>
        <button type="button" className="dg-contacto dg-compania" data-activa={e.servicioActivo}
          aria-label={'Ver detalles de '+e.nombre} aria-haspopup="dialog" onClick={()=>abrir(e.id)}>
          <EstadoEmpresa empresa={e}/>
          <IdentidadEmpresa empresa={e}/>
          <span className="dg-nombre"><b>{e.nombre}</b><small>{e.rif || e.codigo || 'Sin RIF'}</small></span>
          <span className="dg-tipo"><Icono nombre={e.tipo==='personal'?'gente':e.tipo==='estandar'?'camion':'empresa'} tam={17}/>
            {e.respaldo ? 'Respaldo del sistema' : e.tipoEtiqueta || etiqueta('company_tipo',e.tipo)}
          </span>
          <span className="dg-abrir">Ver ficha<Icono nombre="volver" tam={15}/></span>
        </button>
      </li>)}
    </ul> : <Vacio icono="buscar" titulo="Sin coincidencias" texto="Prueba con otro nombre o quita los filtros."/>}
    <div className="dg-deuda">Deuda acumulada <b>{deuda===null?'Sin dato':f.moneda(deuda)}</b></div>
    <Modal titulo="Ficha de empresa" abierto={!!seleccion && !fichaSecundaria} alCerrar={()=>setSeleccionId(null)} ancho={680}>
      <div className="directorio-fom dir-movil">
        {aviso && <p className="emp-error" role="alert">{aviso}</p>}
        {confirmacion && <p className="emp-confirmacion" role="status">{confirmacion}</p>}
        {seleccion && <FichaEmpresa movil={movil} key={seleccion.id} empresa={seleccion} {...fichaProps}/>}
      </div>
    </Modal>
  </>
}

function EstadoEmpresa({empresa:e}) {
  const estado=e.estado==='archived'?'Archivada':e.respaldo?'Respaldo':e.servicioActivo===true?'Activo':e.servicioActivo===false?'Suspendido':'Sin dato'
  return <span className="dir-estado" data-estado={estado}>{estado}</span>
}

function IdentidadEmpresa({empresa:e}) {
  return <span className="dir-logo" aria-hidden="true">
    <LogoEmpresa empresaId={e.id} codigo={e.codigo} logoObjectId={e.logoObjectId} nombre={e.nombre}
      respaldo={<span>{f.iniciales(e.nombre)}</span>}/>
  </span>
}

const DESTINOS = [
  ['personal','gente','Gente'], ['flota','camion','Vehículos'], ['mapa','mapa','Centro de control'],
  ['mantenimiento','llave','Mantenimiento'], ['inspecciones','check','Inspecciones'], ['documentos','documento','Documentos'],
  ['alertas','alerta','Alertas'], ['seguridad','escudo','Eventos y SOS'], ['jornadas','reloj','Jornadas'], ['reportes','reporte','Reportes'],
]

function FichaEmpresa({movil, editar, empresa:e, ocupado, alternarServicio, eliminar, borrar, abrirPredefinidas, gestionar, entrando, subirLogo, vista, ver}) {
  const archivo = e.estado === 'archived'
  const abierta = archivo && vista==='operacion'?'datos':e.respaldo && vista==='gestion'?'datos':vista
  return <div className="dir-detalle">
    <div className="dir-portada">
      <IdentidadEmpresa empresa={e}/>
      <div><EstadoEmpresa empresa={e}/><h2>{e.nombre}</h2><p>{[e.tipoEtiqueta||etiqueta('company_tipo',e.tipo),e.rif].filter(Boolean).join(' · ')}</p></div>
    </div>
    {!archivo && <button type="button" className="pnl-btn primario emp-entrar" disabled={ocupado} onClick={()=>gestionar(e)}>
      {entrando?'Comprobando acceso…':'Entrar a empresa'}<Icono nombre="flecha" tam={17}/>
    </button>}
    <div className="dir-tabs" role="group" aria-label="Detalle de la empresa">
      {[['operacion','Operación'],['datos','Datos'],['gestion','Administrar']].filter(([k])=>(!archivo || k!=='operacion') && (k!=='gestion'||!e.respaldo)).map(([k,t])=>
        <button type="button" key={k} aria-pressed={k===abierta} onClick={()=>ver(k)}>{t}</button>)}
    </div>
    <div key={abierta} className="dir-contenido">
    {abierta==='operacion'&&<div className="dir-atajos" role="group" aria-label={'Abrir en '+e.nombre}>
      {DESTINOS.map(([ruta,icono,titulo])=><button key={ruta} type="button" disabled={ocupado} onClick={()=>gestionar(e,'/panel/'+ruta)}>
        <Icono nombre={icono} tam={movil?21:19}/><span>{titulo}</span><Icono nombre="volver" tam={15}/>
      </button>)}
    </div>}
    {abierta==='datos'&&<section className="emp-contacto"><h3>Información de la empresa</h3><dl>{[
      ['RIF',e.rif],['Contacto',e.contacto],['Correo',e.email],['Teléfono',e.telefono],
      ['Usuarios',e.usuarios??'Sin dato'],['Vehículos',e.vehiculos??'Sin dato'],['Saldo',Number.isFinite(e.deuda)?f.moneda(e.deuda):'No disponible'],
      ['Alta',e.creadoEn?f.fecha(e.creadoEn):'Sin dato'],
    ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??'Sin registrar'}{value===''&&'Sin registrar'}</dd></div>)}</dl>
      {!archivo&&!e.respaldo&&<button type="button" className="pnl-btn" disabled={ocupado} onClick={()=>editar(e)}>Editar datos</button>}
    </section>}
    {abierta==='gestion' && !e.respaldo && <section className="emp-gestion"><h3>Administración</h3>{!archivo && <><button type="button" className="pnl-btn" disabled={ocupado} onClick={()=>editar(e)}>Editar datos de la empresa</button><label className={`pnl-btn${ocupado ? ' deshabilitado' : ''}`}><Icono nombre="mas" tam={17} />Subir logo<input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={ocupado} onChange={(ev) => { const a = ev.target.files?.[0]; ev.target.value = ''; if (a) subirLogo(e, a) }} /></label>{e.tipo === 'estandar' && <button type="button" className="pnl-btn" disabled={ocupado} onClick={()=>abrirPredefinidas(e)}><Icono nombre="gente" tam={17} />Compañías asociadas</button>}<button type="button" className="pnl-btn" disabled={ocupado} onClick={()=>alternarServicio(e)}><Icono nombre={e.servicioActivo ? 'reloj' : 'check'} tam={17} />{e.servicioActivo ? 'Suspender servicio' : 'Reactivar servicio'}</button><button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={()=>eliminar(e)}>Archivar</button></>}
      {DIRECTORIO_REAL && e.codigo !== 'fom-operations' && <>
        <p>Archivar conserva el historial. Solo se pueden eliminar empresas vacías, incluidas las de prueba sin registros asociados.</p>
        <button type="button" className="pnl-btn sutil" style={{color:'var(--danger, #e45b58)'}} disabled={ocupado} onClick={()=>borrar(e)}>Eliminar definitivamente</button>
      </>}
      <Link className="pnl-btn sutil" to={`/panel/admin/ciclo-datos?empresa=${encodeURIComponent(e.id)}`}>Retirada y limpieza de datos</Link></section>}
    </div>
  </div>
}

function ModalNueva({ abierto, alCerrar, alGuardar, actor }) {
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('estandar')
  const [rif, setRif] = useState('')
  const [contacto, setContacto] = useState('')
  const [telefono, setTelefono] = useState('')
  const [email, setEmail] = useState('')
  const [prede, setPrede] = useState([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  // Tras crear la empresa: { empresa, responsable, clave, usuario | null, fallo } (la clave solo vive aquí, en pantalla).
  const [resultado, setResultado] = useState(null)
  const [correoNuevo, setCorreoNuevo] = useState('')
  const companias = useDatos(() => abierto ? repo.admin.empresas.listar({tipo:'predefinida'}) : Promise.resolve([]), [abierto])
  const limpiar = () => {
    setNombre(''); setRif(''); setContacto(''); setTelefono(''); setEmail('')
    setTipo('estandar'); setPrede([]); setError(''); setResultado(null); setCorreoNuevo('')
  }
  const cerrar = () => {
    if (guardando) return
    limpiar(); alCerrar()
  }

  // El responsable queda creado de una vez como usuario SUPERVISOR de la empresa nueva.
  const crearSupervisor = async (empresa, responsable, clave) => {
    const peticion = armarUsuarioResponsable({ responsable, empresaId: empresa.id, tipoEmpresa: empresa.tipo, conectado: DIRECTORIO_REAL, clave })
    const r = await repo.admin.usuarios.crear(peticion, actor)
    return { nombre: r?.nombre || peticion.nombre, email: peticion.email, clave: r?.clave ?? null, claveCreada: r?.claveCreada !== false }
  }

  const confirmar = async event => {
    event.preventDefault()
    if (guardando) return
    if (!nombre.trim()) { setError('Escribe el nombre de la empresa.'); return }
    const problema = problemaDelResponsable({ contacto, email, telefono })
    if (problema) { setError(problema); return }
    setGuardando(true); setError('')
    const responsable = { contacto: contacto.trim(), email: email.trim(), telefono: normalizarTelefono(telefono) }
    let empresa
    try {
      const r = await repo.admin.empresas.crear({ nombre:nombre.trim(), tipo, rif:rif.trim(), contacto:responsable.contacto, telefono:responsable.telefono, email:responsable.email, predefinidas:tipo === 'estandar' ? prede : [] }, actor)
      empresa = { id: r?.id ?? null, nombre: nombre.trim(), tipo }
    } catch(e) {
      setError(textoDeError(e, 'No se pudo crear la empresa. Inténtalo de nuevo.'))
      setGuardando(false)
      return
    }
    // Desde aquí la empresa YA existe: si algo falla con el usuario, se avisa y se puede reintentar solo el usuario.
    const clave = generarClaveTemporal(responsable.email)
    let usuario = null
    let fallo = ''
    if (!empresa.id) {
      fallo = 'El servidor no dijo cuál es la empresa nueva, así que no se pudo crear el usuario. Búscala en la lista y crea al supervisor desde Usuarios.'
    } else {
      try { usuario = await crearSupervisor(empresa, responsable, clave) } catch(e) { fallo = textoDeError(e, 'No se pudo crear el usuario supervisor.') }
    }
    try { await alGuardar() } catch { /* la lista se refresca sola en la próxima carga */ }
    setCorreoNuevo(responsable.email)
    setResultado({ empresa, responsable, clave, usuario, fallo })
    setGuardando(false)
  }

  const reintentarUsuario = async () => {
    if (guardando || !resultado?.empresa.id) return
    const problema = problemaDelResponsable({ contacto: resultado.responsable.contacto, email: correoNuevo })
    if (problema) { setResultado(r => ({ ...r, fallo: problema })); return }
    setGuardando(true)
    const responsable = { ...resultado.responsable, email: correoNuevo.trim() }
    try {
      const usuario = await crearSupervisor(resultado.empresa, responsable, resultado.clave)
      setResultado(r => ({ ...r, responsable, usuario, fallo: '' }))
    } catch(e) {
      setResultado(r => ({ ...r, fallo: textoDeError(e, 'No se pudo crear el usuario supervisor.') }))
    } finally { setGuardando(false) }
  }

  if (resultado) {
    const { empresa, usuario, fallo } = resultado
    return <Modal titulo="Empresa creada" abierto={abierto} alCerrar={cerrar} ancho={560}>
      <div className="emp-form" aria-busy={guardando}>
        <p className="emp-confirmacion" role="status"><Icono nombre="check" tam={18} />{empresa.nombre} ya está creada.</p>
        {usuario ? <>
          <p className="emp-ayuda">{usuario.nombre} ya es <b>supervisor</b> de la empresa{usuario.clave
            ? <> y puede entrar con el correo <b>{usuario.email}</b> y la clave temporal <code>{usuario.clave}</code>.</>
            : <> con el correo <b>{usuario.email}</b>. Ya pertenecía al sistema y conserva su contraseña actual.</>}</p>
          {usuario.clave && <p className="emp-ayuda">Entrégasela en persona: deberá cambiarla al entrar. No se volverá a mostrar.</p>}
          <div className="emp-form-acciones"><button type="button" className="pnl-btn primario" onClick={cerrar}>Entendido</button></div>
        </> : <>
          <p className="emp-error" role="alert">La empresa quedó creada, pero no se pudo crear el usuario supervisor de {resultado.responsable.contacto}. {fallo}</p>
          {empresa.id && <Campo etiqueta="Correo del responsable" ayuda="Si el correo estaba mal, corrígelo antes de reintentar.">
            <input type="email" autoComplete="email" className="pnl-input" value={correoNuevo} disabled={guardando} onChange={e=>setCorreoNuevo(e.target.value)} />
          </Campo>}
          <div className="emp-form-acciones">
            <button type="button" className="pnl-btn" disabled={guardando} onClick={cerrar}>Cerrar y hacerlo después</button>
            {empresa.id && <button type="button" className="pnl-btn primario" disabled={guardando} onClick={reintentarUsuario}><Icono nombre="sync" tam={17} />{guardando ? 'Creando…' : 'Reintentar crear el usuario'}</button>}
          </div>
        </>}
      </div>
    </Modal>
  }

  return <Modal titulo="Nueva empresa" abierto={abierto} alCerrar={cerrar} ancho={760}>
    <form className="emp-form" onSubmit={confirmar} aria-busy={guardando}>
      <p className="emp-ayuda">Registra la empresa y a su responsable. El responsable queda creado como supervisor de la empresa y entra con su correo.</p>
      {error && <p className="emp-error" role="alert">{error}</p>}
      <fieldset disabled={guardando}><legend>Datos de la empresa</legend><div className="emp-form-grid">
        <Campo etiqueta="Nombre de la empresa *"><input required autoComplete="organization" className="pnl-input" value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre o razón social" /></Campo>
        <Campo etiqueta="RIF"><input className="pnl-input" value={rif} onChange={e=>setRif(e.target.value)} placeholder="J-12345678-9" /></Campo>
      </div><Campo etiqueta="Tipo de empresa"><select className="pnl-input" value={tipo} onChange={e=>setTipo(e.target.value)}>{COMPANY_TIPO.map(t=><option key={t} value={t}>{etiqueta('company_tipo',t)}</option>)}</select></Campo>
      <p className="emp-tipo-ayuda"><Icono nombre={tipo === 'personal' ? 'gente' : 'empresa'} tam={21} />{tipo === 'estandar' ? 'Contratista: opera una flota de vehículos.' : tipo === 'predefinida' ? 'Compañía: supervisa las flotas de sus contratistas.' : 'Personal: una cuenta individual.'}</p></fieldset>
      <fieldset disabled={guardando}><legend>Responsable de la empresa</legend><div className="emp-form-grid">
        <Campo etiqueta="Nombre y apellido *"><input required autoComplete="name" className="pnl-input" value={contacto} onChange={e=>setContacto(e.target.value)} placeholder="Nombre y apellido" /></Campo>
        <Campo etiqueta="Correo *" ayuda="Con este correo entrará a FOM."><input required type="email" autoComplete="email" className="pnl-input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="responsable@empresa.com" /></Campo>
        <Campo etiqueta="Teléfono" ayuda="Opcional. Con + y código del país."><input type="tel" autoComplete="tel" className="pnl-input" value={telefono} onChange={e=>setTelefono(e.target.value)} placeholder="+58 …" /></Campo>
      </div><p className="emp-tipo-ayuda"><Icono nombre="gente" tam={21} />Se crea como usuario supervisor de la empresa, con una clave temporal que verás una sola vez al terminar.</p></fieldset>
      {tipo === 'estandar' && <section><h3>Compañías asociadas</h3><p className="emp-ayuda">Opcional: compañías para las que trabaja esta contratista.</p><SelectorCompanias fuente={companias} seleccion={prede} alCambiar={setPrede} disabled={guardando} /></section>}
      <div className="emp-form-acciones"><button type="button" className="pnl-btn" disabled={guardando} onClick={cerrar}>Cancelar</button><button type="submit" className="pnl-btn primario" disabled={guardando}><Icono nombre="check" tam={17} />{guardando ? 'Creando…' : 'Crear empresa'}</button></div>
    </form>
  </Modal>
}

function SelectorCompanias({fuente, seleccion, alCambiar, disabled}) {
  if (fuente.estado === 'cargando') return <Cargando filas={2} />
  if (fuente.estado === 'error') return <ErrorCarga error={fuente.error && { message: textoDeError(fuente.error) }} texto="No se pudieron cargar las compañías." onReintentar={fuente.recargar} />
  return <div className="emp-companias">{fuente.datos?.length ? fuente.datos.map(c=><label key={c.id}><input type="checkbox" checked={seleccion.includes(c.id)} disabled={disabled} onChange={()=>alCambiar(p=>p.includes(c.id) ? p.filter(id=>id!==c.id) : [...p,c.id])} /><span><strong>{c.nombre}</strong><small>{c.rif || 'Compañía'}</small></span></label>) : <p className="emp-ayuda">No hay compañías registradas para asociar.</p>}</div>
}

function ModalPredefinidas({ empresa, alCerrar, alGuardar, actor }) {
  const [prede, setPrede] = useState([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const companias = useDatos(() => empresa ? repo.admin.empresas.listar({tipo:'predefinida'}) : Promise.resolve([]), [empresa?.id])
  useEffect(()=>{ setPrede(empresa?.predefinidas ?? []); setError('') },[empresa])
  if (!empresa) return null
  const cerrar = () => { if (!guardando) alCerrar() }
  const confirmar = async e => {
    e.preventDefault()
    if (guardando || companias.estado !== 'ok') return
    setGuardando(true); setError('')
    try {
      await repo.admin.empresas.asignarPredefinidas(empresa.id, prede, actor)
      await alGuardar(); alCerrar()
    } catch(e) { setError(textoDeError(e, 'No se pudieron guardar las compañías. Inténtalo de nuevo.')) }
    finally { setGuardando(false) }
  }
  return <Modal titulo="Compañías asociadas" abierto alCerrar={cerrar} ancho={620}><form className="emp-form" onSubmit={confirmar} aria-busy={guardando}>
    <div className="emp-asociacion-contexto"><Icono nombre="empresa" tam={28} /><div><h3>{empresa.nombre}</h3><p className="emp-ayuda">Selecciona las compañías para las que trabaja esta contratista.</p></div></div>
    {error && <p className="emp-error" role="alert">{error}</p>}
    <SelectorCompanias fuente={companias} seleccion={prede} alCambiar={setPrede} disabled={guardando} />
    <div className="emp-form-acciones"><button type="button" className="pnl-btn" disabled={guardando} onClick={cerrar}>Cancelar</button><button type="submit" className="pnl-btn primario" disabled={guardando || companias.estado !== 'ok'}><Icono nombre="check" tam={17} />{guardando ? 'Guardando…' : 'Guardar asociaciones'}</button></div>
  </form></Modal>
}

const camposEmpresa = [
  ['nombre','Nombre de la empresa','text'], ['rif','RIF','text'],
  ['contacto','Persona de contacto','text'], ['telefono','Teléfono','tel'], ['email','Correo','email'],
]

function EditarEmpresa({empresa,actor,alCerrar,alGuardar}) {
  const [valores,cambiar] = useState(()=>Object.fromEntries(camposEmpresa.map(([k])=>[k,empresa[k] || ''])))
  const [guardando,ocupar] = useState(false)
  const [error,avisar] = useState('')
  const cambios = Object.fromEntries(Object.entries(valores).map(([k,v])=>[k,v.trim()])
    .filter(([k,v])=>v!==(empresa[k] || '').trim()))
  async function guardar(ev) {
    ev.preventDefault()
    if (guardando || !valores.nombre.trim() || !Object.keys(cambios).length) return
    ocupar(true)
    avisar('')
    try {
      await repo.admin.empresas.editarDatos(empresa.id,cambios,actor)
      alGuardar()
    } catch (e) {
      avisar(textoDeError(e,'No se pudieron actualizar los datos.'))
      ocupar(false)
    }
  }
  return <Modal titulo="Editar datos de la empresa" abierto alCerrar={()=>{if(!guardando)alCerrar()}} ancho={600}>
    <form className="emp-form" onSubmit={guardar} aria-busy={guardando}>
      <p className="emp-ayuda">Estos cambios solo afectan la ficha de {empresa.nombre}. El acceso del responsable se gestiona en Usuarios generales.</p>
      {camposEmpresa.map(([k,tipo,t])=><Campo key={k} etiqueta={tipo}><input type={t} required={k==='nombre'} className="pnl-input"
        disabled={guardando} value={valores[k]} onChange={e=>cambiar({...valores,[k]:e.target.value})}/></Campo>)}
      {error&&<p className="emp-error" role="alert">{error}</p>}
      <div className="emp-form-acciones"><button className="pnl-btn" type="button" disabled={guardando} onClick={alCerrar}>Cancelar</button>
      <button type="submit" className="pnl-btn primario" disabled={guardando||!valores.nombre.trim()||!Object.keys(cambios).length}>{guardando?'Guardando…':'Guardar cambios'}</button></div>
    </form>
  </Modal>
}
