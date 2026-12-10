import UnidadDirectorio from '../comp/UnidadDirectorio'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import { VistaDirectorio, useVistaDirectorio } from '../comp/VistaDirectorio'
import LogoEmpresa from '../comp/LogoEmpresa'
import CatalogoUnidades from '../comp/CatalogoUnidades'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { entrarEmpresa } from '../auth'
import { vehiculosDeLaPlataforma } from '../datos/vehiculosPlataforma'
import { Buscador, Cargando, Datos, ErrorCarga, Modal, Tag, Vacio } from '../comp/ui'
import MiniFoto from '../comp/MiniFoto'
import NuevaUnidadEmpresa from '../comp/NuevaUnidadEmpresa'
import { empresaPropia } from '../datos/instalarGps'
import { Icono } from '../Iconos'
import * as f from '../datos/formato'
import { etiqueta } from '../datos/catalogos'
import { esCallada, estadoSenal, ordenarSinSenal, textoUltimoReporte, useMinuto } from '../datos/sinSenal'
import './admin-vehiculos.css'

// ============================================================
// VEHÍCULOS GENERALES (solo Administrador FOM)
// ------------------------------------------------------------
// Todas las unidades de todas las empresas en una lista: buscar, filtrar
// por empresa, señal y tipo, ver la ficha de cada una y abrir su
// expediente completo (se entra a su empresa primero). Crear unidades es
// solo del administrador: el servidor rechaza el alta de un supervisor. «Nueva
// unidad» crea en la empresa elegida SIN entrar a ella (T-215).
// ============================================================

const SENALES = [
  { v: 'todas', t: 'Todas' },
  { v: 'reportando', t: 'Con señal' },
  { v: 'sin_senal', t: 'Sin señal' },
]
const POR_PAGINA = 60
// Con señal = la regla única (estadoSenal): reportando o sin ubicación; el resto, callada.
const reportando = (v, ahora) => !esCallada(estadoSenal(v, ahora))

