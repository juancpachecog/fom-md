import { fechaHora } from '../datos/formato'
import { useEffect, useRef, useState } from 'react'
import { pedir } from '../datos/api'
import { apiAutodeteccion, nombreSenal, valorSenal, propuestaDesdePerfil } from '../datos/gpsAutodeteccion'
import { leerPerfilFunciones, nombreFuente } from '../datos/funcionesInstalacion'
import { haceCuanto } from '../datos/gps'
import { useConfirmar } from './Confirmar'
import './funciones-detectadas.css'
const api = apiAutodeteccion(pedir)
const fecha = value => value ? fechaHora(value) : 'Sin lectura'
const variantes = { 'coban.ascii.extended19.v1':'Coban · ASCII extendido', 'coban.ascii.position13.v3':'Coban · Posición básica', 'coban.ascii.state20.v4':'Coban · Posición y entradas', 'coban.ascii.heartbeat':'Conexión periódica', 'coban.ascii.login':'Inicio de conexión', 'coban.ascii.status2023.prefix':'Estado del equipo', 'coban.ascii.unrecognized':'Variante pendiente de interpretar' }

export default function FuncionesDetectadas({ id, imei, draft, alCambiar, editar = true, assignmentId, alAplicar, detectar = true }) {
  const [snapshot, setSnapshot] = useState(null), [profile, setProfile] = useState(null), [saved, setSaved] = useState(null)
  const [loadError,setLoadError] = useState('')
  const [error, setError] = useState(''), [mensaje, setMensaje] = useState(''), [busy, setBusy] = useState(false)
  const [local, setLocal] = useState(null), [profiles,setProfiles] = useState([])
  const { confirmar, dialogo } = useConfirmar()
  const pending = useRef(null), lock = useRef(false), current = draft ?? local
  const cambiar = value => { pending.current = null; alCambiar ? alCambiar(value) : setLocal(value) }
  useEffect(() => {
    if (!detectar) return undefined
    let alive = true, loading = false
    const load = async () => {
      if (loading) return; loading = true
      try { const data = await api.detectar({ id, imei }); if (alive) { setSnapshot(data); setLoadError('') } }
      catch (e) { if (alive) setLoadError(e.message) } finally { loading = false }
    }
    load(); const timer = setInterval(load, 15000)
    return () => { alive = false; clearInterval(timer) }
  }, [id, imei, detectar])
  useEffect(() => { if (!id || !editar) return; let alive = true
    api.leer(id).then(data => { if (alive) { setSaved(data); if (data.revision) setLocal({profileId:data.profileId,profileVersion:data.profileVersion,choices:data.choices}) } }).catch(e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [id, editar])
  useEffect(() => {if(!editar)return;let alive=true
    pedir('/api/v1/console/gps-capability-catalog?manufacturer=Coban&limit=50&offset=0',{empresaContexto:null}).then(data=>{if(alive)setProfiles(data.items.filter(p=>p.protocolFamily==='coban-gps103'))}).catch(error => { if (alive) setError(error.message || 'No se pudo consultar el catálogo de perfiles.') })
    return()=>{alive=false}
  },[editar])
  const elegirPerfil = async event => {const selected=profiles.find(p=>p.profileId+'@'+p.profileVersion===event.target.value);if(!selected)return
    try{const p=await leerPerfilFunciones(selected.profileId,selected.profileVersion);setProfile(p);cambiar(propuestaDesdePerfil(p));}catch(e){setError(e.message)}
  }
  const observed = snapshot?.profileSuggestion
  const suggested = profiles.find(p => p.profileId === observed?.profileId && p.profileVersion === observed?.profileVersion)
    || profiles.find(p => p.profileId === 'coban-gps103.observed' && p.profileVersion === 2)
  const desiredId = current?.profileId || saved?.profileId || suggested?.profileId
  const desiredVersion = current?.profileVersion || saved?.profileVersion || suggested?.profileVersion
  useEffect(() => { setProfile(null); if (!desiredId || !desiredVersion) return; let alive = true
    leerPerfilFunciones(desiredId, desiredVersion).then(data => { if (alive) setProfile(data) }).catch(e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [desiredId, desiredVersion])
  const selection = profile ? propuestaDesdePerfil(profile,current) : current
  const choices = selection?.choices ?? []
  const savedSelection = profile && saved ? propuestaDesdePerfil(profile,saved) : null
  const cambiosSinGuardar = !!savedSelection && (saved.profileId !== selection.profileId || saved.profileVersion !== selection.profileVersion || JSON.stringify(selection) !== JSON.stringify(savedSelection))
  const signals = snapshot?.signals ?? []
  const save = async () => {
    if (lock.current || !selection || !saved) return
    if (!await confirmar({ titulo:'Guardar funciones del GPS', texto:'Se guardará tu selección para este equipo. Las comprobaciones de cableado y sensores se realizan en la instalación.', accion:'Guardar selección' })) return
    lock.current = true; setBusy(true); setError(''); setMensaje('')
    try {
      const body = {...selection,expectedVersion:saved.revision,reason:'Selección de funciones revisada por el operador'}
      const fingerprint = JSON.stringify(body)
      if (!pending.current || pending.current.fingerprint !== fingerprint) pending.current = {fingerprint,token:crypto.randomUUID()}
      const result = await api.guardar(id,body,pending.current.token)
      setSaved(result); pending.current = null; setMensaje('Selección guardada y consultada aparte.')
    } catch (e) { setError(e.message) } finally { lock.current = false; setBusy(false) }
  }
  const apply = async () => {
    if (lock.current || !saved?.revision || !assignmentId) return
    if (!await confirmar({titulo:'Usar funciones en esta instalación',texto:'Se aplicará la selección guardada a este montaje nuevo. Los sensores quedarán pendientes de comprobar. Si ya existe una configuración, revísala en su editor.',accion:'Aplicar selección'})) return
    lock.current = true; setBusy(true); setError(''); setMensaje('')
    try {
      const body = {assignmentId,preferenceRevision:saved.revision,expectedInstallationVersion:0}, fingerprint = JSON.stringify(body)
      if (!pending.current || pending.current.fingerprint !== fingerprint) pending.current = {fingerprint,token:crypto.randomUUID()}
      await api.aplicar(id,body,pending.current.token); pending.current = null; setMensaje('Funciones aplicadas. Completa las pruebas en el editor de la instalación.'); alAplicar?.()
    } catch(e) { setError(e.message) } finally {lock.current=false;setBusy(false)}
  }
  return <section className="gp-auto" aria-label="Funciones detectadas del GPS">
    {error && <p className="gp-error" role="alert">{error}</p>}
    {loadError && <p className="gp-error" role="alert">{loadError} {snapshot && 'Las lecturas anteriores no confirman el estado actual.'}</p>}
    {detectar && !snapshot && !loadError && <p className="gp-hint" role="status">Analizando las tramas recibidas…</p>}
    {snapshot && <>
      <div className="gp-auto-status"><span><i className={snapshot.communicationFresh && !loadError ? 'live' : ''} />Comunicación <b>{haceCuanto(snapshot.lastCommunicationAt)}</b></span><span><i className={snapshot.positionFresh && !loadError ? 'live' : ''} />Posición recibida <b>{haceCuanto(snapshot.posicionEn)}</b></span></div>
      <p className="gp-hint">{snapshot.variants.filter(v => /extended19|position13|state20|unrecognized/.test(v.id)).map(v => variantes[v.id] || 'Variante pendiente').join(' · ') || 'Aún sin tramas de posición reconocidas'} · Firmware sin identificar</p>
      {snapshot.settings && <div className="gp-auto-settings"><span>Alarma armada: <b>{snapshot.settings.armed ? 'ON' : 'OFF'}</b></span><span>Intervalo: <b>{snapshot.settings.motionIntervalSeconds}s / {snapshot.settings.stationaryIntervalSeconds}s</b></span><small>Reportado {haceCuanto(snapshot.settings.receivedAt)}{snapshot.settings.freshness === 'stale' ? ' · lectura antigua' : ''}</small></div>}
      {snapshot.warnings.includes('position_reporting_disabled') && <p className="gp-aviso">El último estado recibido indicaba reportes de posición desactivados. Revisa la configuración del equipo.</p>}
    </>}
    {editar && profiles.length > 1 && <label className="gp-auto-profile"><span>Tipo de lectura</span><select value={desiredId ? desiredId+'@'+desiredVersion : ''} onChange={elegirPerfil} disabled={busy}><option value="">Revisar perfil…</option>{profiles.map(p=><option key={p.profileId+'@'+p.profileVersion} value={p.profileId+'@'+p.profileVersion}>{p.profileId==='coban.ascii.extended19'?'ASCII extendido':p.profileVersion===2?'Posición y entradas':'Posición básica'}</option>)}</select></label>}
    {selection && <>
      <div className="gp-auto-heading"><b>Señales y variables</b>{editar && <button type="button" className="gp-btn2 chico" disabled={busy || !!loadError || !choices.some(c => signals.some(s => s.key === c.semanticKey && s.quality === 'valid' && s.freshness === 'fresh' && s.interpretation === 'implemented'))} onClick={() => cambiar({...selection,choices:choices.map(c => ({...c,selected:c.selected || signals.some(s => s.key === c.semanticKey && s.quality === 'valid' && s.freshness === 'fresh' && s.interpretation === 'implemented')}))})}>Seleccionar observadas</button>}</div>
      <div className="gp-auto-functions">{choices.map((choice,index) => {
        const signal = signals.find(s => s.key === choice.semanticKey)
        const source = profile?.nativeChannels.find(c => c.semanticKey === choice.semanticKey && c.definitionVersion === choice.definitionVersion)
        return <label className="gp-auto-function" key={choice.semanticKey}>
        {editar && <input type="checkbox" checked={choice.selected} disabled={busy} onChange={e => cambiar({...selection,choices:choices.map((c,i) => i === index ? {...c,selected:e.target.checked} : c)})} />}
        <span><b>{source ? nombreFuente(source.channel) : nombreSenal(choice.semanticKey)}</b><small>En FOM · {nombreSenal(choice.semanticKey)}</small></span><span className="gp-auto-value" title={signal ? fecha(signal.receivedAt) : undefined}>{signal ? valorSenal(signal) : 'Sin lectura'}{signal && <small>{haceCuanto(signal.receivedAt)}</small>}</span>
      </label>})}</div>
    </>}
    {(signals.some(s => s.interpretation === 'unit_pending') || snapshot?.settings) && <details className="gp-auto-more"><summary>Más lecturas y estado</summary>
      {signals.filter(s => s.interpretation === 'unit_pending').map(s => <p className="gp-hint" key={s.key}>{nombreSenal(s.key)}: {valorSenal(s)}</p>)}
      {snapshot?.settings && <dl className="gp-discovery-facts">{[
        ['Modo de sueño',({0:'En línea',1:'Inteligente',2:'Ahorro'})[snapshot.settings.sleepMode] ?? 'Sin lectura'],
        ['Alarma de vibración',typeof snapshot.settings.shockAlarmEnabled === 'boolean' ? snapshot.settings.shockAlarmEnabled ? 'ON' : 'OFF' : 'Sin lectura'],
        ['Alarma de batería baja',typeof snapshot.settings.lowBatteryAlarmEnabled === 'boolean' ? snapshot.settings.lowBatteryAlarmEnabled ? 'ON' : 'OFF' : 'Sin lectura'],
        ['Zona horaria reportada',typeof snapshot.settings.timezoneOffsetHours === 'number' ? 'UTC'+(snapshot.settings.timezoneOffsetHours>=0?'+':'')+snapshot.settings.timezoneOffsetHours : 'Sin lectura'],
      ].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    </details>}
    {snapshot && !selection && <p className="gp-hint">Todavía no hay un perfil inequívoco de funciones. {id?'Revisa las lecturas en la pestaña Trama.':'Valida primero la pestaña Trama; las funciones pendientes pueden revisarse después desde la ficha.'}</p>}
    {id && editar && <div className="gp-auto-actions"><button type="button" className="gp-btn chico" disabled={busy || !selection || !saved} onClick={save}>{busy ? 'Comprobando…' : 'Guardar selección'}</button>{assignmentId && saved?.revision > 0 && <button type="button" className="gp-btn2 chico" disabled={busy || cambiosSinGuardar} onClick={apply}>Usar en esta instalación</button>}</div>}
    {id && cambiosSinGuardar && <p className="gp-hint">Guarda los cambios antes de aplicarlos a la instalación.</p>}
    {mensaje && <p className="gp-aviso" role="status">{mensaje}</p>}{dialogo}
  </section>
}
