import { fechaHora } from '../datos/formato'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSesion } from '../useSesion'
import { esAdminFom } from '../roles'
import { useDatos } from '../useDatos'
import { Cargando, ErrorCarga, Modal, Tag, Vacio } from '../comp/ui'
import { Icono } from '../Iconos'
import { empresaGestionActualId } from '../datos/api'
import { listarDefiniciones, leerDefinicion, historiaDefinicion, guardarDefinicion,
  cuerpoDefinicion, formularioDefinicion, UNIDADES_FUNCIONES } from '../datos/catalogoFunciones'
import './catalogo-funciones.css'

export default function CatalogoFunciones({ categoria }) {
  const sesion = useSesion()
  const admin = esAdminFom(sesion?.perfil)
  const etiquetas = categoria === 'tag'
  const [category, setCategory] = useState(categoria || 'all'), [status, setStatus] = useState('all'), [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState(null), [form, setForm] = useState(null), [history, setHistory] = useState(null)
  const [error, setError] = useState(''), [success, setSuccess] = useState(''), [busy, setBusy] = useState(false)
  const lock = useRef(false), pending = useRef(null)
  const empresa = empresaGestionActualId()
  const scope = useRef(empresa)
  scope.current = empresa
  const data = useDatos(() => listarDefiniciones({ category, status, offset }), [category, status, offset, empresa])
  useEffect(() => { setSelected(null); setForm(null); setHistory(null); setError(''); setSuccess(''); setOffset(0); pending.current = null }, [empresa])
  const open = item => { setSelected(item); setForm({ ...formularioDefinicion(item), ...(!item && categoria ? { category: categoria } : {}) }); setHistory(null); setError(''); setSuccess(''); pending.current = null }
  const change = (key, value) => { setForm(f => ({ ...f, [key]: value })); pending.current = null }
  const save = async event => {
    event.preventDefault()
    if (lock.current) return
    lock.current = true; setBusy(true); setError(''); setSuccess('')
    try {
      const body = cuerpoDefinicion(form, selected), fingerprint = JSON.stringify({ id: selected?.id, body })
      if (!pending.current || pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, token: crypto.randomUUID() }
      const initialScope = empresa
      const item = await guardarDefinicion(selected?.id, body, pending.current.token)
      if (scope.current !== initialScope) return
      setSelected(item); setForm(formularioDefinicion(item)); pending.current = null
      setSuccess('Cambio guardado y comprobado.'); await data.recargar()
    } catch (e) { setError(e.message || 'No se pudo guardar. Comprueba el estado antes de reintentar.') }
    finally { lock.current = false; setBusy(false) }
  }
  const showHistory = async item => {
    if (lock.current) return
    lock.current = true; setBusy(true); setError('')
    try { setHistory({ name: item.name, items: (await historiaDefinicion(item.id)).items }); setForm(null) }
    catch (e) { setError(e.message) } finally { lock.current = false; setBusy(false) }
  }
  const verify = async () => {
    if (!selected || lock.current) return
    lock.current = true; setBusy(true)
    try { open((await leerDefinicion(selected.id)).items[0]); setSuccess('Revisión actual consultada.') }
    catch (e) { setError(e.message) } finally { lock.current = false; setBusy(false) }
  }
  const prefijo = admin ? '/panel/admin' : '/panel'
  return <div className="pnl-cuerpo catalogo-funciones cf-page">
    <nav className="cf-accesos" aria-label="Catálogos y equipos">
      <Link to={prefijo + '/funciones'} aria-current={!etiquetas ? 'page' : undefined}>Variables y funciones</Link>
      <Link to={prefijo + '/etiquetas'} aria-current={etiquetas ? 'page' : undefined}>Etiquetas de flota</Link>
      {admin && <Link to="/panel/admin/gps">Inventario GPS</Link>}
      {admin && <Link to="/panel/admin/hardware/perfiles">Marcas y perfiles</Link>}
    </nav>
    <div className="cf-toolbar">
      {!categoria && <label>Mostrar<select value={category} onChange={e => { setCategory(e.target.value); setOffset(0) }}><option value="all">Variables y etiquetas</option><option value="variable">Variables</option><option value="tag">Etiquetas</option></select></label>}
      <label>Estado<select value={status} onChange={e => { setStatus(e.target.value); setOffset(0) }}><option value="all">Todos</option><option value="active">Activas</option><option value="retired">Retiradas</option></select></label>
      <button className="pnl-btn primario" disabled={busy} onClick={() => open(null)}><Icono nombre="mas" tam={16} />{etiquetas ? 'Nueva etiqueta' : 'Nueva variable'}</button>
      <button className="pnl-btn" disabled={busy} onClick={data.recargar}>Actualizar</button>
    </div>
    {error && <p role="alert" className="cf-error">{error}</p>}{success && <p role="status">{success}</p>}
    {data.estado === 'cargando' && <Cargando />}
    {data.error && <ErrorCarga error={data.error} onReintentar={data.recargar} />}
    {data.estado === 'ok' && data.datos && <><ul className="cf-registros">{data.datos.items.map(item => (
      <li key={item.id} className="pnl-card cf-registro">
        <header><Tag color={item.status === 'active' ? 'verde' : 'gris'}>{item.status === 'active' ? 'Activa' : 'Retirada'}</Tag><small>Revisión {item.version}</small></header>
        <div><h2>{item.name}</h2><span>{item.key} · {item.category === 'tag' ? 'Etiqueta' : ({ boolean: 'Sí / no', numeric: 'Número', enum: 'Opciones' })[item.definition?.kind]}</span></div>
        <footer><button type="button" className="pnl-btn" disabled={busy} onClick={() => open(item)}>Editar</button>
          <button type="button" className="pnl-btn sutil" disabled={busy} onClick={() => showHistory(item)}>Historial</button></footer>
      </li>
    ))}</ul>
      {!data.datos.items.length && (status !== 'all' || offset > 0 ? (
        <Vacio compacto icono="buscar" titulo="No hay definiciones con este filtro" texto="Elige Todos para ver las definiciones activas y retiradas." />
      ) : (
        <Vacio compacto icono={etiquetas ? 'documento' : 'ajustes'}
          titulo={etiquetas ? 'Sin etiquetas de flota' : 'Sin variables personalizadas'}
          texto={etiquetas ? 'Crea una etiqueta para identificar unidades de la flota.' : 'Este catálogo guarda las variables personalizadas de la empresa. Los sensores de fábrica, como puertas y contacto, se consultan en la ficha de cada GPS.'}
          accion={!etiquetas && admin && <Link className="pnl-btn" to="/panel/admin/gps">Abrir inventario GPS</Link>} />
      ))}
      {(offset > 0 || data.datos.total > 25) && <div className="cf-toolbar">
        <button className="pnl-btn" disabled={offset === 0 || busy} onClick={() => setOffset(n => Math.max(0, n - 25))}>Anterior</button>
        <span>{data.datos.total} definiciones</span>
        <button className="pnl-btn" disabled={offset + 25 >= data.datos.total || busy} onClick={() => setOffset(n => n + 25)}>Siguiente</button>
      </div>}</>}
    {form && <Modal titulo={selected ? `Editar ${selected.name}` : etiquetas ? 'Nueva etiqueta' : 'Nueva variable'}
      abierto alCerrar={() => { if (!busy) setForm(null) }} ancho={740}>
    <form className="cf-editor cf-modal" onSubmit={save}>
      {error && <p className="cf-error" role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
      <fieldset disabled={busy}><div className="cf-grid">
        <label>Clase<select value={form.category} disabled={!!selected || !!categoria} onChange={e => change('category', e.target.value)}><option value="variable">Variable observada</option><option value="tag">Etiqueta administrativa</option></select></label>
        <label>Clave estable<input required maxLength={40} value={form.key} disabled={!!selected} onChange={e => change('key', e.target.value)} placeholder="puerta.carga" /></label>
        <label>Nombre<input required maxLength={100} value={form.name} onChange={e => change('name', e.target.value)} /></label>
        <label>Descripción<textarea maxLength={500} value={form.description} onChange={e => change('description', e.target.value)} /></label>
        {form.category === 'variable' && <>
          <label>Tipo de valor<select disabled={!!selected} value={form.kind} onChange={e => change('kind', e.target.value)}><option value="boolean">Sí / no</option><option value="numeric">Número</option><option value="enum">Lista de opciones</option></select></label>
          <label>Máximo de sensores<input type="number" required min="1" max="32" value={form.maxInstances} onChange={e => change('maxInstances', e.target.value)} /></label>
          {form.kind === 'numeric' && <><label>Unidad<select disabled={!!selected} value={form.unit} onChange={e => change('unit', e.target.value)}>{UNIDADES_FUNCIONES.map(([code, , label]) => <option key={code} value={code}>{label}</option>)}</select></label>
            <label>Mínimo<input type="number" step="any" required value={form.min} onChange={e => change('min', e.target.value)} /></label><label>Máximo<input type="number" step="any" required value={form.max} onChange={e => change('max', e.target.value)} /></label>
            <label>Decimales<input type="number" required min="0" max="9" value={form.precision} onChange={e => change('precision', e.target.value)} /></label></>}
          {form.kind === 'enum' && <label>Opciones separadas por comas<input required value={form.values} onChange={e => change('values', e.target.value)} placeholder="abierta, cerrada, desconocida" /></label>}
        </>}
        {selected && <label>Disponibilidad<select value={form.status} onChange={e => change('status', e.target.value)}><option value="active">Activa</option><option value="retired">Retirada</option></select></label>}
        <label>Motivo del cambio<textarea required minLength={5} maxLength={300} value={form.reason} onChange={e => change('reason', e.target.value)} /></label>
      </div>
      {form.status === 'retired' && <p>Se retirará de las opciones nuevas. Su historial y las referencias existentes se conservan.</p>}
      <button className="pnl-btn primario" type="submit">{busy ? 'Guardando…' : 'Guardar y comprobar'}</button>
      <button className="pnl-btn" type="button" onClick={() => setForm(null)}>Cancelar</button>
      {selected && <button className="pnl-btn" type="button" onClick={verify}>Comprobar estado actual</button>}
      </fieldset>
    </form></Modal>}
    {history && <Modal titulo={`Historial de ${history.name}`} abierto alCerrar={() => setHistory(null)}>
      <section className="cf-editor cf-modal"><p>Hasta cincuenta revisiones, de la más reciente a la anterior.</p>
      {history.items.map(item => <article key={item.version}><h3>Revisión {item.version}: {item.name}</h3><p>{item.status === 'active' ? 'Activa' : 'Retirada'} · {fechaHora(item.recordedAt)}</p><p>{item.reason}</p></article>)}
    </section></Modal>}
  </div>
}
