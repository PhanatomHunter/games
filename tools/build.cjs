const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
execFileSync('python',['tools/patch.py'],{stdio:'inherit'});
const esbuild=require('esbuild');
function bob(name){
 const b=fs.readFileSync(path.join(root,'original/source/Nightrook/models',name+'.glb'))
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
 fs.writeFileSync(path.join(root,'native',name+'.bin'),Buffer.from(new Float32Array(out).buffer))
}
for(const model of ['ac','aerial','tank','sill','feed','rack','produce','yard','cupboard','supper','cooler'])bob(model);
const plugins=[{name:'original-assets',setup(build){build.onResolve({filter:/^\.\.\/(assets|ConceptBoard|build)\//},args=>{
 if(args.path.startsWith('../build/'))return {path:path.join(root,'native',path.basename(args.path))};
 return {path:path.join(root,'original/source/Nightrook',args.path.slice(3))};
})}}];
const loader={'.wasm':'binary','.bin':'binary','.hdr':'binary','.jpg':'dataurl','.png':'dataurl','.ogg':'binary'};
const base={bundle:true,format:'iife',write:false,minify:true,charset:'utf8',target:['chrome115','safari16.4','edge115'],legalComments:'none',loader,plugins};
const worker=esbuild.buildSync({...base,plugins:undefined,entryPoints:['work/Nightrook/src/engine/district.worker.js']}).outputFiles[0].text;
async function pack(){
 const code=(await esbuild.build({...base,entryPoints:['work/Nightrook/src/main.js'],define:{NIGHTROOK_WORKER:JSON.stringify(worker)}})).outputFiles[0].text;
 const read=p=>fs.readFileSync(p,'utf8');
 const license=read('node_modules/three/LICENSE');
 const css=read('work/Nightrook/src/game.css').replaceAll('TITLE_ART','data:image/png;base64,'+fs.readFileSync('original/source/Nightrook/assets/title.png').toString('base64'));
 const html=read('work/Nightrook/src/index.html').replace('/* STYLE */',()=>css).replace('/* APP */',()=>code.replace(/<\/script/gi,'<\\/script')).replace('<!-- LICENSE -->',()=>'<!--\n'+license+'\n-->');
 fs.writeFileSync('Nightrook.html',html);
 const study=(await esbuild.build({...base,entryPoints:['work/Nightrook/src/study.js']})).outputFiles[0].text;
 fs.writeFileSync('Corvus.html',read('work/Nightrook/src/study.html').replace('/* APP */',()=>study.replace(/<\/script/gi,'<\\/script')).replace('<!-- LICENSE -->',()=>'<!--\n'+license+'\n-->'));
 fs.copyFileSync('original/source/Nightrook/Rooftops.html','Rooftops.html');
 fs.copyFileSync('node_modules/three/LICENSE','THIRD-PARTY-NOTICES.txt');
 console.log('Packed Nightrook.html',Buffer.byteLength(html),'bytes; original assets / quality profiles retained.');
}
pack().catch(e=>{console.error(e);process.exitCode=1});
