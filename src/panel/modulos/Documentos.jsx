import SelectorAsignacion from '../comp/SelectorAsignacion'
import * as VS from '../glass/Supervision'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import {
  Buscador, Cabecera, Campo, Cargando, Chips, ErrorCarga, Kpi, Modal, Tag, Tarjeta, Vacio,
} from '../comp/ui'
import { Barras } from '../comp/Grafico'
import * as f from '../datos/formato'
import { color, diasPara, etiqueta } from '../datos/catalogos'
import { UMBRAL_POR_VENCER_DIAS, UMBRAL_URGENTE_DIAS, esUrgente } from '../datos/vencimientos'
import { Icono } from '../Iconos'
import FotosDe from '../comp/FotosDe'
import { GaleriaArchivos, SelectorArchivos } from '../comp/Archivos'
import { etiquetas, ids } from '../datos/cloudinary'
import { subirVarios } from '../datos/archivos'
import './documentos.css'
import '../../styles/movil-modulos.css'

// ============================================================
// DOCUMENTOS
// Vencimientos de vehículos y personas en un solo tablero: lo urgente arriba,
// el resto filtrable y exportable.
// ============================================================

// Marca de orden de bytes: sin ella Excel abre el CSV con los acentos rotos.
const BOM = String.fromCharCode(0xfeff)

/** Ruta del expediente del titular según el ámbito del documento. */
function rutaTitular(d) {
  if (!d.titularId) return null
  return d.ambito === 'vehiculo' ? `/panel/flota/${d.titularId}` : `/panel/personal/${d.titularId}`
}

const nombreAmbito = (ambito) => (ambito === 'vehiculo' ? 'Vehículo' : 'Persona')

/** «vencido hace 3 días» → «Vencido hace 3 días», para la etiqueta de estado. */
const conMayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)

/** Tono de la caja de icono según el estado de vigilancia. */
const TONO_ESTADO = { vencido: 'malo', por_vencer: 'aviso', vigente: 'ok' }

/** Descarga la tabla filtrada como CSV, sin librerías. */
function exportarCsv(lista) {
  const cabeceras = ['Documento', 'Titular', 'Ámbito', 'Vence', 'Estado']
  const filas = lista.map((d) => [
    d.tipo,
    d.titular,
    nombreAmbito(d.ambito),
    d.venceEn,
    etiqueta('documento_estado', d.estado),
  ])
  const escapar = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const texto = [cabeceras, ...filas].map((fila) => fila.map(escapar).join(';')).join('\r\n')

  const blob = new Blob([BOM, texto], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `documentos-${f.hoyISO()}.csv`
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}

/** Vencimientos agrupados por mes, de este mes en adelante (6 meses). */
function vencimientosPorMes(lista) {
  const hoy = new Date()
  const meses = []
  for (let i = 0; i < 6; i++) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() + i, 1)
    meses.push({ anio: d.getFullYear(), mes: d.getMonth(), etiqueta: f.MESES_CORTOS[d.getMonth()], valor: 0 })
  }
  lista.forEach((doc) => {
    const v = new Date(`${doc.venceEn}T00:00:00`)
    const casilla = meses.find((m) => m.anio === v.getFullYear() && m.mes === v.getMonth())
    if (casilla) casilla.valor += 1
  })
  return meses.map((m) => ({ etiqueta: m.etiqueta, valor: m.valor }))
}

/** Filtros en el cliente sobre la lista ya cargada: cambiar de chip no vuelve a pedir nada al servidor. */
function filtrar(todos, { ambito, estadoDoc, q = '' }) {
  const t = q.trim().toLowerCase()
  return todos
    .filter((d) => !ambito || d.ambito === ambito)
    .filter((d) => !estadoDoc || d.estado === estadoDoc)
    .filter((d) => !t || [d.tipo, d.titular, d.numero].join(' ').toLowerCase().includes(t))
}

