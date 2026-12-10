const STATES = {
  reception_pending: ['Esperando recepción', 'El servidor todavía no tiene una trama comprobada de este equipo.'],
  interpretation_pending: ['Ubicación pendiente', 'Hay recepción, pero todavía falta interpretar una posición utilizable.'],
  clock_pending: ['Validación de hora pendiente', 'El GPS transmite, pero falta una validación de hora vigente para publicar sus posiciones. Usa una respuesta DB4 reciente del equipo para preparar el comprobante en «Probar señal».'],
  assignment_pending: ['Asignación pendiente', 'Asigna el GPS a una unidad para publicar su ubicación en la empresa correspondiente.'],
  fix_pending: ['Esperando posición GPS', 'Hay recepción y hora comprobada. Falta una posición válida del equipo.'],
  projection_pending: ['Publicación de ubicación pendiente', 'La trama está cualificada, pero el servidor todavía no ha confirmado una posición publicada para la unidad.'],
  available: ['Ubicación disponible', 'El servidor confirmó una posición reciente publicada para la unidad y su instalación vigente.'],
  stale: ['Sin ubicación reciente', 'Las posiciones comprobadas no son recientes. La recepción y la hora de la posición se comprueban por separado.'],
  unavailable: ['No se pudo comprobar la ubicación', 'Vuelve a consultar. Recibir una trama no confirma por sí solo la publicación de una posición.'],
}
export function locationStatus(value) {
  const known = value && Object.hasOwn(STATES, value.state) ? value.state : 'unavailable'
  return { state: known, title: STATES[known][0], detail: STATES[known][1], available: known === 'available' }
}
