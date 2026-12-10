import { test } from 'node:test'
import assert from 'node:assert/strict'
import { perfilCenital } from '../src/panel/comp/vehiculoCenital.js'
import { vehicleMarkerSvg } from '../src/panel/comp/vehicleMarker.js'

test('el modelo distingue la cabina y la caja incluso con un tipo genérico', () => {
  const casos = [
    ['Corolla XEi 2013', 'corolla'], ['Corolla Cross', 'corolla-cross'],
    ['Hilux 4x4', 'hilux'], ['F-150', 'pickup'], ['L200', 'pickup'],
    ['Granite', 'camion'], ['Explorer 2013', 'suv'], ['Lancer', 'sedan'],
    ['JS8 2026', 'suv'], ['D-MAX', 'pickup'], ['Daily', 'furgon'],
  ]
  for (const [modelo, esperado] of casos) assert.equal(perfilCenital({ modelo, tipo: 'otro' }), esperado)
  assert.equal(perfilCenital({ tipo: 'Camión' }), 'camion')
  assert.equal(perfilCenital({ tipo: 'Camioneta' }), 'suv')
})

test('el rumbo solo gira el vehículo y ningún dato de la unidad introduce HTML', () => {
  const v = { placa: 'a<35&b', modelo: 'Corolla' }
  const sinRumbo = vehicleMarkerSvg(v)
  assert.match(sinRumbo, /data-carroceria="corolla"/)
  assert.doesNotMatch(sinRumbo, /fleet-marker-bearing/)
  assert.match(sinRumbo, /A&lt;35&amp;B/)
  assert.match(vehicleMarkerSvg({ ...v, rumbo: -90 }, true), /rotate\(270 26 40\)/)
})
