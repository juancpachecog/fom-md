import {estaSinResolver} from '../datos/odtGrupos'
import React,{useState,useRef,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {Icono} from '../Iconos'
import Mapa from '../comp/Mapa'
import FotoUnidad from '../comp/FotoUnidad'
import {AccesoSensoresGps} from '../comp/FuncionesGpsUnidad'
import {enlaceEventoEnMapa} from '../datos/eventosManejo'
import {etiqueta} from '../datos/catalogos'
import * as f from '../datos/formato'
import './expediente.css'

const identificacion = v => [v.placa,v.alias,[v.marca,v.modelo].filter(Boolean).join(' ')].find(x=>x && x!=='—') || 'Sin placa'
const iconosTab={resumen:'resumen',ficha:'camion',telemetria:'velocidad',usuarios:'gente',inspecciones:'inspeccion',mantenimiento:'llave',documentos:'documento',costos:'costos'}
const activas=v=>(v.odts ?? []).filter(estaSinResolver)
const icon=(nombre,tam=17)=><Icono nombre={nombre} tam={tam}/>
export function NavegacionUnidad({v,opciones,actual,elegir,nueva,archivar,editar,editarDatos,
  volverA='/panel/flota',textoVolver='Volver a vehículos'}){
 const opcionesRef=useRef(null)
 const num=activas(v).length
 useEffect(()=>{
  function cerrar(e){
   if(e.key==='Escape'||!opcionesRef.current?.contains(e.target))opcionesRef.current?.removeAttribute('open')
  }
  document.addEventListener('pointerdown',cerrar)
  document.addEventListener('keydown',cerrar)
  return ()=>{document.removeEventListener('pointerdown',cerrar);document.removeEventListener('keydown',cerrar)}
 },[])
 return <div className="ex-nav">
  <Link to={volverA} className="ex-back" aria-label={textoVolver} title={textoVolver}>{icon('volver',19)}</Link>
  <strong>{identificacion(v)}</strong>
  <div className="ex-tabs" role="tablist" aria-label="Expediente del vehículo">
  {opciones.map(({v:k,t})=><button key={k} type="button" role="tab" id={'pestana-'+k} tabIndex={actual===k?0:-1}
    onKeyDown={e=>{
      const indice=opciones.findIndex(o=>o.v===k)
      const destino={ArrowRight:(indice+1)%opciones.length,ArrowLeft:(indice+opciones.length-1)%opciones.length,Home:0,End:opciones.length-1}[e.key]
      if(destino==null)return
      e.preventDefault()
      e.currentTarget.parentNode.children[destino].focus()
      elegir(opciones[destino].v)
    }} aria-selected={actual===k}
    ref={el=>{if(el&&actual===k)el.scrollIntoView({block:'nearest',inline:'nearest'})}}
    onClick={()=>elegir(k)}>{icon(iconosTab[k],16)}{k==='ficha'?'Ficha':t}{k==='mantenimiento'&&num>0&&<b>{num}</b>}</button>)}
  </div>
  {editar&&<><button className="ex-crear" onClick={nueva}>{icon('mas',16)} Nueva orden</button>
   <details ref={opcionesRef}><summary aria-label="Más acciones" title="Más acciones"><svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">{[4,10,16].map(x=><circle key={x} cx={x} cy="10" r="1.6"/>)}</svg></summary>
   <div>
     {editarDatos && <button type="button" onClick={()=>{opcionesRef.current.open=false;editarDatos()}}>Editar vehículo</button>}
     <button type="button" onClick={()=>{opcionesRef.current.open=false;archivar()}}>Archivar unidad</button>
   </div></details></>}
 </div>
}
function Ubicacion({v,ir}){
 const [grande,ampliar]=useState(false)
 const [foco,centrar]=useState(null)
 const boton=useRef(null)
 useEffect(()=>{
  if(!grande)return
  const anterior=document.body.style.overflow
  document.body.style.overflow='hidden'
  function salir(e){if(e.key==='Escape')ampliar(false)}
  window.addEventListener('keydown',salir)
  return ()=>{window.removeEventListener('keydown',salir);document.body.style.overflow=anterior;boton.current?.focus({preventScroll:true})}
 },[grande])
 const posicion=Number.isFinite(v.lat)&&Number.isFinite(v.lng)
 return <section className={'ex-mapa ex-panel'+(grande?' ampliado':'')} aria-label="Ubicación de la unidad">
  <div className="ex-mapa-top"><div><h2>{icon('pin',19)}{v.ubicacionTexto||'Ubicación de la unidad'}</h2><span>Última señal · {f.desde(v.ultimoReporte)}</span></div>
  <button className="ex-mini" ref={boton} aria-pressed={grande} aria-label={grande?'Reducir mapa':'Ampliar mapa'} title={grande?'Reducir mapa':'Ampliar mapa'} onClick={()=>ampliar(!grande)}>
  {grande?icon('cerrar'):<svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.7" fill="none"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>}</button></div>
  <div className="ex-lienzo">{posicion?<Mapa vehiculos={[v]} seleccionado={v.id} alSeleccionar={()=>centrar({lat:v.lat,lng:v.lng})} foco={foco} alto="100%" leyenda={false} ficha={false}/>:<p>Sin posición disponible</p>}</div>
  <div className="ex-datos-mapa"><button onClick={()=>{ampliar(false);ir('telemetria')}}>{icon('velocidad',20)}{v.velocidadKmh==null?'Sin velocidad':f.velocidad(v.velocidadKmh)}</button>
  <span>{v.conectado===false?'GPS sin señal':v.conectado?'GPS conectado':posicion?'Posición GPS':'Sin posición GPS'}</span>
  {posicion&&<button onClick={()=>centrar({lat:v.lat,lng:v.lng})}>{icon('pin',15)} Centrar</button>}</div>
 </section>
}
function OrdenesUnidad({v,ir}){
 const lista=activas(v).sort((a,b)=>Number(b.prioridad==='alta')-Number(a.prioridad==='alta')||Date.parse(b.creadaEn)-Date.parse(a.creadaEn))
 return <section className="ex-panel ex-ordenes">
 <div className="ex-linea"><h2>Órdenes activas <small>{lista.length}</small></h2><button onClick={()=>ir('mantenimiento')}>Ver historial ↗</button></div>
 {lista.length?lista.slice(0,3).map(o=><Link key={o.id} className="ex-orden" to={'/panel/mantenimiento?orden='+encodeURIComponent(o.id)}>
 <i className={o.prioridad==='alta'?'urgente':''}>{icon('llave',18)}</i>
 <div><strong>{o.descripcion}</strong><span>{o.id} · {f.desde(o.creadaEn)}{o.prioridad==='alta'&&<em> · Prioridad alta</em>}</span></div>
 <b>{o.estado==='en_ejecucion'?'En taller':etiqueta('odt_estado_visible',o.estado)}</b><span aria-hidden="true">›</span></Link>):
 <p className="ex-ok">{icon('check')} Sin órdenes pendientes</p>}
 </section>
}
function Manejo({v,eventos,notaEventos}){
 const score=v.indiceSeguro
 const color=score==null?'#8996a8':score>=85?'#49e2af':score>=70?'#ffc564':'#ff9089'
 const tipos=new Map()
 eventos.forEach(e=>tipos.set(e.nombre,(tipos.get(e.nombre)||0)+1))
 return <section className="ex-panel ex-manejo"><div className="ex-linea"><h2>Manejo seguro</h2><span>Últimos 28 días</span></div>
 <div className="ex-manejo-cuerpo"><div className="ex-ring" aria-label={score==null?'Sin índice':score+' de 100'}>
 <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff14" strokeWidth="7"/><circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={(score||0)+' 100'} transform="rotate(-90 50 50)"/></svg>
 <strong>{score??'—'}</strong><span>de 100</span></div>
 <div className="ex-eventos"><Link to={enlaceEventoEnMapa({vehiculoId:v.id})} title="Ver eventos en el mapa">{notaEventos&&!eventos.length?'Ver eventos en el mapa':eventos.length===1?'1 evento':eventos.length+' eventos'} ↗</Link>
 {[...tipos].sort((a,b)=>b[1]-a[1]).map(([nombre,n])=><div key={nombre}><span>{nombre}</span><b>{n}</b></div>)}
 {notaEventos?<span role="status">{notaEventos}</span>:!eventos.length&&<span>Sin incidentes registrados</span>}</div></div></section>
}
export function PortadaUnidad({v,ir,editar,eventos,notaEventos,ModalKm,recargar}){
 const [km,abrirKm]=useState(false)
 const iniciales=v.conductorNombre==='Sin asignar'?'':v.conductorNombre?.split(' ').slice(0,2).map(p=>p[0]).join('')
 return <div className="ex-grid">
  <section className="ex-panel ex-auto">
   <div className="ex-linea"><div><h1>{identificacion(v)}</h1><p>{[v.marca+' '+v.modelo,v.anio,v.alias].filter(Boolean).join(' · ')}</p></div>
   <span className={'ex-estado '+(v.estadoMarcha==='en_marcha'?'rodando':'')}>{etiqueta('marcha_estado',v.estadoMarcha)}</span></div>
   <FotoUnidad unidad={v} puedeEditar={editar}/>
   <AccesoSensoresGps unidad={v} instalacionId={v.gps?.instalacionId}/>
   <div className="ex-persona">
   <button onClick={()=>ir('usuarios')}><i>{iniciales||icon('gente')}</i><div><span>Conductor · {v.areaNombre}</span><strong>{v.conductorNombre}</strong></div></button>
   <button onClick={()=>abrirKm(true)} disabled={!editar} title={editar?'Actualizar odómetro':undefined}><div><span>Odómetro</span><strong>{f.km(v.km)} {editar&&icon('editar',14)}</strong></div></button>
   </div>
  </section>
  <Ubicacion v={v} ir={ir}/>
  <OrdenesUnidad v={v} ir={ir}/>
  <Manejo v={v} eventos={eventos} notaEventos={notaEventos}/>
  {km&&<ModalKm unidad={v} abierto alCerrar={()=>abrirKm(false)} alGuardar={()=>{abrirKm(false);recargar()}}/>}
 </div>
}
