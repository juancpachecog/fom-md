import { fechaHora, desde } from '../datos/formato'
import { filasFuncionesGps, leerFuncionesInstalacion } from '../datos/funcionesInstalacion'
import { useDatos } from '../useDatos'

export default function FuncionesGpsUnidad({ instalacionId }) {
  const { datos, estado, errorRefresco } = useDatos(() => leerFuncionesInstalacion(instalacionId), [instalacionId], 30000)
  const sinAcceso = [401, 403, 404].includes(errorRefresco?.estado)
  const filas = estado === 'ok' && !sinAcceso ? filasFuncionesGps(instalacionId, datos) : []
  if (estado === 'error' || sinAcceso) return <p className="fleet-gps-aviso" role="status">No se pudieron consultar las funciones del GPS.</p>
  if (!filas.length) return null

  return <section className="fleet-gps" aria-label="Funciones del GPS">
    <h3>Funciones del GPS</h3>
    {errorRefresco && <p className="fleet-gps-aviso" role="status">No se pudo actualizar. Se muestran las últimas lecturas recibidas.</p>}
    <dl>{filas.map(({ id, etiqueta, valor, instante, vigencia }) => <div key={id}>
      <dt>{etiqueta}</dt>
      <dd>
        <strong>{valor}</strong>
        {instante && <small>
          {vigencia && `${vigencia} · `}
          <time dateTime={instante} title={fechaHora(instante)}>{desde(instante)}</time>
        </small>}
      </dd>
    </div>)}</dl>
  </section>
}
