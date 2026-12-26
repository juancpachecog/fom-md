// #899. Extender exclusivamente la interfaz de perfiles publicada el 18 de diciembre.
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const [base, out] = process.argv.slice(2)
const sha = s => createHash('sha256').update(s).digest('hex')
const original = new Map()
const assets = new Set(await readdir(join(base, 'assets')))
const pending = new Set(['index.html'])
for (const name of pending) {
  const text = await readFile(join(base, name), 'utf8')
  original.set(name, text)
  for (const [, file] of text.matchAll(/(?:["'`/])([\w.-]+\.(?:js|css))["'`]/g)) {
    if (assets.has(file)) pending.add('assets/' + file)
  }
}
if (sha(original.get('index.html')) !== 'e151bcce71518aab5e2537f309a0469dd494af91d49af58e86795a32021fdf9e') throw Error('Índice distinto')
const helper = (await readFile(new URL('../src/panel/datos/seguimiento.js', import.meta.url), 'utf8')).replace('export function ', 'function ')
const changed = new Map()
function patch(file, pin, pairs, prefix = '') {
  let text = original.get('assets/' + file)
  if (!text || sha(text) !== pin) throw Error(file)
  for (const [before, after] of pairs) {
    if (text.split(before).length !== 2) throw Error(before)
    text = text.replace(before, () => after)
  }
  changed.set('assets/' + file, prefix + text)
}
patch('Resumen-BujMNvgP.js', 'ac5287d4b26bc12b3ae12382a744a3812f4f1384dd98a3c957bedaf562971c65', [
  ["unidades:c,seleccion:t,alSeleccionar:u,numeros:l,enRevision","unidades:c,seleccion:t,seguirId:m,alSeleccionar:u,numeros:l,enRevision"],
  ["visibles:o,seleccion:t,alSeleccionar:u","visibles:o,seleccion:t,seguirId:m,alSeleccionar:u"],
  ["seleccion:l,alSeleccionar:i,numeros:e","seleccion:l,seguirId,alSeleccionar:i,numeros:e"],
  ["seleccion:e,alSeleccionar:m,numeros:u","seleccion:e,seguirId,alSeleccionar:m,numeros:u"],
  ["a.jsx(D,{vehiculos:p,seleccionado:b","a.jsx(D,{vehiculos:p,seguimiento:claveSeguimiento(seguirId,b),seleccionado:b"],
  ["a.jsx(D,{vehiculos:S,seleccionado:e","a.jsx(D,{vehiculos:S,seguimiento:claveSeguimiento(seguirId,e),seleccionado:e"],
], helper + '\n')
patch('MapaMapbox-en_MZJvW.js', '63ddc9b3117e3355bf8b24f1f688871e064d8b520f6b19e6b6822f5469d3dceb', [
  ["foco:c=null,viajeActivo:h","seguimiento=null,foco:c=null,viajeActivo:h"],
  ["de.current=null,De();const o=u.current;if(!o||!e)return","de.current=null,De()},[e]),y.useEffect(()=>{const o=u.current;if(!o||!e)return"],
  ["offset:Yt(o),duration:Lt()?0:600})},[e])","...(seguimiento?{padding:0}:{}),offset:Yt(o),duration:Lt()?0:600})},[e,seguimiento,seguimiento?et:null])"],
  ["if(e&&de.current!==e)","if(!seguimiento&&e&&de.current!==e)"],
])
patch('MapaLibre-DuBWpWlk.js', 'f55946d77802cb33e8ffa04d504a53e3f08f38043d4fb381715d3dbb7d8027ee', [
  ["foco:U=null,viajeActivo:it","seguimiento=null,foco:U=null,viajeActivo:it"],
  [".unproject(c.add(p)),{animate:!window.matchMedia(\"(prefers-reduced-motion: reduce)\").matches})},[y])",".unproject(c.add(p)),{animate:!window.matchMedia(\"(prefers-reduced-motion: reduce)\").matches})},[y,seguimiento])"],
  ["ee.current=m,y&&lt.current!==y","ee.current=m,!seguimiento&&y&&lt.current!==y"],
])
patch('MapaGoogle-JZEG_xol.js', '41547db183010a1854915e787b2f5382eb445f6e30ea25e2df4b66d64325c9cf', [
  ["foco:g=null,espacioFicha:Z","seguimiento=null,foco:g=null,espacioFicha:Z"],
  ["clientHeight*.18))},[c,i])","clientHeight*.18))},[c,i,seguimiento])"],
  ["if(c&&N.current!==c)","if(!seguimiento&&c&&N.current!==c)"],
])

// Propagar nombres nuevos a todos los importadores, incluso los de carga diferida.
const tag = sha(JSON.stringify([...changed])).slice(0, 16)
const names = new Map()
for (const name of changed.keys()) {
  if (name === 'index.html') continue
  const file = name.slice(7)
  names.set(file, file.replace(/\.(js|css)$/, '-899-' + tag + '.$1'))
  for (const [parent, text] of original) {
    if (!changed.has(parent) && text.includes(file)) changed.set(parent, text)
  }
}
if (!changed.has('index.html')) throw Error('No se alcanzó el índice')
await mkdir(out)
await mkdir(join(out, 'assets'))
const files = {}, sources = {}
for (let [key, text] of changed) {
  for (const [oldName, newName] of names) text = text.replaceAll(oldName, newName)
  const name = key === 'index.html' ? key : 'assets/' + names.get(key.slice(7))
  await writeFile(join(out, name), text, { flag: 'wx' })
  files[name] = sha(text)
  sources[key] = sha(original.get(key))
}
await writeFile(join(out, 'manifest.json'), JSON.stringify({files, sources}) + '\n', { flag: 'wx' })
console.log(changed.size, files['index.html'])
