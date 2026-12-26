import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

const [published, overlay] = process.argv.slice(2)
if (!published || !overlay) throw new Error('Uso: node scripts/overlay-863.mjs <web-20261211> <carpeta-nueva>')

const sha256 = data => createHash('sha256').update(data).digest('hex')
const assets = join(published, 'assets')
const index = await readFile(join(published, 'index.html'), 'utf8')
const original = new Map()
for (const filename of (await readdir(assets)).filter(name => /\.(js|css)$/.test(name))) {
  original.set(filename, await readFile(join(assets, filename), 'utf8'))
}

const expected = {
  'MapaLibre-BoChJxCR.js': '87fb326e03201554e4c0b736b15d3ed5fa97abee34599e090251e8cf44fe26ac',
  'MapaGoogle-D8n7pTaZ.js': '9778f536ae588cda2472723e667758d3854d1306971c6e0a84ca05bb1e190d94',
  'routeDirections-C-OMAZT9.css': 'd96c6d7388981602b2f3bfb4228c555b338a7057ba2d37850ce2fd498c385ada',
  'MiUnidad-C53NQ4tR.js': 'e284019cfe56eb623f7430241e1698aff44d5c24ef4c49a7309a5f2aadfc678b',
  'ExpedienteVehiculo-DuTqVhnI.js': 'd2cd61ca7ff1aec8068055b30e0b3ef52ead85ba374ffe60759d7de695a7a62e',
  'CatalogoUnidades-CaKiJtqw.js': 'd7e0c163a8d162a8db04a2a234974cb3983697741da285f827c3526989499a84',
  'flotaPanel-IhS9kfA9.js': 'eac811f63f8e7081454e9d1205ab1f373959e6f42a39f5941be7af738ce6707f',
  'AdminVehiculos-YPfbMZH0.js': 'ab4f1a038d952096a43a62cf729da6d58b693abeaebf9c25dc556dce451d46ac',
  'Reportes-C8oA5qE6.js': '35cc559598fddc3f129b4e0bfd8d7f13d78bbd44efc5e644e9290fe128278cdc',
  'AdminCicloDatos-BsO6IuZl.js': '60ec7931e7a62786fa94c3008435a96efeb06ca65ad886a9c2902470d25493f5',
  'AdminEmpresas-062srpo1.js': 'f09fe4f8f54bc8db0b3c7db1c0d6783243074b58913ea138e2a45cd015335a28',
  'contarEmpresas-DNNKmjgD.js': 'f66e6a9cb9e632c8ced35954e630eb87c76555d8950dca885091d44d2010dd29',
  'Resumen-B5J1jxUu.js': 'cdb46bfe44bcc638bed988fb9e93119e89f732c7fe92b37fbffe1adf9f266b68',
  'index.html': '00fdfe98d74b631aab209cec4d3fcaada6e3de716675bc4df0e2693075c846e1',
  'auth-DNy-f5hN.js': '20565bfb6763878939feb6a1cf5691ce880207a19bd42e61000f5c76d8c405e4',
  'fleet-map-50ooM-st.js': 'a51877463f57646a4fe465fd2147eca2d93db36aab01f40a77c3da4bb3f3a923',
  'Consola-CTjiSX6T.js': 'e60ffc6d5e2288b4f2180f137f0f641561910b6ca8b1590390eb3ffe17059241',
  'CentroControl-C-0LKt3u.js': 'edd4b6c3be30ceccaca78bf54318eef477292de049bf159361849a3914f2be32',
  'routeDirections-1qDg73-9.js': '56792342ad436902dce0ecabbfad83e17080cd768f35570a3f9d70647b96af69',
  'MapaMapbox-C8uLwr8N.js': '4679189729a53b6acf312a1e8db8158f0c5e0fb9f8173ee67324b2567242a64d',
  'Flota-Cc2-3xmv.js': '712da79308a8b0b0d44554dda167d83b9a507025e6abd92bfe42a55eb08001e9',
  'ListaFlotaMapa-BoxfZ3jg.js': 'd544bb799f6637c69e7debba200437816efa599b0686870b8e62c15eca41cae8',
  'ListaFlotaMapa-BljSSngj.css': '6cfe0f01622c307e7ca4116935796c0456a89126dfed741cdbe3a6d251f8e7fe',
}
for (const [name, digest] of Object.entries(expected)) {
  const content = name === 'index.html' ? index : original.get(name)
  if (!content || sha256(content) !== digest) throw new Error(`Artefacto inesperado: ${name}`)
}

const prepared = new Map(original)
function replaceExactly(text, old, replacement) {
  const index = text.indexOf(old)
  if (index === -1 || text.indexOf(old, index + old.length) !== -1) {
    throw new Error(`Referencia ambigua en el artefacto: ${old}`)
  }
  return text.slice(0, index) + replacement + text.slice(index + old.length)
}
function adjust(file, replacements, imports = '') {
  let source = original.get(file)
  for (const [needle, substitution] of replacements) {
    source = replaceExactly(source, needle, substitution)
  }
  prepared.set(file, imports + source)
}

