import { COLOR } from '../datos/catalogos'
import * as f from '../datos/formato'
import './EstadoFlota.css'

/**
 * Los filtros de estado, con su cifra y su color. La clave es la de `estadoUnidad` (la regla única
 * de sinSenal.js) y el color sale del mismo catálogo que pinta el mapa: el chip ES la leyenda.
 * Las cuatro primeras siempre se ven; «Sin ubicación» y «Sin GPS», solo si hay alguna (o si están elegidas).
 */
const ESTADOS = [
  { v: '', t: 'Todas', fijo: true },
  { v: 'en_marcha', t: 'En marcha', color: COLOR.marcha_estado.en_marcha, fijo: true },
  { v: 'parada', t: 'Detenidas', color: COLOR.marcha_estado.parada, fijo: true },
  { v: 'sin_senal', t: 'Sin señal', color: COLOR.conexion.sin_senal, fijo: true },
  { v: 'sin_ubicacion', t: 'Sin ubicación', color: COLOR.conexion.sin_ubicacion },
  { v: 'sin_gps', t: 'Sin GPS', color: COLOR.conexion.sin_gps },
  { v: 'reportando', t: 'Sin velocidad GPS' },
]

const TONOS_FLOTA = { en_marcha: '#51dfab', parada: '#75baff', sin_senal: '#ffbb69', sin_ubicacion: '#ef91ae', sin_gps: '#adb8cc', reportando: '#b5aad6' }

export function estadosVisibles(grupos, estado) {
  return ESTADOS.filter(e => e.fijo || e.v === estado || grupos.get(e.v).length > 0)
}

/** Tanto Resumen como Centro de control reciben el resultado de agruparFlota. */
export default function EstadoFlota({ grupos, estado = '', elegir, listo = true, estados = estadosVisibles(grupos, estado) }) {
  const total = grupos.get('').length
  let inicio = 0
  const segmentos = estados.slice(1).map(e => {
    const cantidad = grupos.get(e.v).length
    const longitud = total ? 100 * cantidad / total : 0
    const tramo = { ...e, cantidad, longitud, inicio }
    inicio += longitud
    return tramo
  })
  return <div className="estado-flota" role="group" aria-label="Filtrar unidades por estado">
    <button type="button" className="estado-flota-total" title="Mostrar todos los estados" aria-label={listo ? 'Mostrar todas las unidades, ' + f.numero(total) : 'Mostrar todas las unidades'} aria-pressed={!estado} onClick={() => elegir('')}>
      <svg viewBox="0 0 92 92" aria-hidden="true" fill="none" strokeWidth="7">
        <circle cx="46" cy="46" r="41" stroke="#ffffff12" />
        {segmentos.filter(e => e.cantidad).map(e => <circle key={e.v} cx="46" cy="46" r="41" pathLength="100"
          transform="rotate(-90 46 46)" stroke={TONOS_FLOTA[e.v]} opacity={!estado || estado === e.v ? 1 : .2}
          strokeDasharray={e.longitud - (e.longitud === 100 ? 0 : Math.min(1.25, e.longitud * .3)) + ' 100'}
          strokeDashoffset={-e.inicio}/>)}
      </svg>
      <b>{listo ? f.numero(total) : '–'}</b>
    </button>
    <div className="estado-flota-leyenda">
      {segmentos.map(e => <button type="button" key={e.v} aria-pressed={estado === e.v}
        style={{'--estado-tono': TONOS_FLOTA[e.v]}} onClick={() => elegir(estado === e.v ? '' : e.v)}>
        <i aria-hidden="true" /><span>{e.t}</span><b>{listo ? f.numero(e.cantidad) : '–'}</b>
      </button>)}
    </div>
  </div>
}
