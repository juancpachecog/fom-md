import SelectorAsignacion from '../comp/SelectorAsignacion'
import { useVistaTelefono } from '../comp/movil-navegacion'
import { DetalleAdaptable } from '../comp/DetalleAdaptable'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { Cabecera, Campo, Cargando, Chips, ErrorCarga, Modal, Pestanas, Tag, Tarjeta, Vacio } from '../comp/ui'
import * as f from '../datos/formato'
import { masNuevoPrimero } from '../datos/orden'
import { esAdminFom } from '../roles'
import { Icono } from '../Iconos'
import { coincideConPlaca, conflictoDeDependencias, dependenciasDeTransferencia } from '../datos/transferenciasVehiculos'
import RevisionTransferenciaVehiculo from './RevisionTransferenciaVehiculo'
import './transferencias.css'

// ============================================================
// TRANSFERENCIAS ENTRE ENTES (doble control)
// ------------------------------------------------------------
// Mover una persona o un vehículo de una empresa a otra no es editar un
// campo: el empresa de origen la libera y el de destino la acepta, y hasta
// que no pasan las dos cosas no se completa. Cualquiera de los dos puede
// rechazarla y quien la abrió puede cancelarla. Cada decisión viaja con la
// versión que se vio, para que dos personas no se pisen.
// ============================================================

const ESTADO = { pending: ['En curso', 'ambar'], completed: ['Completada', 'verde'], rejected: ['Rechazada', 'rojo'], cancelled: ['Cancelada', 'gris'] }
const ROLES_DESTINO = [['conductor', 'Conductor'], ['usuario', 'Usuario']]
const PIE = { display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }

function paso(t) {
  if (t.estado !== 'pending') return null
  if (!t.liberadaEn) return { clave: 'origin-release', texto: 'Liberar en origen' }
  if (!t.aceptadaEn) return { clave: 'destination-acceptance', texto: 'Aceptar en destino' }
  return null
}

/**
 * El servidor responde 403 («Transfer not authorized») cuando la base niega la operación a quien la
 * pide. La regla vieja del administrador FOM (fom-core #632) ya está publicada desde el 14 oct 2026,
 * así que un 403 hoy es un permiso que falta de verdad. Las políticas de la base dejan pasar al
 * administrador FOM y al administrador o supervisor activo de la empresa de origen o de destino.
 */
const explicar = (mensaje) =>
  /permiso/i.test(String(mensaje ?? ''))
    ? 'El servidor negó el permiso para esta operación. Solo la puede hacer el administrador FOM o un administrador o supervisor activo de la empresa de origen o de la de destino. Revisa el rol y la empresa de tu cuenta.'
    : mensaje

function rotuloVehiculo(t, placa) {
  if (!placa) return t.codigoDestino ? `Código en destino ${t.codigoDestino}` : ''
  return coincideConPlaca(t.codigoDestino, placa) || !t.codigoDestino
    ? placa
    : `${placa} · código en destino ${t.codigoDestino}`
}

