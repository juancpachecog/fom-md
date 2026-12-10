import { fotoSinFondo } from '../datos/fotoSinFondo'
import MiniFoto from './MiniFoto'
import { Icono } from '../Iconos'

export function VistaModelo({marca, modelo, tipo}) {
  if (!marca?.trim() || !modelo?.trim()) return null
  const foto = fotoSinFondo(marca, modelo, tipo)
  return <figure className="fom-referencia" aria-live="polite">
    <img src={foto.url} alt="" width="136" height="86" style={{objectFit:'contain'}} />
    <figcaption><b>{marca} {modelo}</b><br/><small>{foto.silueta ? 'Sin foto de catálogo. Puedes subir una al expediente.' : 'Imagen de referencia · Se usa automáticamente'}</small></figcaption>
  </figure>
}

export function ImagenModelo({unidad, compacta}) {
  return <div className={'fom-vehicle-visual'+(compacta?' compacta':'')}>
    {unidad ? <MiniFoto unidad={unidad} ancho={compacta?64:184} alto={compacta?43:116}/> : <Icono nombre="camion" tam={42}/>}
  </div>
}
