import {build} from 'esbuild'
import {compile} from './compiler.mjs'
import {prepareArch} from './arch.mjs'
import {readFileSync,writeFileSync,readdirSync,copyFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

mkdirSync('game/assets',{recursive:true})
copyFileSync('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2','game/assets/pretendard.woff2')
if(!process.argv.includes('--js')){
  await prepareArch()
  compile('source/engine/main.cpp','game/core.wasm')
}
const files=['barlow-condensed-latin-900-italic','barlow-condensed-latin-800-normal','russo-one-latin-400-normal']
for(const name of files){
  const path='node_modules/@fontsource/'+name.split('-latin')[0]+'/files/'+name+'.woff2'
  copyFileSync(path,'game/assets/'+name+'.woff2')
}
await build({bundle:true,entryPoints:['source/web/main.js'],outfile:'game/main.js',target:'es2020',format:'iife',minify:true,legalComments:'none',
  loader:{'.vert':'text','.frag':'text','.glsl':'text','.css':'text'}})
const style=['style','drive','survey'].map(name=>readFileSync('source/web/'+name+'.css','utf8')).join('\n')
const license=file=>readFileSync('node_modules/'+file,'utf8').trim()
const ofl=license('@fontsource/russo-one/LICENSE')
const credits=[
  'DUST RIDGE • EXPEDITION 4×4',
  'Expedition truck and both paint sets — supplied Expedition-OBJ.zip.\nStone arch — Tripo Smart Mesh P1.\nOriginal music — Canyon Light and Low Gear Ascent, generated in Gemini.',
  readFileSync('art/vehicles/ATTRIBUTION.md','utf8'),
  readFileSync('art/vehicles/CC-BY-4.0.txt','utf8'),
  'gl-matrix 3.4.4\n'+license('gl-matrix/LICENSE.md'),
  'meshoptimizer 0.24.0\n'+license('meshoptimizer/LICENSE.md'),
  'Barlow Condensed\n'+license('@fontsource/barlow-condensed/LICENSE'),
  'Russo One\n'+ofl,
  'Pretendard Variable\nCopyright © 2023 Kil Hyung-jin\n\n'+ofl.slice(ofl.indexOf('This Font Software'))
].join('\n\n')
writeFileSync('game/THIRD-PARTY.txt',credits)
const page=readFileSync('source/web/index.html','utf8').replace('<!--STYLE-->',()=>'<style>'+style+'</style>')
  .replace('</body>',()=>'<script type="text/plain" id="credits">'+credits.replaceAll('</script','<\\/script')+'</script>\n</body>')
// Let a new Pages deployment pick up the matching bundle even when the
// browser still has the previous JavaScript file in its HTTP cache.
const bundle=readFileSync('game/main.js','utf8')
const version=createHash('sha256').update(bundle).digest('hex').slice(0,12)
writeFileSync('game/index.html',page.replace('src="main.js"','src="main.js?v='+version+'"'))
if(!process.argv.includes('--quick')){
  const assets={'core.wasm':readFileSync('game/core.wasm').toString('base64')}
  const html=page.replace(/assets\/([A-Za-z0-9_\-]+\.woff2)/g,(all,p)=>'data:font/woff2;base64,'+readFileSync('game/assets/'+p).toString('base64'))
  for(const f of readdirSync('game/assets'))if(/\.(webp|bin|mp3)$/.test(f))assets['assets/'+f]=readFileSync(join('game/assets',f)).toString('base64')
  const code=bundle.replaceAll('</script','<\\/script')
  writeFileSync('ANI-DRIVE.html',html.replace('<script src="main.js"></script>',()=>'<script>window.__packed='+JSON.stringify(assets)+';document.currentScript.remove()</script><script>'+code+'</script>'))
  console.log('ANI-DRIVE.html built for offline play')
}
