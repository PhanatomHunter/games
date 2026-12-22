import {buildDistrict} from './district.js'
let lib
self.onmessage=({data})=>{
 if(data.code){lib=new WebAssembly.Instance(new WebAssembly.Module(data.code)).exports;return}
 try{
  const part=buildDistrict(lib,data.job)
  const buffers=[...part.buckets.map(([,a])=>a),part.bounds,part.decks,part.roofs,part.lights,part.shapes,part.stalls].filter(Boolean).map(a=>a.buffer)
  self.postMessage({id:data.id,part},buffers)
 }catch(e){self.postMessage({id:data.id,error:String(e)})}
}
