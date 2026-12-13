const MIN_SEGUNDOS = 2
const MAX_SEGUNDOS = 120
const MIN_METROS = 20
const MAX_KMH = 160

/** Media entre dos posiciones consecutivas. Queda separada de la lectura del GPS. */
export function conVelocidadEstimada(puntos, distanciaM) {
  return puntos.map((punto, indice) => {
    if (Number.isFinite(punto.velocidadKmh) && punto.velocidadKmh >= 0) return punto
    const anterior = puntos[indice - 1]
    if (!anterior || !punto.gpsId || punto.gpsId !== anterior.gpsId ||
        punto.baseHora !== anterior.baseHora || anterior.indiceApi - punto.indiceApi !== 1) return punto
    if (![punto, anterior].every(p => Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
        Number.isFinite(p.lng) && Math.abs(p.lng) <= 180)) return punto
    const segundos = (Date.parse(punto.hora) - Date.parse(anterior.hora)) / 1000
    if (!Number.isFinite(segundos) || segundos < MIN_SEGUNDOS || segundos > MAX_SEGUNDOS) return punto
    const metros = distanciaM(anterior, punto)
    const estimada = metros * 3.6 / segundos
    if (!Number.isFinite(estimada) || metros < MIN_METROS || estimada > MAX_KMH) return punto
    return { ...punto, velocidadEstimadaKmh: estimada }
  })
}
