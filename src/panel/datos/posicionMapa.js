/** Posición de presentación compartida por todas las vistas de flota. */
export function conPosicionPorRecepcion(unidad) {
  if (unidad.posicionMapaRecibidaEn === unidad.recepcionMapa?.position?.receivedAt && unidad.posicionMapaRecibidaEn) return unidad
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
  const trayectoriaRecepcion = (observacion.trail ?? []).map(p => ({
    lat: p.latitude, lng: p.longitude, hora: p.receivedAt,
  }))
  return {
    ...conRecepcion,
    lat: posicion.latitude,
    lng: posicion.longitude,
    ubicacionTexto: null,
    posicionMapaRecibidaEn: posicion.receivedAt,
    posicionMapaCalidad: reciente ? 'estimada' : 'anterior',
    posicionEn: posicion.receivedAt,
    velocidadKmh: null,
    trayectoriaRecepcion,
    rumbo: rumboDeTrayectoria(trayectoriaRecepcion),
    ignition: null,
    estadoMarcha: null,
  }
}

const rad = grados => grados * Math.PI / 180

export function rumboDeTrayectoria(puntos) {
  const fin = puntos.at(-1)
  if (!fin) return null
  for (let i = puntos.length - 2; i >= 0; i--) {
    const inicio = puntos[i]
    const segundos = (Date.parse(fin.hora) - Date.parse(inicio.hora)) / 1000
    if (!(segundos > 0 && segundos <= 120)) break
    const este = rad(fin.lng - inicio.lng) * Math.cos(rad((inicio.lat + fin.lat) / 2))
    const norte = rad(fin.lat - inicio.lat)
    if (Math.hypot(este, norte) * 6371000 >= 20) return (Math.atan2(este, norte) * 180 / Math.PI + 360) % 360
  }
  return null
}

export function procedenciaMapa(unidad, historial, colaReciente) {
  const puntos = unidad?.posicionMapaRecibidaEn ? unidad.trayectoriaRecepcion ?? [] : historial
  let inicio = puntos.length - 1
  while (inicio > 0) {
    const a = puntos[inicio - 1], b = puntos[inicio]
    const segundos = (Date.parse(b.hora) - Date.parse(a.hora)) / 1000
    if (!(segundos > 0 && segundos <= 120) || a.gpsId !== b.gpsId || a.baseHora !== b.baseHora) break
    inicio--
  }
  const tramo = puntos.slice(inicio)
  const cola = colaReciente(tramo)
  return cola.puntos.length > 1 || rumboDeTrayectoria(tramo) === null
    ? cola : { puntos: tramo.slice(-12), ampliada: false }
}

export function orientarSeleccion(unidad, id, puntos) {
  if (unidad.id !== id || unidad.posicionMapaRecibidaEn) return unidad
  const ultimo = puntos.at(-1)
  if (!ultimo || ![ultimo.hora, ultimo.recibido].includes(unidad.posicionEn)) return unidad
  const rumbo = rumboDeTrayectoria(puntos)
  return rumbo === null ? unidad : { ...unidad, rumbo }
}

// El expediente puede abrirse sin listar la flota. Se consulta únicamente la
// unidad autorizada y se conserva la fecha de cada posición verificada.
export async function posicionDeFicha(unidad, equipo, leer) {
  if (unidad.recepcionMapa) return conPosicionPorRecepcion(unidad)
  if (equipo?.protocolFamily !== 'meitrack-t399' || !unidad.id || equipo.vehicleId !== unidad.id || !equipo.id) return unidad
  const desde = new Date(Date.now() - 600000).toISOString()
  const datos = await leer(unidad.id, 120, desde).catch(() => null)
  const puntos = []
  for (const p of datos?.positions ?? []) {
    if (p.vehicleId !== unidad.id || p.gpsDeviceId !== equipo.id ||
        p.source !== 'verified_reception' || !p.positionValid) break
    puntos.push({ latitude: p.latitude, longitude: p.longitude, receivedAt: p.receivedAt })
    if (p.segmentStart) break
  }
  const position = puntos[0]
  if (!position) return unidad
  return conPosicionPorRecepcion({ ...unidad, recepcionMapa: {
    quality: 'received_live', lastReceivedAt: position.receivedAt, position, trail: puntos.reverse(),
  } })
}
