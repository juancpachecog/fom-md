// ============================================================
// FOTOS SIN FONDO de cada modelo (T-170), para «Mi unidad» en el teléfono
// ------------------------------------------------------------
// Las mismas que la app (`foto-sin-fondo.tsx`), con los mismos nombres:
// `src/assets/vehiculos/<marca>-<modelo>.png`, lienzo 800 × 500 (8:5), tres
// cuartos delantero izquierdo, el suelo al 92 % del alto y su sombra ya puesta
// (quien las monta no les añade otra). Lo que no tenga foto cae en la silueta
// de su tipo: `silueta-camioneta`, `silueta-camion`, `silueta-auto`.
// Para añadir un modelo basta dejar su WebP o PNG en la carpeta: Vite los recoge solos.
// ============================================================

import { buscarModelo } from './modeloCatalogo'
export { clave, marcaCatalogo } from './modeloCatalogo'


const archivos = import.meta.glob('../../assets/vehiculos/*.{png,webp,jpg}', { eager: true, import: 'default' })

/** Por nombre de archivo sin extensión: { 'toyota-hilux': url, 'silueta-auto': url, … }. */
const CATALOGO = Object.fromEntries(
  Object.entries(archivos).sort(([a],[b]) => prioridad(a) - prioridad(b))
    .map(([ruta, url]) => [ruta.split('/').pop().replace(/\.(?:png|webp|jpg)$/u, ''), url]),
)

// Prioriza fotos reales (JPG), luego ilustraciones optimizadas y por último PNG.
function prioridad(ruta) {
  return ruta.endsWith('.jpg') ? 2 : Number(ruta.endsWith('.webp'))
}

/** Proporción del lienzo de las fotos (ancho / alto). */
export const PROPORCION_FOTO = 8 / 5

export function fotoSinFondo(marca, modelo, tipo = null, catalogo = CATALOGO) {
  return buscarModelo(marca, modelo, tipo, catalogo)
}
