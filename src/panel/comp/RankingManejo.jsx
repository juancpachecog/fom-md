import { useState } from 'react'
import { useVistaTelefono } from './movil-navegacion'
import { calificacionManejo, cifrasManejo, TEXTO_MANEJO, DIAS_MANEJO } from '../datos/manejo'
import { Icono } from '../Iconos'
import { Link, useNavigate } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { Tarjeta } from './ui'
import { PastillaManejo } from './ManejoConductor'
import * as f from '../datos/formato'

// Ranking de manejo de los conductores de la empresa (política driving-v1 del servidor): del mejor al peor.
// Si el servidor no entrega nada (o aún no hay recorridos), la tarjeta no aparece.
// La pastilla (tono y texto) es la misma de la ficha de la persona, Mi perfil y Usuarios: datos/manejo.js.

export default function RankingManejo({ dias = 7 }) {
  const navegar = useNavigate()
  const telefono = useVistaTelefono()
  const [periodo, cambiar] = useState(dias)
  const actual = telefono ? periodo : dias
  const { datos, estado, recargar } = useDatos(() => repo.manejo.ranking({ dias: actual }), [actual])
  const lista = datos ?? []
  if (telefono) return <ManejoMovil {...{lista, estado, recargar, periodo, cambiar}} />
  if (estado !== 'ok' || lista.length === 0) return null
  return (
    <Tarjeta titulo={`Manejo de los conductores · últimos ${dias} días`} sinCuerpo>
      <div className="pnl-tabla-wrap">
        <table className="pnl-tabla">
          <thead><tr><th>Conductor</th><th>Score</th><th className="num">Por 100 km</th><th className="num">Frenadas</th><th className="num">Aceleraciones</th><th className="num">Excesos</th><th className="num">Km</th></tr></thead>
          <tbody>
            {lista.map((c) => (
              // Toda la fila lleva a la ficha de la persona; el nombre es el enlace para teclado y lectores.
              <tr key={c.id} className="pnl-fila-enlace" onClick={() => navegar(`/panel/personal/${encodeURIComponent(c.id)}`)}>
                <td><Link to={`/panel/personal/${encodeURIComponent(c.id)}`} onClick={(e) => e.stopPropagation()}>{c.nombre}</Link></td>
                <td><PastillaManejo score={c} /></td>
                <td className="num">{c.eventosPor100 != null ? f.numero(c.eventosPor100) : '—'}</td>
                <td className="num">{c.frenadas}</td>
                <td className="num">{c.aceleraciones}</td>
                <td className="num">{c.excesos}</td>
                <td className="num">{f.numero(Math.round(c.km))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}

function ManejoMovil({ lista, estado, recargar, periodo, cambiar }) {
  const [abierto, abrir] = useState(null)
  const [todos, ampliar] = useState(false)
  const [orden, ordenar] = useState('indice')
  const filas = [...lista].sort((a, b) => {
    if (orden === 'km') return (b.km ?? -1) - (a.km ?? -1)
    const disponible = c => calificacionManejo(c) !== 'unavailable'
    if (disponible(a) !== disponible(b)) return disponible(a) ? -1 : 1
    return (orden === 'atencion' ? 1 : -1) * ((a.indice ?? 0) - (b.indice ?? 0))
  })
  return <section className="rt-manejo" aria-label="Manejo de los conductores">
    <div className="rt-cab">
      <h2>Manejo seguro</h2>
      <select aria-label="Período de manejo" value={periodo} onChange={e => {
        cambiar(Number(e.target.value)); abrir(null); ampliar(false)
      }}>{DIAS_MANEJO.map(d => <option key={d} value={d}>{d} días</option>)}</select>
    </div>
    <div className="rt-orden">
      <span>Conductores · {lista.length}</span>
      <select value={orden} aria-label="Ordenar conductores" onChange={e => {
        ordenar(e.target.value); abrir(null); ampliar(false)
      }}>
        <option value="indice">Mayor índice</option>
        <option value="atencion">Menor índice</option>
        <option value="km">Más kilómetros</option>
      </select>
    </div>
    {estado === 'cargando' ? <p role="status">Cargando recorridos…</p> :
      estado === 'error' ? <button className="rt-mas" onClick={recargar}>Reintentar la consulta</button> :
      !lista.length ? <p>Sin recorridos en los últimos {periodo} días.</p> :
      <ol className="rt-lista">{filas.slice(0, todos ? filas.length : 5).map(c => {
        const nota = calificacionManejo(c)
        const detalle = c.id === abierto
        const cifras = cifrasManejo(c)
        return <li key={c.id} data-nota={nota}>
          <button className="rt-conductor" type="button" aria-expanded={detalle} onClick={() => abrir(detalle ? null : c.id)}>
            <span className="rt-indice" aria-label={'Índice de manejo ' + cifras[0].valor}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <circle cx="24" cy="24" r="21" />
                <circle cx="24" cy="24" r="21" pathLength="100" strokeDasharray={(nota === 'unavailable' ? 0 : c.indice) + ' 100'} />
              </svg>{cifras[0].valor}
            </span>
            <span className="rt-nombre"><b>{c.nombre}</b><small>{TEXTO_MANEJO[nota]}</small></span>
            <span className="rt-km">{cifras[5].valor} km</span>
            <Icono nombre="volver" tam={16}/>
          </button>
          {detalle && <div className="rt-desglose">
            <dl>{cifras.slice(1,5).map(x => <div key={x.clave}><dt>{x.clave === 'por100' ? 'Eventos por 100 km' : x.etiqueta}</dt><dd>{x.valor}</dd></div>)}</dl>
            <Link to={'/panel/personal/' + encodeURIComponent(c.id)}>Ver perfil de {c.nombre}</Link>
          </div>}
        </li>
      })}</ol>}
    {estado === 'ok' && filas.length > 5 && <button className="rt-mas" onClick={() => ampliar(!todos)}>{todos ? 'Mostrar menos' : 'Ver los ' + filas.length + ' conductores'}</button>}
  </section>
}
