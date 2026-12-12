import { useMemo } from 'react'
import { useDatos } from '../useDatos'
import { api, HAY_API } from './api'
import repo from './repo'
import { hoyISO } from './formato'
import { unidadesSinDiariaHoy } from './inspeccionesHoy'

export const ACCESOS_PENDIENTES = [
  { ruta: 'mantenimiento', icono: 'llave', titulo: 'Mantenimiento' },
  { ruta: 'alertas', icono: 'campana', titulo: 'Alertas nuevas' },
  { ruta: 'inspecciones', icono: 'inspeccion', titulo: 'Sin inspección' },
  { ruta: 'documentos', icono: 'documento', titulo: 'Documentos' },
]

const sumar = (a, b) => a == null && b == null ? null : (a ?? 0) + (b ?? 0)

// Ignora resultados de la empresa anterior mientras llega la nueva lectura.
function useLectura(clave, leer, intervalo) {
  const lectura = useDatos(async () => clave ? { clave, valor: await leer() } : null,
    [clave], clave ? intervalo : 0)
  if (lectura.datos?.clave === clave) return { ...lectura, datos: lectura.datos.valor }
  return { ...lectura, datos: null, estado: lectura.estado === 'error' ? 'error' : 'cargando' }
}

const intervalosFlota = { '/panel/mapa': 15000, '/panel': 30000, '/panel/flota': 30000 }

// La cuenta personal solo lee su mapa. El conductor usa su propia unidad.
export function usePendientesPanel(clave, avisos, ruta, operativo) {
  const empresa = operativo ? clave : null
  const resumen = useLectura(empresa, () => HAY_API ? api.resumenOperacion().then(r => r ?? {}) : repo.resumen(), 60000)
  const posicionMapa = ruta === '/panel/mapa'
  const claveFlota = clave && (posicionMapa ? `${clave}:mapa` : clave)
  const vehiculos = useLectura(claveFlota, () => repo.vehiculos.listar({ posicionMapa }), intervalosFlota[ruta] ?? 180000)
  const inspecciones = useLectura(empresa, () => {
    const hoy = hoyISO()
    return repo.inspecciones.listar({ desde: hoy, hasta: hoy })
  }, 180000)
  const fecha = hoyISO()
  const faltantes = useMemo(() => {
    if (!vehiculos.datos || !inspecciones.datos) return null
    const faltan = unidadesSinDiariaHoy(vehiculos.datos, inspecciones.datos, fecha)
    if (vehiculos.datos.incompleta || inspecciones.datos.incompleta) faltan.incompleta = true
    return faltan
  }, [vehiculos.datos, inspecciones.datos, fecha])
  const fallo = [vehiculos, inspecciones].find(l => l.estado === 'error')
  const pendientes = {
    datos: faltantes,
    estado: fallo ? 'error' : faltantes ? 'ok' : 'cargando',
    error: fallo?.error,
    recargar: () => Promise.all([vehiculos.recargar(), inspecciones.recargar()]),
  }
  const r = resumen.datos ?? {}
  const numeros = { alertas: avisos }
  if (clave && resumen.estado === 'ok') {
    numeros.mantenimiento = sumar(r.odtAbiertas, r.odtEnRevision)
    numeros.documentos = sumar(r.docsVencidos, r.docsPorVencer)
  }
  if (pendientes.estado === 'ok') numeros.inspecciones = faltantes.length
  return { resumen, vehiculos, inspecciones, pendientes, numeros }
}
