import { useState } from 'react'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { Tag } from './ui'
import { TarjetaManejo } from './ScoreManejo'
import { etiquetaManejo, manejoDe, tonoManejo } from '../datos/manejo'

/** Pastilla «49 · Atención» / «Sin km», con el mismo tono que la tabla del Resumen. */
export function PastillaManejo({ score }) {
  return <Tag color={tonoManejo(score)}>{etiquetaManejo(score)}</Tag>
}

/**
 * Pastilla de un conductor sacada del ranking de la empresa (lectura guardada unos minutos,
 * compartida por toda la pantalla). Si no se puede leer o no aparece, no se muestra nada.
 */
export function PastillaConductor({ userId, dias = 7 }) {
  const { datos } = useDatos(() => (userId ? repo.manejo.ranking({ dias }).catch(() => null) : Promise.resolve(null)), [userId, dias])
  const score = manejoDe(datos, userId)
  return score ? <PastillaManejo score={score} /> : null
}

/**
 * La tarjeta «Manejo» de una persona, con el selector 7 / 30 días.
 * - `propio`: el de la sesión. Para otro conductor se consulta su expediente.
 * - `inicial`: lo que la pantalla ya leyó para `diasInicial`; con eso no se vuelve a pedir
 *   (`cargandoInicial` mientras la pantalla todavía lo está leyendo).
 */
export default function ManejoConductor({ userId, propio = false, inicial, diasInicial = 7, cargandoInicial = false, error: errorInicial, ...resto }) {
  const [dias, setDias] = useState(diasInicial)
  const [reintento, setReintento] = useState(0)
  const usarInicial = inicial !== undefined && dias === diasInicial && reintento === 0
  const clave = JSON.stringify([dias, userId, propio, reintento])
  const carga = useDatos(async () => {
    if (usarInicial) return null
    const score = propio
      ? await repo.manejo.miScore({ dias })
      : await repo.manejo.scoreDe({ userId, dias })
    return { clave, score }
  }, [clave, usarInicial])
  const actual = carga.datos?.clave === clave
  const score = usarInicial ? inicial : actual ? carga.datos.score : null
  const error = usarInicial ? errorInicial : carga.estado === 'error' ? carga.error?.message : ''
  const cargando = usarInicial ? cargandoInicial : !error && (!actual || carga.estado === 'cargando')
  return <TarjetaManejo {...resto} score={score} dias={dias} alCambiarDias={setDias}
    cargando={cargando} error={error} alReintentar={error ? () => setReintento(n => n + 1) : undefined} />
}
