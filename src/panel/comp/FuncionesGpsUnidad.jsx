import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icono } from '../Iconos'
import { fechaHora, desde } from '../datos/formato'
import { filasFuncionesGps, leerFuncionesInstalacion } from '../datos/funcionesInstalacion'
import { nombreUnidad } from '../datos/nombreUnidad'
import { CONECTADO } from '../datos/repo'
import { esGestor } from '../roles'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { Modal } from './ui'
import './sensores-gps.css'

const iconos = {
  'door.open': 'salir',
  'ignition.acc': 'llave',
  'engine.running': 'ajustes',
  'engine.rpm': 'velocidad',
  'fuel.level': 'combustible',
  'navigation.speed': 'velocidad',
  'navigation.altitude': 'pin',
}

export function AccesoSensoresGps({ unidad, instalacionId, avisoInstalacion, className = 'pnl-btn' }) {
  const perfil = useSesion()?.perfil
  const empresa = perfil?.empresaGestion?.id ?? perfil?.empresaId
  if (!esGestor(perfil) || !empresa || !unidad) return null
  return <BotonSensoresGps key={`${perfil.id}:${empresa}:${unidad.id}`} unidad={unidad} instalacionId={instalacionId}
    avisoInstalacion={avisoInstalacion} className={className} />
}

function BotonSensoresGps({ unidad, instalacionId, avisoInstalacion, className }) {
  const boton = useRef(null)
  const [destino, setDestino] = useState(null)
  const [abierto, setAbierto] = useState(false)
  const abrir = () => {
    setDestino(boton.current?.closest('.pnl') || document.body)
    setAbierto(true)
  }
  return <>
    <button ref={boton} type="button" className={`${className} sensores-gps-acceso`} aria-haspopup="dialog" onClick={abrir}>
      <Icono nombre="ajustes" tam={18} /> <span>Sensores GPS</span>
    </button>
    {destino && createPortal(
      <Modal titulo={`Sensores GPS · ${nombreUnidad(unidad)}`} abierto={abierto} alCerrar={() => setAbierto(false)}>
        {abierto && (!CONECTADO ? <EstadoSensores titulo="Lecturas en operación conectada" detalle="Conecta FOM para consultar los sensores del vehículo." /> : instalacionId ? (
          <FuncionesGpsUnidad key={instalacionId} instalacionId={instalacionId} enDialogo />
        ) : <EstadoSensores titulo={avisoInstalacion || 'No hay una instalación GPS disponible para esta unidad.'} />)}
      </Modal>, destino,
    )}
  </>
}

function EstadoSensores({ titulo, detalle, accion }) {
  return <div className="sensores-gps-estado">
    <span className="sensores-gps-icono"><Icono nombre="ajustes" tam={22} /></span>
    <div role="status"><strong>{titulo}</strong>{detalle && <p>{detalle}</p>}</div>
    {accion}
  </div>
}

export default function FuncionesGpsUnidad({ instalacionId, enDialogo = false }) {
  const { datos, estado, error, errorRefresco, recargar } = useDatos(() => leerFuncionesInstalacion(instalacionId), [instalacionId], 30000)
  const sinAcceso = [401, 403, 404].includes(errorRefresco?.estado)
  const filas = estado === 'ok' && !sinAcceso ? filasFuncionesGps(instalacionId, datos) : []
  if (estado === 'error' || sinAcceso) {
    const codigo = (errorRefresco ?? error)?.estado
    const mensaje = codigo === 403 ? 'Tu cuenta no tiene acceso a los sensores de esta instalación.'
      : codigo === 404 ? 'El servidor no encontró las funciones de esta instalación.'
        : 'No se pudieron consultar las funciones del GPS.'
    return enDialogo ? <EstadoSensores titulo={mensaje}
      accion={![401, 403, 404].includes(codigo) && <button type="button" className="pnl-btn" onClick={recargar}>Reintentar</button>} />
      : <p className="fleet-gps-aviso" role="status">{mensaje}</p>
  }
  if (!filas.length) {
    if (!enDialogo) return null
    if (estado === 'cargando') return <EstadoSensores titulo="Consultando sensores…" />
    if (errorRefresco) return <EstadoSensores titulo="No se pudieron actualizar los sensores del GPS." />
    return <EstadoSensores titulo="Sin sensores configurados" detalle="Cuando se configuren en esta instalación, sus lecturas aparecerán aquí." />
  }

  if (enDialogo) return <>
    {errorRefresco && <p className="sensores-gps-nota" role="status">No se pudo actualizar. Se muestran las últimas lecturas recibidas.</p>}
    <dl className="sensores-gps-lecturas" aria-label="Lecturas GPS">{filas.map(({ id, tipo, etiqueta, valor, instante, vigencia }) => <div key={id}>
      <dt><span className="sensores-gps-icono"><Icono nombre={iconos[tipo] ?? 'ajustes'} tam={18} /></span>{etiqueta}</dt>
      <dd><strong>{valor}</strong>
        {(vigencia || instante) && <small>{vigencia && instante ? `${vigencia} · ` : vigencia}
          {instante && <time dateTime={instante} title={fechaHora(instante)}>{desde(instante)}</time>}
        </small>}
      </dd>
    </div>)}</dl>
  </>

  return <section className="fleet-gps" aria-label="Funciones del GPS">
    <h3>Funciones del GPS</h3>
    {errorRefresco && <p className="fleet-gps-aviso" role="status">No se pudo actualizar. Se muestran las últimas lecturas recibidas.</p>}
    <dl>{filas.map(({ id, etiqueta, valor, instante, vigencia }) => <div key={id}>
      <dt>{etiqueta}</dt>
      <dd>
        <strong>{valor}</strong>
        {instante && <small>
          {vigencia && `${vigencia} · `}
          <time dateTime={instante} title={fechaHora(instante)}>{desde(instante)}</time>
        </small>}
      </dd>
    </div>)}</dl>
  </section>
}
