import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Icono } from '../Iconos'
import { etiquetaRolSesion } from '../roles'
import { iniciales } from '../datos/formato'
import { etiqueta } from '../datos/catalogos'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import Avatar from './Avatar'
import LogoEmpresa from './LogoEmpresa'
import MiniFoto from './MiniFoto'
import './selector-asignacion.css'

const iconos = { persona:'gente', unidad:'camion', area:'pin', gps:'mapa', empresa:'empresa', plan:'llave' }
const buscarEn = { persona:'Nombre, rol o correo', unidad:'Placa, modelo o conductor', area:'Nombre del área', gps:'Modelo o IMEI', empresa:'Nombre o RIF', plan:'Servicio o código' }
const normalizar = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim()
const clave = (tipo, item) => tipo === 'persona' ? item.userId || item.id : item.id

export function modeloUnidad(v) {
  return [v.marca, v.modelo, v.anio].filter(Boolean).join(' ') || v.areaNombre || ''
}

function detalle(tipo, item) {
  switch (tipo) {
    case 'persona': return [item.nombre, [item.rolEtiqueta || (item.rol && etiquetaRolSesion(item.rol)), item.unidadNombre || item.email].filter(Boolean).join(' · ')]
    case 'unidad': return [etiquetaUnidad({ ...item, alias: item.alias ?? item.nombre }), modeloUnidad(item)]
    case 'area': return [item.nombre, etiqueta('area_tipo', item.tipo)]
    case 'gps': return [item.modelo || 'Equipo GPS', item.imei]
    case 'plan': return [item.servicio, item.codigo]
    default: return [item.nombre, [item.tipoEtiqueta, item.rif || item.codigo].filter(Boolean).join(' · ')]
  }
}

export function ImagenOpcion({ tipo, item }) {
  if (item && tipo === 'empresa') return <span className="asig-icono"><LogoEmpresa key={item.id} empresaId={item.id} codigo={item.codigo} logoObjectId={item.logoObjectId} respaldo={iniciales(item.nombre)}/></span>
  if (item && tipo === 'persona') return <Avatar key={clave(tipo,item)} clase="asig-avatar" userId={clave(tipo,item)} iniciales={iniciales(item.nombre)}/>
  if (item && tipo === 'unidad') return <MiniFoto key={item.id} unidad={item} ancho={62} alto={44}><Icono nombre="camion" tam={24}/></MiniFoto>
  return <span className="asig-icono"><Icono nombre={iconos[tipo]} tam={19}/></span>
}

export function OpcionAsignacion({ tipo, item, texto }) {
  const [titulo, sub] = item ? detalle(tipo,item) : [texto]
  return <>
    <ImagenOpcion tipo={tipo} item={item}/>
    <span className="asig-identidad">
      <b>{titulo}</b>
      {sub && <small>{sub}</small>}
      {tipo === 'unidad' && item?.conductorPrincipalId && <small className="asig-conductor"><Icono nombre="gente" tam={13}/>{item.conductorNombre || 'Conductor asignado'}</small>}
    </span>
  </>
}

export function GrupoOpciones({ titulo, items, tipo, valor, elegir, ocupadas }) {
  const [limite, ampliar] = useState(12)
  if (!items.length) return null
  return <section className={ocupadas ? 'asig-grupo ocupadas' : 'asig-grupo'}>
    <h3>{titulo} <span>{items.length}</span></h3>
    {items.slice(0,limite).map(item => {
      const id = clave(tipo,item)
      const activo = id === valor
      return <button type="button" className="asig-opcion" key={id} aria-pressed={activo} onClick={() => elegir(id)}>
        <OpcionAsignacion tipo={tipo} item={item}/>
        <Icono nombre={activo ? 'check' : 'volver'} tam={16}/>
      </button>
    })}
    {items.length > limite && <button type="button" className="asig-mas" onClick={() => ampliar(limite + 12)}>Mostrar más ({items.length - limite})</button>}
  </section>
}

export function BuscarOpcion({ tipo, consulta, buscar }) {
  return <div className="asig-buscar">
    <Icono nombre="buscar" tam={17}/>
    <input type="search" aria-label={'Buscar por ' + buscarEn[tipo].toLowerCase()} placeholder={buscarEn[tipo]} value={consulta}
      onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} onChange={e => buscar(e.target.value)}/>
  </div>
}

