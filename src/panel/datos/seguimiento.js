// Una clave primitiva evita recentrar por cambios de hora, estado o de otra unidad.
export function claveSeguimiento(id, unidad) {
  if (id == null || unidad?.id !== id) return null
  const { lat, lng } = unidad
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return id + '/' + lat + '/' + lng
}