export default function Transferencias() {
  const sesion = useSesion()
  const actor = sesion?.perfil
  const [parametros, setParametros] = useSearchParams()
  const pestana = parametros.get('tipo') === 'vehiculo' ? 'vehiculo' : 'identidad'
  const [estado, setEstado] = useState('pending')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [creando, setCreando] = useState(false)
  const telefono = useVistaTelefono()
  const seleccionId = parametros.get('solicitud')
  const [cerrando, setCerrando] = useState(null) // { t, paso }
  const [entrega, setEntrega] = useState(null)

  const consultaActual = `${pestana}:${estado}`
  const lista = useDatos(async () => {
    const repositorio = pestana === 'identidad' ? repo.transferencias.identidad : repo.transferencias.vehiculo
    return { consulta: consultaActual, items: await repositorio.listar({ estado }) }
  }, [consultaActual])
  const items = lista.datos?.consulta === consultaActual ? lista.datos.items : null
  const estadoLista = lista.estado === 'ok' && !items ? 'cargando' : lista.estado
  const empresas = useDatos(() => repo.admin.empresas.listar({}), [])
  const nombreEmpresa = (id) => empresas.datos?.find((e) => e.id === id)?.nombre ?? id?.slice(0, 8) ?? '—'

  function setPestana(tipo) {
    setAviso('')
    setParametros(tipo === 'vehiculo' ? { tipo } : {}, { replace: true })
  }

  function filtrarEstado(nuevoEstado) {
    setEstado(nuevoEstado)
    setSeleccionId(null)
  }

  function setSeleccionId(id) {
    setParametros(previos => {
      const siguientes = new URLSearchParams(previos)
      if (id) siguientes.set('solicitud', id)
      else siguientes.delete('solicitud')
      return siguientes
    }, { replace: true })
  }

  async function actuar(fn, exito) {
    setOcupado(true)
    setAviso('')
    try {
      await fn()
      setAviso(exito)
      lista.recargar()
      return true
    } catch (e) {
      if (pestana === 'vehiculo' && conflictoDeDependencias(e)) {
        setAviso('La transferencia sigue pendiente. Resuelve las dependencias activas en la empresa de origen y vuelve a intentar.')
        dependencias.recargar()
      } else setAviso(explicar(e?.message) || 'No se pudo completar la acción.')
      return false
    } finally {
      setOcupado(false)
    }
  }
  // La más nueva arriba (y elegida por defecto).
  const filas = masNuevoPrimero(items, 'creadaEn')
  const seleccion = filas.find(t => t.id === seleccionId) ?? (telefono ? null : filas[0])
  const placas = useDatos(() => pestana === 'vehiculo' && items?.length
    ? repo.transferencias.vehiculo.placas(items)
    : {}, [pestana, items])
  const revisarDependencias = pestana === 'vehiculo' && seleccion?.vehiculoId && seleccion.estado === 'pending'
  const dependencias = useDatos(async () => {
    if (!revisarDependencias) return null
    return { id: seleccion.id, items: dependenciasDeTransferencia(await repo.transferencias.vehiculo.dependencias(seleccion)) }
  }, [revisarDependencias, seleccion?.id, seleccion?.version])
  const bloqueos = revisarDependencias && !dependencias.error && dependencias.datos?.id === seleccion.id ? dependencias.datos.items : []
  const rotuloSeleccion = seleccion ? rotuloVehiculo(seleccion, placas.datos?.[seleccion.id]) : ''
  const modulo = () => (pestana === 'identidad' ? repo.transferencias.identidad : repo.transferencias.vehiculo)
  const siguiente = seleccion && paso(seleccion)
  const revisarEntrega = siguiente?.clave === 'destination-acceptance' && seleccion?.vehiculoId

  function avanzar() {
    if (ocupado || !siguiente) return
    if (revisarEntrega) {
      setAviso('')
      setEntrega(seleccion)
    } else {
      actuar(() => modulo().decidir(seleccion, siguiente.clave), 'Paso registrado.')
    }
  }

  return (
    <>
      <Cabecera titulo="Transferencias" bajada="Personas y vehículos que cambian de empresa, con liberación en origen y aceptación en destino.">
        <button type="button" className="pnl-btn primario" onClick={() => setCreando(true)}>
          <Icono nombre="mas" tam={16} />
          {pestana === 'identidad' ? 'Transferir persona' : 'Transferir vehículo'}
        </button>
      </Cabecera>

      <div className="pnl-cuerpo tr-bandeja">
        {aviso && <p className="pnl-campo-error" role="status">{aviso}</p>}
        <div className="pnl-card tr-barra">
          <Pestanas opciones={[{ v: 'identidad', t: 'Personas' }, { v: 'vehiculo', t: 'Vehículos' }]} valor={pestana} alCambiar={setPestana} />
          <div className="tr-filtros">
            <Chips
              opciones={[{ v: 'pending', t: 'En curso' }, { v: 'completed', t: 'Completadas' }, { v: 'rejected', t: 'Rechazadas' }, { v: 'cancelled', t: 'Canceladas' }, { v: '', t: 'Todas' }]}
              valor={estado}
              alCambiar={filtrarEstado}
            />
          </div>
        </div>
        <div className="tr-columnas">
          <Tarjeta titulo={estadoLista === 'ok' ? f.cantidad(filas.length, 'solicitud', 'solicitudes') : 'Solicitudes'} sinCuerpo>
          {estadoLista === 'cargando' && <Cargando filas={4} />}
          {estadoLista === 'error' && <ErrorCarga onReintentar={lista.recargar} error={{ message: explicar(lista.error?.message) }} />}
          {estadoLista === 'ok' && (filas.length === 0 ? (
            <div className="pnl-card-cuerpo">
              <Vacio icono="comparar" titulo="Sin transferencias" texto="No hay movimientos entre empresas con este filtro." />
            </div>
          ) : (
            <div className="tr-solicitudes">
              {filas.map((t) => {
                const [esT, esC] = ESTADO[t.estado] ?? [t.estado, 'gris']
                const rotulo = rotuloVehiculo(t, placas.datos?.[t.id])
                return (
                  <button type="button" className="tr-solicitud" key={t.id} onClick={() => setSeleccionId(t.id)}
                    aria-pressed={seleccion?.id === t.id}>
                    <span className="tr-icono"><Icono nombre={pestana === 'identidad' ? 'gente' : 'camion'} tam={19} /></span>
                    <span className="tr-ruta">
                      <strong>{rotulo || t.motivo}</strong>
                      <small>{nombreEmpresa(t.origenId)} → {nombreEmpresa(t.destinoId)}</small>
                      <small>{f.fechaCorta(t.creadaEn)}</small>
                    </span>
                    <Tag color={esC}>{esT}</Tag>
                  </button>
                )
              })}
            </div>
          ))}
        </Tarjeta>
        <DetalleAdaptable clase="tr-detalle" titulo="Detalle de la transferencia" telefono={telefono} abierto={!!seleccion && !entrega && !cerrando} alCerrar={() => setSeleccionId(null)}>
          <Tarjeta titulo={telefono ? null : 'Detalle de la transferencia'}>
          {seleccion ? <>
            <div className="tr-identidad">
              <div><h3>{rotuloSeleccion || (pestana === 'vehiculo' ? 'Transferencia de vehículo' : 'Transferencia de persona')}</h3>
                <p>{nombreEmpresa(seleccion.origenId)} → {nombreEmpresa(seleccion.destinoId)}</p></div>
              <Tag color={ESTADO[seleccion.estado]?.[1] ?? 'gris'}>{ESTADO[seleccion.estado]?.[0] ?? seleccion.estado}</Tag>
            </div>
            {telefono && aviso && <p className="pnl-campo-error" role="status">{aviso}</p>}
            <ol className="pnl-transfer-pasos">
              <li className="hecho"><i>1</i><div><b>Solicitud</b><span>{f.fechaHora(seleccion.creadaEn)}</span></div></li>
              <li className={seleccion.liberadaEn ? 'hecho' : ''}><i>2</i><div><b>Liberación en origen</b><span>{seleccion.liberadaEn ? f.fechaHora(seleccion.liberadaEn) : 'Pendiente'}</span></div></li>
              <li className={seleccion.aceptadaEn ? 'hecho' : ''}><i>3</i><div><b>Aceptación en destino</b><span>{seleccion.aceptadaEn ? f.fechaHora(seleccion.aceptadaEn) : 'Pendiente'}</span></div></li>
            </ol>
            {bloqueos.length > 0 && <div className="pnl-audit-detalle">
              <b>Vínculos y operaciones en origen</b>
              <ul>{bloqueos.map(item => <li key={item.clave}>{item.texto}</li>)}</ul>
              <p>Consulta qué puede continuar en destino al revisar la entrega.</p>
              <button type="button" className="pnl-btn sutil" onClick={dependencias.recargar}>Actualizar dependencias</button>
            </div>}
            <div className="pnl-audit-detalle"><b>Motivo</b><p>{seleccion.motivo}</p>{seleccion.rolDestino && <p>Rol en destino: {seleccion.rolDestino}</p>}</div>
            {seleccion.motivoCierre && <div className="pnl-audit-detalle"><b>Motivo del rechazo o cancelación</b><p>{seleccion.motivoCierre}</p></div>}
            {seleccion.estado === 'pending' && <div className="tr-acciones">
              {siguiente && <button type="button" className="pnl-btn primario" disabled={ocupado} onClick={avanzar}>
                {revisarEntrega ? 'Revisar entrega' : siguiente.texto}
              </button>}
              <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => setCerrando({ t: seleccion, paso: 'rejection' })}>Rechazar</button>
              <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={() => setCerrando({ t: seleccion, paso: 'cancellation' })}>Cancelar solicitud</button>
            </div>}
          </> : <Vacio icono="comparar" titulo="Sin transferencias" texto="Cuando exista una solicitud podrás consultar sus pasos aquí." />}
        </Tarjeta></DetalleAdaptable></div>
      </div>

      {creando && <ModalNueva
        key={pestana}
        tipo={pestana}
        abierto={creando}
        empresas={empresas.datos ?? []}
        admin={esAdminFom(actor)}
        alCerrar={() => setCreando(false)}
        guardar={(datos) => actuar(() => modulo().crear(datos), 'Transferencia abierta: falta que origen libere y destino acepte.')}
      />}
      <ModalCierre cierre={cerrando} alCerrar={() => setCerrando(null)} confirmar={(motivo) => actuar(() => modulo().decidir(cerrando.t, cerrando.paso, motivo), cerrando.paso === 'rejection' ? 'Transferencia rechazada.' : 'Transferencia cancelada.')} />
      {entrega && <RevisionTransferenciaVehiculo
        key={entrega.id}
        transferencia={entrega}
        rotulo={rotuloVehiculo(entrega, placas.datos?.[entrega.id])}
        origen={nombreEmpresa(entrega.origenId)}
        destino={nombreEmpresa(entrega.destinoId)}
        empresaOrigen={esAdminFom(actor) && empresas.datos?.find(e => e.id === entrega.origenId)}
        mostrarInventario={esAdminFom(actor)}
        alCerrar={() => { setEntrega(null); lista.recargar() }}
        alCompletar={() => { setEntrega(null); setAviso('Transferencia completada.'); lista.recargar() }}
      />}
    </>
  )
}