export default function Documentos() {
  const [ambito, setAmbito] = useState('')
  const [estadoDoc, setEstadoDoc] = useState('')
  const [q, setQ] = useState('')
  const [renovando, setRenovando] = useState(null)
  const [creando, setCreando] = useState(false)
  // { texto, ok }: el mismo aviso sirve para éxito (verde) y para error (rojo).
  const [aviso, setAviso] = useState(null)

  const { datos, estado, error, recargar } = useDatos(() => repo.documentos.listar({}), [])
  const [mes,setMes]=useState('')
  const lista = useMemo(() => filtrar(datos ?? [], { ambito, estadoDoc, q }).filter(d=>!mes||d.venceEn?.startsWith(mes)), [datos, ambito, estadoDoc, q, mes])

  return (
    <>
      <Cabecera
        titulo="Documentos"
        bajada="Pólizas, certificados y licencias con su fecha de vencimiento al día."
      >
        <button
          type="button"
          className="pnl-btn"
          onClick={() => exportarCsv(lista)}
          disabled={estado !== 'ok' || lista.length === 0}
        >
          <Icono nombre="descargar" tam={16} />
          Exportar CSV
        </button>
        <button type="button" className="pnl-btn primario" onClick={() => setCreando(true)}>
          <Icono nombre="mas" tam={16} />
          Registrar documento
        </button>
      </Cabecera>

      <div className="pnl-cuerpo">
        {aviso && (aviso.ok
          ? <p className="doc-aviso-ok" role="status">{aviso.texto}</p>
          : <p className="pnl-campo-error" role="alert">{aviso.texto}</p>)}
        {estado === 'cargando' && <Cargando filas={6} />}
        {estado === 'error' && <ErrorCarga onReintentar={recargar} error={error} />}
        {estado === 'ok' && (
          <Contenido
            todos={datos} mes={mes} setMes={setMes}
            lista={lista}
            ambito={ambito}
            setAmbito={setAmbito}
            estadoDoc={estadoDoc}
            setEstadoDoc={setEstadoDoc}
            q={q}
            setQ={setQ}
            abrirRenovar={setRenovando}
            archivar={async (d) => {
              setAviso(null)
              try {
                await repo.documentos.archivar(d.id)
                setAviso({ ok: true, texto: `${d.tipo} archivado: sale de la vigilancia y queda en el historial.` })
                await recargar()
              } catch (e) {
                setAviso({ ok: false, texto: e?.message || 'No se pudo archivar.' })
              }
            }}
          />
        )}
      </div>

      <ModalRenovar
        documento={renovando}
        alCerrar={() => setRenovando(null)}
        alGuardar={recargar}
      />
      <ModalNuevoDocumento abierto={creando} alCerrar={() => setCreando(false)} alGuardar={recargar} />
    </>
  )
}

