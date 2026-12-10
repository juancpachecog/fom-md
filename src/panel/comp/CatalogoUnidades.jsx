import { useState } from 'react'
import { Modal } from './ui'
import { fotoSinFondo, clave as normalizar, marcaCatalogo } from '../datos/fotoSinFondo'

const referencias = [
  ['Mitsubishi','Lancer','Sedán',2013],
  ['Chevrolet','Cruze','Sedán',2013],
  ['Ford','Explorer','SUV',2013],
  ['JAC','JS8','SUV',2026],
  ['Toyota','Camry','Sedán'],
  ['Ford','Ranger','Pickup',2026],
  ['Toyota','Hilux','Pickup'],
  ['Toyota','Fortuner','SUV',2024],
  ['Chevrolet','Silverado','Pickup',2024],
  ['Isuzu','D-Max','Pickup',2025],
  ['Nissan','Frontier','Pickup'],
  ['Mitsubishi','L200','Pickup'],
  ['Ford','F-150','Pickup'],
  ['Toyota','Corolla','Sedán'],
  ['Chevrolet','Aveo','Sedán'],
  ['JAC','X200','Camión'],
  ['Foton','Aumark','Camión'],
  ['Iveco','Daily','Camión'],
  ['Kenworth','T800','Camión'],
  ['Mack','Granite','Camión']
].map(([marca,modelo,tipo,anio])=>{
  const nombre = [marca,modelo,anio].filter(Boolean).join(' ')
  const clave = (marca+'-'+modelo).toLowerCase()
  return {marca,modelo,tipo,anio,nombre,clave,src:fotoSinFondo(marca,modelo).url}
})


export default function CatalogoUnidades({controlado, alCambiar} = {}){
  const [interno,abrirLocal]=useState(false)
  const abierto=controlado ?? interno
  const abrir=alCambiar ?? abrirLocal
  const [q,buscar]=useState('')
  const [tipo,elegir]=useState('Todos')
  const [ampliada,ampliar]=useState(null)
  const texto=s=>normalizar(s).replaceAll('-','')
  const lista=referencias.filter(v=>(tipo==='Todos'||v.tipo===tipo) && q.trim().split(/\s+/).every(t=>texto(v.nombre+' '+v.tipo).includes(texto(marcaCatalogo(t)))))
  return <>
    {controlado == null && <button type="button" className="pnl-btn tel-catalogo" aria-label="Catálogo de fotos" onClick={()=>abrir(true)}>Catálogo<span> de fotos</span></button>}
    <Modal titulo={ampliada?.nombre || 'Catálogo de fotos'} ancho={910} abierto={abierto} alCerrar={()=>{abrir(false);ampliar(null)}}>
      {ampliada ? <div className="cat-ampliada"><img src={ampliada.src} alt={ampliada.nombre}/>
        {ampliada.clave === 'chevrolet-cruze' && <small>
          <a href="https://commons.wikimedia.org/wiki/File:2013_Chevrolet_Cruze_LT_Turbo_in_Champagne_Silver_Metallic,_front_left,_2024-10-12.jpg" target="_blank" rel="noreferrer">Chevrolet Cruze LT Turbo 2013 · Elise240SX</a>
          {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> · Fondo oculto en las miniaturas.
        </small>}
        <button type="button" className="pnl-btn" onClick={()=>ampliar(null)}>Volver al catálogo</button></div> : <>
      <p>Al registrar la marca y el modelo se usa esta imagen de referencia. La foto propia de la unidad tiene prioridad.</p>
      <div className="cat-herramientas"><input type="search" placeholder="Marca, modelo o año" aria-label="Buscar en el catálogo" value={q} onChange={e=>buscar(e.target.value)}/>
        <select aria-label="Tipo de vehículo" value={tipo} onChange={e=>elegir(e.target.value)}>{['Todos','Sedán','SUV','Pickup','Camión'].map(t=><option key={t}>{t}</option>)}</select>
        <small aria-live="polite">{lista.length} de {referencias.length}</small>
      </div>
      <div className="cat-referencias">{lista.map(v=><button type="button" key={v.clave} onClick={()=>ampliar(v)}><img src={v.src} alt="" loading="lazy"/><strong>{v.marca} {v.modelo}</strong><small>{[v.tipo,v.anio].filter(Boolean).join(' · ')}</small></button>)}</div>
      {!lista.length&&<button type="button" className="pnl-btn" onClick={()=>{buscar('');elegir('Todos')}}>Sin coincidencias · Ver todos</button>}</>}
    </Modal>
  </>
}