const projection = await readFile(new URL('../src/panel/datos/posicionMapa.js', import.meta.url), 'utf8')
const projectionAsset = `posicionMapa-${sha256(projection).slice(0, 16)}.js`
const speed = await readFile(new URL('../src/panel/datos/velocidadEstimadaRecorrido.js', import.meta.url), 'utf8')
const speedAsset = `velocidadEstimadaRecorrido-${sha256(speed).slice(0, 16)}.js`
adjust('auth-DNy-f5hN.js', [
  ['marcha_estado:{en_marcha:"verde",parada:"azul"}', 'marcha_estado:{en_marcha:"verde",parada:"ambar"}'],
  ['return{...l("reportando","Sin velocidad GPS"),color:"gris",tono:be.gris}', 'return l("reportando","Reportando")'],
  [
    'vehiculos:({limite:e=200,desplazamiento:t=0,q:n="",enteId:o=""}={})=>{const r=new URLSearchParams({limit:e,offset:t});n&&r.set("q",n);',
    'vehiculos:({limite:e=200,desplazamiento:t=0,q:n="",enteId:o="",posicionMapa=false}={})=>{const r=new URLSearchParams({limit:e,offset:t});n&&r.set("q",n);if(posicionMapa)r.set("mapPosition","reception");',
  ],
])
adjust('Flota-Cc2-3xmv.js', [
  ['v:"reportando",t:"Sin velocidad GPS"', 'v:"reportando",t:"Reportando"'],
])
adjust('ListaFlotaMapa-BoxfZ3jg.js', [
  ['v:"reportando",t:"Sin velocidad GPS"', 'v:"reportando",t:"Reportando",color:d.conexion.reportando'],
  [
    'b={en_marcha:"#51dfab",parada:"#75baff",sin_senal:"#ffbb69",sin_ubicacion:"#ef91ae",sin_gps:"#adb8cc",reportando:"#b5aad6"}',
    'b={verde:"#51dfab",ambar:"#ffbb69",gris:"#adb8cc"}',
  ],
  ['stroke:b[s.v]', 'stroke:b[s.color]'],
  ['"--estado-tono":b[s.v]', '"--estado-tono":b[s.color]'],
  ['"data-estado":o.marcha||o.clave', '"data-color":o.color'],
  ['o.clave==="reportando"&&t.jsx("small",{children:e||"Motor sin dato"})',
    'o.clave==="reportando"&&e&&t.jsx("small",{children:e})'],
])
adjust('ListaFlotaMapa-BljSSngj.css', [
  [
    '.lf-estado[data-estado=en_marcha]>span:before{background:#51dfab}.lf-estado[data-estado=parada]>span:before{background:#75baff}.lf-estado[data-estado=sin_senal]>span:before{background:#ffbb69}.lf-estado[data-estado=sin_ubicacion]>span:before{background:#ef91ae}',
    '.lf-estado[data-color=verde]>span:before{background:#51dfab}.lf-estado[data-color=ambar]>span:before{background:#ffbb69}',
  ],
])
adjust('fleet-map-50ooM-st.js', [
  [
    'function Vt(e){return fi(e.filter(n=>n.positionValid&&n.latitude!=null&&n.longitude!=null).map(n=>{var t,a,o;return{lat:n.latitude,lng:n.longitude,',
    'function Vt(e){return conVelocidadEstimada(fi(e.map((n,indiceApi)=>{if(!n.positionValid||n.latitude==null||n.longitude==null)return null;var t,a,o;return{lat:n.latitude,lng:n.longitude,gpsId:n.gpsDeviceId,indiceApi,baseHora:n.eventTime?"evento":"recepcion",',
  ],
  ['recibido:n.receivedAt||n.eventTime}}).reverse())}function Ft', 'recibido:n.receivedAt||n.eventTime}}).filter(Boolean).reverse()),Ve)}function Ft'],
  ['posicionEn:e.lastPositionAt??null,conductorPrincipalId', 'posicionEn:e.lastPositionAt??null,...(e.mapReception?{recepcionMapa:e.mapReception}:{}),conductorPrincipalId'],
  ['let we=null,Rt=0,Yn=null;', 'let we=null,Rt=0,Yn=null,cacheDeMapa=false;'],
  [
    'async function Ir(e=""){const n=Date.now(),t=le();if(!e&&we&&Yn===t&&n-Rt<vr)return we;const a=Z((o,i)=>p.vehiculos({q:e,limite:i,desplazamiento:o})).then',
    `async function Ir(e="",posicionMapa=true){
      const n=Date.now(),t=le();
      if(!e&&we&&Yn===t&&cacheDeMapa===posicionMapa&&n-Rt<vr)return we;
      const a=Z((o,i)=>{
        const params={q:e,limite:i,desplazamiento:o,posicionMapa};
        return p.vehiculos(params).catch(error=>{
          if(!posicionMapa||error?.estado!==400)throw error;
          return p.vehiculos({...params,posicionMapa:false});
        });
      }).then`,
  ],
  ['Rt=n,Yn=t,we=a,', 'Rt=n,Yn=t,cacheDeMapa=posicionMapa,we=a,'],
  [
    'async listar({q:e="",areaId:n=""}={}){let t=!1;const[a,o,i]=await Promise.all([Ir(e),',
    'async listar({q:e="",areaId:n="",posicionMapa=true}={}){let t=!1;const[a,o,i]=await Promise.all([Ir(e,posicionMapa),',
  ],
  ['s=gi(i,r,t);','s=gi(i.map(conPosicionPorRecepcion),r,t);'],
  ['...xa(Za(n.vehicle),m,h)', '...xa(await posicionDeFicha(Za(n.vehicle),m,p.recorrido),m,h)'],
], `import { conPosicionPorRecepcion, posicionDeFicha } from "./${projectionAsset}";\nimport { conVelocidadEstimada } from "./${speedAsset}";\n`)
adjust('Consola-CTjiSX6T.js', [
  ['"/panel":3e4,"/panel/flota":3e4','"/panel":15e3,"/panel/flota":15e3'],
])
adjust('Resumen-B5J1jxUu.js', [
  ['const i=Y(await Z.colaReciente(r));return{id:r,...i,metros:aa(i.puntos)}},[r],3e4),n=r&&((k=m.datos)==null?void 0:k.id)===r&&m.estado!=="error"?m.datos:null,',
    'return{id:r,puntos:await Z.colaReciente(r)}},[r],15e3),n=C.useMemo(()=>{if(!r||(!e.posicionMapaRecibidaEn&&(m.datos?.id!==r||m.estado==="error")))return null;const cola=procedenciaMapa(e,m.datos?.puntos??[],Y);return{...cola,metros:aa(cola.puntos)}},[r,e,m.datos,m.estado]),orientadas=C.useMemo(()=>t.map(v=>orientarSeleccion(v,r,n?.puntos??[])),[t,r,n]),'],
  ['vehiculos:t,seleccionado:e==null?void 0:e.id,alSeleccionar:c,alto:"100%"','vehiculos:orientadas,seleccionado:e==null?void 0:e.id,alSeleccionar:c,alto:"100%"'],
], `import { orientarSeleccion, procedenciaMapa } from "./${projectionAsset}";\n`)
adjust('CentroControl-C-0LKt3u.js', [
  ['${o.conductorNombre}`).join("|")', '${o.conductorNombre}:${JSON.stringify(o.recepcionMapa??null)}`).join("|")'],
  ['W=be(c.useMemo(()=>ya(X?S.datos.puntos:[]),[X,S.datos])',
    'W=be(c.useMemo(()=>procedenciaMapa(conPosicionPorRecepcion(s.datos?.find(v=>v.id===t)??{}),X?S.datos.puntos:[],ya),[s.datos,t,X,S.datos])'],
  ['Y=wa(F),K=', 'Y=wa(c.useMemo(()=>F?.map(v=>orientarSeleccion(conPosicionPorRecepcion(v),t,de)),[F,t,de])),K='],
], `import { conPosicionPorRecepcion, orientarSeleccion, procedenciaMapa } from "./${projectionAsset}";\n`)
adjust('routeDirections-1qDg73-9.js', [
  [
    'function nt(t){const n=be(t);return n===null?"Velocidad sin dato":O(n)}',
    'function nt(t){const n=be(t);if(n!==null)return O(n);const e=t?.velocidadEstimadaKmh;return Number.isFinite(e)&&e>0?O(e)+" (estimada)":"Velocidad sin dato"}',
  ],
  [',g.velocidadKmh==null&&n.clave!=="reportando"&&e.jsx("span",{className:"fc-sin-dato",children:"Sin velocidad GPS"})', ''],
  [
    'y.clave!=="reportando"&&e.jsxs("div",{className:"fleet-speed",children:[e.jsx(b,{nombre:"velocidad",tam:25}),e.jsxs("strong",{children:[k.velocidadKmh==null?"Sin velocidad GPS":P(k.velocidadKmh),k.velocidadKmh!=null&&e.jsx("small",{children:" km/h"})]})]})',
    'y.clave!=="reportando"&&k.velocidadKmh!=null&&e.jsxs("div",{className:"fleet-speed",children:[e.jsx(b,{nombre:"velocidad",tam:25}),e.jsxs("strong",{children:[P(k.velocidadKmh),e.jsx("small",{children:" km/h"})]})]})',
  ],
  [
    'children:K}),k.clave==="sin_ubicacion"&&R(h,N)',
    `children:K}),
      h.posicionMapaRecibidaEn&&e.jsxs("p",{role:"status",className:"fleet-status-nota",children:[
        "Posición recibida el ",Y(h.posicionMapaRecibidaEn),"."
      ]}),
      !h.posicionMapaRecibidaEn&&k.clave==="sin_ubicacion"&&R(h,N)`,
  ],
  ['movimiento."]}),w&&!w.available', 'movimiento."]}),!h.posicionMapaRecibidaEn&&w&&!w.available'],
  [
    'f=l||(n&&r.senal.clave==="reportando"?r.clave==="reportando"?a?"Sin velocidad GPS":"Motor sin dato":a||"Motor sin dato":"")',
    'f=l||(n&&r.clave!=="reportando"?a||"":"")',
  ],
])

