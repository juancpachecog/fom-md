import { velocidad } from '../datos/formato.js'
import { velocidadDelPunto } from '../datos/recorrido.js'

export function textoVelocidadRecorrido(punto) {
  const kmh = velocidadDelPunto(punto)
  return kmh === null ? 'Velocidad sin dato' : velocidad(kmh)
}
