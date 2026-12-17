import {build} from 'esbuild'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import {pathToFileURL} from 'node:url'

export const shell = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<link rel="icon" href="data:,"><title>SpaceAlive · 投影输出</title>
<style>html,body{margin:0;background:#000;overflow:hidden;cursor:none}
canvas{position:absolute;inset:0;width:100vw;height:100vh}</style>
<body><canvas id="show"></canvas>`

export async function bundle(offline) {
  const source = readFileSync('scene/layout.json')
  const layout = JSON.parse(source)
  let map = ''
  if (layout.surfaces.length) {
    let bytes, fit
    try {
      fit = JSON.parse(readFileSync('scene/verification.json'))
      if (fit.approved === true) bytes = readFileSync('scene/map.bin')
    } catch (error) { if (error.code !== 'ENOENT') throw error }
    if (bytes && createHash('sha256').update(bytes).digest('hex') === fit.mapHash &&
        createHash('sha256').update(source).digest().equals(bytes.subarray(0,32))) {
      map = bytes.subarray(32).toString('base64')
    } else if (offline) {
      throw Error('Stale map. Verify the masks through the webcam, inspect the images and accept the fit before export.')
    } else {
      // Keep camera access available while the masks are being refined.
      layout.surfaces = []
    }
  } else if (offline) throw Error('Scan the room and verify the projection before export')
  const result = await build({
    entryPoints: [offline ? 'engine/offline.js' : 'engine/bench.js'],
    define: {__MAP__: JSON.stringify(map), __LAYOUT__: JSON.stringify(layout)},
    bundle: true, write: false, format: 'iife', minify: true, legalComments: 'inline',
    loader: {'.glsl':'text', '.mp3':'binary', '.wav':'binary', '.ogg':'binary'},
    metafile: true
  })
  for (const file of Object.keys(result.metafile.inputs)) {
    if (file === "<define:__LAYOUT__>") continue
    if (!/^(engine|show|node_modules\/three)\//.test(file.replaceAll('\\', '/')))
      throw Error('Unexpected input: ' + file)
  }
  return result.outputFiles[0].text
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const js = await bundle(true)
  new Script(js)
  if (/<\/script|getUserMedia|WebSocket/i.test(js)) throw Error('Unexpected offline code')
  const license = ['LICENSE', 'node_modules/three/LICENSE'].map(file => readFileSync(file, 'utf8')).join('\n')
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">`
  mkdirSync('dist', {recursive:true})
  const html = shell.replace('<title>', policy+'<title>') + `<!--${license}--><script>${js}</script></body></html>`
  writeFileSync('dist/show.html', html)
  console.log('dist/show.html')
}
