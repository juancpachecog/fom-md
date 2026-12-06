import { agruparPuntos, metrosPorPixel } from '../datos/eventosManejo.js'
import { validPosition } from './vehicleMarker.js'

export const ZOOM_MAXIMO_GRUPOS = 19

export function gruposVehiculos(vehiculos, zoom, latitud, escalaTesela = 1) {
  const cerca = zoom >= ZOOM_MAXIMO_GRUPOS
  const radio = (cerca ? 30 : 44) * escalaTesela * metrosPorPixel(zoom, latitud)
  return agruparPuntos(vehiculos.filter(validPosition), radio)
    .filter((grupo) => grupo.puntos.length >= (cerca ? 2 : 3))
    .map((grupo) => ({ ...grupo, cerca }))
}

export function aplicarGrupoAlMarcador(marcador, ocultar) {
  marcador.getElement()?.classList.toggle('en-grupo-vehiculos', ocultar)
}

export function crearControlGrupos({ montar, ocultar, acercar, elegir }) {
  const controles = new Map()
  let ocultos = new Set()

  return {
    actualizar(grupos, seleccionado) {
      const vigentes = new Set()
      const agrupados = new Set()
      for (const grupo of grupos) {
        vigentes.add(grupo.id)
        const contieneSeleccion = grupo.puntos.some((v) => v.id === seleccionado)
        let control = controles.get(grupo.id)
        if (!control) {
          control = crearMarcadorGrupo(grupo, montar, acercar, elegir)
          controles.set(grupo.id, control)
        }
        control.actualizar(grupo, contieneSeleccion)
        for (const v of grupo.puntos) {
          if (v.id !== seleccionado) agrupados.add(v.id)
        }
      }
      controles.forEach((control, id) => {
        if (vigentes.has(id)) return
        control.quitar()
        controles.delete(id)
      })
      ocultos.forEach((id) => { if (!agrupados.has(id)) ocultar(id, false) })
      // Leaflet puede reconstruir el elemento de un marcador cuando cambia su icono.
      agrupados.forEach((id) => ocultar(id, true))
      ocultos = agrupados
    },
    quitar() {
      controles.forEach((control) => control.quitar())
      controles.clear()
      ocultos.forEach((id) => ocultar(id, false))
      ocultos.clear()
    },
  }
}

function crearMarcadorGrupo(inicial, montar, acercar, elegir) {
  const elemento = document.createElement('div')
  const boton = document.createElement('button')
  const lista = document.createElement('div')
  elemento.className = 'fleet-group'
  elemento.setAttribute('role', 'group')
  elemento.setAttribute('aria-label', 'Vehículos cercanos')
  boton.type = 'button'
  boton.className = 'fleet-group-button'
  lista.className = 'fleet-group-list'
  lista.hidden = true
  elemento.append(boton, lista)

  let grupo = inicial
  let firma = ''
  const cerrar = () => {
    lista.hidden = true
    if (grupo.cerca) boton.setAttribute('aria-expanded', 'false')
  }
  elemento.addEventListener('click', (e) => e.stopPropagation())
  elemento.addEventListener('dblclick', (e) => e.stopPropagation())
  elemento.addEventListener('focusout', (e) => {
    if (!elemento.contains(e.relatedTarget)) cerrar()
  })
  elemento.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || lista.hidden) return
    e.stopPropagation()
    cerrar()
    boton.focus()
  })
  boton.addEventListener('click', () => {
    if (!grupo.cerca) {
      acercar(grupo)
      return
    }
    if (!lista.hidden) {
      cerrar()
      return
    }
    lista.hidden = false
    boton.setAttribute('aria-expanded', 'true')
    lista.firstElementChild?.focus()
  })

  const marcador = montar(elemento, grupo)
  return {
    actualizar(siguiente, contieneSeleccion) {
      if (grupo.lat !== siguiente.lat || grupo.lng !== siguiente.lng) marcador.mover(siguiente)
      grupo = siguiente
      elemento.classList.toggle('con-seleccion', contieneSeleccion)
      const nombres = grupo.puntos.map((v) => [v.id, v.placa || v.alias || 'Sin placa'])
      const nuevaFirma = JSON.stringify([grupo.cerca, nombres])
      if (firma === nuevaFirma) return
      firma = nuevaFirma
      if (!lista.hidden) boton.focus()
      cerrar()
      elemento.classList.toggle('cerca', grupo.cerca)
      boton.textContent = grupo.cerca ? 'Elegir vehículo' : String(nombres.length)
      boton.setAttribute('aria-label', grupo.cerca ? 'Elegir vehículo en este punto' : `Acercar a ${nombres.length} vehículos`)
      if (!grupo.cerca) boton.removeAttribute('aria-expanded')
      lista.replaceChildren(...(grupo.cerca ? nombres.map(([id, nombre]) => {
        const opcion = document.createElement('button')
        opcion.type = 'button'
        opcion.textContent = nombre
        opcion.addEventListener('click', () => {
          cerrar()
          boton.focus()
          elegir(id)
        })
        return opcion
      }) : []))
    },
    quitar: marcador.quitar,
  }
}
