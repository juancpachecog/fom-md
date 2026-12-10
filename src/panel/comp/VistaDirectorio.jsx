import { useState } from 'react'
import { Icono } from '../Iconos'
import '../modulos/directorio-global.css'

const opciones = [
  ['tarjetas', 'Tarjetas', 'resumen'],
  ['lista', 'Lista', 'menu'],
]

export function useVistaDirectorio(seccion) {
  const clave = 'fom.directorio.' + seccion
  const [modo, cambiar] = useState(() => {
    try {
      const guardado = localStorage.getItem(clave)
      if (guardado === 'lista') return guardado
    } catch { /* El almacenamiento puede estar bloqueado. */ }
    return 'tarjetas'
  })
  function elegir(valor) {
    cambiar(valor)
    try { localStorage.setItem(clave, valor) }
    catch { /* La vista se mantiene en memoria durante la visita. */ }
  }
  return { modo, lista: modo === 'lista', elegir }
}

export function VistaDirectorio({ modo, elegir }) {
  return <div className="dg-vistas" role="group" aria-label="Vista del directorio">
    {opciones.map(([valor, texto, icono]) => (
      <button key={valor} type="button" aria-label={texto} title={texto} aria-pressed={modo === valor} onClick={() => elegir(valor)}>
        <Icono nombre={icono} tam={16}/><span>{texto}</span>
      </button>
    ))}
  </div>
}