// Renombrar también los importadores mantiene dos grafos completos: las
// pestañas abiertas pueden seguir cargando el release anterior por sus URLs.
// Conserva los módulos publicados por MP y compila la ficha contra sus exportaciones fijadas.
const { transform } = await import('esbuild')
const companySource = await readFile(new URL('../src/panel/modulos/AdminEmpresas.jsx', import.meta.url), 'utf8')
const companyImports = `
import {a as useNavigate,r as hooks,I as Icono,L as Link} from "./index-CTd_Mdox.js";
import {Q as pedir,b2 as textoDeError,aC as entrarEmpresa,b3 as subirLogoDeEmpresa,b4 as COMPANY_TIPO,t as etiqueta,aF as cantidad,aL as moneda,j as iniciales,aI as fecha,b5 as problemaDelResponsable,b6 as normalizarTelefono,aX as generarClaveTemporal,b7 as armarUsuarioResponsable} from "./auth-DNy-f5hN.js";
import {r as revisarRetirada,a as retirarRegistro} from "./cicloDatos-BJlZ1K4a.js";
import {u as useSesion,b as useDatos,f as Cargando,E as ErrorCarga,r as repo,aC as DIRECTORIO_REAL,J as Buscador,V as Vacio,M as Modal,ac as Campo} from "./fleet-map-50ooM-st.js";
import {s as soloOperativas,c as contarEmpresas} from "./contarEmpresas-DNNKmjgD.js";
import {b as useConfirmar,d as useEsMovil,L as LogoEmpresa} from "./Consola-CTjiSX6T.js";
import {u as useVistaDirectorio,V as VistaDirectorio} from "./VistaDirectorio-BsZFAJnO.js";
const {useEffect,useMemo,useState}=hooks, f={cantidad,moneda,iniciales,fecha};
`
const startCompany = companySource.indexOf('function cargar(')
if (startCompany < 0) throw new Error('Falta el directorio de empresas')
const company = await transform(companyImports + companySource.slice(startCompany), {
  loader:'jsx', jsx:'automatic', format:'esm', minify:true, target:'es2020',
})
const component = company.code.replace(/import\{([^}]+)\}from"react\/jsx-runtime";/u, (_, items) =>
  'import {j as jsx} from "./index-CTd_Mdox.js";const {' + items.replaceAll(' as ', ':') + '}=jsx;')
