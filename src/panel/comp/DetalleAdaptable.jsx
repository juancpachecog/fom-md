import { Modal } from './ui'

// La ficha comparte contenido y permisos. En teléfono solo se abre al elegir
// una fila y cede el foco durante las confirmaciones o la edición de roles.
export function DetalleAdaptable({ telefono, titulo, abierto, alCerrar, children, clase = "adm-panel" }) {
  if (!telefono) return <aside className={clase}>{children}</aside>
  if (!abierto) return null
  return <Modal titulo={titulo} abierto alCerrar={alCerrar} ancho={600}>
    <div className="tel-ficha">{children}</div>
  </Modal>
}
