import { useRef, useState } from 'react'
import repo from '../datos/repo'
import { Campo, Modal } from '../comp/ui'
import { TIPOS_UNIDAD } from '../datos/unidadEnEmpresa'
import { placaMayuscula } from '../datos/placas'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import './expediente-unidad.css'

const grupos = [
  ['Identificación en la flota', [
    ['placa', 'Placa', 20], ['codigo', 'Código de la unidad', 50],
    ['alias', 'Alias', 80], ['numero', 'Número interno', 30],
  ]],
  ['Datos del vehículo', [
    ['marca', 'Marca', 80], ['modelo', 'Modelo', 80], ['anio', 'Año'],
    ['tipo', 'Tipo de unidad'], ['vin', 'VIN o número de chasis', 17],
  ]],
]
const campos = grupos.flatMap(([, items]) => items)
const valorCampo = (v, k) => {
  const valor = k === 'numero' ? v.numeroFlota : k === 'alias' ? v.aliasRegistrado : v[k]
  if (valor === '—') return ''
  const texto = String(valor ?? '')
  return k === 'placa' ? placaMayuscula(texto) : texto
}

export default function EditarVehiculo({ unidad, alCerrar, alGuardar }) {
  const [inicial] = useState(() => Object.fromEntries(campos.map(([k]) => [k, valorCampo(unidad, k)])))
  const [valores, setValores] = useState(inicial)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [revisando, setRevisando] = useState(false)
  const enCurso = useRef(false)
  const cambios = campos.some(([k]) => valores[k].trim() !== inicial[k].trim())
  const cambiar = (clave, valor) => setValores(previos => ({
    ...previos,
    [clave]: ['placa', 'vin'].includes(clave) ? placaMayuscula(valor) : valor,
  }))

  async function guardar(e) {
    e.preventDefault()
    if (enCurso.current || !cambios) return
    if (!revisando) {
      setError('')
      setRevisando(true)
      return
    }
    enCurso.current = true
    setOcupado(true)
    setError('')
    try {
      const parche = Object.fromEntries(Object.entries(valores)
        .filter(([k, v]) => v.trim() !== inicial[k].trim())
        .map(([k, v]) => [k, v.trim()]))
      if (parche.codigo !== undefined) parche.codigo = parche.codigo.toLowerCase()
      if (parche.codigo === '') throw new Error('Escribe un código para identificar la unidad.')
      await repo.vehiculos.set(unidad.id, parche)
      const nueva = await repo.vehiculos.obtener(unidad.id)
      const coincide = nueva?.id === unidad.id && Object.keys(parche).every(k =>
        k === 'codigo' ? valorCampo(nueva, k).toLowerCase() === parche[k] : valorCampo(nueva, k) === parche[k])
      if (!coincide) throw new Error('La lectura posterior no coincide. Recarga la ficha antes de repetir el cambio.')
      await alGuardar?.()
      alCerrar()
    } catch (e) {
      setError(e.message)
      setRevisando(false)
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }
  return <Modal abierto titulo="Editar vehículo" ancho={660} alCerrar={() => !ocupado && alCerrar()}>
    <form onSubmit={guardar} className="eu-editar">
      {grupos.map(([grupo, items]) => <fieldset key={grupo} className="eu-editar-grupo" disabled={ocupado || revisando}>
        <legend>{grupo}</legend>
        {items.map(([k, titulo, max]) => <Campo key={k} etiqueta={titulo}>{k === 'tipo'
          ? <select className="pnl-select" value={valores[k]} onChange={e => cambiar(k, e.target.value)}>
              {!TIPOS_UNIDAD.some(t => t.v === valores[k]) && <option value={valores[k]}>{valores[k] || 'Sin tipo'}</option>}
              {TIPOS_UNIDAD.map(t => <option key={t.v} value={t.v}>{t.t}</option>)}
            </select>
          : <input className="pnl-input" required={k === 'codigo' && Boolean(inicial[k])}
              pattern={k === 'vin' && valores[k] !== inicial[k] ? '[A-HJ-NPR-Z0-9]{17}' : undefined}
              maxLength={max} type={k === 'anio' ? 'number' : 'text'} min={k === 'anio' ? 1950 : undefined}
              max={k === 'anio' ? 2100 : undefined} value={valores[k]}
              autoCapitalize={['placa', 'vin'].includes(k) ? 'characters' : undefined}
              onChange={e => cambiar(k, e.target.value)} />}</Campo>)}
      </fieldset>)}
      {error && <p className="pnl-campo-error" role="alert">{error}</p>}
      {revisando && <p className="eu-nota" role="status">Se actualizarán los datos de {etiquetaUnidad(unidad)}.</p>}
      <div className="eu-form-acciones">
        <button type="button" className="pnl-btn sutil" disabled={ocupado} onClick={revisando ? () => setRevisando(false) : alCerrar}>
          {revisando ? 'Volver a editar' : 'Cancelar'}
        </button>
        <button type="submit" className="pnl-btn primario" disabled={ocupado || !cambios}>
          {ocupado ? 'Comprobando…' : revisando ? 'Confirmar cambios' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  </Modal>
}
