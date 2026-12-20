import {finishMaterial} from './vehicle-finish.js'
import {MeshoptDecoder} from 'meshoptimizer'
import {bytes} from './assets.js'
import {texture} from './gl.js'
import {DETAILED_MODELS} from './detailed-materials.js'
export {DETAILED_MODELS}
const encoded=new Map()
export async function loadDetailedModels(){await MeshoptDecoder.ready;for(const kind of ['supercar','buggy','scout'])for(const lod of ['full','mid','far']){if(kind==='scout'&&lod==='full')continue;const key=kind+'-'+lod;encoded.set(key,await bytes('assets/'+key+'.bin'))}}
export function decodePacked(data){const head=new DataView(data.buffer,data.byteOffset,16),v=head.getUint32(0,true),i=head.getUint32(4,true),a=head.getUint32(8,true),b=head.getUint32(12,true),vertices=new Uint8Array(v*20),indices=new Uint32Array(i);MeshoptDecoder.decodeVertexBuffer(vertices,v,20,data.subarray(16,16+a));MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),i,4,data.subarray(16+a,16+a+b));return {vertices,indices}}
export function detailedGeometry(kind,lod='full'){const data=encoded.get(kind+'-'+lod);if(!data)throw Error('Detailed model not ready: '+kind+'-'+lod);return decodePacked(data)}
export function detailedPalette(gl,kind,alternate=false){const materials=DETAILED_MODELS[kind].materials.map(m=>finishMaterial(kind,m,alternate)),paint=new Uint8Array(256*256*4),rm=new Uint8Array(paint.length)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const k=(y*256+x)*4,index=Math.floor(y/32)*8+Math.floor(x/32),m=materials[index]||materials[0],color=m.color
  for(let j=0;j<3;j++)paint[k+j]=Math.round(Math.max(0,Math.min(1,color[j]))*255)
  rm[k]=Math.round(m.rough*255);rm[k+1]=Math.round(m.metal*255);paint[k+3]=rm[k+3]=255
 }return [texture(gl,paint,gl.CLAMP_TO_EDGE,4),texture(gl,rm,gl.CLAMP_TO_EDGE,4)]
}
