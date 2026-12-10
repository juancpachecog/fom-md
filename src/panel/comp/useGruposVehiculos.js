import { useEffect, useRef } from 'react'
import { crearControlGrupos, gruposVehiculos } from './gruposVehiculos.js'

export default function useGruposVehiculos(habilitado, listo, vehiculos, seleccionado, adaptar) {
  const datos = useRef(null)
  datos.current = { vehiculos, seleccionado, adaptar }
  const actualizar = useRef(null)

  useEffect(() => {
    if (!habilitado || !listo) return
    const mapa = datos.current.adaptar()
    if (!mapa) return
    const control = crearControlGrupos(mapa)
    const recalcular = () => {
      const { vehiculos, seleccionado } = datos.current
      const { zoom, latitud, escalaTesela } = mapa.vista()
      control.actualizar(gruposVehiculos(vehiculos, zoom, latitud, escalaTesela), seleccionado)
    }
    actualizar.current = recalcular
    const soltar = mapa.escuchar(recalcular)
    return () => {
      soltar()
      control.quitar()
      actualizar.current = null
    }
  }, [habilitado, listo])

  useEffect(() => {
    actualizar.current?.()
  }, [vehiculos, seleccionado, habilitado, listo])
}