if (component.includes('react/jsx-runtime') || !component.includes('=jsx;')) throw new Error('JSX incompatible')
prepared.set('AdminEmpresas-062srpo1.js',component)
adjust('contarEmpresas-DNNKmjgD.js', [['!(s!=null&&s.respaldo)', '!(s!=null&&s.respaldo)&&s?.estado!=="archived"']])
adjust('AdminCicloDatos-BsO6IuZl.js', [
  ['La eliminación está suspendida. Puedes revisar el impacto y consultar comprobantes.', 'La limpieza de conjuntos está suspendida. Para eliminar una empresa vacía, ve a Empresas → Administrar → Eliminar.'],
  ['Retirar conserva el historial. Marcar una prueba no la elimina.', 'Retirar conserva el historial. Para eliminar una empresa vacía, abre su ficha en Empresas → Administrar.'],
])
// #886. Usar la regla de la aplicación también en los módulos publicados por MP.
function estados(file, replacements, prefix = '') {
  let s = prepared.get(file)
  for (const [a,b] of replacements) s = replaceExactly(s,a,b)
  prepared.set(file, prefix + s)
}
const statusSource = await readFile(new URL('../src/panel/datos/sinSenal.js',import.meta.url),'utf8')
const body = statusSource.slice(statusSource.indexOf('export function estadoSenal('),statusSource.indexOf('/** ¿Se ve la unidad'))
  .replace('export function estadoSenal(', 'function ft(')
  .replace('ahora = Date.now()) {','ahora = Date.now()) { const fechaValida=De, haceCuanto=Oe, COLOR=N, TONO=be, msSinReportar=x, SIN_SENAL_MS=ee, horaDelReloj=X;')
