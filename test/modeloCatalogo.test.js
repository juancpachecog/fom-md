import test from 'node:test'
import assert from 'node:assert/strict'
import { buscarModelo } from '../src/panel/datos/modeloCatalogo.js'

const fotos = {
  'chevrolet-cruze': 'cruze.jpg',
  'mitsubishi-lancer': 'lancer.webp',
  'ford-explorer': 'explorer.webp',
  'toyota-camry': 'camry.webp',
  'silueta-auto': 'auto.png',
}

test('Chevy y Chevrolet comparten la misma referencia del Cruze', () => {
  for (const marca of ['CHEVY', ' Chevy ', 'Chevrolet']) {
    assert.deepEqual(buscarModelo(marca, 'CRUZE LT 2013', 'auto', fotos), { url: 'cruze.jpg', silueta: false })
  }
})

test('las otras marcas conservan su modelo y no reciben fotos ajenas', () => {
  for (const [marca, modelo, url] of [['MITSUBISHI', 'LANCER', 'lancer.webp'], ['Ford', 'Explorer', 'explorer.webp'], ['Toyota', 'Camry', 'camry.webp']]) {
    assert.deepEqual(buscarModelo(marca, modelo, 'auto', fotos), { url, silueta: false })
  }
  assert.deepEqual(buscarModelo('Toyota', 'Cruze', 'auto', fotos), { url: 'auto.png', silueta: true })
})
