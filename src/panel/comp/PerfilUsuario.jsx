import { useState } from 'react'
import { Link } from 'react-router-dom'
import repo from '../datos/repo'
import { Campo, Modal, Tag, Tarjeta, Vacio } from './ui'
import ManejoConductor from './ManejoConductor'
import { eventosManejo } from '../datos/manejo'
import * as f from '../datos/formato'
import { masNuevoPrimero } from '../datos/orden'
import { color, estadoDocumento, etiqueta } from '../datos/catalogos'
import { Icono } from '../Iconos'
import { colorRol, etiquetaRolSesion, rolCanonico } from '../roles'
import { useSesion } from '../useSesion'
import { actualizarNombreSesion } from '../auth'
import EventosManejoPerfil from './ManejoBrusco'
import { enlaceEventoEnMapa } from '../datos/eventosManejo'
import { cambiosDatosUsuario, indiceDePersona, nombreDocumentoUsuario } from '../datos/perfilUsuario'
import FotoUnidad from './FotoUnidad'
import { BuscarOpcion, GrupoOpciones, OpcionAsignacion, modeloUnidad } from './SelectorAsignacion'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import { coincideUnidad } from '../datos/flotaPanel'
import CredencialesPersona from './CredencialesPersona'
import Avatar from './Avatar'
import FotosIdentidad from './FotosIdentidad'
import CambiarFoto from './CambiarFoto'
import { etiquetas as etiquetasFoto, ids as idsFoto } from '../datos/cloudinary'
import '../modulos/usuarios-perfil.css'
import '../modulos/perfil-ficha.css'

export const PESTANAS = [
  { v: 'datos', t: 'Datos' },
  { v: 'conduccion', t: 'Conducción' },
  { v: 'inspecciones', t: 'Inspecciones' },
  { v: 'documentos', t: 'Documentos' },
]

function PestanasPerfil({ valor, alCambiar, opciones = PESTANAS }) {
  return <div className="pnl-tabs usr-tabs" role="tablist" aria-label="Información del usuario" onKeyDown={e => {
    const actual = opciones.findIndex(t => t.v === valor)
    const siguiente = e.key === 'ArrowRight' ? (actual + 1) % opciones.length
      : e.key === 'ArrowLeft' ? (actual + opciones.length - 1) % opciones.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? opciones.length - 1 : null
    if (siguiente === null) return
    e.preventDefault()
    alCambiar(opciones[siguiente].v)
    e.currentTarget.querySelectorAll('[role="tab"]')[siguiente]?.focus()
  }}>
    {opciones.map(t => <button key={t.v} type="button" role="tab" id={`usr-tab-${t.v}`}
      aria-selected={valor === t.v} aria-controls={`usr-panel-${t.v}`} tabIndex={valor === t.v ? 0 : -1}
      className={`pnl-tab${valor === t.v ? ' activo' : ''}`} onClick={() => alCambiar(t.v)}>{t.t}</button>)}
  </div>
}

function Identidad({ persona: p, acciones, regreso, pie }) {
  const telefono = p.telefono?.replace(/[^+0-9]/g, '')
  const correo = p.email?.trim()
  return <section className="persona-portada pnl-card">
    <header>
      {regreso}
      {acciones}
    </header>
    <div className="persona-titular">
      <Avatar userId={p.userId ?? p.id} iniciales={f.iniciales(p.nombre)} nombre={p.nombre} clase="persona-avatar" tam={160} />
      <div>
        <h1>{p.nombre}</h1>
        <Tag color={colorRol(p.rol)}>{etiquetaRolSesion(p.rol)}</Tag>
      </div>
    </div>
    <div className="persona-contactos">
      <a href={correo ? 'mailto:' + correo : undefined}><Icono nombre="mensaje" tam={17}/>{correo || 'Sin correo registrado'}</a>
      <a href={telefono ? 'tel:' + telefono : undefined}><Icono nombre="llamar" tam={17}/>{p.telefono || 'Sin teléfono registrado'}</a>
    </div>
    {pie}
  </section>
}

/** Fecha con su cuenta regresiva y el color del semáforo de documentos. */
function Vence({ iso }) {
  if (!iso) return <>Sin registro</>
  const estado = estadoDocumento(iso)
  return (
    <>
      {`${f.fecha(iso)} `}
      <Tag color={color('documento_estado', estado)} plano>{f.vencimiento(iso)}</Tag>
    </>
  )
}

