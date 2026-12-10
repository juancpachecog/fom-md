import SelectorAsignacion from '../comp/SelectorAsignacion'
import Avatar from '../comp/Avatar'
import { etiquetaRolSesion } from '../roles'
import {grupoOdt, contarOdt} from '../datos/odtGrupos'
import React,{useState,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {Icono} from '../Iconos'
import {etiqueta,color} from '../datos/catalogos'
import {CATEGORIAS_COSTO} from '../datos/semilla'
import {enlaceEventoEnMapa} from '../datos/eventosManejo'
import repo, { CONECTADO } from '../datos/repo'
import * as f from '../datos/formato'
import FotoUnidad from '../comp/FotoUnidad'
import {AccesoSensoresGps} from '../comp/FuncionesGpsUnidad'
import AsignacionesUnidad from '../modulos/AsignacionesUnidad'
import EtiquetasVehiculo from '../modulos/EtiquetasVehiculo'
import './pestanas.css'

const ic=(nombre,tam=18)=><Icono nombre={nombre} tam={tam}/>
const tag=(texto,tono='azul')=><span className={'vu-tag '+tono}>{texto}</span>
const estado=(grupo,k)=>tag(etiqueta(grupo,k),color(grupo,k))
const vacio=texto=><p className="vu-vacio">{texto}</p>
function Panel({titulo,accion,children,clase=''}){
 return <section className={'vu-panel '+clase}>
 {titulo&&<div className="vu-titulo"><h2>{titulo}</h2>{accion}</div>}{children}</section>
}
function Campos({datos}){
 return <dl className="vu-datos">{datos.map(([t,d])=><div key={t}><dt>{t}</dt><dd>{d??'Sin registrar'}</dd></div>)}</dl>
}
function Segmentar({opciones,valor,cambiar,nombre}){
 return <div role="group" aria-label={nombre} className="vu-segmentos">{opciones.map(([k,t])=>
  <button key={k} aria-pressed={k===valor} onClick={()=>cambiar(k)}>{t}</button>)}</div>
}
function Gps({v}){
 const g=v.gps
 return <Panel titulo="Equipo GPS" accion={g&&tag(g.verificado?'Verificado':'Instalado',g.verificado?'verde':'azul')}>
 {g?<Campos datos={[[ 'Modelo',g.modelo],['IMEI',g.imei],['Línea',g.linea],['Seguridad',g.pinSupport?'Con PIN':'Sin PIN']]}/>:vacio('No hay un GPS registrado.')}
 <AccesoSensoresGps unidad={v} instalacionId={g?.instalacionId}/>
 </Panel>
}
function Persona({v,ir}){
 return <button className="vu-persona" onClick={()=>ir('usuarios')}><i>{v.conductorPrincipalId?f.iniciales(v.conductorNombre):ic('gente')}</i>
  <span><small>Conductor principal</small><strong>{v.conductorNombre}</strong></span><b>›</b></button>
}
function Ficha({v,areas,cambiarArea,guardandoArea,errorArea,editar,ir,guardado,alGuardar,editarDatos}){
 const [area,elegir]=useState(v.areaId||'')
 return <><div className="vu-par vu-ficha">
 <Panel clase="vu-modelo">
 <div className="vu-titulo"><div><small>{v.alias} · {etiqueta('vehiculo_tipo',v.tipo)}</small><h2>{v.marca} {v.modelo}</h2></div><strong className="vu-placa">{v.placa}</strong></div>
 <FotoUnidad unidad={v} puedeEditar={editar}/>
 <Campos datos={[[ 'Código',v.codigo],['Número interno',v.numero],['Año',v.anio],['Marca',v.marca],['Modelo',v.modelo],['VIN',v.vin],['Alta en FOM',f.fecha(v.creadoEn)],['Odómetro',f.km(v.km)]]}/>
 {editar && editarDatos && <button type="button" className="pnl-btn sutil" onClick={editarDatos}>
   {ic('editar',17)} Editar vehículo
 </button>}
 </Panel>
 <div className="vu-pila"><Panel titulo="Asignación" accion={guardado&&tag(guardado,'verde')}>
 <Persona v={v} ir={ir}/>
 {editar?<div className="vu-area"><SelectorAsignacion tipo="area" nombre="Área de operación" vacio="Sin área" permiteQuitar valor={area}
   opciones={areas.datos} elegir={elegir} disabled={guardandoArea || areas.estado !== 'ok'}/>
 {area!==(v.areaId||'')&&<button className="vu-prim" disabled={guardandoArea} onClick={()=>cambiarArea(area)}>Guardar área</button>}</div>:<Campos datos={[[ 'Área',v.areaNombre]]}/>}
 {(errorArea||areas.estado==='error')&&<p role="alert">{errorArea||'No se pudieron consultar las áreas.'} <button onClick={areas.recargar}>Reintentar</button></p>}
 </Panel><Gps v={v}/>
 {editar && CONECTADO && <AsignacionesUnidad key={v.id} unidad={v} alCambiar={alGuardar}/>}
 </div></div>
 {editar && CONECTADO && <EtiquetasVehiculo key={v.id} vehicleId={v.id}/>}
 </>
}
function Medidor({titulo,valor,unidad,max,tono,icono}){
 const pct=Math.min(100,Math.max(0,(valor||0)/max*100))
 return <div className="vu-reloj" style={{'--tono':tono}}>
 <svg viewBox="0 0 200 162" aria-hidden="true">{[false,true].map(activo=><path key={String(activo)} d="M 31 148 A 84 84 0 1 1 169 148" pathLength="100" strokeDasharray={activo?pct+' 100':undefined} stroke={activo?tono:'#ffffff15'} strokeWidth="9" fill="none" strokeLinecap="round"/>)}</svg>
 <div>{ic(icono,20)}<strong>{valor??'—'}</strong><span>{unidad}</span></div><b>{titulo}</b></div>
}
function Telemetria({v,eventos,notaEventos,ir,editar,alGuardar}){
 const [dias,filtrar]=useState(28)
 const lista=eventos.filter(e=>Date.now()-Date.parse(e.creadaEn)<=dias*86400000).sort((a,b)=>Date.parse(b.creadaEn)-Date.parse(a.creadaEn))
 return <><Panel titulo="Lecturas del vehículo" accion={<small>Último reporte · {f.desde(v.ultimoReporte)}</small>}>
 <div className="vu-relojes">
 <Medidor titulo="Velocidad" valor={v.velocidadKmh} unidad="km/h" max={200} tono="#62baff" icono="velocidad"/>
 <Medidor titulo="Motor" valor={v.tempMotorC} unidad="°C" max={140} tono="#ffbc70" icono="ajustes"/>
 <Medidor titulo="Nivel de aceite" valor={v.aceitePct} unidad="%" max={100} tono="#50e0bb" icono="combustible"/>
 <div className="vu-pos"><small>{etiqueta('marcha_estado',v.estadoMarcha)} · {f.km(v.km)}</small><h3>{v.ubicacionTexto||'Sin ubicación'}</h3>
 {Number.isFinite(v.lat)&&Number.isFinite(v.lng)&&<small>{v.lat.toFixed(5)}, {v.lng.toFixed(5)}</small>}
 <button className="vu-link" onClick={()=>ir('resumen')}>{ic('mapa',16)} Ver ubicación</button></div>
 </div></Panel>
 <div className="vu-par"><Panel titulo="Eventos de manejo" accion={<Segmentar nombre="Período de eventos" opciones={[[7,'7 días'],[28,'28 días']]} valor={dias} cambiar={filtrar}/>}>
 {notaEventos&&<p className="vu-vacio" role="status">{notaEventos}</p>}
 {lista.length?lista.map(e=><div className="vu-fila" key={e.id}><i>{ic('alerta')}</i><span><strong>{e.nombre}</strong><small>{e.ubicacion}</small></span><small>{f.fechaHora(e.creadaEn)}</small></div>):!notaEventos&&vacio('Sin eventos en este período.')}
 <Link className="vu-link" to={enlaceEventoEnMapa({vehiculoId:v.id})}>Ver eventos en el mapa ↗</Link></Panel>
 <div className="vu-pila"><Gps v={v}/>
   {editar && CONECTADO && <AsignacionesUnidad key={v.id} unidad={v} alCambiar={alGuardar}/>}
 </div></div></>
}
function Usuarios({v,conductores,elegido,elegir,asignar,asignando,errorForma,editar,guardado,alGuardar}){
 const [turnos,cargar]=useState(null)
 const [q,buscar]=useState('')
 const [filtro,filtrar]=useState('')
 const [version,actualizar]=useState(0)
 useEffect(()=>{
  let vivo=true
  repo.jornadas.listar({vehiculoId:v.id,estado:filtro}).then(lista=>{if(vivo)cargar(lista)}).catch(()=>{if(vivo)cargar(false)})
  return ()=>{vivo=false}
 },[v.id,filtro,version])
 const p = conductores.datos?.find(c => (c.userId || c.id) === v.conductorPrincipalId)
   || v.conductor || (v.conductorPrincipalId && { id:v.conductorPrincipalId, nombre:v.conductorNombre })
 const elegidoId=elegido??v.conductorPrincipalId??''
 const visibles=turnos&&turnos.filter(j=>j.conductor.toLowerCase().includes(q.trim().toLowerCase()))
 const identidad = <div className="vu-perfil">
   {p ? <Avatar key={p.id} clase="vu-avatar" userId={p.userId || p.id} iniciales={f.iniciales(p.nombre)} tam={120}/>
      : <div className="vu-avatar">{ic('gente',26)}</div>}
   <div>
     <h2>{p?.nombre || (v.asignacionesError ? 'Por verificar' : 'Sin asignar')}</h2>
     {p ? <>
       <p>{[p.rol && etiquetaRolSesion(p.rol), p.telefono, p.email].filter(Boolean).join(' · ')}</p>
       <Link className="vu-link" to={'/panel/personal/'+(p.userId || p.id)}>Ver perfil ↗</Link>
     </> : editar && !v.asignacionesError && <p>Elige un conductor o supervisor de la empresa.</p>}
   </div>
 </div>
 return <>
 <Panel clase="vu-usuarios" titulo="Responsable de la unidad" accion={guardado ? tag(guardado,'verde') : v.areaNombre && tag(v.areaNombre)}>
   {editar ? <>
     <SelectorAsignacion tipo="persona" nombre="Conductores y supervisores" cabecera={identidad}
       vacio={elegidoId === '' && v.conductorPrincipalId ? 'Sin conductor' : 'Elegir responsable'} permiteQuitar
       valor={elegidoId} opciones={conductores.datos} actual={elegidoId === v.conductorPrincipalId ? p : null}
       elegir={elegir} disabled={asignando || conductores.estado !== 'ok' || v.asignacionesError}/>
     {conductores.estado==='error' && <button className="vu-btn" onClick={conductores.recargar}>Reintentar</button>}
     {elegidoId !== (v.conductorPrincipalId || '') && <div className="vu-acciones">
       <button className="vu-btn" disabled={asignando} onClick={()=>elegir(null)}>Cancelar</button>
       <button className="vu-prim" disabled={asignando || v.asignacionesError} onClick={()=>asignar(elegidoId)}>
         {asignando ? 'Guardando…' : elegidoId ? 'Asignar responsable' : 'Quitar asignación'}
       </button>
     </div>}
     {errorForma && <p role="alert">{errorForma}</p>}
   </> : identidad}
   {v.asignacionesError && <p role="alert">No se pudo verificar el responsable. Actualiza la ficha para volver a intentarlo.</p>}
 </Panel>
 {editar && CONECTADO && <AsignacionesUnidad key={v.id} unidad={v} alCambiar={alGuardar}/>}
 <Panel titulo="Historial de uso" accion={<div className="vu-acciones"><input type="search" aria-label="Buscar conductor" placeholder="Buscar conductor" value={q} onChange={e=>buscar(e.target.value)}/><Segmentar nombre="Estado de jornada" opciones={[[ '', 'Todas'],['active','Activas'],['ended','Finalizadas']]} valor={filtro} cambiar={filtrar}/><button className="vu-btn" aria-label="Actualizar jornadas" onClick={()=>{actualizar(n=>n+1);conductores.recargar()}}>{ic('sync')}</button></div>}>
 {visibles?.length?visibles.map(j=><div key={j.id} className="vu-fila"><i>{ic('reloj')}</i><span><strong>{j.conductor}</strong><small>Conductor principal</small></span><span>Inicio · {f.fechaHora(j.inicio)}</span><span>{j.fin?'Fin · '+f.fechaHora(j.fin):'En curso'}</span>{tag(j.fin?'Finalizada':'Activa',j.fin?'gris':'verde')}</div>):vacio(turnos===false?'No se pudo consultar el historial.':turnos?'No hay jornadas que coincidan.':'Consultando jornadas…')}
 </Panel></>
}
function Inspecciones({v}){
 const [tipo,filtrar]=useState('')
 const lista=v.inspecciones.filter(i=>!tipo||i.resultado===tipo)
 const [id,ver]=useState('')
 const actual=lista.find(i=>i.id===id)||lista[0]
 const filtros=[['','Todas'],['aprobada','Aprobadas'],['aprobada_con_observaciones','Con observaciones'],['bloqueada','Bloqueadas']]
 return <div className="vu-par vu-inspecciones"><Panel titulo="Inspecciones diarias" accion={<small>{v.inspecciones.length} registros</small>}>
 <Segmentar nombre="Resultado de la inspección" opciones={filtros} valor={tipo} cambiar={filtrar}/>
 <div className="vu-lista">{lista.map(i=><button className="vu-fila" key={i.id} aria-pressed={i===actual} onClick={()=>ver(i.id)}>
 <i>{ic('inspeccion')}</i><span><strong>{f.fecha(i.fecha)}</strong><small>{f.hora(i.creadaEn)}</small></span>{estado('inspeccion_resultado',i.resultado)}<b>›</b></button>)}
 {!lista.length&&vacio('Sin inspecciones con este resultado.')}</div></Panel>
 {actual?<Panel clase="vu-detalle" titulo={f.fecha(actual.fecha)} accion={estado('inspeccion_resultado',actual.resultado)}>
 <div className="vu-cifras"><div><strong>{actual.observaciones??0}</strong>Observaciones</div><div><strong>{actual.fallasCriticas??0}</strong>Fallas críticas</div></div>
 <Campos datos={[[ 'Registro',actual.id.toUpperCase()],['Hora',f.hora(actual.creadaEn)],['Ubicación',actual.ubicacion],['Vehículo',v.placa]]}/>
 <Link className="vu-link" to="/panel/inspecciones?vista=plantillas">Ver programa de inspecciones ↗</Link></Panel>:<Panel titulo="Resultados">{vacio('Selecciona otro filtro para consultar el detalle.')}</Panel>}</div>
}
const gruposOrden=[['abierta','Por atender','reloj','ambar'],['revision','En proceso','llave','azul'],['resuelta','Resueltas','check','verde']]
const categoria=o=>grupoOdt(o.estado)
const prioridad={alta:0,media:1,baja:2}
const pasos={abierta:'Revisa el reporte y decide si necesita taller.',en_revision:'Aprueba el trabajo o registra cómo se resolvió.',aprobada:'Asigna a la persona que hará el trabajo.',asignada:'El responsable ya puede iniciar el trabajo.',en_ejecucion:'El responsable debe entregar el trabajo para revisión.',pausada:'Consulta el motivo de la pausa antes de reanudar.',en_calidad:'Verifica la reparación y registra el costo.',cerrada:'Consulta la solución y el costo del trabajo.',cancelada:'Consulta el motivo de la cancelación.'}
export function Bandeja({ ordenes, todas = ordenes, vehiculos, abrir, limpiarFiltros, conFiltros,
  herramientas, modoInicial = 'prioridad', alCrear, movil = false }) {
  const [grupo, filtrar] = useState('')
  const [orden, elegir] = useState('')
  const [modo, ordenar] = useState(modoInicial)
  const [buscar, escribir] = useState('')
  const [tipo, tipoDe] = useState('')
  const unidades = React.useMemo(() => new Map(vehiculos.map(v => [v.id, v])), [vehiculos])
  const lista = herramientas ? ordenes : ordenes.filter(o =>
    (!tipo || o.tipo === tipo) && [o.descripcion, o.id, o.tipoFalla].join(' ').toLowerCase().includes(buscar.trim().toLowerCase()))
  const filas = lista.filter(o => !grupo || categoria(o) === grupo).sort((a, b) => {
    const importancia = o => (categoria(o) === 'resuelta' ? 10 : 0) + (prioridad[o.prioridad] ?? 1)
    return (modo === 'prioridad' ? importancia(a) - importancia(b) : 0) || Date.parse(b.creadaEn) - Date.parse(a.creadaEn)
  })
  const sel = filas.find(o => o.id === orden) || filas[0]
  const v = sel && unidades.get(sel.vehiculoId)
  const mes = f.hoyISO().slice(0, 7)
  const cierres = todas.filter(o => o.estado === 'cerrada' && o.resueltaEn?.startsWith(mes))
  const gasto = cierres.reduce((n, o) => n + Number(o.costo || 0), 0)
  const panel = React.useRef(null)
  const [enMovil, mostrar] = useState(false)
  const filtrando = conFiltros || buscar.trim() || tipo
  const limpiar = () => {
    filtrar(''); elegir(''); escribir(''); tipoDe(''); limpiarFiltros?.()
  }
  useEffect(() => {
    if (enMovil && matchMedia('(max-width:800px)').matches) panel.current?.scrollIntoView({ block: 'start' })
    mostrar(false)
  }, [enMovil])
  const finalizada = sel && categoria(sel) === 'resuelta'
  const referencia = o => String(o.id).length > 18 ? '#' + String(o.id).slice(0, 8).toUpperCase() : o.id
  const pendientes = contarOdt(lista).sinResolver
  const encabezado = grupo || filtrando
    ? f.cantidad(filas.length, 'orden', 'órdenes')
    : <>{f.cantidad(filas.length, 'orden', 'órdenes')}{pendientes > 0 && <small>{f.cantidad(pendientes, 'pendiente', 'pendientes')}</small>}</>

  return <div className="vu vu-mant">
    <div className="vu-estados" role="group" aria-label="Estado de las órdenes">
      <button type="button" aria-pressed={!grupo} onClick={() => {filtrar(''); elegir('')}}>
        <i className="vu-tag azul">{ic('resumen', 21)}</i><span>Todas</span><strong>{lista.length}</strong>
      </button>
      {gruposOrden.map(([k, t, ico, tono]) =>
        <button type="button" key={k} aria-pressed={grupo === k} onClick={() => {filtrar(grupo === k ? '' : k); elegir('')}}>
          <i className={'vu-tag ' + tono}>{ic(ico, 21)}</i><span>{t}</span>
          <strong>{lista.filter(o => categoria(o) === k).length}</strong>
        </button>)}
      <div><i className="vu-tag gris">{ic('costos',21)}</i><span>Costo del mes</span><strong>{f.moneda(gasto)}</strong></div>
    </div>
    <div className="vu-par vu-bandeja">
      <Panel titulo={encabezado} accion={<Segmentar nombre="Ordenar órdenes"
        opciones={[['prioridad', 'Prioridad'], ['fecha', 'Recientes']]} valor={modo} cambiar={valor => {ordenar(valor); elegir('')}} />}>
        <div className="vu-tools">{herramientas || <>
          <input type="search" placeholder="Buscar falla u orden" aria-label="Buscar falla u orden" value={buscar} onChange={e=>escribir(e.target.value)}/>
          <select aria-label="Tipo de orden" value={tipo} onChange={e=>tipoDe(e.target.value)}>
            <option value="">Todos los tipos</option><option value="preventiva">Preventivas</option><option value="correctiva">Correctivas</option>
          </select>
        </>}</div>
        {Boolean(filtrando) && <button type="button" className="vu-link" onClick={limpiar}>Limpiar filtros</button>}
        <div className="vu-lista">
          {filas.map(o => {
            const urgente = o.prioridad === 'alta' && categoria(o) !== 'resuelta'
            const unidad = unidades.get(o.vehiculoId)
            return <button type="button" key={o.id} className="vu-fila" aria-pressed={movil ? undefined : o === sel}
              onClick={() => { if (movil && abrir) return abrir(o.id); elegir(o.id); mostrar(true) }}>
              <i className={urgente ? 'alta' : ''}>{ic(categoria(o) === 'resuelta' ? 'check' : urgente ? 'alerta' : o.tipo === 'preventiva' ? 'sync' : 'llave', 19)}</i>
              <span><strong>{o.descripcion}</strong>
                <small>{[unidad?.placa || o.vehiculoNombre, referencia(o), f.desde(o.creadaEn)].filter(Boolean).join(' · ')}
                  {urgente && <em> · Prioridad alta</em>}
                </small>
              </span>
              {estado('odt_estado_visible',o.estado)}<b aria-hidden="true">›</b>
            </button>
          })}
          {!filas.length && vacio(todas.length ? 'No hay órdenes con estos filtros.' : 'Aún no hay órdenes de trabajo.')}
        </div>
      </Panel>
      {!movil && <div ref={panel}>
        {sel ? <Panel clase="vu-orden" key={sel.id} titulo={referencia(sel)} accion={estado('odt_estado_visible',sel.estado)}>
          <div className="vu-imagen">
            {v && <FotoUnidad unidad={v} variante="cabecera"/>}
            <div><strong>{v?.placa || sel.vehiculoNombre}</strong><small>{v && [v.marca, v.modelo, v.anio].filter(Boolean).join(' ')}</small></div>
          </div>
          <h3>{sel.descripcion}</h3>
          <p>{[etiqueta('odt_tipo',sel.tipo), etiqueta('tipo_falla',sel.tipoFalla), sel.prioridad && 'Prioridad '+sel.prioridad].filter(Boolean).join(' · ')}</p>
          <div className="vu-pie">
            <strong>{finalizada ? 'Resultado' : 'Siguiente paso'}</strong>
            <p>{(finalizada && sel.notaSolucion) || pasos[sel.estado] || 'Consulta el detalle de la orden.'}</p>
            {abrir ? <button type="button" className="vu-prim" onClick={()=>abrir(sel.id)}>{finalizada ? 'Ver historial' : 'Revisar orden'} →</button>
              : <Link className="vu-prim" to={'/panel/mantenimiento?orden='+encodeURIComponent(sel.id)}>Abrir orden →</Link>}
          </div>
          <div className="vu-pasos">{gruposOrden.map(([k], i) =>
            <span key={k} data-hecho={i <= gruposOrden.findIndex(g=>g[0] === categoria(sel))}>{['Reporte','Trabajo','Cierre'][i]}</span>)}</div>
          <Campos datos={[['Reporte', f.fechaHora(sel.creadaEn)], ['Ubicación', sel.ubicacion || v?.ubicacionTexto],
            ...(sel.creadorNombre ? [['Reportó', sel.creadorNombre]] : []),
            ...(sel.responsableNombre ? [['Responsable', sel.responsableNombre]] : []),
            ...(sel.costo != null ? [['Costo', f.moneda(sel.costo)]] : [])]}/>
        </Panel> : <Panel titulo={todas.length ? 'Sin coincidencias' : 'Sin órdenes'}>
          {todas.length ? <button type="button" className="vu-link" onClick={limpiar}>Ver todas las órdenes</button>
            : alCrear && <button type="button" className="vu-prim" onClick={alCrear}>Nueva orden</button>}
        </Panel>}
      </div>}
    </div>
  </div>
}
function Documentos({v,registrar,archivos,cambiarVencimiento,guardado,editar}){
 const [tipo,filtrar]=useState('')
 const [id,elegir]=useState('')
 const docs=v.documentos.filter(d=>!tipo||d.estado===tipo)
 const d=docs.find(x=>x.id===id)||docs[0]
 const [fecha,cambiar]=useState('')
 const [error,avisar]=useState('')
 const [ocupado,esperar]=useState(false)
 useEffect(()=>{cambiar(d?.venceEn?.slice(0,10)||'');avisar('')},[d?.id,d?.venceEn])
 async function guardar(e){
  e.preventDefault();esperar(true)
  try{await cambiarVencimiento(d.id,fecha)}catch(err){avisar(err.message)}finally{esperar(false)}
 }
 return <><Panel clase="vu-doc-cab" titulo="Documentos de la unidad" accion={editar&&<button className="vu-prim" onClick={registrar}>{ic('mas')} Registrar documento</button>}>
 <Segmentar nombre="Vigencia" opciones={[[ '', 'Todos'],['vigente','Vigentes'],['por_vencer','Por vencer'],['vencido','Vencidos']].map(([k,t])=>[k,t+' · '+v.documentos.filter(x=>!k||x.estado===k).length])} valor={tipo} cambiar={filtrar}/>{guardado&&<p role="status">{guardado}</p>}</Panel>
 <div className="vu-par vu-docs"><Panel titulo="Carpeta del vehículo" accion={<small>{v.placa}</small>}>
 {docs.map(x=><button className="vu-fila" key={x.id} aria-pressed={x===d} onClick={()=>elegir(x.id)}><i>{ic('documento',21)}</i><span><strong>{x.tipo}</strong><small>{x.venceEn?'Vencimiento · '+f.fecha(x.venceEn):'Sin fecha registrada'}</small></span>{estado('documento_estado',x.estado)}<b>›</b></button>)}
 {!docs.length&&vacio('Sin documentos en esta categoría.')}</Panel>
 {d&&<Panel clase="vu-papel"><div className="vu-hoja">{ic('documento',40)}</div><h2>{d.tipo}</h2><p>{d.venceEn?f.vencimiento(d.venceEn):'Sin vencimiento'}</p>
 <button className="vu-btn" onClick={()=>archivos(d)}>{ic('ver')} Fotos y PDF</button>
 {editar&&<form className="vu-area" onSubmit={guardar}><label>Cambiar vencimiento<input type="date" required min={f.hoyISO()} value={fecha} onChange={e=>cambiar(e.target.value)}/></label>
 <button className="vu-prim" disabled={ocupado||!fecha||fecha===d.venceEn?.slice(0,10)}>Guardar</button></form>}{error&&<p role="alert">{error}</p>}</Panel>}</div></>
}
const tonos=['#60b6ff','#45daba','#ffc16d','#b0a2ff','#ff9699','#75d0e8','#e8afda','#8bdc83','#d5d9e0']
const moneda=n=>new Intl.NumberFormat('es-VE',{maximumFractionDigits:2,minimumFractionDigits:0}).format(n)
function Costos({v}){
 const [dias,periodo]=useState(90)
 const [cat,elegir]=useState('')
 const fecha=new Date();fecha.setDate(fecha.getDate()-dias+1)
 const movimientos=v.costos.filter(c=>!dias||c.fecha>=f.hoyISO(fecha)).sort((a,b)=>b.fecha.localeCompare(a.fecha))
 const total=movimientos.reduce((a,c)=>a+Number(c.monto),0)
 const rubros=CATEGORIAS_COSTO.map(({clave,nombre},i)=>({clave,nombre,tono:tonos[i],monto:movimientos.filter(c=>c.categoria===clave).reduce((n,c)=>n+Number(c.monto),0)})).filter(r=>r.monto>0).sort((a,b)=>b.monto-a.monto)
 const seleccion=rubros.find(r=>r.clave===cat)
 const detalle=movimientos.filter(c=>!cat||c.categoria===cat)
 let offset=0
 return <div className="vu-par vu-costos"><Panel titulo="Distribución de gastos" accion={<Segmentar nombre="Período de costos" valor={dias} cambiar={n=>{periodo(n);elegir('')}} opciones={[[30,'30 días'],[90,'90 días'],[0,'Todo']]}/>}>
 {total>0?<><div className="vu-donut"><svg viewBox="0 0 120 120" aria-hidden="true">{rubros.map(r=>{
 const inicio=offset,n=r.monto/total*100;offset+=n
 return <circle key={r.clave} r="52" cx="60" cy="60" transform="rotate(-90 60 60)" pathLength="100" strokeDasharray={Math.max(n-.55,n*.85)+' 100'} strokeDashoffset={-inicio} stroke={r.tono} fill="none" strokeWidth={r.clave===cat?12:9} opacity={cat&&cat!==r.clave?0.32:1} onClick={()=>elegir(cat===r.clave?'':r.clave)}/>})}</svg>
 <div><small>{seleccion?.nombre||'Total en USD'}</small><strong>${moneda(seleccion?.monto??total)}</strong><span>{seleccion?Math.round(seleccion.monto/total*100)+'% del total':movimientos.length+' movimientos'}</span></div></div>
 {rubros.map(r=><button key={r.clave} className="vu-rubro" aria-pressed={cat===r.clave} onClick={()=>elegir(cat===r.clave?'':r.clave)}><i style={{background:r.tono}}/>{r.nombre}<span>{Math.round(r.monto/total*100)}%</span><b>${moneda(r.monto)}</b></button>)}</>:vacio('Sin costos en este período.')}</Panel>
 <Panel titulo={seleccion?.nombre||'Movimientos'} accion={cat?<button className="vu-link" onClick={()=>elegir('')}>Ver todos</button>:<small>{detalle.length} registros</small>}>
 {detalle.map(c=><div className="vu-fila" key={c.id}><i>{ic(c.categoria==='combustible'?'combustible':'costos')}</i><span><strong>{CATEGORIAS_COSTO.find(r=>r.clave===c.categoria)?.nombre||c.categoria}</strong><small>{f.fecha(c.fecha)} · {c.clase==='producto'?'Producto':'Servicio'}</small></span><strong>${moneda(c.monto)}</strong></div>)}
 {!detalle.length&&vacio('Selecciona un período más amplio para ver los movimientos.')}</Panel></div>
}
export function ContenidoUnidad({actual,...props}){
 const Vista={ficha:Ficha,telemetria:Telemetria,usuarios:Usuarios,inspecciones:Inspecciones,documentos:Documentos,costos:Costos}[actual]
 return <div className="vu" key={actual} role="tabpanel" aria-labelledby={'pestana-'+actual}>
 {actual==='mantenimiento'?<Bandeja ordenes={props.v.odts} vehiculos={[props.v]} alCrear={props.nueva}/>:<Vista {...props}/>}</div>
}
