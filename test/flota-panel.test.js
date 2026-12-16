import test from 'node:test'
import assert from 'node:assert/strict'
import { agruparFlota, coincideUnidad, resumenFlota } from '../src/panel/datos/flotaPanel.js'

const flota = [
  { id: 1, placa: 'AB538RM', alias: 'Unidad Azul', numero: 'N-21', marca: 'Toyota', modelo: 'Hilux', conductorNombre: 'Ana Díaz', areaId: 'norte', senal: { clave: 'reportando', marcha: 'en_marcha' } },
  { id: 2, placa: 'AA900TX', modelo: 'Hilux', areaId: 'sur', senal: { clave: 'reportando', marcha: 'parada' } },
  { id: 3, alias: 'Auxiliar', areaId: 'norte', velocidadKmh: 90, senal: { clave: 'sin_senal' } },
  { id: 4, areaId: 'norte', senal: { clave: 'sin_ubicacion' } },
  { id: 5, areaId: 'sur', sinGps: true },
]

test('flota: cada unidad se cuenta en un único estado y el resumen cuadra con el mapa', () => {
  const grupos = agruparFlota(flota)
  assert.deepEqual([...grupos.keys()], ['', 'en_marcha', 'parada', 'sin_senal'])
  assert.deepEqual(grupos.get(''), flota)
  assert.deepEqual([...grupos.values()].slice(1).flat(), flota)
  assert.deepEqual(resumenFlota(flota), { total: 5, enMarcha: 1, detenidas: 1, sinReportar: 3 })
  assert.equal(grupos.get('sin_senal')[0], flota[2])
})

test('flota: el área y la búsqueda se aplican antes de contar, sin alterar el orden', () => {
  const grupos = agruparFlota(flota, { areaId: 'norte', consulta: ' HiLuX ' })
  assert.deepEqual(grupos.get(''), [flota[0]])
  assert.deepEqual(grupos.get('en_marcha'), [flota[0]])
  assert.deepEqual(grupos.get('parada'), [])
  assert.deepEqual(agruparFlota(flota, { areaId: 'sur' }).get(''), [flota[1], flota[4]])
  for (const texto of ['ab538', 'azUL', 'n-21', 'TOYOTA', 'hilux', 'DÍAZ', 'diaz', ' ']) {
    assert.equal(coincideUnidad(flota[0], texto), true, texto)
  }
  assert.deepEqual(agruparFlota(flota, { consulta: 'ANA DIAZ' }).get(''), [flota[0]])
  assert.equal(coincideUnidad(flota[4], 'null'), false)
})

test('flota: sin señal calculada se usa la regla de GPS, también con listas vacías', () => {
  const ahora = new Date().toISOString()
  const reciente = { ultimoReporte: ahora, posicionEn: ahora }
  const unidades = [{ ...reciente, movimientoConfirmadoEn: ahora, velocidadKmh: 3 }, { ...reciente, velocidadKmh: 2 }, { ...reciente, posicionEn: null }, {}, reciente]
  assert.deepEqual(resumenFlota(unidades), { total: 5, enMarcha: 1, detenidas: 2, sinReportar: 2 })
  assert.deepEqual(agruparFlota(unidades).get('sin_senal'), [unidades[2],unidades[3]])
  assert.deepEqual(agruparFlota(unidades).get('parada'), [unidades[1],reciente])
  assert.deepEqual(resumenFlota([]), { total: 0, enMarcha: 0, detenidas: 0, sinReportar: 0 })
  assert.ok([...agruparFlota([]).values()].every(grupo => grupo.length === 0))
})
