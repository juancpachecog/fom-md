import { memo, useEffect, useRef } from 'react'
import { nombreUnidad } from '../datos/nombreUnidad'
import { numero } from '../datos/formato'
import { textoMotor } from '../datos/sinSenal'
import { Icono } from '../Iconos'
import MiniFoto from './MiniFoto'
import { validPosition } from './vehicleMarker'
import './lista-flota-mapa.css'

export default memo(function ListaFlotaMapa({ vehiculos, seleccionado, alSeleccionar }) {
  const lista = useRef(null)
  useEffect(() => {
    const el = lista.current
    const fila = el?.querySelector('[aria-pressed=true]')
    if (!fila) { if (el) el.scrollTop = 0; return }
    const top = fila.offsetTop
    if (top < el.scrollTop || top + fila.offsetHeight > el.scrollTop + el.clientHeight) {
      el.scrollTop = Math.max(0, top - (el.clientHeight - fila.offsetHeight) / 2)
    }
  }, [seleccionado])
  return <div ref={lista} className="lista-flota-mapa">
    {vehiculos.map(u => {
      const s = u.senal
      const motor = textoMotor(u.ignition, s)
      const tienePunto = validPosition(u)
      const lugar = tienePunto ? u.ubicacionTexto || `${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}` : ''
      const historica = s.clave === 'sin_senal' || s.clave === 'sin_ubicacion'
      const ubicacion = lugar ? (historica ? `Última ubicación · ${lugar}` : lugar) : 'Sin ubicación disponible'
      const texto = s.marcha === 'parada' ? 'Detenido' : s.etiqueta
      return <button key={u.id} type="button" aria-pressed={u.id === seleccionado}
        onClick={() => alSeleccionar(u.id)} title={[nombreUnidad(u), u.conductorNombre, s.texto, motor, ubicacion].filter(Boolean).join(' · ')}>
        <MiniFoto unidad={u} ancho="100%" alto={44}><Icono nombre="camion" tam={28} /></MiniFoto>
        <span className="lf-identidad"><b>{u.placa || nombreUnidad(u)}</b>
          <small>{[u.marca,u.modelo].filter(Boolean).join(' ') || nombreUnidad(u)}</small></span>
        <span className="lf-estado" data-color={s.color}>
          <span>{texto}</span>
          {s.clave === 'sin_senal' ? <small title="Última posición válida">{s.tiempoPosicion}</small> :
            s.velocidadKmh != null && <strong>{numero(Math.round(s.velocidadKmh))} <small>km/h</small></strong>}
          {s.clave === 'reportando' && motor && <small>{motor}</small>}
        </span>
        <span className="lf-ubicacion"><Icono nombre="pin" tam={13} /><span>{ubicacion}</span></span>
      </button>
    })}
  </div>
})
