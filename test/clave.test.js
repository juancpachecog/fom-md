import test from 'node:test'
import assert from 'node:assert/strict'
import { generarClaveTemporal, validarClave, MIN_CLAVE } from '../src/lib/clave.js'

test('mínimo de 16 caracteres, el de fom-core', () => {
  assert.equal(MIN_CLAVE, 16)
  assert.equal(validarClave('Ab1!xyzwvut'), 'La contraseña debe tener al menos 16 caracteres.')
  assert.equal(validarClave('Ab1!xyzwvutsrqpo'), null)
})
test('exige mayúscula, número y símbolo', () => {
  assert.match(validarClave('ab1!xyzwvutsrqpo'), /mayúscula/)
  assert.match(validarClave('Abc!xyzwvutsrqpo'), /número/)
  assert.match(validarClave('Abc1xyzwvutsrqpo'), /símbolo/)
})
test('rechaza repeticiones y el propio correo', () => {
  assert.match(validarClave('Aaa1!xyzwvutsrqp'), /tres veces/)
  assert.match(validarClave('Marco1!xyzwvutsr', 'marco@fom.app'), /correo/)
  assert.equal(validarClave('Rt7#k-Pq2r-X9tz', 'marco@fom.app'), 'La contraseña debe tener al menos 16 caracteres.')
  assert.equal(validarClave('Rt7#k-Pq2r-X9tzW', 'marco@fom.app'), null)
})
test('una frase larga con una palabra común sí es válida', () => {
  assert.equal(validarClave('Clave-nueva-segura-2026'), null)
})
test('no admite espacios en los extremos ni claves enormes', () => {
  assert.match(validarClave(' Ab1!xyzwvutsrqpo'), /espacios/)
  assert.match(validarClave('Ab1!' + 'x'.repeat(130)), /128/)
})

test('la clave temporal se vuelve a generar si el primer intento tiene caracteres repetidos', t => {
  const aleatorio = globalThis.crypto.getRandomValues.bind(globalThis.crypto)
  // La primera mezcla deja una secuencia de letras A. Después se usa el generador normal.
  let llamadas = 0
  t.mock.method(globalThis.crypto, 'getRandomValues', bytes => {
    llamadas += 1
    return llamadas <= 39 ? bytes.fill(0) : aleatorio(bytes)
  })
  const correo = 'persona@example.com'
  const clave = generarClaveTemporal(correo)
  assert.ok(llamadas > 39)
  assert.equal(validarClave(clave, correo), null)
})