const auth = prepared.get('auth-DNy-f5hN.js')
const start = auth.indexOf('function ft(e,t=Date.now()){const n=De(')
const end = auth.indexOf('const rr=e=>',start)
if (!auth.includes('let X=Date.now(),Ke=0;function gt(e){X=e,') || start < 0 || end < start || !body.includes('movimientoConfirmadoEn')) throw Error('Regla de estados incompatible')
estados('auth-DNy-f5hN.js',[
  [auth.slice(start,end),body],
  ['parada:"Detenida"','parada:"Detenido"'],
  ['o=n.clave==="reportando"||n.clave==="sin_ubicacion",r=e.senal','o=x(n.ultimoReporte,t)<ee,r=e.senal'],
  ['o.clave==="sin_senal"&&fn(n,new Date(o.ultimoReporte)','o.ultimoReporte&&x(o.ultimoReporte,t)>=ee&&fn(n,new Date(o.ultimoReporte)'],
])
estados('fleet-map-50ooM-st.js',[
  ['posicionEn:e.lastPositionAt??null,','posicionEn:e.lastPositionAt??null,movimientoConfirmadoEn:e.confirmedMotionAt??null,'],
  ['if(o.clave==="reportando"||o.clave==="sin_ubicacion"){const i=', 'if(o.clave==="sin_senal"&&Sa(o.ultimoReporte,n))return{clave:"con",tono:"warn",texto:"Sin ubicación · "+(o.posicionEn?"última "+Et(o.posicionEn,n):"nunca"),ubicacionPendiente:true};if(o.clave==="reportando"||o.clave==="sin_ubicacion"){const i='],
  ['o.clave==="sin_gps"?"Nunca reportó":o.texto','o.ultimoReporte?"Sin señal · "+o.hace:"Nunca reportó"'],
])
estados('ListaFlotaMapa-BoxfZ3jg.js',[
  [',{v:"sin_ubicacion",t:"Sin ubicación",color:d.conexion.sin_ubicacion},{v:"sin_gps",t:"Sin GPS",color:d.conexion.sin_gps},{v:"reportando",t:"Reportando",color:d.conexion.reportando}',''],
  ['t:"Detenidas"','t:"Detenido"'],['"Detenida":o.etiqueta','"Detenido":o.etiqueta'],
])
estados('Resumen-B5J1jxUu.js',[['"Detenida":j','"Detenido":j']])
estados('Flota-Cc2-3xmv.js',[
  [',{v:"sin_ubicacion",t:"Sin ubicación",n:C.filter(t=>R(t)==="sin_ubicacion").length}',''],
  [',{v:"sin_gps",t:"Sin GPS",n:C.filter(t=>R(t)==="sin_gps").length},{v:"reportando",t:"Reportando",n:C.filter(t=>R(t)==="reportando").length}',''],
  ['t:"Detenidas"','t:"Detenido"'],
])
estados('AdminVehiculos-YPfbMZH0.js',[
  ['posicionEn:o.lastPositionAt??null,','posicionEn:o.lastPositionAt??null,movimientoConfirmadoEn:o.confirmedMotionAt??null,recepcionMapa:o.mapReception,'],
  ['motionState:t.estadoMarcha','confirmedMotionAt:t.movimientoConfirmadoEn,motionState:t.estadoMarcha'],
  ['Z.vehiculos({enteId:o.id,','Z.vehiculos({posicionMapa:true,enteId:o.id,'],
  ['items.map(p=>ee(p,o))','items.map(p=>posicion886(ee(p,o)))'],
  ['{v:"reportando",t:"Con señal"}','{v:"en_marcha",t:"En marcha"},{v:"parada",t:"Detenido"}'],
  ['(v==="reportando"?F(n,u):!F(n,u))','(N(n,u).marcha??"sin_senal")===v'],
  ['a.v==="reportando"?G:b.length-G','b.filter(row=>(N(row,u).marcha??"sin_senal")===a.v).length'],
], 'import {conPosicionPorRecepcion as posicion886} from "./'+projectionAsset+'";')
estados('routeDirections-1qDg73-9.js',[
  ['g.clave==="reportando"?"Con señal":g.texto','g.etiqueta'],
  ['k.clave==="reportando"?"Con señal":k.texto','k.etiqueta'],
  ['r.clave==="sin_senal"?r.senal.hace:r.senal.texto','r.clave==="sin_senal"?(r.senal.edadPosicion||r.senal.hace):r.senal.texto'],
])
estados('Reportes-C8oA5qE6.js',[
  ['S("parada","Detenidas",d("parada"),"azul"),...c?[S("sin_ubicacion","Sin ubicación",c,"warn")]:[],','S("parada","Detenido",d("parada"),"warn"),'],
  ['"Detenidas "','"Detenido "'],['"Sin dato ",t.sinDato','"Sin señal ",t.sinDato'],
  ['r.sinDato})," sin dato"','r.sinDato})," sin señal"'],['t.sinDato} sin dato','t.sinDato} sin señal'],
  ['El GPS no informó si estaba en marcha al generar el informe.','Falta una posición GPS reciente.'],
])
prepared.set('Reportes-C8oA5qE6.js',prepared.get('Reportes-C8oA5qE6.js').replaceAll('sin dato de marcha','sin señal'))

