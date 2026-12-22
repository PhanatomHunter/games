const fs=require('node:fs'),path=require('node:path')
process.chdir(path.join(__dirname,'..'))
const paths=[process.cwd()]
const esbuild=require(require.resolve('esbuild',{paths})),deps=path.resolve(require.resolve('three',{paths}),'../../..')
const read=p=>fs.readFileSync(p,'utf8')
function bob(name){
 const b=fs.readFileSync('models/'+name+'.glb')
 const end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end)),off=end+8
 const unpack=n=>{
  let a=g.accessors[n],v=g.bufferViews[a.bufferView],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
  return new C(b.buffer,b.byteOffset+off+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1))
 }
 let out=[]
 for(const m of g.meshes)for(const p of m.primitives){
  let positions=unpack(p.attributes.POSITION),normals=unpack(p.attributes.NORMAL)
  let color=g.materials[p.material].pbrMetallicRoughness.baseColorFactor.slice(0,3)
  if(m.name==='slats')color=[.023,.024,.032]
  for(let j of unpack(p.indices)){
   let k=3*j
   out.push(...positions.subarray(k,k+3),...normals.subarray(k,k+3),...color)
  }
 }
 fs.writeFileSync('build/'+name+'.bin',Buffer.from(new Float32Array(out).buffer))
}
for(const model of ['ac','aerial','tank','sill','feed','rack','produce','yard','cupboard','supper','cooler'])bob(model)
const loader={'.wasm':'binary','.bin':'binary','.hdr':'binary','.jpg':'dataurl','.png':'dataurl','.ogg':'binary'}
const worker=esbuild.buildSync({entryPoints:['src/engine/district.worker.js'],bundle:true,format:'iife',write:false,minify:true,target:'es2020'}).outputFiles[0].text
const out=esbuild.buildSync({define:{NIGHTROOK_WORKER:JSON.stringify(worker)},entryPoints:['src/main.js'],format:'iife',bundle:true,minify:true,charset:'utf8',write:false,target:['chrome115','safari16.4','edge115'],legalComments:'none',loader,nodePaths:[deps]})
const page=read('src/index.html').replace('/* STYLE */',()=>read('src/game.css').replaceAll('TITLE_ART','data:image/png;base64,'+fs.readFileSync('assets/title.png').toString('base64'))).replace('/* APP */',()=>out.outputFiles[0].text.replace('WebGL 2를 사용할 수 없습니다. 브라우저의 하드웨어 가속을 확인하세요.', 'WebGL 2 is unavailable. Check hardware acceleration in your browser.').replace(/<\/script/gi,'<\\/script')).replace('<!-- LICENSE -->',()=>'<!--\n'+read(path.join(deps,'three/LICENSE'))+'\n-->')
fs.writeFileSync('Nightrook.html',page)
console.log('Packed Nightrook.html',Buffer.byteLength(page),'bytes')
const study=esbuild.buildSync({entryPoints:['src/study.js'],format:'iife',bundle:true,minify:true,charset:'utf8',write:false,target:['chrome115','safari16.4','edge115'],legalComments:'none',loader,nodePaths:[deps]})
const book=read('src/study.html').replace('/* APP */',()=>study.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('<!-- LICENSE -->',()=>'<!--\n'+read(path.join(deps,'three/LICENSE'))+'\n-->')
fs.writeFileSync('Corvus.html',book)
console.log('Packed Corvus.html',Buffer.byteLength(book),'bytes')

