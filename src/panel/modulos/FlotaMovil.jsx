import { useLayoutEffect, useRef, useState } from 'react'
import '../../styles/vehiculos-movil.css'

// Una fila de cuatro líneas de datos y estado, con una pequeña reserva al desplazar.
const ALTO_FILA = 132
const MARGEN_VIRTUAL = 600

/** El primer antepasado que se desplaza (o la ventana). */
function contenedorDeScroll(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p)
    if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight) return p
  }
  return window
}

/**
 * Lista virtualizada: cada elemento tiene su alto fijo, se sabe
 * dónde empieza cada uno y solo se montan los que caen en lo que se ve (más un
 * margen). Escucha el desplazamiento de quien sea que se desplace.
 */
export function ListaVirtualMovil({ unidades, renderUnidad }) {
  const caja = useRef(null)
  const total = unidades.length * ALTO_FILA
  const [ventana, setVentana] = useState({ desde: 0, hasta: 1400 })
  useLayoutEffect(() => {
    const el = caja.current
    if (!el) return undefined
    const scroll = contenedorDeScroll(el)
    let pedido = 0
    const medir = () => {
      pedido = 0
      const r = el.getBoundingClientRect()
      const alto = window.innerHeight || 800
      const desde = Math.max(0, -r.top - MARGEN_VIRTUAL)
      const hasta = -r.top + alto + MARGEN_VIRTUAL
      setVentana((v) => (Math.abs(v.desde - desde) < 80 && Math.abs(v.hasta - hasta) < 80 ? v : { desde, hasta }))
    }
    const alMover = () => { if (!pedido) pedido = requestAnimationFrame(medir) }
    medir()
    scroll.addEventListener('scroll', alMover, { passive: true })
    window.addEventListener('resize', alMover)
    return () => {
      scroll.removeEventListener('scroll', alMover)
      window.removeEventListener('resize', alMover)
      if (pedido) cancelAnimationFrame(pedido)
    }
  }, [total])
  const inicio = Math.max(0, Math.floor(ventana.desde / ALTO_FILA))
  const fin = Math.ceil(ventana.hasta / ALTO_FILA)
  return (
    <ul ref={caja} className="dg-listado vm-lista" style={{ height: total }} aria-label="Unidades">
      {unidades.slice(inicio, fin).map((v, i) => (
        <li key={v.id} className="vm-lista-el" aria-setsize={unidades.length} aria-posinset={inicio + i + 1}
          style={{ transform: `translateY(${(inicio + i) * ALTO_FILA}px)`, height: ALTO_FILA }}>
          {renderUnidad(v)}
        </li>
      ))}
    </ul>
  )
}
