import test from 'node:test'
import assert from 'node:assert/strict'
import { puedeRecibirUnidad, esGestor } from '../src/panel/roles.js'

test('La asignación incluye al supervisor y al conductor, sin cambiar su acceso', () => {
  for (const rol of ['conductor', 'supervisor', 'fleet_manager', 'supervisor_company', 'supervisor_personal']) {
    assert.equal(puedeRecibirUnidad({ rol, estado:'active' }), true)
    assert.equal(puedeRecibirUnidad({ rol, estado:'suspended' }), false)
  }
  assert.equal(esGestor({rol:'conductor'}), false)
  assert.equal(puedeRecibirUnidad({rol:'supervisor_company'}), true)
  for (const rol of ['operator', 'usuario', 'admin_fom', null]) {
    assert.equal(puedeRecibirUnidad({ rol, estado:'active' }), false)
  }
})
