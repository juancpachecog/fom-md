import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { useSesion } from '../useSesion'
import { esAdminFom, esGestor, etiquetaRolSesion } from '../roles'
import { salirEmpresa } from '../auth'
import {
  Cargando, ErrorCarga, Tarjeta, Vacio,
} from '../comp/ui'
import * as f from '../datos/formato'
import { Icono } from '../Iconos'
import './usuarios-perfil.css'
import './perfiles-telefono.css'
import Avatar from '../comp/Avatar'
import MiniFoto from '../comp/MiniFoto'
import { etiquetaUnidad } from '../datos/nombreUnidad'
import { useVistaTelefono } from '../comp/movil-navegacion'
import { AccionesCuentaMovil } from './AdminUsuarios'

import { PESTANAS, PestanasPerfil, MetricasPerfil, Identidad, FichaDatos, UnidadAsignada, Conduccion, Inspecciones, Documentos, ModalPerfil } from '../comp/PerfilUsuario'

const vistasPersona = [{ v: 'resumen', t: 'Resumen' }, ...PESTANAS]

function PersonaMovil({ persona, unidad, editar }) {
  const telefono = persona.telefono?.replace(/[^+0-9]/g, '')
  const correo = persona.email?.trim()
  return <section className="pf-portada pf-persona">
    <div className="pf-identidad">
      <Avatar userId={persona.userId ?? persona.id} iniciales={f.iniciales(persona.nombre)} nombre={persona.nombre} clase="pf-avatar" tam={160}/>
      <div><h1>{persona.nombre}</h1><p>{etiquetaRolSesion(persona.rol)}</p></div>
      {editar && <button type="button" className="pf-editar" aria-label={persona.perfilCompleto ? 'Editar datos' : 'Completar perfil'} onClick={editar}><Icono nombre="editar" tam={18}/></button>}
    </div>
    {(telefono || correo) && <div className="pf-contacto">
      {telefono && <a href={'tel:' + telefono}><Icono nombre="llamar" tam={17}/>Llamar</a>}
      {correo && <a href={'mailto:' + correo}><Icono nombre="mensaje" tam={17}/>Correo</a>}
    </div>}
    {unidad?.id ? <Link to={'/panel/flota/' + encodeURIComponent(unidad.id)} className="pf-vinculo">
      <MiniFoto unidad={unidad} ancho={86} alto={56}/>
      <span><small>Unidad asignada</small><b>{etiquetaUnidad(unidad)}</b></span>
      <Icono nombre="volver" tam={18}/>
    </Link> : <span className="pf-vinculo"><Icono nombre="camion" tam={20}/>Sin unidad asignada</span>}
  </section>
}

