import { useState } from 'react'
import { fotoSinFondo } from '../datos/fotoSinFondo'
import FotoFija from './FotoFija'
import { FotoRecorte } from './FotoUnidad'
import { ids } from '../datos/cloudinary'
import { useFotosVehiculo } from '../datos/fotoVehiculo'

// La foto de una unidad en una lista: se pide solo cuando la fila entra en pantalla (carga diferida del navegador).
// Si el gestor guardó la foto sin fondo (T-179), sale esa, entera sobre la tarjeta; si no, la foto normal.
// Mientras no haya foto, se muestra lo de `children` (la ilustración).
export default function MiniFoto({ unidad, vehiculoId = unidad?.id, alto = 56, ancho = 70, children }) {
  const referencia = unidad && fotoSinFondo(unidad.marca, unidad.modelo, unidad.tipo)
  if (referencia?.url) children = <img alt="" loading="lazy" src={referencia.url} style={{width:'100%',height:'100%',objectFit:'contain',filter:'none'}} />
  const lado = typeof ancho === 'number' ? Math.min(ancho, alto) : alto
  const resolucion = Math.min(1200, Math.ceil(Math.max(typeof ancho === 'number' ? ancho : alto * 1.6, alto) * 2))
  const fotos = useFotosVehiculo(vehiculoId)
  const [recorteFallo, setRecorteFallo] = useState(null)
  const estilo = { width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }
  const conRecorte = Boolean(fotos.recorte) && recorteFallo !== fotos.recorte
  return (
    <span className="foto-flota-mini" style={{ display:'inline-flex', justifyContent:'center', alignItems:'center', width:ancho, height:alto, flex:'none', minWidth:0 }}>
      {fotos.buscando ? children ?? null
        : conRecorte
          ? <FotoRecorte id={fotos.recorte} ancho={resolucion} style={{ ...estilo, objectFit:'contain', borderRadius:0 }} alFallar={() => setRecorteFallo(fotos.recorte)}>{children}</FotoRecorte>
          : <FotoFija publicId={vehiculoId ? ids.vehiculo(vehiculoId) : null} ancho={lado * 2} alto={lado * 2} ajuste="recortar" style={{ ...estilo, width:lado, height:lado, maxWidth:'100%', borderRadius:Math.min(16,lado/5) }}>
            {children}
          </FotoFija>}
    </span>
  )
}
