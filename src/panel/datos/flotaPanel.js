import { estadoUnidad } from './estadoUnidad.js'

const estados = ['en_marcha', 'parada', 'sin_senal', 'sin_ubicacion', 'sin_gps', 'reportando']

// Se respeta la misma instantánea de señal que ya usa la lista para pintar cada unidad.
function claveDe(unidad) {
  const senal = unidad.senal
  const clave = senal?.marcha ?? senal?.clave
  return estados.includes(clave) ? clave : estadoUnidad(unidad).clave
}

const normalizar = texto => String(texto ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase()

function coincide(v, texto) {
  return !texto || normalizar([v.placa, v.alias, v.numero, v.marca, v.modelo, v.conductorNombre, v.areaNombre, v.conductorPrincipalId ? '' : 'Sin conductor']
    .join(' ')).includes(texto)
}

export function coincideUnidad(unidad, consulta) {
  return coincide(unidad, normalizar(consulta))
}

/** Los filtros de área y texto afectan tanto al total como a los estados. */
export function agruparFlota(unidades, { areaId = '', consulta = '' } = {}) {
  const grupos = new Map(['', ...estados].map(clave => [clave, []]))
  const texto = normalizar(consulta)
  for (const unidad of unidades ?? []) {
    if ((areaId && unidad.areaId !== areaId) || !coincide(unidad, texto)) continue
    grupos.get('').push(unidad)
    grupos.get(claveDe(unidad)).push(unidad)
  }
  return grupos
}

/** Sin señal, sin ubicación y sin GPS no confirman movimiento ni detención. */
export function resumenFlota(unidades) {
  let enMarcha = 0
  let detenidas = 0
  for (const unidad of unidades ?? []) {
    const clave = claveDe(unidad)
    if (clave === 'en_marcha') enMarcha++
    if (clave === 'parada') detenidas++
  }
  const total = unidades?.length ?? 0
  return { total, enMarcha, detenidas, sinReportar: total - enMarcha - detenidas }
}

export const ESTADOS_RESUMEN = [
  { id: 'en_marcha', estilo: 'marcha', nombre: 'En marcha', clave: 'enMarcha' },
  { id: 'parada', estilo: 'parada', nombre: 'Detenidas', clave: 'detenidas' },
  { id: 'sin_reporte', estilo: 'sin', nombre: 'Sin reporte', clave: 'sinReportar' },
]

export function grupoResumen(unidad) {
  const clave = claveDe(unidad)
  return clave === 'en_marcha' || clave === 'parada' ? clave : 'sin_reporte'
}
