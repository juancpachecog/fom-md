import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import repo from '../datos/repo'
import { useDatos } from '../useDatos'
import { entrarEmpresa } from '../auth'
import { useSesion } from '../useSesion'
import { Cargando, ErrorCarga, Buscador, Modal, Vacio } from '../comp/ui'
import { Icono } from '../Iconos'
import LogoEmpresa from '../comp/LogoEmpresa'
import './seleccion-empresa.css'

export default function SeleccionEmpresa({ empresaId, alCerrar }) {
  const perfil = useSesion()?.perfil
  const empresaActual = empresaId ?? perfil?.empresaGestion?.id
  const empresas = useDatos(() => repo.admin.empresas.listar({}), [])
  const [buscar, setBuscar] = useState(''), [ocupada, setOcupada] = useState(null), [error, setError] = useState('')
  const cambiando = useRef(false)
  const navegar = useNavigate()
  const consulta = buscar.trim().toLocaleLowerCase('es')
  const disponibles = (empresas.datos || []).filter(e => e.servicioActivo && !e.respaldo
    && [e.nombre, e.codigo].some(valor => valor?.toLocaleLowerCase('es').includes(consulta)))
  async function elegir(empresa) {
    if (cambiando.current) return
    cambiando.current = true
    setOcupada(empresa.id); setError('')
    try {
      await entrarEmpresa(empresa)
      navegar('/panel/mapa', { replace: true })
      alCerrar()
    }
    catch (e) { setError(e.message) }
    finally { cambiando.current = false; setOcupada(null) }
  }
  const selector = <>
    <div className="seleccion-empresa-filtro">
      <Buscador valor={buscar} alCambiar={setBuscar} placeholder="Buscar por nombre…" />
      {empresas.estado === 'ok' && <span>{disponibles.length} {disponibles.length === 1 ? 'empresa activa' : 'empresas activas'}</span>}
    </div>
    {error && <p className="pnl-campo-error" role="alert">{error}</p>}
    {empresas.estado === 'cargando' ? <Cargando /> : empresas.estado === 'error' ? <ErrorCarga error={empresas.error} onReintentar={empresas.recargar} /> : <>
      <div className="seleccion-empresa-lista">{disponibles.map(e => {
        const actual = e.id === empresaActual
        return <button key={e.id} type="button" className="seleccion-empresa-opcion" aria-current={actual || undefined}
          disabled={Boolean(ocupada)} onClick={() => {
            if (actual) {
              alCerrar()
            } else elegir(e)
          }}>
          <LogoEmpresa empresaId={e.id} codigo={e.codigo} nombre={e.nombre} />
          <span className="seleccion-empresa-nombre"><strong>{e.nombre}</strong><small>{actual ? 'Empresa actual' : ocupada === e.id ? 'Comprobando acceso…' : e.codigo || 'Abrir operación'}</small></span>
          <Icono nombre={actual ? 'check' : 'flecha'} tam={18} />
        </button>
      })}</div>
      {!disponibles.length && <Vacio compacto icono="empresa" titulo="No hay empresas disponibles"
        texto={buscar ? 'Prueba con otro nombre.' : 'Las empresas activas aparecerán aquí.'} />}
    </>}
  </>
  return (
    <Modal titulo="Cambiar empresa" abierto alCerrar={() => { if (!cambiando.current) alCerrar() }}>
      {selector}
    </Modal>
  )
}
