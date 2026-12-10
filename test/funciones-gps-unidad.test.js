import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'vite'
import { senalesTramaDeUnidad } from '../src/panel/datos/gpsAutodeteccion.js'

test('los sensores del montaje vigente conservan puerta cerrada, contacto, unidades y vigencia', async () => {
  const [bundle] = await build({
    configFile: false,
    envFile: false,
    logLevel: 'silent',
    build: { write: false, lib: {
      entry: fileURLToPath(new URL('../src/panel/datos/funcionesInstalacion.js', import.meta.url)),
      formats: ['es'],
      fileName: 'funciones-gps',
    } },
  })
  const { filasFuncionesGps } = await import(`data:text/javascript;base64,${Buffer.from(bundle.output[0].code).toString('base64')}`)
  const instante = '2026-12-10T15:00:00Z'
  const item = (functionId, semanticKey, lastObservation, datos = {}) => ({
    functionId, semanticKey, instance: 1, selected: true, direction: 'observation', installationVersion: 3,
    freshnessBasis: 'received_at', lastObservation: { quality: 'valid', receivedAt: instante, ...lastObservation }, ...datos,
  })
  const actual = { assignmentId: 'equipo-actual', isCurrent: true, installationVersion: 3, items: [
    item('11-1', 'door.open', { valueKind: 'boolean', booleanValue: false }),
    item('11-2', 'door.open', { valueKind: 'boolean', booleanValue: true }, { instance: 2, freshness: 'stale' }),
    item('12-1', 'ignition.acc', { valueKind: 'boolean', booleanValue: true }),
    item('13-1', 'battery.level', { valueKind: 'numeric', numericValue: 72 }, { unit: 'percent' }),
    item('14-1', 'fuel.level', { valueKind: 'numeric', numericValue: 80, historicalOnly: true }),
    item('15-1', 'door.open', { valueKind: 'boolean', booleanValue: true }, { installationVersion: 2 }),
  ] }
  const filas = filasFuncionesGps(actual.assignmentId, actual)
  assert.deepEqual(filas.map(({ etiqueta, valor }) => [etiqueta, valor]), [
    ['Puerta 1', 'Cerrada'], ['Puerta 2', 'Abierta'], ['Contacto (ACC)', 'Contacto activo'], ['Batería', '72%'], ['Combustible', 'Sin lectura'],
  ])
  assert.equal(filas[1].vigencia, 'Lectura anterior')
  assert.equal(filas[1].instante, instante)
  assert.equal(filas[4].instante, null)
  assert.deepEqual(filasFuncionesGps('otra-unidad', actual), [])
  assert.deepEqual(filasFuncionesGps(actual.assignmentId, { ...actual, isCurrent: false }), [])
})

test('los sensores tienen un acceso en el centro de control y en el expediente web y móvil', () => {
  const centro = readFileSync(new URL('../src/panel/modulos/CentroControl.jsx', import.meta.url), 'utf8')
  const ficha = readFileSync(new URL('../src/panel/comp/FichaUnidad.jsx', import.meta.url), 'utf8')
  const sensores = readFileSync(new URL('../src/panel/comp/FuncionesGpsUnidad.jsx', import.meta.url), 'utf8')
  const portada = readFileSync(new URL('../src/panel/glass/Expediente.jsx', import.meta.url), 'utf8')
  const pestanas = readFileSync(new URL('../src/panel/glass/PestanasUnidad.jsx', import.meta.url), 'utf8')
  const expediente = readFileSync(new URL('../src/panel/modulos/ExpedienteVehiculo.jsx', import.meta.url), 'utf8')
  assert.match(centro, /instalacionGpsId=\{unidadDetalle\?\.instalacionGpsId\}/u)
  assert.match(centro, /detalle\.datos\?\.contexto === contextoGps/u)
  assert.match(ficha, /enControl && <AccesoSensoresGps/u)
  assert.match(ficha, /className="fc-acciones"[\s\S]*?\{accesoSensores\}/u)
  assert.match(ficha, /className="fleet-actions"[\s\S]*?\{accesoSensores\}/u)
  assert.match(sensores, /!esGestor\(perfil\) \|\| !empresa/u)
  assert.match(sensores, /aria-haspopup="dialog"/u)
  assert.match(sensores, /Sin sensores configurados/u)
  assert.match(portada, /<AccesoSensoresGps unidad=\{v\}/u)
  assert.match(pestanas, /<AccesoSensoresGps unidad=\{v\}/u)
  assert.match(expediente, /<FranjaFichaMovil[^\n]+\/>\s*<AccesoSensoresGps unidad=\{v\}/u)
})

test('la trama complementa los sensores configurados con lecturas válidas del montaje vigente', () => {
  const recibido = '2026-12-10T17:40:46.336Z'
  const ahora = Date.parse('2026-12-10T17:42:00Z')
  const valido = { quality: 'valid', interpretation: 'implemented', receivedAt: recibido, freshness: 'fresh' }
  const snapshot = { privatePosition: true, reviewVersion: 'gps.frame-review.v1', identityMatches: true, signals: [
    { ...valido, key: 'door.open', value: false },
    { ...valido, key: 'ignition.acc', value: true },
    { ...valido, key: 'battery.level', value: 100, receivedAt: '2026-11-15T12:00:00Z' },
    { ...valido, key: 'fuel.level', value: 45, quality: 'contradictory' },
    { ...valido, key: 'navigation.speed', value: 0, unit: 'kph', freshness: 'stale' },
  ] }
  const tipos = new Set(['ignition.acc'])
  const filas = senalesTramaDeUnidad(snapshot, '2026-11-27T22:15:30Z', tipos, ahora)
  assert.deepEqual(filas.map(({ tipo, valor, vigencia }) => [tipo, valor, vigencia]), [
    ['door.open', 'Cerrada', null], ['navigation.speed', '0 km/h', 'Lectura anterior'],
  ])
  assert.equal(filas[0].instante, recibido)
  assert.deepEqual(senalesTramaDeUnidad({ ...snapshot, identityMatches: false }, recibido, tipos, ahora), [])
  assert.deepEqual(senalesTramaDeUnidad(snapshot, null, tipos, ahora), [])
})
