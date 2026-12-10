import { useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icono } from '../Iconos'
import { useSesion } from '../useSesion'
import { areaDe } from '../roles'
import { useAvisosConductor } from '../datos/useAvisosConductor'
import { MovilContexto } from './movil-navegacion'

/**
 * Las piezas de la app para la web en el teléfono (encabezado-fom.tsx,
 * screen-header.tsx). Solo se montan bajo 768 px; los
 * estilos están en styles/movil-app.css.
 */

/**
 * Trazos de tab-icon.tsx de la app que el set de la web no tiene o dibuja
 * distinto: «perfil» (UNA persona, eres tú; no confundir con «gente»), la
 * flecha de las filas, la casa de Mi unidad («inicio»), el portapapeles de
 * Inspección y la llave de Mantenimiento («ot»), copiados tal cual.
 */
const TRAZOS_APP = {
  perfil: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><path d="M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></>,
  chevron: <path d="M9 18l6-6-6-6" />,
  inicio: <><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>,
  inspeccion: <><path d="M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2" /><path d="M9 3h6v4H9z" /><path d="M9.5 13.5 11 15l3.5-3.5" /></>,
  ot: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
  reporte: <><path d="M6 3h9l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M15 3v4h4" /><path d="M9 17v-4" /><path d="M12 17v-6" /><path d="M15 17v-2" /></>,
}

export function IconoMovil({ nombre, tam = 20 }) {
  const trazo = TRAZOS_APP[nombre]
  if (!trazo) return <Icono nombre={nombre} tam={tam} />
  return (
    <svg className="ico" viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {trazo}
    </svg>
  )
}

/**
 * Menú o volver, contexto de la sección, alertas y perfil.
 * Sobre el mapa se agrupan los controles
 * en una sola superficie para conservar el contraste con las calles.
 */
function BarraMovil({ izquierda, titulo, linea, derecha, flotante = false, clase = '' }) {
  const {perfil, sinLeer = 0} = useContext(MovilContexto) ?? {}
  const iniciales = perfil?.iniciales || perfil?.nombre?.slice(0,1) || 'F'
  return (
    <header className={`mv-barra${flotante ? ' flotante' : ''}${clase ? ` ${clase}` : ''}`}>
      <div className="mv-barra-caja">
        {izquierda}
        <div className="mv-barra-centro">
          <h1 className="mv-barra-titulo">{titulo}</h1>
          {linea && <span className="mv-barra-linea">{linea}</span>}
        </div>
        {derecha ?? <Link to="/panel/alertas" className="mv-barra-boton" aria-label={sinLeer ? 'Alertas, '+sinLeer+' sin leer' : 'Alertas'}>
          <Icono nombre="campana" tam={21}/>
          {sinLeer>0&&<span className="mv-insignia" aria-hidden="true">{sinLeer>99?'99+':sinLeer}</span>}
        </Link>}
        <Link to="/panel/mi-perfil" className="mv-cuenta" aria-label={'Mi perfil · '+(perfil?.nombre||'FOM')}>
          <span><strong>{perfil?.nombre}</strong><small>{perfil?.rolNombre}</small></span>
          <b>{iniciales}</b>
        </Link>
      </div>
    </header>
  )
}

/** ☰: abre el menú completo (el lateral de la computadora, como hoja desde la izquierda). */
function BotonMenu() {
  const movil = useContext(MovilContexto)
  if (!movil?.abrirMenu) return null
  return (
    <button type="button" className="mv-barra-boton" aria-label="Abrir menú" aria-expanded={!!movil.menuAbierto}
      aria-controls="panel-navigation" onClick={movil.abrirMenu}>
      <Icono nombre="menu" tam={22} />
    </button>
  )
}

/**
 * EL ENCABEZADO DE LAS PESTAÑAS: ☰, el nombre de la pestaña con la empresa
 * debajo (`marca`, o el texto `nombre` si no hay marca) y la campana con su
 * globo. El avatar abre el perfil propio.
 *
 * Al conductor la campana le cuenta SUS avisos (su unidad, las órdenes que
 * reportó y sus papeles), como encabezado-fom de la app, y no los de toda la
 * empresa que llegan en `sinLeer`. Los demás roles, sin cambios.
 */
export function MovilEncabezado({ seccion, nombre, marca = null, sinLeer, etiquetaCampana, flotante = false }) {
  const sesion = useSesion()
  const { pathname } = useLocation()
  const esConductor = areaDe(sesion?.perfil) === 'conductor'
  const suyos = useAvisosConductor(sesion?.perfil, { activo: esConductor, refresco: pathname })
  const avisos = esConductor ? suyos.noLeidas : sinLeer
  const etiqueta = esConductor ? (avisos > 0 ? `Alertas: ${avisos} sin leer` : 'Alertas') : etiquetaCampana
  return (
    <BarraMovil
      flotante={flotante}
      izquierda={<BotonMenu />}
      titulo={seccion}
      linea={marca || (nombre ? <span className="mv-barra-texto">{nombre}</span> : null)}
      derecha={(
        <Link to="/panel/alertas" className="mv-barra-boton" aria-label={etiqueta}>
          <Icono nombre="campana" tam={21} />
          {avisos > 0 && <span className="mv-insignia" aria-hidden="true">{avisos > 99 ? '99+' : avisos}</span>}
        </Link>
      )}
    />
  )
}

/**
 * Las fichas conservan Volver junto al menú, el título, la empresa y los accesos personales.
 */
export function MovilPantalla({ titulo, marca = null, alVolver, flotante = false }) {
  return (
    <BarraMovil
      clase="mv-pila"
      flotante={flotante}
      izquierda={(<>
        <BotonMenu />
        <button type="button" className="mv-barra-boton" aria-label="Volver" onClick={alVolver}>
          <Icono nombre="volver" tam={22} />
        </button>
      </>)}
      titulo={titulo}
      linea={marca}
    />
  )
}
