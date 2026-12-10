// Ilustraciones cenitales en el mismo sistema de coordenadas que el marcador.
// Solo devolvemos geometría del catálogo, nunca texto de la API dentro del SVG.
const normalizar = valor => String(valor ?? '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/gu, '').replace(/[^a-z0-9]/gu, '')

const modelos = [
  ['corolla-cross', /corollacross/],
  ['corolla', /corolla/],
  ['sedan', /lancer|camry|cruze|aveo|civic|sentra|yaris|fiesta|elantra|mazda3/],
  ['hilux', /hilux/],
  ['pickup', /silverado|ranger|raptor|f150|f250|f350|frontier|l200|dmax|tacoma|amarok|tundra|colorado|ram1500/],
  ['suv', /explorer|fortuner|4runner|rav4|cherokee|js8|landcruiser|prado|tahoe|tucson|cx5|sportage|patrol/],
  ['camion', /granite|t800|aumark|x200|npr|nhr|actros|cargo|volteo|gandola/],
  ['furgon', /daily|sprinter|transit|hiace|ducato|master|kangoo/],
]

export function perfilCenital({ marca, modelo, tipo }) {
  const nombre = normalizar(modelo)
  const modeloConocido = modelos.find(([, patron]) => patron.test(nombre))
  if (modeloConocido) return modeloConocido[0]
  const clase = normalizar(tipo)
  if (/pickup|doblecabina/.test(clase)) return 'pickup'
  if (/camioneta|suv|todoterreno|crossover/.test(clase)) return 'suv'
  if (/camion|tracto|pesado|carga/.test(clase) || /^(mack|kenworth|freightliner)$/.test(normalizar(marca))) return 'camion'
  if (/bus|van|furgon/.test(clase)) return 'furgon'
  if (/moto/.test(clase)) return 'moto'
  return 'sedan'
}

const turismo = `
  <path fill="#e1e9f2" stroke="#081829" stroke-width="1.6" d="M16 25Q16 18 26 18T36 25L37 52Q37 62 26 62T15 52Z"/>
  <path fill="#fff" d="M18 24Q26 18 34 24L33 29Q26 27 19 29ZM20 39H32V49H20Z"/>
  <path fill="#20364e" d="M17 31Q26 27 35 31L32 38Q26 36 20 38ZM17 35L19 39V48L17 51ZM35 35L33 39V48L35 51ZM20 49H32L35 55Q26 58 17 55Z"/>
  <path stroke="#f85757" stroke-width="2.6" d="M17 57L22 59M35 57L30 59"/>`
const cabina = `
  <path fill="#e7ecf1" stroke="#0a2036" stroke-width="1.7" d="M14 22Q14 16 26 16T38 22V61Q38 64 34 64H18Q14 64 14 61Z"/>
  <path fill="#fff" d="M17 22Q26 18 35 22V28H17Z"/>
  <path fill="#1c3249" d="M16 30Q26 27 36 30L33 36H19ZM16 33L19 38V46L16 48ZM36 33L33 38V46L36 48Z"/>
  <path stroke="#fd6262" stroke-width="3" d="M16 58V62M36 58V62"/>`
const caja = `<path fill="#263b50" d="M16 46H36V60H16Z"/><path stroke="#66798f" stroke-width="1.5" d="M20 48V58M24 48V58M28 48V58M32 48V58"/>`
const techo = `<path fill="#fff" d="M20 38H32V54H20Z"/><path fill="#243b54" d="M17 54H35V59H17Z"/><path stroke="#718599" stroke-width="1.5" d="M18 37V55M34 37V55"/>`
const formas = {
  sedan: turismo,
  corolla: turismo + `<path fill="#415872" d="M18 22Q26 18 34 22L30 23H22Z"/><path stroke="#849bb3" d="M18 28L21 24M34 28L31 24M19 57H33"/>`,
  pickup: cabina + caja,
  hilux: cabina + caja + `<path stroke="#8195a6" stroke-width="2" d="M20 19H32M17 47L20 52M35 47L32 52"/><path fill="#38516a" d="M19 42H33V45H19Z"/>`,
  suv: cabina + techo,
  'corolla-cross': cabina + techo + `<rect fill="#374f66" x="20" y="38" width="12" height="8" rx="2"/>`,
  camion: `<rect x="13" y="14" width="26" height="53" rx="4" fill="#e9eef3" stroke="#0c1a2d" stroke-width="2"/>
    <path fill="#22394d" d="M15 18Q26 16 37 18L35 24H17ZM13 31H39V35H13Z"/>
    <path fill="#b8c9d9" stroke="#fff" d="M16 36H36V64H16Z"/>
    <path stroke="#8499ab" d="M19 38V62M23 38V62M27 38V62M31 38V62M35 38V62"/>
    <path stroke="#ff6464" stroke-width="3" d="M14 65H20M32 65H38"/>`,
  furgon: cabina + `<path fill="#fff" d="M19 37H33V59H19Z"/><path stroke="#9fb1c1" stroke-width="2" d="M21 39V57M26 39V57M31 39V57"/>`,
  moto: `<path stroke="#0d1925" stroke-width="7" stroke-linecap="round" d="M26 23V58"/><path stroke="#edf4fe" stroke-width="4" d="M16 31H36M26 24V55"/><ellipse cx="26" cy="40" rx="6" ry="10" fill="#dae5f1" stroke="#182b42"/><circle cx="26" cy="40" r="4" fill="#233d59"/>`,
}

export function vehiculoCenital(v) {
  const perfil = perfilCenital(v)
  const espejos = perfil === 'moto' ? '' : '<path d="M12 33L17 34M40 33L35 34" stroke="#b5c7d7" stroke-width="3" stroke-linecap="round"/>'
  return `<g data-carroceria="${perfil}">${espejos}${formas[perfil]}</g>`
}