function FichaDatos({ persona: p, mostrarContacto = false, alVerDocumentos }) {
  const licencia = [p.licenciaNumero, p.licenciaCategoria && `Grado ${p.licenciaCategoria}`].filter(Boolean).join(' · ')
  const conduce = p.conduce || p.unidad || rolCanonico(p.rol) === 'conductor' || licencia || p.licenciaVence || p.cartaMedicaVence
  return <section className="persona-datos pnl-card">
    <header>
      <h2>Información personal</h2>
      <Tag color={p.perfilCompleto ? 'verde' : 'ambar'}>{p.perfilCompleto ? 'Perfil completo' : 'Datos pendientes'}</Tag>
    </header>
    {!p.perfilCompleto && <p>Completa los datos que faltan en el perfil.</p>}
    <dl>
      <div><dt>Cédula</dt><dd>{p.cedula || 'Sin registro'}</dd></div>
      <div><dt>Fecha de nacimiento</dt><dd>{p.fechaNacimiento ? f.fecha(p.fechaNacimiento) : 'Sin registro'}</dd></div>
      {mostrarContacto && <>
        <div><dt>Correo</dt><dd>{p.email || 'Sin registro'}</dd></div>
        <div><dt>Teléfono</dt><dd>{p.telefono || 'Sin registro'}</dd></div>
      </>}
      <div><dt>Dirección</dt><dd>{p.direccion || 'Sin registro'}</dd></div>
      <div><dt>Alta en FOM</dt><dd>{p.creadoEn ? f.fecha(p.creadoEn) : 'Sin registro'}</dd></div>
    </dl>
    {conduce && <div className="persona-vigencias">
      <header><h2>Documentos de conducción</h2>
        <button type="button" onClick={alVerDocumentos}>Ver documentos <Icono nombre="volver" tam={15}/></button>
      </header>
      <dl>
        <div><dt>Licencia{licencia && <small>{licencia}</small>}</dt><dd><Vence iso={p.licenciaVence}/></dd></div>
        <div><dt>Certificado médico</dt><dd><Vence iso={p.cartaMedicaVence}/></dd></div>
      </dl>
    </div>}
  </section>
}

