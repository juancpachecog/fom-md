import { useState } from 'react'
import { Link } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { Cabecera, Cargando, ErrorCarga, Vacio } from '../comp/ui'
import { Icono } from '../Iconos'
import { listarPerfilesFunciones } from '../datos/funcionesInstalacion'
import { nombreEquipo } from '../datos/gps'
import './catalogo-funciones.css'
import './admin-gps.css'

export default function HardwareTelemetria({ vista }) {
  return vista === 'perfiles' ? <Perfiles /> : <Pruebas />
}

function Pruebas() {
  const data = useDatos(() => repo.admin.gps.listar({}), [])
  const [busqueda, setBusqueda] = useState('')
  const equipos = (data.datos ?? []).filter(g =>
    [nombreEquipo(g), g.vehiculoNombre, g.imei].join(' ').toLocaleLowerCase('es').includes(busqueda.trim().toLocaleLowerCase('es')),
  )
  return <div className="pnl-modulo">
    <Cabecera titulo="Pruebas y diagnósticos" bajada="Comprueba la recepción de un GPS o revisa lo que está configurado en su instalación.">
      <Link className="pnl-btn" to="/panel/admin/gps">Volver al inventario</Link>
    </Cabecera>
    <div className="pnl-cuerpo gp-banco">
      <section className="gp-card gp-banco-intro">
        <span className="gp-ibox"><Icono nombre="pin" tam={20} /></span>
        <div className="gp-titulo"><h2 className="gp-st">Equipo sin registrar</h2>
          <span className="gp-lbl">Prepara una prueba y comprueba qué mensajes llegan al receptor.</span></div>
        <Link className="gp-btn" to="/panel/admin/gps/pruebas">Probar comunicación</Link>
      </section>
      <section className="gp-card gp-col">
        <div className="gp-banco-head">
          <h2 className="gp-st">Equipos registrados</h2>
          <label className="gp-field"><Icono nombre="buscar" tam={18} /><span className="gp-sr">Buscar equipo o unidad</span>
            <input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Equipo, unidad o IMEI…" /></label>
        </div>
        {data.estado === 'cargando' && <Cargando />}
        {data.error && <ErrorCarga error={data.error} onReintentar={data.recargar} />}
        {data.datos && (equipos.length ? <ul className="gp-banco-equipos">
          {equipos.map(g => <li key={g.id}>
            <div className="gp-titulo"><b>{g.vehiculoNombre || 'Sin instalar'}</b><span className="gp-hint">{nombreEquipo(g)} · {g.imei}</span></div>
            <div className="gp-acciones">
              <Link className="gp-btn2 chico" to={`/panel/admin/gps/${g.id}`}>Diagnóstico</Link>
              <Link className="gp-btn2 chico" to={`/panel/admin/gps/${g.id}/probar`}>Probar señal</Link>
              <Link className="gp-btn2 chico" to={`/panel/admin/gps/${g.id}?vista=funciones`}>Funciones y sensores</Link>
              <Link className="gp-btn2 chico" to={`/panel/admin/gps/${g.id}?vista=comandos`}>Comandos</Link>
            </div>
          </li>)}
        </ul> : <Vacio icono="buscar" titulo="Sin equipos para mostrar" texto="Prueba con otro nombre o revisa el inventario de la empresa activa." compacto />)}
      </section>
    </div>
  </div>
}

function Perfiles() {
  const [offset, setOffset] = useState(0)
  const data = useDatos(() => listarPerfilesFunciones(offset), [offset])
  const items = data.datos?.items ?? []
  return <div className="pnl-modulo">
    <Cabecera titulo="Marcas y perfiles" bajada="Consulta qué perfiles de hardware están disponibles por modelo.">
      <Link className="pnl-btn" to="/panel/admin/gps">Volver al inventario</Link>
    </Cabecera>
    <div className="pnl-cuerpo gp-banco">
    <section className="gp-card gp-col">
    <div className="gp-titulo"><h2 className="gp-st">Catálogo de perfiles</h2>
      <p className="gp-lbl">Para configurar el perfil y verificar el cableado, abre Funciones y sensores en la ficha del equipo.</p>
    </div>
    {data.estado === 'cargando' && <Cargando />}
    {data.error && <ErrorCarga error={data.error} onReintentar={data.recargar} />}
    {data.datos && <><div className="gp-tabla-caja"><table className="gp-tbl"><thead><tr><th>Equipo</th><th>Protocolo</th><th>Perfil</th><th>Versión</th></tr></thead><tbody>
      {items.map(p => <tr key={`${p.profileId}@${p.profileVersion}`}><td><b>{p.manufacturer} {p.model}</b></td><td>{p.protocolFamily}</td><td>{p.profileId}</td><td>{p.profileVersion}</td></tr>)}
    </tbody></table>{!items.length && <Vacio icono="pin" titulo="Sin perfiles en esta página" compacto />}</div>
      <div className="gp-acciones">
        <button type="button" className="gp-btn2 chico" disabled={!offset || data.estado === 'cargando'} onClick={() => setOffset(n => Math.max(0, n - 50))}>Anterior</button>
        <span className="gp-hint">Página {Math.floor(offset / 50) + 1}</span>
        <button type="button" className="gp-btn2 chico" disabled={items.length < 50 || data.estado === 'cargando'} onClick={() => setOffset(n => n + 50)}>Siguiente</button>
      </div>
    </>}
    </section>
    </div>
  </div>
}
