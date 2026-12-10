import { Tag } from '../comp/ui'

const categorias = [
  ['documents', 'Documentos'],
  ['inspections', 'Inspecciones'],
  ['workOrders', 'Órdenes de trabajo'],
  ['maintenancePlans', 'Planes de mantenimiento'],
  ['expenses', 'Gastos del vehículo'],
  ['hasPositionHistory', 'Recorridos'],
]

export const nombresGpsEntrega = { continue: 'Mantener el GPS en el vehículo', leave: 'Entregar el vehículo sin el GPS actual' }
export const nombresConductorEntrega = { continue_principal: 'Mantener al conductor principal', unassign: 'Entregar sin conductor asignado' }
const nombresOrdenesEntrega = { continue: 'Continuar las órdenes en destino', leave: 'Conservar las órdenes en origen' }

function DecisionEntrega({ nombre, titulo, ayuda, valor, opciones, bloqueada, elegir, children }) {
  return <fieldset className="pnl-entrega-categorias">
    <legend>{titulo}</legend>
    {ayuda && <p>{ayuda}</p>}
    {Object.entries(opciones).map(([clave, texto]) => <label key={clave} className="tr-opcion">
      <input type="radio" name={nombre} value={clave} checked={valor === clave}
        disabled={clave === bloqueada} onChange={() => elegir(clave)} />
      <span>{texto}</span>
    </label>)}
    {children}
  </fieldset>
}

export function ResumenSeleccionEntrega({ plan }) {
  if (!plan) return null
  const nombres = [nombresGpsEntrega[plan.gps], nombresConductorEntrega[plan.driver],
    nombresOrdenesEntrega[plan.orders],
    ...categorias.filter(([clave]) => plan.categories.includes(clave)).map(([, nombre]) => nombre)].filter(Boolean)
  return <div className="pnl-audit-detalle">
    <b>Selección guardada en origen</b>
    {nombres.length > 0 ? <ul>{nombres.map(nombre => <li key={nombre}>{nombre}</li>)}</ul> : <p>Solo custodia del vehículo.</p>}
  </div>
}

export default function OpcionesEntregaVehiculo({ inventario, operaciones, opciones, onChange, ocupado }) {
  const gpsListo = operaciones.gpsInstallationsWithRecentQualifiedPosition === operaciones.gpsInstallations
  return <fieldset className="tr-decisiones" disabled={ocupado}>
      <legend>Qué acompaña al vehículo</legend>
      {operaciones.gpsInstallations > 0 && <DecisionEntrega nombre="entrega-gps" titulo="GPS instalado" ayuda={gpsListo
        ? 'El equipo continúa en destino únicamente con un corte de seguimiento verificado.'
        : 'El GPS necesita una hora de evento verificada para continuar en destino.'}
        valor={opciones.gps} opciones={nombresGpsEntrega} bloqueada={gpsListo ? null : 'continue'} elegir={gps => onChange({ gps })}>
        {opciones.gps === 'leave' && <p>Al aceptar, el GPS volverá al inventario y dejará de reportar para este vehículo.</p>}
      </DecisionEntrega>}
      {operaciones.driverAssignments > 0 && <DecisionEntrega nombre="entrega-conductor" titulo="Conductor asignado" ayuda={operaciones.principalDriverEligible
        ? 'La cuenta y sus permisos se gestionan en cada empresa.'
        : 'El conductor principal requiere una membresía activa en destino.'}
        valor={opciones.driver} opciones={nombresConductorEntrega} bloqueada={operaciones.principalDriverEligible ? null : 'continue_principal'}
        elegir={driver => onChange({ driver })} />}
      {!operaciones.gpsInstallations && !operaciones.driverAssignments && <p>El vehículo está sin GPS ni conductor asignado.</p>}

    {inventario.openWorkOrders > 0 && <DecisionEntrega nombre="entrega-ordenes" titulo="Órdenes de trabajo abiertas"
      ayuda={`${inventario.openWorkOrders} pendientes en origen`} valor={opciones.orders} opciones={nombresOrdenesEntrega}
      elegir={orders => onChange({ orders })}>
      {opciones.orders && <p>Al aceptar, las órdenes pendientes se cancelarán en origen y conservarán su historial.
        {opciones.orders === 'continue' && ' En destino se abrirá una continuación por cada orden para revisar y asignar.'}</p>}
      {inventario.openOrdersLinkedToMaintenance > 0 && <p role="status">Hay órdenes vinculadas a mantenimiento que requieren revisión antes de transferir.</p>}
    </DecisionEntrega>}

    {opciones.categories.length > 0 && <fieldset className="pnl-entrega-categorias" disabled={ocupado}>
      <legend>Historial seleccionado en una revisión anterior</legend>
      <div className="pnl-filas pnl-entrega-opciones">
        {categorias.filter(([clave]) => opciones.categories.includes(clave)).map(([clave, nombre]) => {
          const cantidad = inventario[clave]
          const marcada = opciones.categories.includes(clave)
          return <label className="pnl-fila" key={clave}>
            <input type="checkbox" checked={marcada} onChange={() => onChange({ categories: opciones.categories.filter(item => item !== clave) })} />
            <span className="pnl-fila-txt">{nombre}</span>
            <Tag color="gris">{typeof cantidad === 'boolean' ? cantidad ? 'Disponible' : 'Sin registros' : cantidad}</Tag>
          </label>
        })}
      </div>
      <p>La consulta de estos registros en destino aún no está habilitada.</p>
    </fieldset>}
  </fieldset>
}