estados('flotaPanel-IhS9kfA9.js', [['["en_marcha","parada","sin_senal","sin_ubicacion","sin_gps","reportando"]','["en_marcha","parada","sin_senal"]']])
// #893. El tiempo del estado corresponde a la posición, no al último mensaje.
estados('auth-DNy-f5hN.js',[
  ['r.posicionEn===n.posicionEn&&','r.posicionEn===n.posicionEn&&r.tiempoPosicion===n.tiempoPosicion&&'],
])
estados('ListaFlotaMapa-BoxfZ3jg.js',[
  ['"small",{children:o.hace}', '"small",{title:"Última posición válida",children:o.tiempoPosicion}'],
])
estados('Resumen-B5J1jxUu.js',[
  ['"Última señal",((R=e.senal.hace)', 'e.senal.tiempoPosicion?"Última posición":"Última señal",((R=e.senal.tiempoPosicion??e.senal.hace)'],
])
estados('AdminVehiculos-YPfbMZH0.js',[['he(r.ultimoReporte)','N(r,u).tiempoPosicion']])
estados('CatalogoUnidades-CaKiJtqw.js',[
  ['"dg-punto"}),r.texto]', '"dg-punto"}),r.texto,r.tiempoPosicion&&" · "+r.tiempoPosicion]'],
])
estados('routeDirections-1qDg73-9.js',[
  ['de(k.ultimoReporte)','"Última posición válida · "+k.tiempoPosicion'],
  ['"Última señal · "+(g.hace||"Sin reporte")','g.tiempoPosicion?"Última posición · "+g.tiempoPosicion:"Última señal · "+(g.hace||"Sin reporte")'],
  ['"reloj","Última señal",k.hace','"reloj",k.tiempoPosicion?"Última posición":"Última señal",k.tiempoPosicion??k.hace'],
  ['"Última señal",n.ultimoReporte?n.hace:null','n.tiempoPosicion?"Última posición":"Última señal",n.tiempoPosicion??(n.ultimoReporte?n.hace:null)'],
  ['"Velocidad","Última señal","Conductor"','"Velocidad","Última señal","Última posición","Conductor"'],
])
estados('MiUnidad-C53NQ4tR.js',[
  ['"sin-conexion",hora:E.hace','"sin-conexion",hora:E.tiempoPosicion??E.hace'],
  ['"Última señal",h.hace||H','h.tiempoPosicion?"Última posición":"Última señal",h.tiempoPosicion||h.hace||H'],
])
estados('ExpedienteVehiculo-DuTqVhnI.js',[
  ['etiqueta:"Último reporte",valor:S.hace','etiqueta:S.tiempoPosicion?"Última posición":"Último reporte",valor:S.tiempoPosicion??S.hace'],
])

// #894. La ubicación exacta se consulta en la ficha, no en la fila ni en su título.
estados('ListaFlotaMapa-BoxfZ3jg.js',[
  [',c=M(a)?a.ubicacionTexto||`${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}`:"",f=o.clave==="sin_senal"||o.clave==="sin_ubicacion",h=c?f?`Última ubicación · ${c}`:c:"Sin ubicación disponible"', ''],
  ['a.conductorNombre,o.texto,e,h]', 'a.conductorNombre,o.texto,e]'],
  [',t.jsxs("span",{className:"lf-ubicacion",children:[t.jsx(j,{nombre:"pin",tam:13}),t.jsx("span",{children:h})]})',''],
])
estados('ListaFlotaMapa-BljSSngj.css',[
  ['.lista-flota-mapa .foto-flota-mini{grid-row:1 / span 2}',''],
  ['.lf-ubicacion{grid-column:2 / -1;display:flex;align-items:center;gap:5px;min-width:0;color:var(--e-texto-2);font-size:11px;line-height:1.35}.lf-ubicacion .ico{flex:none;color:var(--e-foco,#75b9fa)}.lf-ubicacion span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',''],
])

const resumenMovil = await readFile(new URL('../src/panel/modulos/ResumenMovil.jsx',import.meta.url),'utf8')
const toque = resumenMovil.slice(resumenMovil.indexOf('function useToqueUnidad('),resumenMovil.indexOf('function FilaUnidad('))
  .replace('useRef(', 'C.useRef(').replace('useEffect(', 'C.useEffect(')
