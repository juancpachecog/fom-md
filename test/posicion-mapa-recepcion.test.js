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
  assert.equal(mapa.posicionEn, posicion.receivedAt)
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

test('resumen, centro y ficha eligen la misma posición y no dibujan la cola antigua', async () => {
  const { posicionDeFicha, procedenciaMapa } = await import('../src/panel/datos/posicionMapa.js')
  const equipo = { id: 'gps', vehicleId: oficial.id, protocolFamily: 'meitrack-t399' }
  const leer = async id => ({ positions: [{ ...posicion, source: 'verified_reception', positionValid: true,
    vehicleId: id, gpsDeviceId: equipo.id, segmentStart: true }] })
  const ficha = await posicionDeFicha(oficial, equipo, leer)
  const lista = conPosicionPorRecepcion({ ...oficial, recepcionMapa: {
    lastReceivedAt: reciente, position: posicion, quality: 'received_live', trail: [posicion],
  } })
  assert.deepEqual(ficha, lista)
  assert.equal(conPosicionPorRecepcion(lista), lista)
  const cola = procedenciaMapa(lista, [{ lat: 9, lng: 7, hora: oficial.posicionEn }], puntos => ({ puntos }))
  assert.deepEqual(cola.puntos, [{ lat: 11, lng: -72, hora: reciente }])
  assert.equal(await posicionDeFicha(oficial, { ...equipo, vehicleId: 'otra' }, leer), oficial)
  assert.equal(await posicionDeFicha(oficial, equipo, async () => leer('otra')), oficial)
  assert.equal(await posicionDeFicha(oficial, equipo, async () => { throw Error() }), oficial)
})

test('la ficha Coban conserva la hora del contacto y separa la última señal', async () => {
  const { posicionDeFicha } = await import('../src/panel/datos/posicionMapa.js')
  const ultimoReporte = '2026-12-11T14:00:00Z'
  const unidad = { ...oficial, ultimoReporte, recepcionMapa: {
    quality: 'freshness_unknown', lastReceivedAt: reciente, position: posicion, trail: [],
  } }
  const ficha = await posicionDeFicha(unidad, { protocolFamily: 'coban-gps103' }, assert.fail)
  assert.deepEqual(ficha, conPosicionPorRecepcion(unidad))
  assert.deepEqual([ficha.ultimoReporte, ficha.posicionEn, ficha.rumbo], [ultimoReporte, reciente, null])
})