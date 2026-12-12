import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conPosicionPorRecepcion } from '../src/panel/datos/posicionMapa.js'

const oficial = {
  id: 'unidad', lat: 10, lng: -71, posicionEn: '2026-12-05T12:00:00Z',
  ultimoReporte: '2026-12-05T12:00:00Z', estadoMarcha: 'parada', ignition: false, velocidadKmh: 0,
}
const reciente = '2026-12-11T12:00:00Z'
const posicion = { latitude: 11, longitude: -72, receivedAt: reciente }

test('mueve solo la vista del mapa y no reutiliza el estado de una posición antigua', () => {
  const unidad = { ...oficial, recepcionMapa: { lastReceivedAt: reciente, quality: 'received_live', position: posicion } }
  const mapa = conPosicionPorRecepcion(unidad)
  assert.deepEqual([mapa.lat, mapa.lng, mapa.posicionEn, mapa.estadoMarcha, mapa.ignition], [11, -72, reciente, null, null])
  assert.equal(mapa.posicionMapaCalidad, 'estimada')
  assert.equal(unidad.lat, 10)
});

test('un mensaje ambiguo actualiza la señal y conserva el punto canónico o la última estimación', () => {
  const observacion = { lastReceivedAt: '2026-12-11T12:01:00Z', quality: 'freshness_unknown', position: null }
  const soloSenal = conPosicionPorRecepcion({ ...oficial, recepcionMapa: observacion })
  assert.deepEqual([soloSenal.lat, soloSenal.lng, soloSenal.posicionEn], [10, -71, oficial.posicionEn])
  assert.equal(soloSenal.ultimoReporte, observacion.lastReceivedAt)
  const mapa = conPosicionPorRecepcion({ ...oficial, recepcionMapa: { ...observacion, position: posicion } })
  assert.equal(mapa.posicionMapaCalidad, 'anterior')
  assert.equal(mapa.posicionEn, oficial.posicionEn)
  assert.deepEqual([mapa.lat, mapa.lng], [11, -72])
});

test('la estimación no reemplaza una posición oficial de igual o mayor recepción', () => {
  const unidad = { ...oficial, posicionEn: reciente,
    recepcionMapa: { lastReceivedAt: reciente, quality: 'received_live', position: posicion } }
  const mapa = conPosicionPorRecepcion(unidad)
  assert.equal(mapa.lat, oficial.lat)
  assert.equal(mapa.ignition, false)
  assert.equal(mapa.posicionMapaCalidad, undefined)
});
