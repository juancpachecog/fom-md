import MiniFoto from './MiniFoto'
import { Icono } from '../Iconos'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import { etiqueta } from '../datos/catalogos'
import { estadoSenal } from '../datos/sinSenal'
import * as f from '../datos/formato'

export default function UnidadDirectorio({ unidad: v, ahora, lista, alAbrir, dialogo, children }) {
  const señal = estadoSenal(v, ahora)
  const unidad = etiquetaUnidad(v)
  const modelo = [v.marca, v.modelo, v.anio].filter(Boolean).join(' ')
  return (
    <button type="button" className="dg-contacto dg-vehiculo" data-senal={señal.marcha || señal.clave}
      onClick={alAbrir} aria-haspopup={dialogo ? 'dialog' : undefined} title={'Ver ficha de ' + unidad}>
      <span className="dg-estado"><i className="dg-punto"/>{señal.texto}{señal.tiempoPosicion && ' · ' + señal.tiempoPosicion}</span>
      <span className="dg-km">{v.km != null ? f.numero(Math.round(v.km)) + ' km' : (modelo && etiqueta('vehiculo_tipo', v.tipo))}</span>
      <span className="dg-foto"><MiniFoto unidad={v} ancho="100%" alto={lista ? 52 : 112}><Icono nombre="camion" tam={42}/></MiniFoto></span>
      <span className="dg-nombre"><b>{unidad}</b><small>{modelo || etiqueta('vehiculo_tipo', v.tipo)}</small></span>
      {children}
    </button>
  )
}