export default function AdminVehiculos() {
  const vista = useVistaDirectorio('vehiculos')
  const [filtros, abrirFiltros] = useState(false)
  const navegar = useNavigate()
  const sesion = useSesion()
  const datos = useDatos(() => vehiculosDeLaPlataforma(), [], 30_000)
  const [q, setQ] = useState('')
  const [empresaId, setEmpresaId] = useState('')
  const [senal, setSenal] = useState('todas')
  const [tipo, setTipo] = useState('')
  const [mostrar, setMostrar] = useState(POR_PAGINA)
  const [seleccion, setSeleccion] = useState(null)
  const [abriendo, setAbriendo] = useState(false)
  const [error, setError] = useState('')
  const [creando, setCreando] = useState(false)
  const [creada, setCreada] = useState('')
  // «Sin señal · hace …» corre solo cada minuto, sin volver a leer las empresas.
  const ahora = useMinuto()

  const todos = datos.datos?.vehiculos ?? []
  const empresas = datos.datos?.empresas ?? []
  const propia = empresaPropia(sesion)
  const tipos = useMemo(() => [...new Set(todos.map((v) => v.tipo))].sort(), [todos])

  const lista = useMemo(() => {
    const texto = q.trim().toLowerCase()
    const filtradas = todos.filter((v) =>
      (!empresaId || v.empresaId === empresaId) &&
      (!tipo || v.tipo === tipo) &&
      (senal === 'todas' || (senal === 'reportando' ? reportando(v, ahora) : !reportando(v, ahora))) &&
      (!texto || [v.alias, v.placa, v.numero, v.marca, v.modelo, v.empresaNombre, v.conductorNombre].join(' ').toLowerCase().includes(texto)))
    // Las sin señal, de más tiempo callada a menos, en los puestos que ya ocupaban.
    return ordenarSinSenal(filtradas, (v) => !reportando(v, ahora), ahora)
  }, [todos, q, empresaId, tipo, senal, ahora])

  const conEmpresas = new Set(todos.map((v) => v.empresaId)).size
  const vivas = todos.filter((v) => reportando(v, ahora)).length

  async function abrirExpediente(v) {
    if (abriendo) return
    setAbriendo(true)
    setError('')
    try {
      await entrarEmpresa(v.empresa)
      navegar(`/panel/flota/${encodeURIComponent(v.id)}?origen=vehiculos-generales`)
    } catch (e) {
      setError(e.message || 'No se pudo abrir el expediente.')
      setAbriendo(false)
    }
  }

  const nFiltros = [empresaId, tipo, senal !== 'todas'].filter(Boolean).length
  function limpiar() {
    setQ('')
    setEmpresaId('')
    setTipo('')
    setSenal('todas')
    setMostrar(POR_PAGINA)
  }

  return (
    <div className="dg-root">
      <section className="dg-directorio" aria-label="Directorio de vehículos">
        <div className="dg-controles">
          <div className="dg-barra dg-barra-flota">
            <Buscador valor={q} alCambiar={v => { setQ(v); setMostrar(POR_PAGINA) }} placeholder="Placa, alias, marca, conductor o empresa"/>
            <button type="button" className="dg-filtro" aria-expanded={filtros} aria-controls="dg-opciones" onClick={() => abrirFiltros(!filtros)}>
              <Icono nombre="filtro" tam={17}/>Filtros{nFiltros > 0 && <b>{nFiltros}</b>}
            </button>
            <CatalogoUnidades/>
            <button type="button" className="pnl-btn primario" aria-label="Nueva unidad" onClick={() => setCreando(true)} disabled={!empresas.length}>
              <Icono nombre="mas" tam={16}/><span>Nueva<span className="av-sufijo"> unidad</span></span>
            </button>
          </div>
          <div id="dg-opciones" hidden={!filtros}>
            <label>Empresa<select value={empresaId} onChange={e => { setEmpresaId(e.target.value); setMostrar(POR_PAGINA) }}>
              <option value="">Todas las empresas</option>
              {empresas.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></label>
            <label>Tipo de unidad<select value={tipo} onChange={e => { setTipo(e.target.value); setMostrar(POR_PAGINA) }}>
              <option value="">Todos los tipos</option>
              {tipos.map(t => <option key={t} value={t}>{etiqueta('vehiculo_tipo', t)}</option>)}
            </select></label>
            <label>Señal<select value={senal} onChange={e => { setSenal(e.target.value); setMostrar(POR_PAGINA) }}>
              {SENALES.map(s => <option key={s.v} value={s.v}>{s.t} ({s.v === 'todas' ? todos.length : s.v === 'reportando' ? vivas : todos.length - vivas})</option>)}
            </select></label>
          </div>
        </div>
        <div className="dg-total">
          <h2 aria-live="polite">{datos.estado === 'ok' ? f.cantidad(lista.length, 'unidad', 'unidades') : 'Flota'}
            {!q && !nFiltros && datos.estado === 'ok' && <small>{conEmpresas} de {f.cantidad(empresas.length,'empresa','empresas')}</small>}
          </h2>
          <VistaDirectorio {...vista}/>
          {!!(q || nFiltros) && <button type="button" onClick={limpiar}>Limpiar filtros</button>}
        </div>

      {datos.datos?.fallidas?.length > 0 && (
        <p className="av-aviso" role="status">
          <Icono nombre="alerta" tam={16} />
          No se pudieron leer las unidades de: {datos.datos.fallidas.map((x) => x.empresa.nombre).join(', ')}. Las demás sí se muestran.
        </p>
      )}
      {datos.datos?.conductoresFallo?.length > 0 && (
        <p className="av-aviso" role="status">
          <Icono nombre="alerta" tam={16} />
          No se pudo leer el conductor de las unidades de: {datos.datos.conductoresFallo.map((e) => e.nombre).join(', ')}. No es que no tengan.{' '}
          <button type="button" className="pnl-btn sutil" onClick={datos.recargar}>Reintentar</button>
        </p>
      )}
      {creada && <p className="av-aviso" role="status"><Icono nombre="check" tam={16} />{creada}</p>}
      {datos.estado === 'cargando' ? <Cargando filas={6} /> : datos.estado === 'error' ? (
        <ErrorCarga error={datos.error} onReintentar={datos.recargar} />
      ) : lista.length === 0 ? (
        <Vacio icono="camion" titulo="Ninguna unidad coincide" texto="Cambia la búsqueda o quita algún filtro." />
      ) : (
        <>
          <ul className={vista.lista ? 'dg-listado' : 'dg-galeria'} aria-label="Unidades">
            {lista.slice(0, mostrar).map(v => {
              return <li key={v.empresaId + ':' + v.id}>
                <UnidadDirectorio unidad={v} ahora={ahora} lista={vista.lista} dialogo alAbrir={() => { setError(''); setSeleccion(v) }}>
                  <span className="dg-empresa">
                    <span className="dg-logo" aria-hidden="true"><LogoEmpresa empresaId={v.empresaId} codigo={v.empresa?.codigo} logoObjectId={v.empresa?.logoObjectId} respaldo={<Icono nombre="empresa" tam={18}/>}/></span>
                    <span><b>{v.empresaNombre}</b><small>{v.conductorNombre || (v.conductorFallo ? 'Conductor no disponible' : 'Sin conductor')}</small></span>
                    <Icono nombre="volver" tam={16}/>
                  </span>
                </UnidadDirectorio>
              </li>
            })}
          </ul>
          {mostrar < lista.length && <div className="dg-paginas">
            <span>{f.numero(mostrar)} de {f.cantidad(lista.length, 'unidad', 'unidades')}</span>
            <button type="button" className="pnl-btn" onClick={() => setMostrar(n => n + POR_PAGINA)}>Mostrar más</button>
          </div>}
        </>
      )}
      </section>
      <Modal titulo={seleccion ? etiquetaUnidad(seleccion) : 'Unidad'} abierto={Boolean(seleccion)} alCerrar={() => setSeleccion(null)} ancho={720}>
        {seleccion && (
          <div className="av-ficha">
            {error && <p className="pnl-campo-error" role="alert">{error}</p>}
            <div className="av-ficha-cab">
              <MiniFoto unidad={seleccion} alto={120} ancho={160} />
              <div>
                <b>{seleccion.alias}</b>
                <span>{seleccion.empresaNombre}</span>
                <Tag color={estadoSenal(seleccion, ahora).color}>{estadoSenal(seleccion, ahora).texto}</Tag>
                {estadoSenal(seleccion, ahora).clave === 'sin_senal' && <small className="av-ultimo">{textoUltimoReporte(seleccion.ultimoReporte)}</small>}
              </div>
            </div>
            <Datos items={[
              { etiqueta: 'Empresa', valor: seleccion.empresaNombre },
              { etiqueta: 'Placa', valor: seleccion.placa || '—' },
              { etiqueta: 'Número de flota', valor: seleccion.numero || '—' },
              { etiqueta: 'Marca y modelo', valor: [seleccion.marca, seleccion.modelo].filter(Boolean).join(' ') || '—' },
              { etiqueta: 'Año', valor: seleccion.anio ?? '—' },
              { etiqueta: 'Tipo', valor: etiqueta('vehiculo_tipo', seleccion.tipo) },
              { etiqueta: 'Área', valor: seleccion.areaNombre || 'Sin área' },
              { etiqueta: 'Conductor principal', valor: seleccion.conductorNombre || (seleccion.conductorFallo ? 'No se pudo leer' : 'Sin conductor') },
              { etiqueta: 'Kilometraje', valor: seleccion.km != null ? `${f.numero(Math.round(seleccion.km))} km` : '—' },
              // Velocidad solo con señal al día: la de una unidad callada es vieja.
              { etiqueta: 'Velocidad', valor: estadoSenal(seleccion, ahora).velocidadKmh != null ? f.velocidad(estadoSenal(seleccion, ahora).velocidadKmh) : '—' },
              { etiqueta: 'Último reporte', valor: seleccion.ultimoReporte ? f.fechaHora(seleccion.ultimoReporte) : 'Nunca' },
              { etiqueta: 'Posición', valor: seleccion.lat != null ? `${seleccion.lat.toFixed(5)}, ${seleccion.lng.toFixed(5)}` : '—' },
            ]} />
            <p className="av-nota">El expediente completo tiene documentos, mantenimiento, inspecciones, recorrido y costos. Para abrirlo se entra a la empresa de la unidad.</p>
            <div className="av-acciones">
              <button type="button" className="pnl-btn" onClick={() => setSeleccion(null)}>Cerrar</button>
              <button type="button" className="pnl-btn primario" disabled={abriendo} onClick={() => abrirExpediente(seleccion)}>
                {abriendo ? 'Entrando a la empresa…' : 'Abrir expediente completo'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <NuevaUnidadEmpresa
        abierto={creando}
        empresas={empresas}
        ofrecerGps
        propia={propia}
        nombrePropia={empresas.find((e) => e.id === propia)?.nombre || 'tu empresa'}
        alCerrar={() => setCreando(false)}
        alCerrarConUnidad={(r) => { setCreada(`La unidad «${r.alias}» se creó, pero sin GPS. Instálalo desde Administración FOM → GPS.`); datos.recargar() }}
        alListo={(r) => {
          setCreando(false)
          setCreada(`La unidad «${r.alias}» se creó en ${r.empresaNombre}${r.instalado ? ' con su GPS instalado' : ''}.`)
          datos.recargar()
        }}
      />
    </div>
  )
}
