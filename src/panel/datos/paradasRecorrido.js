// Cada proveedor vincula su marcador al mismo objeto que usa la fila.
// El repintado no reconstruye las capas ni altera el zoom del mapa.
export function numerarParadas(datos, hora, duracion, seleccionar) {
  return [...datos].sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde)).map((p, i) => {
    const numero = i + 1
    const etiqueta = 'P' + numero
    const titulo = 'Parada ' + numero + ' · Llegada ' + hora(p.desde) + ' · Salida ' + hora(p.hasta) + ' · ' + duracion(p.minutos)
    let fila, pintar, activa = false
    const elegir = desdeMapa => {
      seleccionar(p, desdeMapa)
      if (desdeMapa) fila?.scrollIntoView({ block: 'nearest' })
    }
    const conectar = fn => {
      pintar = fn
      pintar(activa)
    }
    return {
      ...p, numero, etiqueta, titulo, elegir, conectar,
      fila: nodo => { fila = nodo },
      resaltar(valor) {
        activa = valor
        pintar?.(valor)
      },
      vincular(nodo, cerrar) {
        if (!nodo) return
        nodo.title = titulo
        nodo.setAttribute('aria-label', titulo)
        nodo.addEventListener('click', () => elegir(true))
        nodo.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') elegir(true)
        })
        conectar(valor => {
          if (!valor && nodo.classList.contains('parada-elegida')) cerrar?.()
          nodo.classList.toggle('parada-elegida', valor)
          nodo.setAttribute('aria-pressed', String(valor))
        })
      },
    }
  })
}

export function useParadas(React, datos, unidad, horas, enfocar, elegirViaje, viaje, hora, duracion) {
  const [desde, elegir] = React.useState(null)
  const abierto = !!datos
  React.useEffect(() => { elegir(null) }, [unidad, horas, abierto])
  React.useEffect(() => { if (viaje != null) elegir(null) }, [viaje])
  const paradas = React.useMemo(() => numerarParadas(datos?.paradas ?? [], hora, duracion, (p, mapa) => {
    elegirViaje(null)
    elegir(p.desde)
    if (!mapa) enfocar({ lat: p.lat, lng: p.lng, clave: Date.now() })
  }), [datos, hora, duracion, elegirViaje, enfocar])
  const paradaActiva = paradas.find(p => p.desde === desde)
  React.useEffect(() => {
    paradaActiva?.resaltar(true)
    return () => paradaActiva?.resaltar(false)
  }, [paradaActiva])
  return datos && { ...datos, paradas, paradaActiva }
}
