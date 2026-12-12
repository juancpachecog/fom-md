// ============================================================
// CATÁLOGOS — espejo exacto de los enums de la base de datos real
// (supabase/migrations/0001_esquema.sql de la app móvil).
// Los valores NO se inventan: si mañana el panel se conecta a Supabase,
// estos mismos strings viajan sin traducción.
// ============================================================
import { etiquetaRolSesion, rangoRol } from '../roles.js'

import { clasificarVencimiento, diasDeCalendario } from './vencimientos.js'
import { ESTADOS_VISIBLES } from './odtGrupos.js'

export const VEHICULO_TIPO = ['camioneta', 'camion', 'auto', 'otro']
export const MARCHA_ESTADO = ['en_marcha', 'parada']
export const AREA_TIPO = ['ubicacion', 'sector', 'contrato']
export const ODT_ESTADO = ['abierta', 'en_revision', 'cerrada']
export const ODT_TIPO = ['correctiva', 'preventiva']
export const INSPECCION_ITEM_ESTADO = ['conforme', 'observacion', 'falla']
export const INSPECCION_RESULTADO = ['pendiente', 'aprobada', 'aprobada_con_observaciones', 'bloqueada']
export const REGLA_TIPO = ['velocidad', 'mantenimiento']
export const DOCUMENTO_AMBITO = ['vehiculo', 'persona']
export const ALERTA_SEVERIDAD = ['info', 'advertencia', 'critica']
export const ALERTA_CATEGORIA = ['seguridad', 'mantenimiento', 'documento', 'otro']
export const TIPO_FALLA = ['motor', 'frenos', 'neumaticos', 'electrico', 'carroceria', 'otro']

// --- Etiquetas visibles (español de la app) --------------------------------
export const ETIQUETA = {
  vehiculo_tipo: {
    camioneta: 'Camioneta',
    camion: 'Camión',
    auto: 'Automóvil',
    otro: 'Otro',
  },
  marcha_estado: {
    en_marcha: 'En marcha',
    parada: 'Detenida',
  },
  // Estado de la SEÑAL del equipo (estadoSenal de sinSenal.js), que no es lo
  // mismo que el de marcha: con señal al día se muestra la marcha, no esto.
  conexion: {
    reportando: 'Con señal',
    sin_ubicacion: 'Sin ubicación',
    sin_senal: 'Sin señal',
    sin_gps: 'Nunca reportó',
  },
  area_tipo: {
    ubicacion: 'Ubicación',
    sector: 'Sector',
    contrato: 'Contrato',
  },
  odt_prioridad: { baja: 'Baja', media: 'Media', alta: 'Alta' },
  odt_tipo: {
    correctiva: 'Correctiva',
    preventiva: 'Preventiva',
  },
  inspeccion_item_estado: {
    conforme: 'Conforme',
    observacion: 'Observación',
    falla: 'Falla',
  },
  inspeccion_resultado: {
    pendiente: 'Pendiente',
    aprobada: 'Aprobada',
    aprobada_con_observaciones: 'Aprobada con observaciones',
    bloqueada: 'Bloqueada',
  },
  regla_tipo: {
    velocidad: 'Velocidad',
    mantenimiento: 'Mantenimiento',
  },
  alerta_severidad: {
    info: 'Informativa',
    advertencia: 'Advertencia',
    critica: 'Crítica',
  },
  alerta_categoria: {
    seguridad: 'Seguridad',
    mantenimiento: 'Mantenimiento',
    documento: 'Documento',
    otro: 'Otro',
  },
  tipo_falla: {
    motor: 'Motor',
    frenos: 'Frenos',
    neumaticos: 'Neumáticos',
    electrico: 'Eléctrico',
    carroceria: 'Carrocería',
    otro: 'Otro',
  },
  documento_estado: {
    vigente: 'Vigente',
    por_vencer: 'Por vencer',
    vencido: 'Vencido',
  },
}

/** Color del tag según el estado. Devuelve la clase de .pnl-tag */
export const COLOR = {
  marcha_estado: { en_marcha: 'verde', parada: 'ambar' },
  conexion: { reportando: 'verde', sin_ubicacion: 'ambar', sin_senal: 'gris', sin_gps: 'gris' },
  odt_prioridad: { baja: 'gris', media: 'azul', alta: 'rojo' },
  inspeccion_resultado: {
    pendiente: 'gris',
    aprobada: 'verde',
    aprobada_con_observaciones: 'ambar',
    bloqueada: 'rojo',
  },
  inspeccion_item_estado: { conforme: 'verde', observacion: 'ambar', falla: 'rojo' },
  alerta_severidad: { info: 'azul', advertencia: 'ambar', critica: 'rojo' },
  documento_estado: { vigente: 'verde', por_vencer: 'ambar', vencido: 'rojo' },
}

// ODT con 3 estados visibles (Abierta / En revisión / Resuelta), como la app.
// Los nueve del servidor ya no tienen etiqueta propia: lo que se ve son 3.
// Los grupos viven en odtGrupos.js (sin imports, por eso se puede traer aquí).
ETIQUETA.odt_estado_visible = Object.fromEntries(ESTADOS_VISIBLES.flatMap(g => g.estados.map(e => [e, g.etiqueta])))
COLOR.odt_estado_visible = Object.fromEntries(ESTADOS_VISIBLES.flatMap(g => g.estados.map(e => [e, g.color])))

/** Traduce un valor de enum a su etiqueta visible. */
export function etiqueta(enumName, valor) {
  return ETIQUETA[enumName]?.[valor] ?? valor ?? ''
}

