import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contarEmpresas, soloOperativas } from '../src/panel/datos/contarEmpresas.js'

test('las archivadas y el respaldo quedan fuera del conteo de servicio', () => {
  const lista = [{ estado:'active', servicioActivo:true }, { estado:'suspended', servicioActivo:false },
    { estado:'archived', servicioActivo:false }, { respaldo:true }]
  assert.deepEqual(soloOperativas(lista), lista.slice(0,2))
  assert.deepEqual(contarEmpresas(lista), {operativas:2, activas:1, suspendidas:1})
})