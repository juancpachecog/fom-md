import { velocidad } from '../datos/formato.js'
import { velocidadDelPunto } from '../datos/recorrido.js'

export function textoVelocidadRecorrido(punto) {
  const kmh = velocidadDelPunto(punto)
  if (kmh !== null) return velocidad(kmh)
  const estimada = punto?.velocidadEstimadaKmh
  return Number.isFinite(estimada) && estimada > 0 ? `${velocidad(estimada)} (estimada)` : 'Velocidad sin dato'
}
