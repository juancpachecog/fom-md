/** Deja el texto en la forma de los nombres: minúsculas, sin acentos ni signos. */
export function clave(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/gu, '')
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-|-$/gu, '')
}

export function marcaCatalogo(marca) {
  const nombre = clave(marca)
  return nombre === 'chevy' ? 'chevrolet' : nombre
}

/** Sin guiones: «F150», «F 150» y «F-150» son el mismo modelo. */
const junto = (texto) => texto.replace(/-/gu, '')

/** La silueta de cada tipo de vehículo; «otro» (o sin tipo) va como camioneta. */
const SILUETA = { camioneta: 'silueta-camioneta', camion: 'silueta-camion', auto: 'silueta-auto' }

/**
 * La foto sin fondo de una marca y modelo y, si no la hay, la silueta de su
 * tipo. Siempre devuelve una imagen: `{ url, silueta }`.
 *
 * El modelo casa por INCLUSIÓN («Hilux 4x4 doble cabina» encuentra
 * `toyota-hilux`), porque los modelos se escriben a mano al dar de alta.
 */
export function buscarModelo(marca, modelo, tipo, catalogo) {
  const m = marcaCatalogo(marca)
  const mod = junto(clave(modelo))
  if (m && mod) {
    const k = Object.keys(catalogo).find((c) => c.startsWith(`${m}-`) && !c.startsWith('silueta-') && mod.includes(junto(c.slice(m.length + 1))))
    if (k) return { url: catalogo[k], silueta: false }
  }
  const s = SILUETA[tipo] ?? SILUETA.camioneta
  return { url: catalogo[s] ?? null, silueta: true }
}
