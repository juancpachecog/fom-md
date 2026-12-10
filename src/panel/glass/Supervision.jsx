import {diariasHechasHoy} from '../datos/inspeccionesHoy'
import MiniFoto from '../comp/MiniFoto'
import React,{Fragment} from 'react'
import {Link} from 'react-router-dom'
import {Icono} from '../Iconos'
import {useDatos} from '../useDatos'
import {enlaceEventoEnMapa,tipoDeAlerta} from '../datos/eventosManejo'
import repo from '../datos/repo'
import {iniciales,duracion,hora,fechaHora,hoyISO,fecha,cantidad,velocidad,numero} from '../datos/formato'
import './pestanas.css'
import './supervision.css'
const ic=(nombre,tam=18)=><Icono nombre={nombre} tam={tam}/>
const normal=e=>String(e||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
export {Jornadas,Documentos,Seguridad,Alertas}
function Buscar({
  q: q,
  cambiar: cambiar,
  texto: texto
}) {
  return <div className={"sv-buscar"}>{ic("buscar", 16)}<input type={"search"} value={q} placeholder={texto} aria-label={texto} onChange={s => cambiar(s.target.value)} /></div>;
}
function Opciones({
  items: items,
  valor: valor,
  elegir: elegir
}) {
  return <div className={"vu-segmentos"}>{items.map(([s, o]) => <button aria-pressed={valor === s} onClick={() => elegir(s)} key={s}>{o}</button>)}</div>;
}
function Estado({
  datos: datos,
  vacio: vacio,
  children: children
}) {
  if (datos?.estado === 'error' && datos.error?.message?.includes('En modo demostración')) {
    return <p className="vu-vacio" role="status">Esta vista necesita una conexión con la empresa. No hay datos de ejemplo para esta sección.</p>
  }
  return (datos == null ? void 0 : datos.estado) === "error" ? <p role={"alert"}>{"No se pudieron cargar los datos. "}<button className={"vu-link"} onClick={datos.recargar}>{"Reintentar"}</button></p> : (datos == null ? void 0 : datos.estado) === "cargando" ? <p role={"status"}>{"Actualizando…"}</p> : vacio ? <p className={"vu-vacio"}>{"Sin resultados con estos filtros."}</p> : children;
}
const avatar = e => <i className={"sv-avatar"}>{iniciales(e || "Sin asignar")}</i>,
  H = 36e5;
function Jornadas() {
  const e = useDatos(() => repo.jornadas.listar(), [], 6e4),
    [a, t] = React.useState(""),
    [s, o] = React.useState(""),
    [r, i] = React.useState(null),
    l = e.datos ?? [],
    c = Date.now(),
    d = Math.floor(Math.min(c, ...l.map(f => Date.parse(f.inicio)).filter(Number.isFinite)) / H) * H,
    u = Math.max(1, Math.ceil((c - d) / H)),
    m = f => 100 * (f - d) / (u * H) + "%",
    p = f => ((f.fin ? Date.parse(f.fin) : c) - Date.parse(f.inicio)) / 6e4,
    h = l.filter(f => (!s || f.estado === s) && normal([f.placa, f.vehiculo, f.conductor].join(" ")).includes(normal(a)));
  return <div className={"vu sv"}><section className={"vu-panel sv-turnos"}><div className={"sv-cifra"}><i>{ic("reloj", 25)}</i><div><h2>{l.filter(f => !f.fin).length}{" al volante"}</h2><p>{l.filter(f => f.fin).length}{" jornadas cerradas"}</p></div></div><div><small>{"Tiempo acumulado de la flota"}</small><strong>{duracion(l.reduce((f, v) => f + p(v), 0))}</strong></div><div><small>{"Hora local"}</small><strong>{hora(new Date(c).toISOString())}</strong></div></section><section className={"vu-panel"}><div className={"vu-titulo"}><Opciones items={[["", "Todas"], ["active", "Al volante"], ["ended", "Cerradas"]]} valor={s} elegir={o} /><Buscar q={a} cambiar={t} texto={"Conductor, placa o unidad"} /></div><Estado datos={e} vacio={!h.length}><div className={"sv-horas sv-eje"}><span>{"Conductor y unidad"}</span><div>{Array.from({
              length: Math.min(13,u + 1)
            }, (f, v) => <span key={v}>{String(new Date(d + v * H * u/Math.min(12,u)).getHours()).padStart(2, "0")}{":00"}</span>)}</div><span>{"Duración"}</span></div>{h.map(f => <div className={"sv-turno"} key={f.id}><button className={"sv-horas"} aria-expanded={r === f.id} onClick={() => i(r === f.id ? null : f.id)}><span className={"sv-id"}>{avatar(f.conductor)}<span><b>{f.conductor || "Sin asignar"}</b><small>{f.placa}{" · "}{f.vehiculo}</small></span></span><span className={"sv-pista"} style={{
              backgroundSize: 100 / u + "% 100%"
            }}><span className={f.fin ? "cerrada" : ""} style={{
                left: m(Date.parse(f.inicio)),
                right: "calc(100% - " + m(f.fin ? Date.parse(f.fin) : c) + ")"
              }}>{f.fin ? "Cerrada" : "Al volante"}</span></span><span><b>{duracion(p(f))}</b><small>{f.fin ? "Cerrada" : "En curso"}{" "}{r === f.id ? "−" : "+"}</small></span></button>{r === f.id && <div className={"sv-extra"}><span>{"Inicio · "}{fechaHora(f.inicio)}</span><span>{"Fin · "}{f.fin ? fechaHora(f.fin) : "En curso"}</span><span>{f.rol === "secundario" ? "Secundario" : "Principal"}{" · "}{String(f.origen||"—").toUpperCase()}</span>{f.vehiculoId && <Link className={"vu-link"} to={"/panel/flota/" + f.vehiculoId}>Ver unidad →</Link>}</div>}</div>)}</Estado></section></div>;
}
const vigencias = [["vencido", "Vencidos", "rojo"], ["por_vencer", "Por vencer", "ambar"], ["vigente", "Vigentes", "verde"]];
function Documentos({
  todos: todos,
  lista: lista,
  ambito: ambito,
  setAmbito: setAmbito,
  estadoDoc: estadoDoc,
  setEstadoDoc: setEstadoDoc,
  q: q,
  setQ: setQ,
  abrirRenovar: abrirRenovar,
  verFotos: verFotos,
  setPorArchivar: setPorArchivar,
  porMes: porMes,
  rutaTitular: rutaTitular,
  mes: mes,
  setMes: setMes
}) {
  const v = new Date(),
    b = Math.max(1, ...porMes.map(N => N.valor)),
    g = N => todos.filter(y => y.estado === N).length,
    j = () => {
      setAmbito(""), setEstadoDoc(""), setMes(""), setQ("");
    };
  return <div className={"vu sv"}><div className={"sv-docs"}><section className={"vu-panel"}><div className={"vu-titulo"}><h2>{todos.length}{" documentos"}</h2><button className={"vu-link"} onClick={j}>{"Ver todos"}</button></div><div className={"sv-porciones"}>{vigencias.map(([N, y, E]) => g(N) > 0 && <span className={E} style={{
            flex: g(N)
          }} key={N} />)}</div><div className={"sv-vigencias"}>{vigencias.map(([N, y, E]) => <button aria-pressed={estadoDoc === N} onClick={() => {
            j(), setEstadoDoc(estadoDoc === N ? "" : N);
          }} key={N}><small><i className={E} />{y}</small><strong>{g(N)}</strong></button>)}</div></section><section className={"vu-panel"}><div className={"sv-linea"}><h2>{"Vencimientos por mes"}</h2><small>{"Próximos 6 meses"}</small></div><div className={"sv-meses"}>{porMes.map(({
            valor: N,
            etiqueta: y
          }, E) => {
            const S = hoyISO(new Date(v.getFullYear(), v.getMonth() + E, 1)).slice(0, 7);
            return <button aria-pressed={mes === S} onClick={() => {
              j(), setMes(mes === S ? "" : S);
            }} key={S}><b>{N}</b><i style={{
                height: 3 + N / b * 47
              }} /><small>{y}</small></button>;
          })}</div></section></div><section className={"vu-panel"}><div className={"vu-titulo"}><Opciones items={[["", "Todos"], ["vehiculo", "Vehículos"], ["persona", "Personas"]]} valor={ambito} elegir={setAmbito} /><span className={"sv-recuento"}>{lista.length}{" resultados"}</span><Buscar q={q} cambiar={setQ} texto={"Titular, número o documento"} /></div><Estado vacio={!lista.length}>{[...lista].sort((N, y) => (N.venceEn || "9999").localeCompare(y.venceEn || "9999")).map(N => {
          const [y, E, S] = vigencias.find(([C]) => C === N.estado) || ["", "Sin fecha", "gris"];
          return <div className={"sv-doc"} key={N.id}><div className={"sv-id"}><i>{ic(N.ambito === "vehiculo" ? "camion" : "gente")}</i><div><b>{N.tipo}</b><small>{rutaTitular(N) ? <Link to={rutaTitular(N)}>{N.titular}</Link> : N.titular}</small></div></div><div>{N.venceEn ? fecha(N.venceEn) : "Sin fecha"}<small>{N.numero || ""}</small></div><span className={"vu-tag " + S}>{y === "vencido" ? "Vencido" : y === "vigente" ? "Vigente" : E}</span><div className={"vu-acciones"}><button className={"vu-link"} onClick={() => verFotos(N)}>{"Fotos y PDF"}</button><button className={"vu-btn"} onClick={() => abrirRenovar(N)}>{"Renovar"}</button><button className={"sv-icon"} title={"Archivar documento"} aria-label={"Archivar " + N.tipo + " de " + N.titular} onClick={() => setPorArchivar(N)}>{ic("cerrar", 16)}</button></div></div>;
        })}</Estado></section></div>;
}
const gravedad = {
    critical: ["Crítica", "rojo"],
    warning: ["Advertencia", "ambar"],
    info: ["Informativa", ""]
  },
  G3 = {
    open: "Abierto",
    acknowledged: "Reconocido",
    resolved: "Resuelto"
  };
function Insignia({
  e
}) {
  const [a, t] = gravedad[e.severidad] || gravedad.info;
  return <span className={"vu-tag " + t}>{a}</span>;
}
function Seguridad({
  eventos: eventos,
  estadoEvento: estadoEvento,
  setEstadoEvento: setEstadoEvento,
  severidad: severidad,
  setSeveridad: setSeveridad,
  pestana: pestana,
  setPestana: setPestana,
  activas: activas,
  reglas: reglas,
  actuar: actuar,
  ocupado: ocupado,
  aviso: aviso
}) {
  const [p, h] = React.useState(null),
    f = eventos.datos ?? [],
    v = f.find(g => g.id === p) || f[0],
    b = [["eventos", "Eventos", "alerta", f.length + " con este filtro"], ["sos", "Emergencias SOS", "escudo", activas == null ? "Consultando…" : activas ? cantidad(activas, "activa", "activas") : "Sin emergencias activas"], ["reglas", "Reglas de alerta", "ajustes", (reglas.datos ?? []).filter(g => g.activa).length + " activas"]];
  return <div className={"vu sv"}><div className={"sv-modos"}>{b.map(([g, j, N, y]) => <button aria-pressed={pestana === g} onClick={() => setPestana(g)} key={g}><i className={g === "sos" && activas ? "sos" : ""}>{ic(N, 22)}</i><span><b>{j}</b><small>{y}</small></span></button>)}</div>{aviso && <div className={"sv-aviso"} role={"status"}>{aviso}</div>}{pestana === "eventos" && <div className={"sv-eventos"}><section className={"vu-panel"}><div className={"vu-titulo"}><Opciones items={[["open", "Abiertos"], ["acknowledged", "Reconocidos"], ["resolved", "Resueltos"], ["", "Todos"]]} valor={estadoEvento} elegir={setEstadoEvento} /><select value={severidad} aria-label={"Severidad"} onChange={g => setSeveridad(g.target.value)}><option value={""}>{"Todas las severidades"}</option>{Object.entries(gravedad).map(([g, [j]]) => <option value={g} key={g}>{j}</option>)}</select></div><Estado datos={eventos} vacio={!f.length}><div className={"sv-incidentes"}>{f.map(g => <button aria-pressed={g.id === v.id} onClick={() => h(g.id)} key={g.id}><span className={"sv-id"}><i>{ic(g.clave === "exceso_velocidad" ? "velocidad" : "alerta")}</i><span><b>{g.nombre}</b><small>{g.placa}{" · "}{fechaHora(g.ocurrioEn)}</small></span></span><Insignia e={g} /></button>)}</div></Estado></section>{v && <article className={"vu-panel sv-detalle"} key={v.id}><div className={"vu-titulo"}><Insignia e={v} /><small>{G3[v.estado]}</small></div><h2>{v.nombre}</h2><p>{fechaHora(v.ocurrioEn)}</p><div className={"sv-valor"}>{ic(v.clave === "exceso_velocidad" ? "velocidad" : "gente", 32)}<div><small>{v.clave === "exceso_velocidad" ? "Velocidad registrada" : "Conductor"}</small><strong>{v.clave === "exceso_velocidad" ? velocidad(v.valor) : v.conductorNombre || "Sin identificar"}</strong></div></div><dl className={"vu-datos"}>{v.clave !== "exceso_velocidad" && <div><dt>{"Valor registrado"}</dt><dd>{numero(v.valor)}</dd></div>}<div><dt>{"Unidad"}</dt><dd><Link to={"/panel/flota/" + v.vehiculoId}>{v.vehiculo}{" · "}{v.placa}</Link></dd></div><div><dt>{"Ubicación"}</dt><dd>{v.ubicacion}</dd></div></dl><Link className={"vu-link"} to={enlaceEventoEnMapa({
          vehiculoId: v.vehiculoId,
          hora: v.ocurrioEn,
          tipo: tipoDeAlerta(v.clave || v.tipo)
        })}>{ic("mapa")}{"Ver en el mapa"}</Link>{v.odtId && <Link className={"vu-link"} to={"/panel/mantenimiento?orden=" + v.odtId}>{"Ver orden"}</Link>}<div className={"vu-acciones"}>{v.estado === "open" && <button disabled={ocupado} className={"vu-btn"} onClick={() => actuar(() => repo.seguridad.reconocerEvento(v.id), "Evento reconocido.")}>{"Reconocer"}</button>}{v.estado !== "resolved" && <button disabled={ocupado} className={"vu-prim"} onClick={() => actuar(() => repo.seguridad.resolverEvento(v.id), "Evento resuelto.")}>{ic("check")}{"Resolver"}</button>}</div></article>}</div>}</div>;
}
function Alertas({
  cambiarEmpresa: cambiarEmpresa,
  pestana: pestana,
  setPestana: setPestana,
  sinLeer: sinLeer,
  deHoy: deHoy,
  lista: lista,
  notif: notif,
  manejo: manejo,
  grupos: grupos,
  filtrosNotif: filtrosNotif,
  filtro: filtro,
  setFiltro: setFiltro,
  filtrosEvento: filtrosEvento,
  tipoEvento: tipoEvento,
  setTipoEvento: setTipoEvento,
  eventosFiltrados: eventosFiltrados,
  puedeActuar: puedeActuar,
  marcar: marcar,
  descartar: descartar,
  estaLeida: estaLeida,
  ejecutar: ejecutar,
  aviso: aviso,
  errorAccion: errorAccion,
  TablaEventos: TablaEventos
}) {
  const [w, I] = React.useState(""),
    M = pestana === "notificaciones",
    _ = grupos.map($ => ({
      ...$,
      items: $.items.filter(D => normal([D.titulo, D.detalle].join(" ")).includes(normal(w)))
    })).filter($ => $.items.length);
  return <div className={"vu sv sv-bandeja"}><aside className={"vu-panel"}><div className={"sv-cifra"}><i>{ic("campana", 24)}</i><div><h2>{sinLeer}{" sin leer"}</h2><small>{cantidad(deHoy, "aviso de hoy", "avisos de hoy")}</small></div></div>{cambiarEmpresa && <button className={"vu-link"} onClick={cambiarEmpresa}>{"Cambiar empresa"}</button>}<div className={"sv-carpetas"}>{[["notificaciones", "Notificaciones", filtrosNotif], ["eventos", "Eventos de manejo", filtrosEvento]].map(([$, D, O]) => <section key={$}><h3>{D}</h3>{O.map(U => <button aria-pressed={pestana === $ && (M ? filtro : tipoEvento) === U.v} onClick={() => {
            setPestana($), ($ === "notificaciones" ? setFiltro : setTipoEvento)(U.v), I("");
          }} key={U.v}><span>{U.t}</span><b>{U.n}</b></button>)}</section>)}</div></aside><section className={"vu-panel sv-correspondencia"}>{M ? <Fragment><div className={"sv-linea"}><h2>{"Bandeja de entrada"}</h2><Buscar texto={"Buscar en alertas"} q={w} cambiar={I} /></div><div className={"vu-acciones"}><button className={"vu-link"} disabled={!puedeActuar || !sinLeer} onClick={() => ejecutar("leer-todas", () => repo.alertas.marcarTodasLeidas(), "Todas las notificaciones están leídas.")}>{ic("check", 16)}{"Marcar todas como leídas"}</button><button className={"vu-link"} disabled={!puedeActuar || lista.length === sinLeer} onClick={() => ejecutar("descartar-leidos", () => repo.alertas.descartarLeidos(), "Se descartaron los avisos leídos.")}>{"Descartar leídos"}</button></div>{(aviso || errorAccion) && <p role={"status"}>{errorAccion || aviso}</p>}<Estado datos={notif} vacio={!_.length}>{_.map($ => <section key={$.titulo}><h3>{$.titulo}</h3>{$.items.map(D => <article className={"sv-aviso-item " + (estaLeida(D) ? "leida" : "")} key={D.id}><i>{ic(D.odtId ? "llave" : "campana", 19)}</i><div><div className={"sv-linea"}><b>{D.titulo}</b><small>{fechaHora(D.creadaEn)}</small></div><p>{D.detalle}</p><div className={"vu-acciones"}>{D.odtId && <Link className={"vu-link"} to={"/panel/mantenimiento?orden=" + encodeURIComponent(D.odtId)}>{"Ver orden →"}</Link>}{estaLeida(D) ? <small>{"Leída"}</small> : <button className={"vu-link"} aria-label={"Marcar como leída · " + D.titulo} disabled={!puedeActuar} onClick={() => marcar(D)}>{"Marcar como leída"}</button>}</div></div><button className={"sv-icon"} title={"Descartar"} aria-label={"Descartar " + D.titulo} disabled={!puedeActuar} onClick={() => descartar(D)}>{ic("cerrar", 16)}</button></article>)}</section>)}</Estado></Fragment> : <Fragment><div className={"vu-titulo"}><h2>{"Eventos de manejo"}</h2><small>{"Últimos 28 días"}</small></div><Estado datos={manejo} vacio={!eventosFiltrados.length}><TablaEventos eventos={eventosFiltrados} /></Estado></Fragment>}</section></div>;
}
export function Inspecciones({hoy,vehiculos,pendientes,abrir,imp,verTodas,cambiarVista,BotonImprimirUna}){
 const [estado,filtrar]=React.useState(''),[q,buscar]=React.useState('')
 const unidades=vehiculos.datos||[],resultados=hoy.datos||[],faltan=pendientes.datos||[]
 const categorias=[['bloqueada','Bloqueadas','Bloqueada','rojo'],['aprobada_con_observaciones','Con observaciones','Con observaciones','ambar'],['pendiente','Pendientes','Pendiente','gris'],['aprobada','Aprobadas','Aprobada','verde']]
 const porId=new Map(unidades.map(v=>[v.id,v]))
 const filas=[...resultados.map(r=>({...r,vehiculo:porId.get(r.vehiculoId)||r.vehiculo})),...faltan.map(v=>({id:'p-'+v.id,vehiculo:v,vehiculoId:v.id,conductorNombre:v.conductorNombre,resultado:'pendiente'}))]
 const revisadas=diariasHechasHoy(unidades,resultados)
 const porcentaje=unidades.length?Math.round(100*revisadas/unidades.length):0
 const visibles=filas.filter(r=>(!estado||estado===r.resultado)&&normal([r.vehiculo?.alias,r.vehiculo?.placa,r.vehiculo?.marca,r.vehiculo?.modelo,r.conductorNombre].join(' ')).includes(normal(q)))
 const prioridad=r=>categorias.findIndex(([k])=>r.resultado===k)
 return <div className="sv vu sv-revision"><Estado datos={[hoy,vehiculos,pendientes].find(x=>x.estado!=='ok')}>
 <section className="vu-panel sv-balance"><div className="sv-id"><div className="sv-aro"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle cx="50" cy="50" r="43" pathLength="100" strokeDasharray={porcentaje+' 100'}/></svg><strong>{porcentaje}%</strong></div>
 <div><h2>Inspección diaria</h2><p>{revisadas} de {unidades.length} unidades revisadas</p><small>{fecha(hoyISO())}</small></div></div>
 <div className="sv-conteos">{categorias.map(([k,t,,c])=><button key={k} aria-pressed={estado===k} onClick={()=>{filtrar(estado===k?'':k);buscar('')}}><i className={'vu-tag '+c}>{ic(({rojo:'alerta',verde:'check',gris:'reloj',ambar:'editar'})[c],18)}</i><span><b>{filas.filter(r=>r.resultado===k).length}</b><small>{t}</small></span></button>)}</div></section>
 <section className="vu-panel"><div className="vu-titulo"><div className="sv-linea"><h2>Revisión por unidad</h2>{estado&&<button className="vu-link" onClick={()=>filtrar('')}>Ver todas</button>}</div><div className="vu-acciones">
 <Buscar q={q} cambiar={buscar} texto="Placa, unidad o conductor"/>
 <button className="vu-btn" disabled={!resultados.length||imp.ocupado} onClick={()=>imp.imprimir(resultados)}>{ic('reporte',16)}Imprimir el día</button><button className="vu-btn" onClick={verTodas}>Ver historial →</button></div></div>
 <Estado vacio={!visibles.length}>{visibles.sort((a,b)=>prioridad(a)-prioridad(b)).map(r=>{
 const [k,,nombre,color]=categorias[prioridad(r)]||['','','Sin resultado','gris']
 const v=r.vehiculo||{},pendiente=k==='pendiente'
 return <article key={r.id} className="sv-rev-fila"><Link className="sv-id" to={'/panel/flota/'+r.vehiculoId}><MiniFoto unidad={v} ancho={82} alto={56}/><div><b>{v.placa||r.vehiculoNombre}</b><small>{v.alias}</small></div></Link>
 <div><b>{r.conductorNombre||'Sin asignar'}</b><small>{pendiente?'Sin enviar':hora(r.creadaEn)}</small></div><span className={'vu-tag '+color}>{nombre}</span>
 <div>{pendiente?<small>Falta la revisión de hoy</small>:r.fallasCriticas?<b>{cantidad(r.fallasCriticas,'falla crítica','fallas críticas')}</b>:r.observaciones?<span>{cantidad(r.observaciones,'observación','observaciones')}</span>:<small>Sin hallazgos</small>}</div>
 <div className="vu-acciones">{pendiente?<Link className="vu-btn" to={'/panel/flota/'+v.id}>Ver unidad</Link>:<><BotonImprimirUna insp={r} imp={imp}/><button className={k==='bloqueada'?'vu-prim':'vu-btn'} onClick={()=>abrir(r)}>Ver resultado</button></>}</div></article>
 })}</Estado>
 <div className="sv-linea sv-fin"><button className="vu-link" onClick={()=>cambiarVista('hallazgos')}>Seguimiento de hallazgos →</button><button className="vu-link" onClick={()=>cambiarVista('plantillas')}>Gestionar plantillas →</button></div>
 </section></Estado></div>
}