if (!toque.includes('return abrir(id)')) throw Error('Falta el gesto de selección móvil')
// #896. Solo Resumen habilita la apertura directa de la ficha.
estados('ListaFlotaMapa-BoxfZ3jg.js',[
  ['seleccionado:i,alSeleccionar:l})','seleccionado:i,alSeleccionar:l,alAbrir:abrirFicha})'],
  ['onClick:()=>l(a.id),title:[u(a),a.conductorNombre,o.texto,e]', 'onClick:()=>l(a.id),onDoubleClick:abrirFicha?()=>abrirFicha(a.id):void 0,title:[u(a),a.conductorNombre,o.texto,e,abrirFicha&&"Doble clic para abrir en Centro de control"]'],
])
estados('Resumen-B5J1jxUu.js',[
  ['var k,R;const r=e&&e.senal', 'var k,R;const navegar=useNavigate896(),r=e&&e.senal'],
  ['a.jsx(H,{vehiculos:t,seleccionado:e==null?void 0:e.id,alSeleccionar:c})','a.jsx(H,{vehiculos:t,seleccionado:e==null?void 0:e.id,alSeleccionar:c,alAbrir:id=>navegar(rutaFicha896(id))})'],
  ['function ra({unidad:s,activa:l,elegir:t}){','function ra({unidad:s,activa:l,elegir:t}){const navegar=useNavigate896();'],
  ['className:"rt-seleccion",onClick:t,','className:"rt-seleccion",onClick:useToqueUnidad(s.id,t,id=>navegar(rutaFicha896(id))),'],
], toque + 'import {a as useNavigate896} from "./index-CTd_Mdox.js";const rutaFicha896=id=>"/panel/mapa?unidad="+encodeURIComponent(id)+"&vista=ficha";')
estados('CentroControl-C-0LKt3u.js',[
  ['oe(a.unidad),ea({...a,clave:Date.now()})','ke.get("vista")==="ficha"?(oe(null),ea(null)):(oe(a.unidad),ea({...a,clave:Date.now()}))'],
])

// #897. La posición del botón no indica que el recorrido esté abierto.
adjust('routeDirections-C-OMAZT9.css', [
  ['.ficha-control .fc-acciones>:first-child{', '.ficha-control .fc-acciones>[aria-pressed=true]{'],
])
// #898. Compartir la numeración y selección con la versión instalada.
const paradasJS = (await readFile(new URL('../src/panel/datos/paradasRecorrido.js', import.meta.url), 'utf8')).replaceAll('export function ', 'function ')
const paradasCSS = await readFile(new URL('../src/panel/comp/paradasRecorrido.css', import.meta.url), 'utf8')
const estilosRuta = 'routeDirections-C-OMAZT9.css'
prepared.set(estilosRuta, prepared.get(estilosRuta) + '\n' + paradasCSS)
estados('CentroControl-C-0LKt3u.js', [
  ["q=be(c.useMemo(()=>V?ka(V.puntos):null,[V]),Ha)","q=useParadas(c,be(c.useMemo(()=>V?ka(V.puntos):null,[V]),Ha),t,O,le,z,Ne,ce,je)"],
  ["className:\"ruta-item parada\",onClick:()=>r==null?void 0:r({lat:n.p.lat,lng:n.p.lng}),children:[e.jsx(\"i\",{\"aria-hidden\":\"true\",children:e.jsx(M,{nombre:\"pin\",tam:16})}),e.jsxs(\"span\",{children:[e.jsx(\"b\",{children:\"Parada\"}),","className:\"ruta-item parada\",ref:n.p.fila,\"aria-pressed\":s.paradaActiva===n.p,title:n.p.titulo,onClick:()=>n.p.elegir(false),children:[e.jsx(\"i\",{\"aria-hidden\":\"true\",children:n.p.etiqueta}),e.jsxs(\"span\",{children:[e.jsx(\"b\",{children:\"Parada \"+n.p.numero}),"],
], paradasJS + '\n')
estados('MapaMapbox-C8uLwr8N.js', [
  ['=>{var K,V,it;const v=(it=(V=(K=g.features)', '=>{if(g.originalEvent?.target?.closest?.(".ruta-pin-caja"))return;var K,V,it;const v=(it=(V=(K=g.features)'],
  ["be(\"parada\",\"P\",he(g.minutos))","be(\"parada\",g.etiqueta??\"P\",he(g.minutos))"],
  ["l.push(v)}return{quitar:","g.vincular?.(v.getElement(),()=>v.getPopup()?.remove());l.push(v)}return{quitar:"],
])
estados('MapaLibre-BoChJxCR.js', [
  ["vi(\"parada\",\"P\",gi(y.minutos))","vi(\"parada\",y.etiqueta??\"P\",gi(y.minutos))"],
  [").addTo(b);const ct=fs(w,v,u,b)",").on(\"add\",ev=>y.vincular?.(ev.target.getElement(),()=>ev.target.closePopup())).addTo(b);const ct=fs(w,v,u,b)"],
])
estados('MapaGoogle-D8n7pTaZ.js', [
  ["...a(\"P\",\"#fbbf24\",`Estacionada ${q(r.minutos)}`)});i.addListener(\"click\",()=>{o.setContent(","...a(r.etiqueta??\"P\",\"#fbbf24\",r.titulo??`Estacionada ${q(r.minutos)}`)});r.conectar?.(active=>i.setOptions({...a(r.etiqueta,active?\"#57caff\":\"#fbbf24\",r.titulo),zIndex:active?5000:300}));i.addListener(\"click\",()=>{r.elegir?.(true);o.setContent("],
])

