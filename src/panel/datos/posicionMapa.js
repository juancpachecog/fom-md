/** La evidencia por recepción solo se aplica a la vista del mapa. */
export function conPosicionPorRecepcion(unidad) {
  const observacion = unidad.recepcionMapa
  if (!observacion || !['received_live', 'freshness_unknown'].includes(observacion.quality)) return unidad
  const recepcion = Date.parse(observacion.lastReceivedAt)
  if (!Number.isFinite(recepcion)) return unidad

  const posicion = observacion.position
  const recibidaEn = Date.parse(posicion?.receivedAt)
  const vigenteEn = Date.parse(unidad.posicionEn)
  const esMasNueva = Number.isFinite(recibidaEn) && recibidaEn <= recepcion &&
    (!Number.isFinite(vigenteEn) || recibidaEn > vigenteEn) &&
    Number.isFinite(posicion.latitude) && Math.abs(posicion.latitude) <= 90 &&
    Number.isFinite(posicion.longitude) && Math.abs(posicion.longitude) <= 180
  const ultimaRecepcion = Date.parse(unidad.ultimoReporte) >= recepcion ? unidad.ultimoReporte : observacion.lastReceivedAt
  const conRecepcion = { ...unidad, ultimoReporte: ultimaRecepcion, recepcionGpsAt: ultimaRecepcion }
  if (!esMasNueva) return conRecepcion

  const reciente = observacion.quality === 'received_live' && recibidaEn === recepcion
  return {
    ...conRecepcion,
    lat: posicion.latitude,
    lng: posicion.longitude,
    ubicacionTexto: null,
    posicionMapaRecibidaEn: posicion.receivedAt,
    posicionMapaCalidad: reciente ? 'estimada' : 'anterior',
    posicionEn: reciente ? posicion.receivedAt : unidad.posicionEn,
    velocidadKmh: null,
    rumbo: null,
    ignition: null,
    estadoMarcha: null,
  }
}

export function etiquetaPosicionMapa(unidad) {
  if (unidad.posicionMapaCalidad === 'estimada') return 'Ubicación estimada'
  if (unidad.posicionMapaCalidad === 'anterior') return 'Estimación anterior'
  return ''
}
