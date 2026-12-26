import test from 'node:test'
import assert from 'node:assert/strict'
import { claveSeguimiento } from '../src/panel/datos/seguimiento.js'

const unidad = { id: 'a', lat: 10, lng: -71 }
test('solo sigue a la unidad elegida explícitamente y con posición válida', () => {
  assert.equal(claveSeguimiento(null, unidad), null)
  assert.equal(claveSeguimiento('b', unidad), null)
  assert.equal(claveSeguimiento('a', undefined), null)
  for (const lat of [NaN, 91, null]) assert.equal(claveSeguimiento('a', { ...unidad, lat }), null)
  assert.equal(claveSeguimiento('a', { ...unidad, lng: -181 }), null)
})
test('mueve la cámara al cambiar latitud o longitud, no al refrescar el tiempo', () => {
  const clave = claveSeguimiento('a', unidad)
  assert.ok(clave)
  assert.equal(clave, claveSeguimiento('a', { ...unidad, hace: '10 s' }))
  assert.notEqual(clave, claveSeguimiento('a', { ...unidad, lat: 10.01 }))
  assert.notEqual(clave, claveSeguimiento('a', { ...unidad, lng: -71.01 }))
})