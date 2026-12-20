import {compile} from './compiler.mjs'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {MeshoptEncoder as encoder} from 'meshoptimizer'
import sharp from 'sharp'

const out='game/assets/'
mkdirSync(out,{recursive:true})
if (process.argv[2] && !process.argv[2].startsWith('--')){
  mkdirSync('.work',{recursive:true})
  execFileSync('tar',['-xf',process.argv[2],'-C','.work','OBJ/Expedition.obj','OBJ/Textures/'])
}
if (!existsSync('.work/OBJ/Expedition.obj')) throw new Error('Pass Expedition-OBJ.zip to npm run assets -- <file>')

if(!process.argv.includes('--textures')){
  compile('tools/vehicle.cpp','.work/vehicle.wasm')
  const {instance:{exports:m}}=await WebAssembly.instantiate(readFileSync('.work/vehicle.wasm'),{math:Math})
  m.__wasm_call_ctors()
  const obj=readFileSync('.work/OBJ/Expedition.obj')
  new Uint8Array(m.memory.buffer,m.objBuffer(),obj.length).set(obj)
  console.time('weld + voxel AO + suspension weights')
  const count=m.compileModel(obj.length)
  if(count<0) throw Error('Incompatible OBJ: '+count)
  const ic=m.indexCount()
  console.timeEnd('weld + voxel AO + suspension weights')
  if(ic!==645214*3)throw Error('Unexpected source geometry: '+ic)
  const indices=new Uint32Array(m.memory.buffer,m.indices(),ic)
  const src=new Uint8Array(m.memory.buffer,m.vertices(),count*20)
  await encoder.ready
  const [map,n]=encoder.reorderMesh(indices,true,true)
  const v=new Uint8Array(n*20)
  for(let i=0;i<map.length;++i)if(map[i]!==0xffffffff)v.set(src.subarray(i*20,i*20+20),map[i]*20)
  const vertices=encoder.encodeVertexBuffer(v,n,20)
  const triangles=encoder.encodeIndexBuffer(new Uint8Array(indices.buffer,indices.byteOffset,ic*4),ic,4)
  const header=new Uint32Array([n,ic,vertices.length,triangles.length])
  writeFileSync(out+'truck.bin',Buffer.concat([new Uint8Array(header.buffer),vertices,triangles]))
  console.log(n,'vertices',ic/3,'triangles',vertices.length+triangles.length,'bytes')
}
if(!process.argv.includes('--mesh'))for(const name of ['UNITE','RALLY-38']){
  const dir='.work/OBJ/Textures/'+name+'_'
  await sharp(dir+'BaseColor.png').webp({quality:95,effort:5,smartSubsample:true}).toFile(out+name+'.webp')
  const channels=await Promise.all(['Roughness','Metallic'].map(m=>sharp(dir+m+'.png').resize(2048).greyscale().raw().toBuffer()))
  const data=Buffer.alloc(2048*2048*3)
  for(let i=0;i<channels[0].length;i++){data[3*i]=channels[0][i];data[3*i+1]=channels[1][i]}
  await sharp(data,{raw:{width:2048,height:2048,channels:3}}).webp({lossless:true,effort:5}).toFile(out+name+'-rm.webp')
}
