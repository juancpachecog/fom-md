// Regla de contraseña del panel web. Mismo contenido que `validarClave` de la app del conductor
// (fom-driver-juan/src/lib/validate.ts): hay que mantener las dos iguales.
// El mínimo es el de fom-core (16 a 256 caracteres): si fuera menor, la pantalla aceptaría claves
// que el servidor luego rechaza.
export const MIN_CLAVE = 16
export const MAX_CLAVE = 128
const COMUNES = ['password', 'contrasena', 'contraseña', 'qwerty', 'admin', 'clave', 'flotas', '12345', 'abcde', 'fom2026', 'samfor']

export const REGLAS_CLAVE = `Mínimo ${MIN_CLAVE} caracteres, con una mayúscula, un número y un símbolo (ej. !, @, #). Sin repetir tres iguales seguidos, sin claves comunes y sin tu correo.`

/** Devuelve el primer problema de la clave, o null si cumple. `correo` es opcional. */
export function validarClave(valor, correo = '') {
  const v = valor ?? ''
  if (v.length < MIN_CLAVE) return `La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`
  if (v.length > MAX_CLAVE) return `La contraseña no puede pasar de ${MAX_CLAVE} caracteres.`
  if (v !== v.trim()) return 'La contraseña no puede empezar ni terminar con espacios.'
  if (!/[A-Z]/.test(v)) return 'Incluye al menos una letra mayúscula.'
  if (!/\d/.test(v)) return 'Incluye al menos un número.'
  if (!/[^A-Za-z0-9]/.test(v)) return 'Incluye al menos un símbolo (ej. !, @, #).'
  if (/(.)\1\1/i.test(v)) return 'No repitas el mismo carácter tres veces seguidas.'
  const bajo = v.toLowerCase()
  if (v.length < 12 && COMUNES.some(c => bajo.includes(c))) return 'Esa clave corta es demasiado común: elige otra.'
  const usuario = String(correo).split('@')[0].toLowerCase()
  if (usuario.length >= 3 && bajo.includes(usuario)) return 'La contraseña no puede contener tu correo.'
  return null
}

const GRUPOS_CLAVE = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '!@#$%*-_',
]
const CARACTERES_CLAVE = GRUPOS_CLAVE.join('')

function indiceAleatorio(limite) {
  const bytes = new Uint32Array(1)
  globalThis.crypto.getRandomValues(bytes)
  return bytes[0] % limite
}

function unaClave() {
  const caracteres = GRUPOS_CLAVE.map((grupo) => grupo[indiceAleatorio(grupo.length)])
  while (caracteres.length < 20) caracteres.push(CARACTERES_CLAVE[indiceAleatorio(CARACTERES_CLAVE.length)])
  for (let i = caracteres.length - 1; i > 0; i -= 1) {
    const j = indiceAleatorio(i + 1)
    ;[caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]]
  }
  return caracteres.join('')
}

/** Una clave temporal que cumple las reglas del servidor (si por azar repite tres iguales, se saca otra). */
export function generarClaveTemporal(correo = '') {
  for (let i = 0; i < 20; i += 1) {
    const clave = unaClave()
    if (!validarClave(clave, correo)) return clave
  }
  throw new Error('No se pudo generar una contraseña válida. Inténtalo de nuevo.')
}
