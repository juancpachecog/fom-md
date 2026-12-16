import { estadoSenal } from './sinSenal.js'

/** Estado visible de flota: en_marcha, parada o sin_senal. */
export function estadoUnidad(v, ahora = Date.now()) {
  const senal = estadoSenal(v, ahora)
  return { clave: senal.marcha ?? senal.clave, texto: senal.etiqueta, color: senal.color, tono: senal.tono, senal }
}

/** La marcha solo de una unidad que reporta: 'en_marcha' | 'parada' | `null` (sin señal, sin ubicación…). */
export const marchaDe = (v, ahora = Date.now()) => estadoSenal(v, ahora).marcha