/** Clase de color del tag para un valor de enum. */
export function color(enumName, valor) {
  return COLOR[enumName]?.[valor] ?? 'gris'
}

// --- Catálogo de ítems de inspección ---------------------------------------
// Mismas 15 filas que siembra 0002_seed.sql. `tipos: []` = aplica a todos.
export const ITEMS_INSPECCION = [
  { id: 'insp-llantas-1', categoria: 'Llantas', nombre: 'Presión y estado de neumáticos', critico: true, tipos: [] },
  { id: 'insp-llantas-2', categoria: 'Llantas', nombre: 'Profundidad de labrado', critico: false, tipos: [] },
  { id: 'insp-llantas-3', categoria: 'Llantas', nombre: 'Caucho de repuesto y gato', critico: false, tipos: [] },
  { id: 'insp-frenos-1', categoria: 'Frenos', nombre: 'Pedal y respuesta de frenos', critico: true, tipos: [] },
  { id: 'insp-frenos-2', categoria: 'Frenos', nombre: 'Freno de estacionamiento', critico: true, tipos: [] },
  { id: 'insp-luces-1', categoria: 'Luces', nombre: 'Luces delanteras y traseras', critico: true, tipos: [] },
  { id: 'insp-luces-2', categoria: 'Luces', nombre: 'Cruces y direccionales', critico: false, tipos: [] },
  { id: 'insp-motor-1', categoria: 'Motor y fluidos', nombre: 'Nivel de aceite de motor', critico: true, tipos: [] },
  { id: 'insp-motor-2', categoria: 'Motor y fluidos', nombre: 'Refrigerante y fugas visibles', critico: true, tipos: [] },
  { id: 'insp-motor-3', categoria: 'Motor y fluidos', nombre: 'Correas y mangueras', critico: false, tipos: [] },
  { id: 'insp-cabina-1', categoria: 'Cabina y seguridad', nombre: 'Cinturones de seguridad', critico: true, tipos: [] },
  { id: 'insp-cabina-2', categoria: 'Cabina y seguridad', nombre: 'Extintor vigente', critico: true, tipos: [] },
  { id: 'insp-cabina-3', categoria: 'Cabina y seguridad', nombre: 'Botiquín y triángulos', critico: false, tipos: [] },
  { id: 'insp-doc-1', categoria: 'Documentos', nombre: 'Documentos del vehículo a bordo', critico: false, tipos: [] },
  { id: 'insp-carga-1', categoria: 'Carga y acople', nombre: 'Amarres y quinta rueda', critico: true, tipos: ['camion'] },
]

// ============================================================
// REGLAS DEL ADMINISTRADOR FOM (permissions.ts + Edge Functions de la app)
// ============================================================

/** Tipos de ente, como company_tipo de la base. */
export const COMPANY_TIPO = ['estandar', 'predefinida', 'personal']
ETIQUETA.company_tipo = {
  estandar: 'Contratista',
  predefinida: 'Compañía',
  personal: 'Personal',
}
ETIQUETA.pago_estado = {
  pendiente: 'Pendiente',
  pagado: 'Pagado',
  vencido: 'Vencido',
}
COLOR.pago_estado = { pendiente: 'ambar', pagado: 'verde', vencido: 'rojo' }
COLOR.company_tipo = { estandar: 'azul', predefinida: 'gris', personal: 'verde' }

/** Ente de respaldo: aquí van las personas "eliminadas" (su cuenta no se borra). */
export const DESEMPLEADOS_ID = 'desempleados-ca'

/** Roles que se pueden asignar desde el panel. `admin` nunca se asigna. */
export const ROLES_ASIGNABLES = ['conductor', 'supervisor_company', 'supervisor_personal', 'usuario_personal']

/** Clave de mentira que el modo demo muestra al crear o restablecer una cuenta. No es de ninguna cuenta real. */
export const CLAVE_POR_DEFECTO = 'Demo-Solo-Ejemplo-1'

/** Jerarquía de mando (rangoRol, en roles.js): cada quien solo gestiona a los de rango MENOR, nunca a sí mismo. */
export function puedeGestionarA(actor, objetivo) {
  if (!actor || !objetivo || actor.id === objetivo.id) return false
  return rangoRol(objetivo.rol) < rangoRol(actor.rol)
}

/**
 * Compatibilidad rol - tipo de ente (validada tres veces en la app).
 * Devuelve el mensaje de error, o null si es válido.
 */
export function validarRolEmpresa(rol, tipoEmpresa) {
  if (rol === 'conductor' && tipoEmpresa === 'predefinida')
    return 'Una compañía no opera flota propia: su perfil es el Supervisor.'
  const esPersonal = rol === 'supervisor_personal' || rol === 'usuario_personal'
  if (esPersonal && tipoEmpresa !== 'personal')
    return 'Los perfiles personales solo existen en cuentas personales.'
  if (!esPersonal && tipoEmpresa === 'personal')
    return 'Una cuenta personal solo admite perfiles personales.'
  return null
}

/** La etiqueta del rol es la de roles.js (única fuente); el tipo de ente ya no la cambia. */
export const etiquetaRol = (rol) => etiquetaRolSesion(rol)

/** Estado de un documento según su fecha de vencimiento (regla única: datos/vencimientos.js). */
export function estadoDocumento(venceEn, hoy = new Date()) {
  return clasificarVencimiento(diasDeCalendario(venceEn, hoy)) ?? 'vigente'
}

/** Días de calendario que faltan (0 = vence hoy, negativo si ya venció). */
export function diasPara(fecha, hoy = new Date()) {
  return diasDeCalendario(fecha, hoy)
}