export default function ExpedienteConductor() {
  const { id } = useParams()
  const [parametros, setParametros] = useSearchParams()
  const esMovil = useVistaTelefono()
  const opciones = esMovil ? vistasPersona : PESTANAS
  const pestana = opciones.some(t => t.v === parametros.get('vista')) ? parametros.get('vista') : opciones[0].v
  const setPestana = vista => setParametros(actual => { const siguiente = new URLSearchParams(actual); siguiente.set('vista', vista); return siguiente }, { replace: true })
  const sesion = useSesion()
  // Marca de tiempo del último guardado: sirve de disparador del aviso.
  const [guardado, setGuardado] = useState(0)

  const ficha = useDatos(() => repo.personal.obtener(id), [id])
  const flota = useDatos(() => repo.vehiculos.listar({}), [])
  const p = ficha.datos
  const puedeEditar = esGestor(sesion?.perfil) && p?.administrable !== false
  const vieneDePlataforma = parametros.get('origen') === 'plataforma' && esAdminFom(sesion?.perfil)
  const regreso = vieneDePlataforma ? '/panel/admin/plataforma' : '/panel/personal'
  const inspecciones = p?.inspecciones ?? []
  // El "Guardado" se va solo a los 2 segundos, sin dejar basura en pantalla.
  useEffect(() => {
    if (!guardado) return undefined
    const t = setTimeout(() => setGuardado(0), 2000)
    return () => clearTimeout(t)
  }, [guardado])

  const [editandoPerfil, setEditandoPerfil] = useState(false)
  // En el teléfono la lista de Usuarios no tiene el menú «⋮» (como la app): sus acciones van aquí.
  const unidadActual = (flota.datos ?? []).find(v => v.id === p?.unidad?.id) ?? p?.unidad

  const asignar = async (vehiculoId) => {
    if (!vehiculoId) return
    await repo.vehiculos.asignarConductor(vehiculoId, id)
    await Promise.all([ficha.recargar(), flota.recargar()])
    setGuardado(Date.now())
  }

  const quitar = async () => {
    if (!p?.unidad) return
    await repo.vehiculos.asignarConductor(p.unidad.id, null)
    await Promise.all([ficha.recargar(), flota.recargar()])
    setGuardado(Date.now())
  }

  // Eventos de manejo agrupados por tipo, de mayor a menor.
  const porTipo = useMemo(() => {
    const cuenta = new Map()
    if (p?.manejo) return [
      { etiqueta: 'Frenadas bruscas', valor: p.manejo.frenadas },
      { etiqueta: 'Aceleraciones bruscas', valor: p.manejo.aceleraciones },
      { etiqueta: 'Excesos de velocidad', valor: p.manejo.excesos },
    ].filter(e => Number.isFinite(e.valor))
    ;(p?.eventos ?? []).forEach((e) => cuenta.set(e.nombre, (cuenta.get(e.nombre) ?? 0) + 1))
    return [...cuenta.entries()]
      .map(([etq, valor]) => ({ etiqueta: etq, valor }))
      .sort((a, b) => b.valor - a.valor)
  }, [p])

  const unidades = useMemo(
    () => (flota.datos ?? []).filter((v) => v.id !== p?.unidad?.id),
    [flota.datos, p]
  )

  const volver = <Link to={regreso} className="persona-volver" onClick={() => { if (vieneDePlataforma) salirEmpresa() }}>
    <Icono nombre="volver" tam={16} />{vieneDePlataforma ? 'Usuarios generales' : 'Usuarios'}
  </Link>

  return (
    <div className={esMovil ? "usr-perfil pf-usuario" : "usr-perfil"}>
      {(esMovil || !p) && <div className="usr-regreso">{volver}</div>}
      <div className="pnl-cuerpo">

        {ficha.estado === 'cargando' && <Cargando filas={6} />}
        {ficha.estado === 'error' && <ErrorCarga error={ficha.error} onReintentar={ficha.recargar} />}

        {ficha.estado === 'ok' && !p && (
          <Tarjeta>
            <Vacio
              icono="gente"
              titulo="No conseguimos a esta persona"
              texto="Puede que la hayan dado de baja o que el enlace esté vencido."
              accion={
                <Link to={regreso} className="pnl-btn primario" onClick={() => { if (vieneDePlataforma) salirEmpresa() }}>
                  <Icono nombre="gente" tam={16} />
                  Ver usuarios
                </Link>
              }
            />
          </Tarjeta>
        )}

        {ficha.estado === 'ok' && p && (
          <>
            <div className={esMovil ? 'persona-telefono' : 'persona-distribucion'}>
              {esMovil ? <PersonaMovil persona={p} unidad={unidadActual} editar={puedeEditar ? () => setEditandoPerfil(true) : null} />
                : <aside className="persona-lateral">
                    <Identidad persona={p} regreso={volver} acciones={puedeEditar &&
                      <button type="button" className="pnl-btn" onClick={() => setEditandoPerfil(true)}>
                        <Icono nombre="editar" tam={16} />{p.perfilCompleto ? 'Editar datos' : 'Completar perfil'}
                      </button>}
                    />
                    <MetricasPerfil persona={p} alVerInspecciones={() => setPestana('inspecciones')} />
                  </aside>}
              <div className="persona-contenido">
            <PestanasPerfil opciones={opciones} valor={pestana} alCambiar={setPestana} />
            <section className="usr-panel-pestana" id={`usr-panel-${pestana}`} role="tabpanel" aria-labelledby={`usr-tab-${pestana}`}>
            {pestana === 'resumen' && <MetricasPerfil persona={p} alVerInspecciones={() => setPestana('inspecciones')} />}
            {pestana === 'datos' && (
              <div className="persona-bloques">
                <FichaDatos persona={p} mostrarContacto={esMovil} alVerDocumentos={() => setPestana('documentos')} />
                <UnidadAsignada
                  persona={p}
                  unidadActual={unidadActual}
                  puedeEditar={puedeEditar}
                  unidades={unidades}
                  key={id}
                  cargandoFlota={flota.estado === 'cargando'}
                  errorFlota={flota.estado === 'error' || flota.errorRefresco || flota.datos?.conductoresFallo}
                  reintentar={flota.recargar}
                  guardado={guardado > 0}
                  alAsignar={asignar}
                  alQuitar={quitar}
                />
              </div>
            )}

            {pestana === 'conduccion' && <Conduccion persona={p} porTipo={porTipo} />}
            {pestana === 'inspecciones' && <Inspecciones inspecciones={inspecciones} error={p.inspeccionesError} />}
            {pestana === 'documentos' && <Documentos persona={p} alActualizar={ficha.recargar} documentos={p.documentos ?? []} error={p.documentosError} />}
            </section>
              </div>
            </div>
            {/* Solo quien puede editar a la persona; la regla fina por acción es `accionesDeCuenta`. */}
            {esMovil && puedeEditar && <AccionesCuentaMovil persona={p} alCambiar={ficha.recargar} />}
          </>
        )}
      </div>
      {p && puedeEditar && editandoPerfil && (
        <ModalPerfil persona={p} alCerrar={() => setEditandoPerfil(false)} alHecho={() => { setEditandoPerfil(false); ficha.recargar() }} />
      )}
    </div>
  )
}