function UnidadAsignada({ persona: p, unidadActual, puedeEditar, unidades, cargandoFlota, errorFlota, reintentar, guardado, alAsignar, alQuitar }) {
  const [buscando, setBuscando] = useState(false)
  const [consulta, buscar] = useState('')
  const [seleccion, elegir] = useState(null)
  const [quitando, quitar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const actual = unidadActual || p.unidad
  const elegida = unidades.find(v => v.id === seleccion)
  const visibles = unidades.filter(v => coincideUnidad(v, consulta))
  const libres = visibles.filter(v => !v.conductorPrincipalId)
  const asignadas = visibles.filter(v => v.conductorPrincipalId)
  const explorando = !actual || buscando
  function cancelar() {
    elegir(null)
    quitar(false)
    setError('')
  }
  async function guardar() {
    if (ocupado || (!quitando && (!elegida || errorFlota))) return
    setOcupado(true)
    setError('')
    try {
      if (quitando) await alQuitar()
      else await alAsignar(elegida.id)
      cancelar()
      buscar('')
      setBuscando(false)
    } catch (e) { setError(e.message || 'No se pudo guardar la asignación.') }
    finally { setOcupado(false) }
  }
  return (
    <Tarjeta titulo={puedeEditar && !actual ? 'Asignar vehículo' : 'Unidad asignada'}
      accion={guardado ? <Tag color="verde">Guardado</Tag> : null}>
      <div className="usr-unidad">
        {actual && !buscando && <>
          <FotoUnidad unidad={actual} variante="cabecera"/>
          <Link to={`/panel/flota/${encodeURIComponent(actual.id)}`} className="asig-actual">
            <span className="asig-identidad"><b>{etiquetaUnidad(actual)}</b><small>{modeloUnidad(actual) || 'Ver vehículo'}</small></span>
            <Icono nombre="volver" tam={17}/>
          </Link>
        </>}
        {!actual && !puedeEditar && <div className="asig-vacio"><Icono nombre="camion" tam={21}/>Sin vehículo asignado</div>}
        {puedeEditar && (quitando || (elegida && !errorFlota)) ? (
          <div className="asig-confirmar">
            {!quitando && <div className="asig-elegida"><OpcionAsignacion tipo="unidad" item={elegida}/></div>}
            <p>{quitando ? <>¿Quitar la asignación de <b>{etiquetaUnidad(actual)}</b> a {p.nombre}?</>
              : elegida.conductorPrincipalId ? <>Se reemplazará a <b>{elegida.conductorNombre || 'la persona asignada'}</b> por <b>{p.nombre}</b> como conductor principal.</>
              : <>Se asignará este vehículo a <b>{p.nombre}</b>.</>}</p>
            <div className="pnl-chips">
              <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={cancelar}>Cancelar</button>
              <button type="button" className="pnl-btn primario" disabled={ocupado} onClick={guardar}>
                {ocupado ? 'Guardando…' : quitando ? 'Quitar' : elegida.conductorPrincipalId ? 'Reasignar' : 'Asignar'}
              </button>
            </div>
          </div>
        ) : puedeEditar && (explorando ? <>
          {actual && <button type="button" className="asig-atras" onClick={() => { setBuscando(false); buscar(''); cancelar() }}>
            <Icono nombre="volver" tam={16}/>{etiquetaUnidad(actual)}
          </button>}
          {errorFlota ? <div className="asig-vacio" role="alert">No se pudo verificar la disponibilidad.
            <button type="button" className="pnl-btn" onClick={reintentar}>Reintentar</button>
          </div> : cargandoFlota ? <p role="status">Cargando vehículos…</p> :
            !unidades.length ? <p className="asig-vacio">{actual ? 'No hay otras unidades en la flota.' : 'No hay vehículos en la flota.'}</p> : <>
              <BuscarOpcion tipo="unidad" consulta={consulta} buscar={buscar}/>
              <div className="asig-lista" key={consulta} aria-label="Vehículos de la empresa" role="region">
                <GrupoOpciones tipo="unidad" titulo="Disponibles" items={libres} elegir={elegir}/>
                <GrupoOpciones tipo="unidad" titulo="Con conductor" items={asignadas} elegir={elegir} ocupadas/>
                {!visibles.length && <div className="asig-vacio" role="status">Sin coincidencias.
                  <button type="button" className="pnl-link" onClick={() => buscar('')}>Ver toda la flota</button>
                </div>}
              </div>
            </>}
        </> : <>
          <button type="button" className="pnl-btn" onClick={() => setBuscando(true)}><Icono nombre="camion" tam={17}/>Cambiar vehículo</button>
          <button type="button" className="pnl-btn sutil" onClick={() => quitar(true)}>Quitar asignación</button>
        </>)}
        {error && <p className="pnl-campo-error" role="alert">{error}</p>}
      </div>
    </Tarjeta>
  )
}

/**
 * Pestaña Conducción: la lista de frenadas, aceleraciones y excesos de más de 120 km/h (sin
 * mapa: cada evento lleva al Centro de control con el mapa en él). Mi perfil (el conductor en
 * sesión) los lee por `me/`; la ficha que mira el supervisor, por la persona.
 */
function Conduccion({ persona: p }) {
  const sesion = useSesion()
  const id = p.userId ?? p.id
  const propio = Boolean(id) && sesion?.perfil?.id === id && rolCanonico(sesion?.perfil?.rol) === 'conductor'
  return <EventosManejoPerfil key={`${id}:${propio}`} userId={id} propio={propio} />
}

function Inspecciones({ inspecciones, error }) {
  if (inspecciones.length === 0) {
    return (
      <Tarjeta titulo="Inspecciones">
        <Vacio
          icono="check"
          titulo={error ? 'Inspecciones no disponibles' : 'Sin inspecciones'}
          texto={error || 'Esta persona todavía no ha firmado ninguna inspección preoperacional.'}
        />
      </Tarjeta>
    )
  }

  return (
    <Tarjeta titulo="Inspecciones preoperacionales" sinCuerpo>
      {error && <p className="usr-nota" role="status">{error}</p>}
      <div className="pnl-tabla-wrap">
        <table className="pnl-tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Resultado</th>
              <th className="num">Observaciones</th>
              <th className="num">Fallas críticas</th>
            </tr>
          </thead>
          <tbody>
            {masNuevoPrimero(inspecciones, ['creadaEn', 'fecha']).map((i) => (
              <tr key={i.id}>
                <td>{f.fecha(i.fecha)}</td>
                <td>
                  <Tag color={color('inspeccion_resultado', i.resultado)}>
                    {etiqueta('inspeccion_resultado', i.resultado)}
                  </Tag>
                </td>
                <td className="num">{i.observaciones == null ? 'Sin dato' : f.numero(i.observaciones)}</td>
                <td className="num">
                  {i.fallasCriticas > 0 ? (
                    <Tag color="rojo">{f.numero(i.fallasCriticas)}</Tag>
                  ) : (
                    i.fallasCriticas == null ? 'Sin dato' : f.numero(i.fallasCriticas)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}

function Documentos({ persona, alActualizar, ...props }) {
  return <div className="pnl-grid">
    {persona && <CredencialesPersona persona={persona} alActualizar={alActualizar} />}
    {persona && (persona.userId ?? persona.id) && <Tarjeta titulo="Fotos de sus documentos">
      <FotosIdentidad userId={persona.userId ?? persona.id} conduce={Boolean(persona.conduce || persona.unidad)} />
    </Tarjeta>}
    <TablaDocumentos {...props} />
  </div>
}

function TablaDocumentos({ documentos, error, alVer }) {
  if (documentos.length === 0) {
    return (
      <Tarjeta titulo="Documentos">
        <Vacio
          icono="documento"
          titulo={error ? 'Documentos no disponibles' : 'Sin documentos cargados'}
          texto={error || 'Cuando suba su licencia, su cédula o su certificado médico, van a aparecer aquí.'}
        />
      </Tarjeta>
    )
  }

  return (
    <Tarjeta titulo="Documentos de la persona" sinCuerpo>
      {error && <p className="usr-nota" role="status">{error}</p>}
      <div className="pnl-tabla-wrap">
        <table className="pnl-tabla">
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Vence</th>
              <th>Estado</th>
              {alVer && <th>Acción</th>}
            </tr>
          </thead>
          <tbody>
            {documentos.map((d) => (
              <tr key={d.id}>
                <td>{nombreDocumentoUsuario(d.tipo)}{d.numero && <small className="usr-doc-numero">{d.numero}</small>}</td>
                <td>{d.venceEn ? `${f.fecha(d.venceEn)} (${f.vencimiento(d.venceEn)})` : 'Sin fecha registrada'}</td>
                <td>
                  <Tag color={d.venceEn ? color('documento_estado', d.estado) : 'gris'}>
                    {d.venceEn ? etiqueta('documento_estado', d.estado) : 'Sin vencimiento registrado'}
                  </Tag>
                </td>
                {alVer && <td><button type="button" className="pnl-btn sutil" onClick={() => alVer(d)} aria-label={`Ver información de ${nombreDocumentoUsuario(d.tipo)}`}>Ver información</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}

// ---------------- Completar el perfil ----------------
// Los cuatro datos que la app pide para dar el perfil por completo: cédula,
// teléfono, dirección y fecha de nacimiento. El servidor exige formatos
// (`v-12345678`, `+58414…`); el repositorio los normaliza antes de enviar.
function ModalPerfil({ persona: p, alCerrar, alHecho }) {
  const [d, setD] = useState({ nombre: p.nombre ?? '', cedula: p.cedula ?? '', telefono: p.telefono ?? '', direccion: p.direccion ?? '', nacimiento: p.fechaNacimiento ?? '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  async function confirmar() {
    if (guardando) return
    setGuardando(true)
    setError('')
    try {
      const cambios = cambiosDatosUsuario(d, p)
      if (Object.keys(cambios).length) {
        await repo.personal.actualizarPerfil(p.userId ?? p.id, cambios)
        const correo = p.correo ?? p.email
        if (cambios.nombre && correo) actualizarNombreSesion(correo, cambios.nombre)
      }
      alHecho()
    } catch (e) {
      setError(e?.message || 'No se pudo guardar el perfil.')
    } finally {
      setGuardando(false)
    }
  }
  return (
    <Modal titulo="Editar datos" abierto alCerrar={() => { if (!guardando) alCerrar() }} ancho={520}>
      <div className="usr-editar">
      {/* La foto de perfil se guarda en la misma dirección que usa «Configuración» (fom/avatar/<userId>). */}
      <div className="usr-editar-identidad">
        <Avatar userId={p.userId ?? p.id} iniciales={f.iniciales(p.nombre)} nombre={p.nombre} clase="pnl-avatar-l" tam={128} />
        <div>
          <b>{p.nombre}</b>
          <p>{etiquetaRolSesion(p.rol)}</p>
          {(p.userId ?? p.id) && (
            <CambiarFoto flotante={false} publicId={idsFoto.avatar(p.userId ?? p.id)} etiqueta={etiquetasFoto.avatar(p.userId ?? p.id)}
              titulo={`Foto de perfil de ${p.nombre}`} textos={{ subir: 'Subir o cambiar foto' }} />
          )}
        </div>
      </div>
      <p className="usr-editar-ayuda">Completa los datos del perfil.</p>
        <Campo etiqueta="Nombre completo">
          <input className="pnl-input" autoComplete="name" value={d.nombre} maxLength={120} disabled={guardando} onChange={set('nombre')} />
        </Campo>
        <Campo etiqueta="Cédula" ayuda="V12345678 o E-1234567">
          <input className="pnl-input" value={d.cedula} onChange={set('cedula')} placeholder="V12345678" />
        </Campo>
        <Campo etiqueta="Teléfono" ayuda="0414-1234567 o +584141234567">
          <input className="pnl-input" value={d.telefono} onChange={set('telefono')} placeholder="0414-1234567" />
        </Campo>
      <Campo etiqueta="Dirección">
        <input className="pnl-input" value={d.direccion} onChange={set('direccion')} />
      </Campo>
      <Campo etiqueta="Fecha de nacimiento" error={error}>
        <input type="date" className="pnl-input" value={d.nacimiento} onChange={set('nacimiento')} />
      </Campo>
      {(p.userId ?? p.id) && <div className="usr-editar-fotos">
        <b>Fotos de sus documentos</b>
        <p className="usr-editar-ayuda">Se guardan al subirlas, sin esperar a «Guardar datos».</p>
        <FotosIdentidad userId={p.userId ?? p.id} conduce={Boolean(p.conduce || p.unidad || p.rol === 'conductor')} />
      </div>}
      <div className="usr-editar-acciones">
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={guardando}>Cancelar</button>
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar datos'}
        </button>
      </div>
      </div>
    </Modal>
  )
}

export { PestanasPerfil, Identidad, FichaDatos, UnidadAsignada, Conduccion, Inspecciones, Documentos, ModalPerfil }

/**
 * Cabecera de cifras de una persona. La tarjeta «Manejo» solo sale si la persona conduce; `propio` lee
 * el score de la sesión (Mi perfil) y si no, el del ranking de la empresa (ficha que mira el supervisor).
 */
export function MetricasPerfil({ persona: p, propio = false, alVerInspecciones }) {
  const indice = indiceDePersona({ indice: p?.indiceSeguro })
  const eventos = p?.eventos ?? []
  const inspecciones = p?.inspecciones ?? []
  const odts = p?.odts ?? []
  const score = p?.manejo
  const conduce = Boolean(p?.conduce || p?.unidad || p?.rol === 'conductor')
  const delPeriodo = eventosManejo(score)
  const totalEventos = delPeriodo !== null ? delPeriodo
    : p?.eventosDisponibles === false ? null : eventos.length
  // Lo que la ficha ya leyó (7 días) abre la tarjeta sin otra consulta. En la semilla solo existe el índice de la unidad.
  const inicial = score ?? (indice !== null ? { indice } : null)
  // «Ver eventos →» lleva al mapa con su unidad elegida (sus eventos en el mapa); sin unidad, a la lista.
  const enlaceEventos = p?.unidad?.id ? enlaceEventoEnMapa({ vehiculoId: p.unidad.id, conductorId: propio ? null : p.userId ?? p.id }) : '?vista=conduccion'
  return (
  <>
  <section className="persona-actividad pnl-card" aria-label="Actividad">
    <h2>Actividad</h2>
    {[
      { nombre: 'Eventos de manejo', icono: 'alerta', nota: `Últimos ${score?.dias ?? 7} días`, valor: totalEventos, ruta: conduce ? enlaceEventos : null },
      { nombre: 'Inspecciones firmadas', icono: 'inspeccion', valor: p.inspeccionesDisponibles === false ? null : inspecciones.length, ver: alVerInspecciones },
      { nombre: 'Órdenes reportadas', icono: 'llave', valor: p.odtsDisponibles === false ? null : odts.length },
    ].map(({ nombre, icono, nota, valor, ruta, ver }) => {
      const contenido = <>
        <Icono nombre={icono} tam={18}/>
        <span>{nombre}{nota && <small>{nota}</small>}</span>
        <b>{valor == null ? 'Sin dato' : f.numero(valor)}</b>
        {(ruta || ver) && <Icono nombre="volver" tam={15}/>}
      </>
      if (ruta) return <Link key={nombre} to={ruta}>{contenido}</Link>
      if (ver) return <button key={nombre} type="button" onClick={ver}>{contenido}</button>
      return <div key={nombre}>{contenido}</div>
    })}
  </section>
  {conduce && <ManejoConductor
    userId={p.userId ?? p.id}
    propio={propio}
    inicial={inicial}
    diasInicial={7}
    cargandoInicial={Boolean(p.manejoCargando)}
    empresa={p.empresaNombre || p.empresa}
    logoEmpresa={p.logoEmpresa}
    error={p.manejoError}
    enlaceEventos={enlaceEventos}
    nota={p.indiceFuente !== 'conductor' && !p.manejo
      ? `Índice de la unidad asignada${p.unidad ? ` · ${p.unidad.alias} · ${p.unidad.placa}` : ''}`
      : undefined}
  />}
  </>
  )
}