function ModalNueva({ tipo, abierto, empresas, admin, alCerrar, guardar }) {
  const [d, setD] = useState({ sujeto: '', origenId: '', destinoId: '', rolDestino: 'conductor', codigoDestino: '', motivo: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  const [opciones, setOpciones] = useState([])
  const [cargando, setCargando] = useState(false)
  const [errorCarga, setErrorCarga] = useState('')
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    let vigente = true
    setOpciones([])
    setErrorCarga('')
    if (!d.origenId) { setCargando(false); return }
    setCargando(true)
    repo.transferencias.opciones({ tipo, origenId: d.origenId })
      .then(lista => { if (vigente) setOpciones(lista) })
      .catch(e => { if (vigente) setErrorCarga(e.message || 'No se pudo cargar la empresa.') })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [tipo, d.origenId, intento])
  const opcionesOrigen = opciones.filter(o => o.empresaId === d.origenId)

  async function confirmar() {
    if (!d.origenId) return setError('Elige primero la empresa de origen.')
    if (cargando || errorCarga || !opcionesOrigen.some(o => o.id === d.sujeto)) return setError(tipo === 'identidad' ? 'Elige la persona.' : 'Elige el vehículo.')
    if (!d.origenId || !d.destinoId || d.origenId === d.destinoId) return setError('Origen y destino tienen que ser empresas distintos.')
    if (tipo === 'vehiculo' && !d.codigoDestino.trim()) return setError('Di el código que tendrá el vehículo en el destino.')
    if (d.motivo.trim().length < 3) return setError('Escribe el motivo.')
    setGuardando(true)
    setError('')
    const ok = await guardar(
      tipo === 'identidad'
        ? { usuarioId: d.sujeto, origenId: d.origenId, destinoId: d.destinoId, rolDestino: d.rolDestino, motivo: d.motivo }
        : { vehiculoId: d.sujeto, origenId: d.origenId, destinoId: d.destinoId, codigoDestino: d.codigoDestino.trim(), motivo: d.motivo },
    )
    setGuardando(false)
    if (ok) alCerrar()
  }

  return (
    <Modal titulo={tipo === 'identidad' ? 'Transferir una persona' : 'Transferir un vehículo'} abierto={abierto} alCerrar={alCerrar} ancho={560}>
      <Campo grupo etiqueta="Empresa de origen" ayuda="Primero elige la empresa de la que sale la transferencia." error={error}>
        <SelectorAsignacion tipo="empresa" nombre="Empresa de origen" vacio="Elegir origen" opciones={empresas}
          valor={d.origenId} elegir={origenId => {
            setD(x => ({ ...x, origenId, sujeto: '', destinoId: '', codigoDestino: '' }))
            setOpciones([])
            setCargando(Boolean(origenId))
            setError('')
          }} disabled={guardando}/>
      </Campo>
      {d.origenId && <Campo grupo etiqueta={tipo === 'identidad' ? 'Persona de esta empresa' : 'Vehículo de esta empresa'}>
        <SelectorAsignacion tipo={tipo === 'identidad' ? 'persona' : 'unidad'} nombre="Transferir" vacio={cargando ? 'Cargando…' : opcionesOrigen.length ? 'Elegir' : 'No hay elementos disponibles'} opciones={opcionesOrigen}
          valor={d.sujeto} elegir={sujeto => setD(x => ({ ...x, sujeto }))} disabled={guardando || cargando || Boolean(errorCarga) || !opcionesOrigen.length}/>
        {errorCarga && <p role="alert" className="pnl-campo-error">{errorCarga} <button type="button" className="pnl-btn sutil" onClick={() => setIntento(x => x + 1)}>Reintentar</button></p>}
        {!cargando && !errorCarga && !opcionesOrigen.length && <p role="status">{tipo === 'identidad' ? 'Esta empresa no tiene personas disponibles para transferir.' : 'Esta empresa no tiene vehículos disponibles para transferir.'}</p>}
      </Campo>}
      <Campo grupo etiqueta="Empresa de destino">
        <SelectorAsignacion tipo="empresa" nombre="Empresa de destino" vacio="Elegir destino" opciones={empresas.filter(e => e.id !== d.origenId && e.servicioActivo)}
          valor={d.destinoId} elegir={destinoId => setD(x => ({ ...x, destinoId }))} disabled={guardando || !d.sujeto}/>
      </Campo>
      {tipo === 'identidad' ? (
        <Campo etiqueta="Rol en el destino" ayuda={admin ? 'Solo el administrador FOM puede entregar a alguien como supervisor.' : undefined}>
          <select className="pnl-input" value={d.rolDestino} onChange={set('rolDestino')}>
            {(admin ? [['supervisor', 'Supervisor'], ...ROLES_DESTINO] : ROLES_DESTINO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </Campo>
      ) : (
        <Campo etiqueta="Código en el destino" ayuda="El alias con el que la unidad existirá en la otra empresa.">
          <input className="pnl-input" value={d.codigoDestino} onChange={set('codigoDestino')} placeholder="vm-xx-000" />
        </Campo>
      )}
      <Campo etiqueta="Motivo">
        <input className="pnl-input" value={d.motivo} onChange={set('motivo')} placeholder="Cambio de contrato" />
      </Campo>
      <div style={PIE}>
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={guardando}>Cancelar</button>
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando || cargando || Boolean(errorCarga) || !d.sujeto || !d.destinoId}>{guardando ? 'Abriendo…' : 'Abrir transferencia'}</button>
      </div>
    </Modal>
  )
}

function ModalCierre({ cierre, alCerrar, confirmar }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  async function ok() {
    if (motivo.trim().length < 3) return setError('Escribe el motivo: queda en el historial.')
    setGuardando(true)
    setError('')
    const bien = await confirmar(motivo.trim())
    setGuardando(false)
    if (bien) {
      setMotivo('')
      alCerrar()
    }
  }
  return (
    <Modal titulo={cierre?.paso === 'rejection' ? 'Rechazar la transferencia' : 'Cancelar la transferencia'} abierto={Boolean(cierre)} alCerrar={alCerrar} ancho={460}>
      <Campo etiqueta="Motivo" error={error}>
        <textarea className="pnl-input" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </Campo>
      <div style={PIE}>
        <button type="button" className="pnl-btn sutil" onClick={alCerrar} disabled={guardando}>Volver</button>
        <button type="button" className="pnl-btn primario" onClick={ok} disabled={guardando}>{guardando ? 'Guardando…' : 'Confirmar'}</button>
      </div>
    </Modal>
  )
}
