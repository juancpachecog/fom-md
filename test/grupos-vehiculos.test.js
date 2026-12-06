import assert from 'node:assert/strict'
import test from 'node:test'
import { gruposVehiculos, ZOOM_MAXIMO_GRUPOS } from '../src/panel/comp/gruposVehiculos.js'

const base = { lat: 10.65, lng: -71.64 }
const punto = (id, diferencia = 0) => ({ id, ...base, lng: base.lng + diferencia })

test('solo cuenta grupos de tres o más puntos cercanos con posición válida', () => {
  const dos = [punto('a'), punto('b', 0.001)]
  assert.deepEqual(gruposVehiculos(dos, 12, base.lat), [])
  const flota = [...dos, punto('c', 0.002), punto('lejos', 1), { id: 'sin-posicion' }]
  const [grupo] = gruposVehiculos(flota, 12, base.lat)
  assert.deepEqual(grupo.puntos.map((v) => v.id), ['a', 'b', 'c'])
  assert.equal(grupo.cerca, false)
  assert.deepEqual(gruposVehiculos(flota, 17, base.lat), [])
  assert.deepEqual(gruposVehiculos(flota.filter((v) => v.id !== 'c'), 12, base.lat), [])
})

test('a máximo zoom las posiciones superpuestas permiten elegir sin mostrar un contador', () => {
  const flota = [punto('a'), punto('b'), punto('c'), punto('lejos', 0.001)]
  const [grupo] = gruposVehiculos(flota, ZOOM_MAXIMO_GRUPOS, base.lat)
  assert.equal(grupo.cerca, true)
  assert.deepEqual(grupo.puntos.map((v) => v.id), ['a', 'b', 'c'])
  assert.deepEqual([grupo.lat, grupo.lng], [base.lat, base.lng])
  assert.equal(gruposVehiculos(flota.slice(0, 2), ZOOM_MAXIMO_GRUPOS, base.lat)[0].puntos.length, 2)
})

test('las teselas de 256 y 512 píxeles agrupan igual a la misma escala de calle', () => {
  const flota = [punto('a'), punto('b', 0.001), punto('c', 0.002)]
  assert.deepEqual(gruposVehiculos(flota, 12, base.lat), gruposVehiculos(flota, 13, base.lat, 2))
})