// #899. Solo una selección explícita en Resumen sigue los cambios de posición.
const seguimientoJS = (await readFile(new URL('../src/panel/datos/seguimiento.js', import.meta.url), 'utf8')).replace('export function ', 'function ')
estados('Resumen-B5J1jxUu.js', [
  ["unidades:r,seleccion:v,alSeleccionar:j,numeros:l,enRevision","unidades:r,seleccion:v,seguirId:c,alSeleccionar:j,numeros:l,enRevision"],
  ["visibles:n,seleccion:v,alSeleccionar:j","visibles:n,seleccion:v,seguirId:c,alSeleccionar:j"],
  ["seleccion:l,alSeleccionar:t,numeros:e","seleccion:l,seguirId,alSeleccionar:t,numeros:e"],
  ["seleccion:e,alSeleccionar:c,numeros:j","seleccion:e,seguirId,alSeleccionar:c,numeros:j"],
  ["a.jsx(q,{vehiculos:h,seleccionado:i","a.jsx(q,{vehiculos:h,seguimiento:claveSeguimiento(seguirId,i),seleccionado:i"],
  ["a.jsx(q,{vehiculos:orientadas,seleccionado:e","a.jsx(q,{vehiculos:orientadas,seguimiento:claveSeguimiento(seguirId,e),seleccionado:e"],
], seguimientoJS + '\n')
estados('MapaMapbox-C8uLwr8N.js', [
  ["foco:l=null,viajeActivo:p","seguimiento=null,foco:l=null,viajeActivo:p"],
  ["le.current=null,De();const o=v.current;if(!o||!e)return","le.current=null,De()},[e]),y.useEffect(()=>{const o=v.current;if(!o||!e)return"],
  ["offset:Jt(o),duration:xt()?0:600})},[e])","...(seguimiento?{padding:0}:{}),offset:Jt(o),duration:xt()?0:600})},[e,seguimiento,seguimiento?et:null])"],
  ["if(e&&le.current!==e)","if(!seguimiento&&e&&le.current!==e)"],
])
estados('MapaLibre-BoChJxCR.js', [
  ["foco:$=null,viajeActivo:et","seguimiento=null,foco:$=null,viajeActivo:et"],
  [".unproject(c.add(p)),{animate:!window.matchMedia(\"(prefers-reduced-motion: reduce)\").matches})},[v])",".unproject(c.add(p)),{animate:!window.matchMedia(\"(prefers-reduced-motion: reduce)\").matches})},[v,seguimiento])"],
  ["ee.current=m,v&&lt.current!==v","ee.current=m,!seguimiento&&v&&lt.current!==v"],
])
estados('MapaGoogle-D8n7pTaZ.js', [
  ["foco:h=null,espacioFicha:z","seguimiento=null,foco:h=null,espacioFicha:z"],
  ["clientHeight*.18))},[p,u])","clientHeight*.18))},[p,u,seguimiento])"],
  ["if(p&&N.current!==p)","if(!seguimiento&&p&&N.current!==p)"],
])

const changed = [...prepared].filter(([name, text]) => original.get(name) !== text)
const affected = new Set(changed.map(([name]) => name))
let previous
do {
  previous = affected.size
  for (const [name, text] of prepared) {
    if (!affected.has(name) && [...affected].some(dependency => text.includes(dependency))) affected.add(name)
  }
} while (affected.size !== previous)
const suffix = sha256(JSON.stringify({ expected, changed, projection, speed })).slice(0, 16)
const renames = new Map([...affected].map(name => [name, name.replace(/\.(js|css)$/, `-863-${suffix}.$1`)]))
function remap(content) {
  for (const [oldName, newName] of renames) content = content.replaceAll(oldName, newName)
  return content
}
const files = new Map([['index.html', remap(index)], [`assets/${projectionAsset}`, projection], [`assets/${speedAsset}`, speed]])
if (files.get('index.html') === index) throw new Error('El candidato no tiene una entrada nueva')
for (const [name, alias] of renames) {
  if (basename(name) !== name || original.has(alias)) throw new Error('Colisión de nombre en el artefacto')
  files.set(`assets/${alias}`, remap(prepared.get(name)))
}

await mkdir(overlay)
await mkdir(join(overlay, 'assets'))
for (const [relative, contents] of files) await writeFile(join(overlay, relative), contents, { flag: 'wx' })
const receipt = {
  changedModules: changed.map(([name]) => name),
  renames: Object.fromEntries(renames),
  files: Object.fromEntries([...files].map(([name, contents]) => [name, sha256(contents)])),
}
await writeFile(join(overlay, 'manifest.json'), JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' })
console.log(`Módulos con lógica nueva: ${changed.length}. Archivos del candidato: ${files.size}.`)