function Contenido({ mes,setMes,todos, lista, ambito, setAmbito, estadoDoc, setEstadoDoc, q, setQ, abrirRenovar, archivar }) {
  const [fotosDe, setFotosDe] = useState(null)
  const [porArchivar, setPorArchivar] = useState(null)
  const verFotos = (d) => setFotosDe(d)
  // Los chips de arriba filtran también «Atención inmediata»; el buscador es solo de la tabla.
  const filtrados = useMemo(() => filtrar(todos, { ambito, estadoDoc }), [todos, ambito, estadoDoc])

  const vencidos = todos.filter((d) => d.estado === 'vencido').length
  const porVencer = todos.filter((d) => d.estado === 'por_vencer').length
  const vigentes = todos.filter((d) => d.estado === 'vigente').length

  const todosUrgentes = useMemo(
    // Los que vencen antes (o ya vencieron hace más) van primero.
    () => filtrados
      .filter((d) => d.estado === 'vencido' || esUrgente(d.diasParaVencer ?? diasPara(d.venceEn)))
      .sort((a, b) => String(a.venceEn ?? '9999').localeCompare(String(b.venceEn ?? '9999'))),
    [filtrados]
  )
  const urgentes = todosUrgentes.slice(0, 10)
  const totalUrgentes = todosUrgentes.length
  const hayFiltro = Boolean(ambito || estadoDoc)
  const [detalle,setDetalle] = useState(false)
  function cambiarDetalle(v){setMes('');setDetalle(v)}
  const porMes = useMemo(() => vencimientosPorMes(todos), [todos])

  // Cada grupo cuenta respetando el otro filtro, para que el número diga lo que se va a ver.
  const cuentaAmbito = (a) => filtrar(todos, { ambito: a, estadoDoc }).length
  const cuentaEstado = (e) => filtrar(todos, { ambito, estadoDoc: e }).length

  return (
    <>
<div className="glass-vistas"><button type="button" aria-pressed={!detalle} onClick={()=>cambiarDetalle(false)}>Calendario</button><button type="button" aria-pressed={detalle} onClick={()=>cambiarDetalle(true)}>Vencimientos y lista</button></div>
      {detalle ? <>
      <div className="pnl-grid k4">
        <Kpi
          titulo="Vencidos"
          valor={f.numero(vencidos)}
          icono="alerta"
          tono={vencidos > 0 ? 'malo' : 'ok'}
          nota={vencidos > 0 ? 'Regularízalos cuanto antes' : 'Ninguno vencido'}
        />
        <Kpi
          titulo={`Por vencer en ${UMBRAL_POR_VENCER_DIAS} días`}
          valor={f.numero(porVencer)}
          icono="reloj"
          tono={porVencer > 0 ? 'aviso' : 'ok'}
          nota={porVencer > 0 ? 'Programa la renovación' : 'Nada próximo a vencer'}
        />
        <Kpi
          titulo="Vigentes"
          valor={f.numero(vigentes)}
          icono="escudo"
          tono="ok"
          nota={`Con más de ${UMBRAL_POR_VENCER_DIAS} días de vigencia`}
        />
        <Kpi
          titulo="Total"
          valor={f.numero(todos.length)}
          icono="documento"
          nota="Documentos bajo control"
        />
      </div>

      <div className="doc-filtros" role="group" aria-label="Filtros de documentos">
        <Chips
          etiqueta="Estado"
          opciones={[
            { v: '', t: 'Todos', n: cuentaEstado('') },
            { v: 'vencido', t: 'Vencidos', n: cuentaEstado('vencido') },
            { v: 'por_vencer', t: 'Por vencer', n: cuentaEstado('por_vencer') },
            { v: 'vigente', t: 'Vigentes', n: cuentaEstado('vigente') },
          ]}
          valor={estadoDoc}
          alCambiar={setEstadoDoc}
        />
        <span className="doc-sep" aria-hidden="true" />
        {/* Vehículos / Personas: se activa uno o ninguno; tocar el activo lo quita. */}
        <Chips
          etiqueta="Ámbito"
          opciones={[
            { v: 'vehiculo', t: 'Vehículos', n: cuentaAmbito('vehiculo') },
            { v: 'persona', t: 'Personas', n: cuentaAmbito('persona') },
          ]}
          valor={ambito}
          alCambiar={(v) => setAmbito((actual) => (actual === v ? '' : v))}
        />
      </div>

      <div className="pnl-grid dos-tercios">
        <Tarjeta
          titulo="Atención inmediata"
          accion={
            totalUrgentes > urgentes.length ? (
              <span className="doc-total">{totalUrgentes} en total</span>
            ) : null
          }
        >
          {urgentes.length === 0 ? (
            <Vacio
              icono="check"
              titulo="Nada urgente"
              texto={hayFiltro ? `Con estos filtros no hay documentos vencidos ni por vencer en ${UMBRAL_URGENTE_DIAS} días.` : `Ningún documento vence en los próximos ${UMBRAL_URGENTE_DIAS} días.`}
            />
          ) : (
            <div className="doc-filas">
              {urgentes.map((d) => {
                const ruta = rutaTitular(d)
                return (
                  <div key={d.id} className="doc-fila">
                    <span className={`doc-ibox ${TONO_ESTADO[d.estado] ?? ''}`}>
                      <Icono nombre="documento" tam={18} />
                    </span>
                    <div className="pnl-fila-txt">
                      <b>{d.tipo}</b>
                      <span>
                        {ruta ? <Link to={ruta} className="pnl-link">{d.titular}</Link> : d.titular}
                        {' · '}{nombreAmbito(d.ambito)}
                      </span>
                    </div>
                    <Tag color={color('documento_estado', d.estado)}>{conMayuscula(f.vencimiento(d.venceEn))}</Tag>
                    <button type="button" className="pnl-btn" onClick={() => abrirRenovar(d)}>
                      Renovar
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </Tarjeta>

        <Tarjeta titulo="Vencimientos de los próximos 6 meses">
          <Barras datos={porMes} formato={(n) => f.numero(n)} />
        </Tarjeta>
      </div>

      <Tarjeta
        titulo="Todos los documentos"
        accion={<Buscador valor={q} alCambiar={setQ} placeholder="Buscar por tipo o titular…" />}
        sinCuerpo
      >
        {lista.length === 0 ? (
          <div className="pnl-card-cuerpo">
            <Vacio
              icono="buscar"
              titulo="No hay documentos que mostrar"
              texto="Prueba con otro filtro o limpia el buscador."
            />
          </div>
        ) : (
          <div className="pnl-tabla-wrap">
            <table className="pnl-tabla mv-lista">
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Titular</th>
                  <th>Ámbito</th>
                  <th>Vence</th>
                  <th>Estado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {lista.map((d) => {
                  const ruta = rutaTitular(d)
                  return (
                    <tr key={d.id} className={d.estado === 'vencido' ? 'mv-u1' : d.estado === 'por_vencer' ? 'mv-u2' : undefined}>
                      <td className="mv-t">{d.tipo}</td>
                      <td className="mv-d">
                        {ruta ? (
                          <Link to={ruta} className="pnl-link">{d.titular}</Link>
                        ) : (
                          d.titular
                        )}
                      </td>
                      <td className="mv-d">{nombreAmbito(d.ambito)}</td>
                      <td className="mv-d">
                        <div className="pnl-doble">
                          <b>{f.fecha(d.venceEn)}</b>
                          <span>({f.vencimiento(d.venceEn)})</span>
                        </div>
                      </td>
                      <td className="mv-e">
                        <Tag color={color('documento_estado', d.estado)}>
                          {etiqueta('documento_estado', d.estado)}
                        </Tag>
                      </td>
                      <td className="num mv-a">
                        <div className="pnl-chips">
                          <button type="button" className="pnl-btn sutil" onClick={() => verFotos(d)}>
                            <Icono nombre="ver" tam={15} />
                            Fotos y PDF
                          </button>
                          <button type="button" className="pnl-btn sutil" onClick={() => abrirRenovar(d)}>
                            <Icono nombre="editar" tam={15} />
                            Renovar
                          </button>
                          <button type="button" className="pnl-btn sutil" onClick={() => setPorArchivar(d)}>
                            <Icono nombre="cerrar" tam={15} />
                            Archivar
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
      </> : <VS.Documentos {...{todos,lista,ambito,setAmbito,estadoDoc,setEstadoDoc,q,setQ,abrirRenovar,verFotos,setPorArchivar,porMes,rutaTitular,mes,setMes}}/>}
      <Modal titulo="¿Archivar este documento?" abierto={Boolean(porArchivar)} alCerrar={() => setPorArchivar(null)} ancho={460}>
        {porArchivar && (
          <>
            <p>{porArchivar.tipo} · {porArchivar.titular}. Sale de la vigilancia de vencimientos y queda en el historial.</p>
            <div className="pnl-chips">
              <button type="button" className="pnl-btn primario" onClick={() => { const d = porArchivar; setPorArchivar(null); archivar(d) }}>Archivar</button>
              <button type="button" className="pnl-btn sutil" onClick={() => setPorArchivar(null)}>Cancelar</button>
            </div>
          </>
        )}
      </Modal>
      <Modal titulo={fotosDe ? `Fotos y PDF: ${fotosDe.tipo}` : 'Fotos y PDF'} abierto={Boolean(fotosDe)} alCerrar={() => setFotosDe(null)} ancho={760}>
        {fotosDe && <ArchivosDeDocumento documento={fotosDe} />}
      </Modal>
    </>
  )
}

function ModalRenovar({ documento, alCerrar, alGuardar }) {
  const [fecha, setFecha] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (!documento) return null

  const cerrar = () => {
    setFecha('')
    setError('')
    alCerrar()
  }

  const confirmar = async () => {
    if (!fecha || fecha <= f.hoyISO()) {
      setError('La nueva fecha debe ser posterior a hoy.')
      return
    }
    setGuardando(true)
    try {
      await repo.documentos.actualizarVencimiento(documento.id, fecha)
      await alGuardar()
      cerrar()
    } catch {
      setError('No pudimos guardar el cambio. Inténtalo de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={`Renovar ${documento.tipo}`} abierto alCerrar={cerrar} ancho={460}>
      <Campo
        etiqueta="Nueva fecha de vencimiento"
        error={error}
        ayuda={`${documento.titular} · ${f.vencimiento(documento.venceEn)}`}
      >
        <input
          type="date"
          className="pnl-input"
          value={fecha}
          min={f.hoyISO()}
          onChange={(e) => {
            setFecha(e.target.value)
            setError('')
          }}
        />
      </Campo>

      <div className="pnl-chips">
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando}>
          <Icono nombre="check" tam={16} />
          {guardando ? 'Guardando…' : 'Guardar vencimiento'}
        </button>
        <button type="button" className="pnl-btn sutil" onClick={cerrar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </Modal>
  )
}

// ---------------- Registrar un documento ----------------
// Mismo alta que en la app: ámbito (unidad o persona), tipo con código
// estable, número, emisión y vencimiento. El PDF se sube aparte (todavía
// sin ruta en el panel); aquí queda el registro que dispara los avisos.

const TIPOS_SUGERIDOS = [
  ['seguro_rcv', 'Seguro RCV'],
  ['poliza_casco', 'Póliza de casco'],
  ['certificado_gas', 'Certificado de gas'],
  ['permiso_circulacion', 'Permiso de circulación'],
  ['revision_tecnica', 'Revisión técnica'],
  ['certificado_medico', 'Certificado médico'],
  ['licencia_conducir', 'Licencia de conducir'],
]
const PATRON_TIPO = /^[a-z][a-z0-9_]{1,59}$/u

/** Las dos caras del documento (frente y reverso) y los demás archivos: fotos o el PDF. */
export function ArchivosDeDocumento({ documento }) {
  return (
    <div className="pnl-filas">
      <FotosDe huecos={[
        { clave: 'frente', titulo: 'Frente', publicId: ids.documento(documento.id, 'frente'), etiqueta: etiquetas.documento(documento.id) },
        { clave: 'reverso', titulo: 'Reverso', publicId: ids.documento(documento.id, 'reverso'), etiqueta: etiquetas.documento(documento.id) },
      ]} />
      <div className="arch-bloque">
        <GaleriaArchivos coleccion="documents" padreId={documento.id} proposito="document_file" titulo="Otros archivos (PDF o fotos)" vacio="Sin archivos: sube aquí la póliza en PDF o más fotos." />
      </div>
    </div>
  )
}

const VACIO_DOC = { ambito: 'vehiculo', vehiculoId: '', personaId: '', tipo: '', numero: '', emitidoEn: '', venceEn: '', notas: '' }

/**
 * Registrar un documento. Con `fijo` ({ ambito, vehiculoId | personaId, nombre }) ya se sabe de quién es
 * (por ejemplo desde la ficha de una unidad) y no se pregunta.
 */
export function ModalNuevoDocumento({ abierto, alCerrar, alGuardar, fijo = null }) {
  const inicial = fijo ? { ...VACIO_DOC, ambito: fijo.ambito, vehiculoId: fijo.vehiculoId ?? '', personaId: fijo.personaId ?? '' } : VACIO_DOC
  const [d, setD] = useState(inicial)
  const [error, setError] = useState({})
  const [guardando, setGuardando] = useState(false)
  const [archivos, setArchivos] = useState([])
  // Si el documento ya se creó y solo falló la subida de archivos, volver a
  // pulsar «Registrar» no debe crear un segundo documento: solo reintenta los archivos.
  const creadoId = useRef(null)
  const vehiculos = useDatos(() => repo.vehiculos.listar({}), [])
  const gente = useDatos(() => repo.admin.usuarios.listar({}), [])
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))

  const cerrar = () => {
    setError({})
    setArchivos([])
    creadoId.current = null
    alCerrar()
  }

  async function confirmar() {
    const err = {}
    const tipo = d.tipo.trim().toLowerCase().replace(/\s+/gu, '_')
    if (d.ambito === 'vehiculo' && !d.vehiculoId) err.sujeto = 'Elige la unidad.'
    if (d.ambito === 'persona' && !d.personaId) err.sujeto = 'Elige la persona.'
    if (!PATRON_TIPO.test(tipo)) err.tipo = 'Un código corto en minúsculas, sin espacios: seguro_rcv, permiso_circulacion…'
    if (!d.venceEn) err.venceEn = 'Di cuándo vence: es lo que dispara los avisos.'
    if (d.emitidoEn && d.venceEn && d.emitidoEn > d.venceEn) err.venceEn = 'No puede vencer antes de emitirse.'
    setError(err)
    if (Object.keys(err).length > 0) return
    setGuardando(true)
    try {
      if (!creadoId.current) {
        const creado = await repo.documentos.crear({
          ambito: d.ambito,
          vehiculoId: d.ambito === 'vehiculo' ? d.vehiculoId : undefined,
          personaId: d.ambito === 'persona' ? d.personaId : undefined,
          tipo,
          numero: d.numero.trim(),
          emitidoEn: d.emitidoEn,
          venceEn: d.venceEn,
          notas: d.notas.trim(),
        })
        creadoId.current = typeof creado === 'string' ? creado : creado?.id ?? null
      }
      // Los archivos van después: necesitan el número del documento para quedar unidos a él.
      const docId = creadoId.current
      if (archivos.length && docId) {
        const r = await subirVarios({ coleccion: 'documents', padreId: docId, proposito: 'document_file', archivos })
        if (r.errores.length) {
          await alGuardar()
          setError({ general: `El documento quedó registrado, pero ${r.errores.length} archivo(s) no se subieron: ${r.errores[0]} Puedes subirlos desde «Fotos y PDF».` })
          // Si ninguno subió, se conservan para que «Registrar» los reintente sin crear otro documento.
          if (r.subidos) setArchivos([])
          return
        }
      }
      await alGuardar()
      setD(inicial)
      cerrar()
    } catch (e) {
      setError({ general: e?.message || 'No pudimos registrar el documento.' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo="Registrar documento" abierto={abierto} alCerrar={cerrar} ancho={560}>
      {fijo ? (
        <Campo etiqueta="De quién es">
          <p className="pnl-campo-fijo"><b>{fijo.nombre}</b></p>
        </Campo>
      ) : (
      <Campo grupo etiqueta="De quién es" error={error.sujeto}>
        <div className="pnl-chips">
          <select className="pnl-input" value={d.ambito} onChange={set('ambito')} aria-label="Ámbito">
            <option value="vehiculo">De una unidad</option>
            <option value="persona">De una persona</option>
          </select>
          {d.ambito === 'vehiculo' ? (
            <SelectorAsignacion tipo="unidad" nombre="Unidad" vacio="Elegir unidad" opciones={vehiculos.datos}
              valor={d.vehiculoId} elegir={vehiculoId => setD(x => ({ ...x, vehiculoId }))}/>
          ) : (
            <SelectorAsignacion tipo="persona" nombre="Persona" vacio="Elegir persona" opciones={gente.datos}
              valor={d.personaId} elegir={personaId => setD(x => ({ ...x, personaId }))}/>
          )}
        </div>
      </Campo>
      )}
      <Campo etiqueta="Tipo de documento" error={error.tipo} ayuda="Código estable del tipo dentro de tu empresa. Elige uno sugerido o escribe el tuyo.">
        <input className="pnl-input" list="tipos-de-documento" value={d.tipo} onChange={set('tipo')} placeholder="seguro_rcv" />
        <datalist id="tipos-de-documento">
          {TIPOS_SUGERIDOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </datalist>
      </Campo>
      <Campo etiqueta="Número (opcional)">
        <input className="pnl-input" value={d.numero} onChange={set('numero')} />
      </Campo>
      <div className="pnl-grid k2">
        <Campo etiqueta="Emitido el (opcional)">
          <input type="date" className="pnl-input" value={d.emitidoEn} onChange={set('emitidoEn')} />
        </Campo>
        <Campo etiqueta="Vence el" error={error.venceEn}>
          <input type="date" className="pnl-input" value={d.venceEn} onChange={set('venceEn')} />
        </Campo>
      </div>
      <Campo etiqueta="Notas (opcional)">
        <input className="pnl-input" value={d.notas} onChange={set('notas')} />
      </Campo>
      <SelectorArchivos
        archivos={archivos}
        alCambiar={setArchivos}
        coleccion="documents"
        aceptaPdf
        titulo="Fotos o PDF del documento (opcional)"
        ayuda="La póliza en PDF, o fotos del frente y del reverso. Se suben al registrarlo."
        deshabilitado={guardando}
      />
      {error.general && <p className="pnl-campo-error" role="alert">{error.general}</p>}
      <div className="pnl-chips">
        <button type="button" className="pnl-btn primario" onClick={confirmar} disabled={guardando}>
          <Icono nombre="check" tam={16} />
          {guardando ? 'Guardando…' : 'Registrar'}
        </button>
        <button type="button" className="pnl-btn sutil" onClick={cerrar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </Modal>
  )
}
