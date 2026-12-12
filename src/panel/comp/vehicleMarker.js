import { vehiculoCenital } from './vehiculoCenital.js'
import { estadoUnidad } from '../datos/estadoUnidad.js'
import { textoMotor } from '../datos/sinSenal.js'
import { nombreUnidad, textoUnidad } from '../datos/nombreUnidad.js'
import { normalizarPlaca } from '../datos/placas.js'
import { etiquetaPosicionMapa } from '../datos/posicionMapa.js'

export const MARKER_SIZE = [174, 76]
export const MARKER_ANCHOR = [26, 40]
const COLORS = { verde: '#35e888', azul: '#5aa9ff', ambar: '#ffbf43', gris: '#a1afbf' }
export const escapeXml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]))

/** SVG shared by Leaflet, Google Maps and the schematic fallback. No HTML from API. */
export function vehicleMarkerSvg(vehicle, selected = false, ahora = Date.now()) {
  const status = estadoUnidad(vehicle, ahora)
  const motor = textoMotor(vehicle.ignition, status.senal, ahora)
  const texto = status.clave === 'reportando' && motor ? motor : status.texto
  // Sin señal o sin ubicación, el tiempo va en una segunda línea chica debajo (como en la app):
  // el cartel no se ensancha, las tres líneas se aprietan dentro del mismo alto.
  const callada = status.clave === 'sin_senal' || status.clave === 'sin_ubicacion'
  const tiempo = !callada ? ''
    : escapeXml(status.clave === 'sin_senal' ? status.senal.hace : status.senal.texto.split(' · ')[1])
  const color = COLORS[status.color]
  const accent = selected ? '#168fff' : color
  const heading = Number.isFinite(vehicle.rumbo) ? ((vehicle.rumbo % 360) + 360) % 360 : null
  const plate = normalizarPlaca(textoUnidad(vehicle.placa)) || nombreUnidad(vehicle)
  const label = escapeXml(plate.length > 15 ? plate.slice(0, 14) + '…' : plate)
  const ancho = callada || status.clave === 'reportando' ? 125 : Math.max(97, Math.min(125, plate.length * 8 + 34))
  const detalle = etiquetaPosicionMapa(vehicle) || tiempo || (selected && status.senal.clave === 'reportando' ?
    (status.clave === 'reportando' ? (motor ? 'Sin velocidad GPS' : 'Motor sin dato') : (motor || 'Motor sin dato')) : '')
  const alto = detalle ? 49 : 43
  const fondo = selected ? '#0965cb' : '#0c1e32'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="174" height="76" viewBox="0 0 174 76" overflow="visible">
    <g class="fleet-marker-label" transform="translate(9 0)" font-family="system-ui,sans-serif">
      <rect x="46" y="7" width="${ancho}" height="${alto}" rx="14" fill="#030d18" fill-opacity=".3"/>
      <rect x="46" y="4" width="${ancho}" height="${alto}" rx="14" fill="${fondo}" stroke="${selected ? '#81ccff' : '#57748f'}" stroke-width="1.2"/>
      <circle cx="58" cy="18" r="3.8" fill="${color}"/>
      <text x="67" y="22" fill="#fff" font-size="${plate.length > 11 ? 10 : 13}" font-weight="700"${plate.length > 11 ? ' textLength="96" lengthAdjust="spacingAndGlyphs"' : ''}>${label}</text>
      <text x="57" y="${detalle ? 35 : 39}" fill="${selected ? '#ffffff' : '#d6e6f4'}" font-size="11">${escapeXml(texto)}</text>
      ${detalle ? `<text x="57" y="47" fill="${selected ? '#e6f2ff' : '#b7c7d9'}" font-size="9">${detalle}</text>` : ''}
    </g>
    <g class="fleet-marker-fix">
      <circle cx="26" cy="40" r="27" fill="${accent}" fill-opacity="${selected ? '.28' : '.07'}"/>
      <g${heading == null ? '' : ' class="fleet-marker-bearing"'}><g transform="rotate(${heading ?? 0} 26 40)">
        ${selected ? '<rect x="10" y="12" width="32" height="56" rx="13" fill="#1272c5" stroke="#168fff" stroke-width="2"/>' : ''}
        ${vehiculoCenital(vehicle)}
        ${heading == null ? '' : `<path d="M26 4 L32 13 L26 11 L20 13Z" fill="${color}" stroke="#08223c" stroke-width="1.5"/>`}
      </g></g>
      <circle cx="38" cy="55" r="5.8" fill="${color}" stroke="#0b1c2c" stroke-width="2"/>
    </g>
  </svg>`

}

export const vehicleMarkerUrl = (vehicle, selected) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(vehicleMarkerSvg(vehicle, selected))}`

export function validPosition(v) {
  return Number.isFinite(v?.lat) && Number.isFinite(v?.lng) && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180
}