// La capa superior permite que el menú salga de tarjetas con overflow y de modales.
function useMenuFlotante(visible, boton, menu, abrir, buscar) {
  useLayoutEffect(() => {
    if (!visible) return
    const ancla = boton.current
    const panel = menu.current
    const ventana = window.visualViewport
    function ocultar() {
      abrir(false)
      buscar('')
    }
    function fuera(e) {
      if (!panel.contains(e.target) && !ancla.contains(e.target)) ocultar()
    }
    function colocar() {
      const r = ancla.getBoundingClientRect()
      const alto = ventana?.height ?? window.innerHeight
      const ancho = ventana?.width ?? window.innerWidth
      const inicio = ventana?.offsetTop ?? 0
      const fin = inicio + alto
      if (r.bottom < inicio || r.top > fin) return ocultar()
      const margen = 12
      const base = Math.min(ancho - 2 * margen, Math.max(330, r.width))
      const abajo = fin - r.bottom - margen - 7
      const arriba = r.top - inicio - margen - 7
      const invertir = abajo < 300 && arriba > abajo
      const espacio = Math.min(alto - 2 * margen, Math.max(245, invertir ? arriba : abajo))
      const izquierda = Math.max(margen, Math.min(r.right - base, ancho - base - margen))
      Object.assign(panel.style, {
        width: base + 'px', left: izquierda + 'px', maxHeight: espacio + 'px',
        top: invertir ? 'auto' : Math.min(r.bottom + 7, fin - margen - espacio) + 'px',
        bottom: invertir ? window.innerHeight - Math.max(r.top - 7, inicio + margen + espacio) + 'px' : 'auto',
      })
    }
    panel.showPopover?.()
    colocar()
    if (window.matchMedia('(pointer:fine)').matches) panel.querySelector('input')?.focus({preventScroll:true})
    const mover = e => { if (!panel.contains(e.target)) colocar() }
    document.addEventListener('pointerdown', fuera, true)
    document.addEventListener('focusin', fuera)
    document.addEventListener('scroll', mover, true)
    window.addEventListener('resize', colocar)
    ventana?.addEventListener('resize', colocar)
    ventana?.addEventListener('scroll', colocar)
    return () => {
      document.removeEventListener('pointerdown', fuera, true)
      document.removeEventListener('focusin', fuera)
      document.removeEventListener('scroll', mover, true)
      window.removeEventListener('resize', colocar)
      ventana?.removeEventListener('resize', colocar)
      ventana?.removeEventListener('scroll', colocar)
      panel.hidePopover?.()
    }
  }, [visible, boton, menu, abrir, buscar])
}

export default function SelectorAsignacion({ tipo, opciones, valor, elegir, nombre, vacio, permiteQuitar = false, disabled, actual, cabecera }) {
  const [abierto, abrir] = useState(false)
  const [consulta, buscar] = useState('')
  const id = useId()
  const boton = useRef(null)
  const menu = useRef(null)
  useMenuFlotante(abierto && !disabled, boton, menu, abrir, buscar)
  const lista = opciones ?? []
  const seleccion = lista.find(x => clave(tipo,x) === valor) || (valor && actual) || null
  const q = normalizar(consulta)
  const visibles = abierto && q ? lista.filter(x => normalizar([...detalle(tipo,x), x.email, x.conductorNombre].join(' ')).includes(q)) : lista
  function cerrar() {
    abrir(false)
    buscar('')
    boton.current?.focus({preventScroll:true})
  }
  function seleccionar(v) {
    cerrar()
    if (valor !== v) elegir(v)
  }
  return <div className="asig-selector" onKeyDown={e => {
    if (abierto && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar() }
  }}>
    {cabecera}
    <button className="asig-control" ref={boton} type="button" aria-expanded={abierto && !disabled} aria-controls={abierto && !disabled ? id : undefined}
      aria-label={cabecera && actual ? 'Cambiar responsable' : nombre + ': ' + (seleccion ? detalle(tipo,seleccion)[0] : vacio)} disabled={disabled}
      onClick={() => abierto ? cerrar() : abrir(true)}>
      {cabecera && actual ? <><span className="asig-icono"><Icono nombre="editar" tam={18}/></span><b>Cambiar responsable</b></>
        : <OpcionAsignacion tipo={tipo} item={seleccion} texto={vacio}/>}
      <Icono nombre="volver" tam={16}/>
    </button>
    {abierto && !disabled && <div id={id} ref={menu} popover="manual" className="asig-desplegado">
      <BuscarOpcion tipo={tipo} consulta={consulta} buscar={buscar}/>
      <div className="asig-lista" role="region" aria-label={nombre} key={consulta}>
        <GrupoOpciones titulo={q ? 'Resultados' : nombre} tipo={tipo} items={visibles} valor={valor} elegir={seleccionar}/>
        {!visibles.length && <div className="asig-vacio" role="status">{q ? 'Sin coincidencias' : 'No hay opciones disponibles'}</div>}
      </div>
      {permiteQuitar && valor && <button className="asig-mas" type="button" onClick={() => seleccionar('')}><Icono nombre="cerrar" tam={15}/>{tipo === 'persona' ? 'Dejar sin conductor' : vacio}</button>}
    </div>}
  </div>
}
