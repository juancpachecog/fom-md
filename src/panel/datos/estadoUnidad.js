export const ESTADOS_UNIDAD = [
  { clave: 'en_marcha', texto: 'En marcha', color: 'verde', tono: 'exito' },
  { clave: 'parada', texto: 'Detenido', color: 'ambar', tono: 'aviso' },
  { clave: 'sin_senal', texto: 'Sin señal', color: 'gris', tono: 'apagado' },
]

const [EN_MARCHA, DETENIDO, SIN_SENAL] = ESTADOS_UNIDAD

/** Estado operativo de la unidad con la telemetría disponible. */
export function estadoUnidad(v) {
  if (!v || v.conectado === false || v.soloRecepcion || (v.conectado == null && v.conexion === 'sin_senal'))
    return SIN_SENAL
  if (v.estadoMarcha === 'en_marcha' || (Number.isFinite(v.velocidadKmh) && v.velocidadKmh > 0))
    return EN_MARCHA
  if (v.estadoMarcha === 'parada' || v.velocidadKmh === 0)
    return DETENIDO
  return SIN_SENAL
}

export function contarEstadosUnidad(unidades) {
  const estados = { en_marcha: 0, parada: 0, sin_senal: 0 }
  for (const unidad of unidades) estados[estadoUnidad(unidad).clave]++
  return estados
}
