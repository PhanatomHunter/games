import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {MeshoptDecoder} from 'meshoptimizer'

// Produce a small read-only C++ resource from the supplied Tripo Smart Mesh
// export. Geometry only. No texture maps or glTF runtime are needed.
export async function prepareArch(){
  const file=readFileSync('art/Red_Mesa_Arch.glb')
  if(file.toString('utf8',0,4)!=='glTF'||file.readUInt32LE(8)!==file.length)throw Error('Invalid arch GLB')
  const length=file.readUInt32LE(12)
  const doc=JSON.parse(file.toString('utf8',20,20+length)),bin=file.subarray(28+length)
  const primitive=doc.meshes[0].primitives[0]
  await MeshoptDecoder.ready
  function decode(index){
    const a=doc.accessors[index],view=doc.bufferViews[a.bufferView]
    const m=view.extensions.EXT_meshopt_compression
    const raw=new Uint8Array(view.byteLength)
    MeshoptDecoder.decodeGltfBuffer(raw,m.count,m.byteStride,bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),m.mode,m.filter)
    return raw.buffer
  }
  const p=new Float32Array(decode(primitive.attributes.POSITION))
  const n=new Int8Array(decode(primitive.attributes.NORMAL))
  const t=new Uint16Array(decode(primitive.indices))
  if(t.length%3||p.length/3!==n.length/4||t.some(i=>i>=p.length/3))throw Error('Unexpected arch layout')
  const rows=[]
  for(let i=0;i<p.length/3;i++){
    const row=Array.from(p.subarray(i*3,i*3+3),a=>Math.round(a*32768))
    row.push(...n.subarray(i*4,i*4+3))
    rows.push('{'+row.join(',')+'}')
  }
  const faces=[]
  for(let i=0;i<t.length;i+=3){
    const pos=t[i]*3
    const key=512*Math.floor(p[pos+2]*13)+32*Math.floor(p[pos+1]*9)+Math.floor(p[pos]*8)
    faces.push({key,index:i})
  }
  const sorted=faces.sort((a,b)=>a.key-b.key).flatMap(({index:i})=>[t[i],t[i+1],t[i+2]])
  const out='namespace arch_data {\nconstexpr short points[][6]={\n'+rows.join(',\n')+'\n};\nconstexpr unsigned short faces[]={\n'+sorted.join(',').replace(/((?:\d+,){24})/g,'$1\n')+'\n};\n}\n'
  mkdirSync('.work',{recursive:true})
  const target='.work/arch-data.hpp'
  if(!existsSync(target)||readFileSync(target,'utf8')!==out)writeFileSync(target,out)
}
