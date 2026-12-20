import {MeshoptDecoder} from 'meshoptimizer'

export async function bytes(path){
  const embedded=window.__packed?.[path]
  if(embedded){
    delete window.__packed[path]
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(embedded)
    const raw=atob(embedded),data=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
    return data
  }
  const response=await fetch(path)
  if(!response.ok) throw Error(path+' '+response.status)
  return new Uint8Array(await response.arrayBuffer())
}

export async function engine(){
  const {instance:{exports:e}}=await WebAssembly.instantiate(await bytes('core.wasm'),{math:Math})
  e.__wasm_call_ctors()
  const s=new Float32Array(e.memory.buffer,e.frame(),99)
  return {e,s}
}
export async function truckMesh(){
  const data=await bytes('assets/truck.bin')
  const [v,i,a,b]=new Uint32Array(data.buffer,data.byteOffset,4)
  const vertices=new Uint8Array(v*20),indices=new Uint32Array(i)
  await MeshoptDecoder.ready
  MeshoptDecoder.decodeVertexBuffer(vertices,v,20,data.subarray(16,16+a))
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),i,4,data.subarray(16+a,16+a+b))
  return {vertices,indices}
}
export async function bitmap(file,side,encoded){
  const blob=new Blob([encoded||await bytes('assets/'+file+'.webp')],{type:'image/webp'})
  const options={imageOrientation:'flipY',colorSpaceConversion:'none'}
  if(side)Object.assign(options,{resizeWidth:side,resizeHeight:side,resizeQuality:'high'})
  return createImageBitmap(blob,options)
}
