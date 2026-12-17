import test from 'node:test'
import assert from 'node:assert/strict'
import { numerarParadas } from '../src/panel/datos/paradasRecorrido.js'

const puntos = [12, 9].map(h => ({
  desde: new Date(Date.UTC(2026, 11, 17, h)).toISOString(),
  hasta: new Date(Date.UTC(2026, 11, 17, h, 10)).toISOString(),
  minutos: 10, lat: 10, lng: -71,
}))
const hora = iso => iso.slice(11, 16)

test('dos visitas al mismo lugar mantienen números por hora sin cambiar el análisis', () => {
  const filas = numerarParadas(puntos, hora, m => m + ' min')
  assert.deepEqual(filas.map(p => p.etiqueta), ['P1', 'P2'])
  assert.equal(filas[0].titulo, 'Parada 1 · Llegada 09:00 · Salida 09:10 · 10 min')
  assert.equal(filas[1].desde, puntos[0].desde)
  assert.equal(puntos[0].numero, undefined)
})

test('solo el mapa desplaza la lista y un marcador reconstruido conserva la selección', () => {
  const acciones = []
  const [p] = numerarParadas(puntos, hora, String, (dato, mapa) => acciones.push([dato, mapa]))
  let desplazamientos = 0
  p.fila({ scrollIntoView() { desplazamientos++ } })
  p.elegir(false)
  p.elegir(true)
  assert.equal(desplazamientos, 1)
  assert.deepEqual(acciones, [[puntos[1], false], [puntos[1], true]])
  const cambios = []
  p.resaltar(true)
  p.conectar(v => cambios.push(v))
  p.resaltar(false)
  assert.deepEqual(cambios, [true, false])
})