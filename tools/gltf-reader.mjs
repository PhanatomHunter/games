// Build-time glTF reader. Runtime ships only packed geometry; no model loader/Draco dependency.
import {readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import draco3d from 'draco3dgltf'
import {mat4,mat3,vec3} from 'gl-matrix'
export async function readModel(path){
 const file=readFileSync(path);let doc,bin
 if(file.toString('utf8',0,4)==='glTF'){const n=file.readUInt32LE(12);doc=JSON.parse(file.toString('utf8',20,20+n));bin=file.subarray(28+n)}else doc=JSON.parse(file)
 const buffers=doc.buffers.map(b=>b.uri?readFileSync(resolve(dirname(path),b.uri)):bin)
 const decoderModule=doc.extensionsUsed?.includes('KHR_draco_mesh_compression')?await draco3d.createDecoderModule({}):null
 const decoder=decoderModule&&new decoderModule.Decoder()
 const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},types={5120:[1,'getInt8'],5121:[1,'getUint8'],5122:[2,'getInt16'],5123:[2,'getUint16'],5125:[4,'getUint32'],5126:[4,'getFloat32']}
 const slice=view=>{const b=doc.bufferViews[view];return buffers[b.buffer].subarray(b.byteOffset||0,(b.byteOffset||0)+b.byteLength)}
 function accessor(id){const a=doc.accessors[id],view=doc.bufferViews[a.bufferView],data=buffers[view.buffer],dv=new DataView(data.buffer,data.byteOffset,data.byteLength),n=comps[a.type],[size,get]=types[a.componentType],out=new Float32Array(a.count*n),stride=view.byteStride||size*n,start=(view.byteOffset||0)+(a.byteOffset||0)
  for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)out[i*n+j]=dv[get](start+i*stride+j*size,true);return out}
 function primitive(p){if(!p.extensions?.KHR_draco_mesh_compression)return {p:accessor(p.attributes.POSITION),n:p.attributes.NORMAL===undefined?null:accessor(p.attributes.NORMAL),uv:p.attributes.TEXCOORD_0===undefined?null:accessor(p.attributes.TEXCOORD_0),uv1:p.attributes.TEXCOORD_1===undefined?null:accessor(p.attributes.TEXCOORD_1),indices:p.indices===undefined?null:accessor(p.indices)}
  const ext=p.extensions.KHR_draco_mesh_compression,raw=slice(ext.bufferView),buffer=new decoderModule.DecoderBuffer();buffer.Init(new Int8Array(raw.buffer,raw.byteOffset,raw.byteLength),raw.length)
  const m=new decoderModule.Mesh(),status=decoder.DecodeBufferToMesh(buffer,m);if(!status.ok())throw Error(status.error_msg())
  function attr(name,n){const id=ext.attributes[name];if(id===undefined)return null;const a=decoder.GetAttributeByUniqueId(m,id),v=new decoderModule.DracoFloat32Array();decoder.GetAttributeFloatForAllPoints(m,a,v);const out=new Float32Array(m.num_points()*n);for(let i=0;i<out.length;i++)out[i]=v.GetValue(i);decoderModule.destroy(v);return out}
  const indices=new Uint32Array(m.num_faces()*3),face=new decoderModule.DracoInt32Array();for(let i=0;i<m.num_faces();i++){decoder.GetFaceFromMesh(m,i,face);for(let j=0;j<3;j++)indices[i*3+j]=face.GetValue(j)}
  const result={p:attr('POSITION',3),n:attr('NORMAL',3),uv:attr('TEXCOORD_0',2),uv1:attr('TEXCOORD_1',2),indices};decoderModule.destroy(face);decoderModule.destroy(m);decoderModule.destroy(buffer);return result
 }
 const cache=new Map(),parts=[]
 function visit(id,parent,names=[]){const n=doc.nodes[id],local=n.matrix||mat4.fromRotationTranslationScale(mat4.create(),n.rotation||[0,0,0,1],n.translation||[0,0,0],n.scale||[1,1,1]),world=mat4.multiply(mat4.create(),parent,local),normal=mat3.normalFromMat4(mat3.create(),world),chain=[...names,n.name||'']
  if(n.mesh!==undefined)for(const [pi,prim] of doc.meshes[n.mesh].primitives.entries()){
   const key=n.mesh+'/'+pi;if(!cache.has(key))cache.set(key,primitive(prim));const src=cache.get(key),positions=new Float32Array(src.p.length),normals=new Float32Array(src.p.length),v=vec3.create()
   for(let i=0;i<src.p.length;i+=3){vec3.transformMat4(v,src.p.subarray(i,i+3),world);positions.set(v,i);if(src.n){vec3.transformMat3(v,src.n.subarray(i,i+3),normal);vec3.normalize(v,v);normals.set(v,i)}}
   parts.push({...src,p:positions,n:normals,name:chain.join('/'),node:id,material:prim.material||0,mesh:n.mesh,doubleSided:!!doc.materials?.[prim.material]?.doubleSided})
  }
  for(const c of n.children||[])visit(c,world,chain)
 }
 for(const root of doc.scenes[doc.scene||0].nodes)visit(root,mat4.create())
 if(decoder)decoderModule.destroy(decoder)
 return {doc,parts,image:index=>{const image=doc.images[index];return image.bufferView===undefined?readFileSync(resolve(dirname(path),image.uri)):slice(image.bufferView)}}
}
