export const IMAGEN_RESPALDO = 'fom-imagen-satelital'
export const LUGARES_RESPALDO = 'fom-lugares'

const SERVICIOS_ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const CREDITOS_IMAGEN = 'Esri, Vantor, Earthstar Geographics y la comunidad GIS'
const CREDITOS_REFERENCIA = 'Esri, HERE, Garmin, © OpenStreetMap contributors y la comunidad GIS'

export function sateliteRespaldo({ permitirEsri, url, atribucion }, lugares = false) {
  const configurada = Boolean(url && atribucion)
  if (!configurada && !permitirEsri) return null

  const sources = {}
  const layers = []
  const agregar = (id, tiles, attribution, paint = {}, layout = {}) => {
    sources[id] = { type: 'raster', tiles: [tiles], tileSize: 256, maxzoom: 19, attribution }
    layers.push({ id, type: 'raster', source: id, layout, paint: { 'raster-fade-duration': 0, ...paint } })
  }
  agregar(IMAGEN_RESPALDO, configurada ? url : `${SERVICIOS_ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, configurada ? atribucion : CREDITOS_IMAGEN)
  if (!configurada) {
    agregar('fom-vias', `${SERVICIOS_ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`, CREDITOS_REFERENCIA, {
      'raster-saturation': -1,
      'raster-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.2, 14, 0.33, 17, 0.52],
    })
    agregar(LUGARES_RESPALDO, `${SERVICIOS_ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, CREDITOS_REFERENCIA,
      { 'raster-saturation': -0.7, 'raster-opacity': 0.7 }, { visibility: lugares ? 'visible' : 'none' })
  }
  return { version: 8, sources, layers }
}
