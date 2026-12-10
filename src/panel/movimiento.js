import { flushSync } from 'react-dom'

/**
 * MOVIMIENTO DE LA CONSOLA (T-184). Los valores viven en
 * src/styles/movimiento.css y la tabla en src/styles/MOVIMIENTO.md; son los
 * de la app (fom-driver-juan/src/theme/movimiento.ts). Aquí, solo los que
 * JavaScript necesita.
 */
export const MOV = { rapido: 140, normal: 240, lento: 380, desplazamiento: 10, conteo: 500 }

/** CURVA.salida de la app: llega rápido y se posa (lo que entra). */
export const CURVA_SALIDA = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** La misma curva como función 0..1 → 0..1, para lo que se anima a mano (cifras). */
export function curvaSalida(t) {
  const [x1, y1, x2, y2] = [0.22, 1, 0.36, 1]
  const bez = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  // Busca el s con x(s) = t (bisección: 20 pasos dan de sobra).
  let lo = 0
  let hi = 1
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2
    if (bez(x1, x2, mid) < t) lo = mid
    else hi = mid
  }
  return bez(y1, y2, (lo + hi) / 2)
}

/** ¿La persona pidió menos movimiento en su equipo? Entonces nada se anima. */
export function sinMovimiento() {
  // Sin matchMedia (pruebas, navegadores muy viejos) tampoco se anima.
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return !!window.matchMedia('(prefers-reduced-motion: reduce)')?.matches
}

// La transición en curso, para no pisar una con otra ni dejar la clase puesta.
let enCurso = null
let actualizando = false

/**
 * Hace `cambio` dentro de una View Transition de apariencia.
 * Sin la API, con «reducir movimiento» o con la pestaña oculta, lo hace y ya.
 * `cambio` puede devolver una promesa.
 */
export function conTransicion(cambio, tipo = 'tema') {
  const doc = typeof document === 'undefined' ? null : document
  if (!doc?.startViewTransition || actualizando || doc.hidden || sinMovimiento()) {
    const r = cambio()
    return r
  }
  const raiz = doc.documentElement
  const clase = `mov-vt-${tipo}`
  raiz.classList.add(clase)
  let transicion
  try {
    transicion = doc.startViewTransition(() => {
      actualizando = true
      try {
        let r
        flushSync(() => { r = cambio() })
        if (r && typeof r.then === 'function') return r.finally(() => { actualizando = false })
        actualizando = false
        return r
      } catch (e) {
        actualizando = false
        throw e
      }
    })
  } catch {
    raiz.classList.remove(clase)
    return cambio()
  }
  enCurso = transicion
  transicion.finished.catch(() => {}).finally(() => {
    if (enCurso === transicion) {
      enCurso = null
      raiz.classList.remove(clase)
    }
  })
  return transicion
}
