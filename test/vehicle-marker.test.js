import test from 'node:test'
import assert from 'node:assert/strict'
import { estadoUnidad } from '../src/panel/datos/estadoUnidad.js'
import { vehicleMarkerSvg, validPosition } from '../src/panel/comp/vehicleMarker.js'

test('GPS sin señal prevalece sobre la última velocidad y el encendido', () => {
  const ahora = Date.now()
  const hace = (min) => new Date(ahora - min * 60_000).toISOString()
  const alDia = { ultimoReporte: hace(1), posicionEn: hace(1) }
  assert.equal(estadoUnidad({ ultimoReporte: hace(10), posicionEn: hace(10), ignition: true, velocidadKmh: 54 }, ahora).clave, 'sin_senal')
  assert.equal(estadoUnidad({ ...alDia }, ahora).clave, 'parada')
  assert.equal(estadoUnidad({ ...alDia }, ahora).texto, 'Detenido')
  assert.equal(estadoUnidad({ ...alDia }, ahora).color, 'ambar')
  assert.equal(estadoUnidad({ ...alDia, estadoMarcha: 'parada' }, ahora).texto, 'Detenido')
  assert.equal(estadoUnidad({ ...alDia, estadoMarcha: 'en_marcha' }, ahora).texto, 'Detenido')
  assert.equal(estadoUnidad({ ...alDia, velocidadKmh: 0 }, ahora).color, 'ambar')
  assert.equal(estadoUnidad({ ...alDia, velocidadKmh: 54 }, ahora).clave, 'parada')
  assert.equal(estadoUnidad({ ...alDia, movimientoConfirmadoEn: alDia.posicionEn }, ahora).clave, 'en_marcha')
  // El encendido no confirma la marcha.
  assert.equal(estadoUnidad({ ...alDia, ignition: true }, ahora).texto, 'Detenido')
  assert.equal(estadoUnidad({ ...alDia, ignition: false }, ahora).texto, 'Detenido')
})

test('marcadores no ejecutan placas como HTML y no inventan rumbo', () => {
  const markup = vehicleMarkerSvg({ placa: '<script>x</script>', conectado: true })
  assert.ok(!markup.includes('<script>'))
  assert.ok(/&lt;script&gt;/i.test(markup)) // la placa sale en mayúsculas: lo que importa es que va escapada
  assert.ok(!markup.includes('M26 4 L32 13'))
  const north = vehicleMarkerSvg({ placa: 'AB538RM', conectado: true, rumbo: 0 }, true)
  assert.ok(north.includes('M26 4 L32 13'))
  assert.ok(north.includes('rotate(0 26 40)'))
  assert.ok(north.includes('stroke="#168fff"'))
  assert.ok(vehicleMarkerSvg({ rumbo: -90 }).includes('rotate(270 26 40)'))
})

test('el marcador explica el encendido aunque falte la velocidad, sin usar lecturas antiguas', () => {
  const ahora = Date.now()
  const fecha = new Date(ahora).toISOString()
  const reciente = { placa: 'AB538RM', ultimoReporte: fecha, posicionEn: fecha }
  assert.match(vehicleMarkerSvg({ ...reciente, ignition: true }, true, ahora), />Encendido<\/text>/u)
  assert.match(vehicleMarkerSvg({ ...reciente, ignition: false }, true, ahora), />Apagado<\/text>/u)
  assert.doesNotMatch(vehicleMarkerSvg(reciente, true, ahora), /Sin velocidad GPS|Motor sin dato/u)
  assert.doesNotMatch(vehicleMarkerSvg({ ...reciente, ignition: false }, true, ahora + 360_000), />Apagado<\/text>/u)
})

test('mapas aceptan coordenadas cero y rechazan coordenadas inválidas', () => {
  assert.equal(validPosition({ lat: 0, lng: 0 }), true)
  for (const v of [{ lat: null, lng: 0 }, { lat: NaN, lng: 0 }, { lat: 91, lng: 0 }, { lat: 0, lng: 181 }]) assert.equal(validPosition(v), false)
})
