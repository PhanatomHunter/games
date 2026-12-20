import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {MeshoptEncoder as encoder,MeshoptDecoder as decoder,MeshoptSimplifier as simplifier} from 'meshoptimizer'
import {readModel} from './gltf-reader.mjs'
import sharp from 'sharp'
await Promise.all([encoder.ready,decoder.ready,simplifier.ready]);mkdirSync('game/assets',{recursive:true})
const hubs=[[1.06,.59,1.38],[-1.06,.59,1.38],[1.06,.59,-1.62],[-1.06,.59,-1.62]]
async function convert(kind,file){
 const model=await readModel(file),materials=model.doc.materials,output=[],faces=[],counts={};let vertex=0
 let aoImage=null;const at=materials.find(m=>m.occlusionTexture)?.occlusionTexture
 if(at){const tex=model.doc.textures[at.index];const {data,info}=await sharp(model.image(tex.source)).removeAlpha().raw().toBuffer({resolveWithObject:true});aoImage={data,...info}}
 function ao(part,i,material){const tex=material.occlusionTexture,uv=tex?.texCoord===1?part.uv1:part.uv;if(!tex||!uv||!aoImage)return 235;const x=Math.max(0,Math.min(aoImage.width-1,Math.floor(uv[2*i]*aoImage.width))),y=Math.max(0,Math.min(aoImage.height-1,Math.floor(uv[2*i+1]*aoImage.height))),v=aoImage.data[(y*aoImage.width+x)*aoImage.channels]/255;return Math.round(255*(1-(1-v)*(tex.strength??1)))}
 function add(part,frontCopy=false){
  if(kind==='buggy'&&/WheelFront/.test(part.name))return
  // Remove license-plate/logo surfaces rather than imply any endorsement.
  if(kind==='buggy'&&/License Plate|InteriorSteeringEmblem/.test(part.name))return
  if(kind==='supercar'&&/yellow_trim|\/centre$/.test(part.name))return
  const ferrari=/wheel_([fr])([lr])\//.exec(part.name),concept=/Wheel(Rear)([LR])\//.exec(part.name)
  let wheel=-1,sourceCenter
  if(ferrari){const front=ferrari[1]==='f',left=ferrari[2]==='l';wheel=(front?0:2)+(left?0:1);const node=model.doc.nodes.find(n=>n.name==='wheel_'+ferrari[1]+ferrari[2]);sourceCenter=node.translation}
  if(concept){wheel=(frontCopy?0:2)+(concept[2]==='L'?0:1);sourceCenter=[concept[2]==='L'?.9825:-.9825,.38376,-1.31406]}
  const material=materials[part.material],name=material.name||'',glass=/glass/i.test(name),tag=glass?1:/headlight|Projector_Glass/i.test(name)?4:/taillight|brakelight/i.test(name)?6:/signallight|Turn_Signal/i.test(name)?2:0
  const n=part.p.length/3,buffer=new ArrayBuffer(n*20),dv=new DataView(buffer),pos=[0,0,0],normal=[0,0,0]
  const scale=kind==='supercar'?[-1.27,1.5,-1.132]:[1.04,1.5,1.0722],shift=kind==='supercar'?[0,.052,.072]:[0,.015,-.212]
  for(let i=0;i<n;i++){
   const o=i*20
   for(let j=0;j<3;j++){
    if(wheel>=0){const ws=kind==='supercar'?[scale[0],1.64,Math.sign(scale[2])*1.64]:[1.04,1.536,1.536];pos[j]=hubs[wheel][j]+(part.p[3*i+j]-sourceCenter[j])*ws[j];normal[j]=part.n[3*i+j]/ws[j]}
    else{pos[j]=part.p[3*i+j]*scale[j]+shift[j];normal[j]=part.n[3*i+j]/scale[j]}
    if(Math.abs(pos[j])>=3.99)throw Error('Vertex outside packed range '+kind+': '+pos[j])
    dv.setInt16(o+2*j,Math.round(pos[j]*8192),true)
   }
   const len=Math.hypot(...normal)||1;for(let j=0;j<3;j++)dv.setInt8(o+8+j,Math.round(normal[j]/len*127))
   dv.setInt16(o+6,(wheel+1)*8+tag,true);dv.setUint8(o+11,ao(part,i,material));dv.setUint16(o+12,Math.round(((part.material%8+.5)/8)*65535),true);dv.setUint16(o+14,Math.round((Math.floor(part.material/8)+.5)/8*65535),true)
  }
  output.push(new Uint8Array(buffer));const index=part.indices||Array.from({length:n},(_,i)=>i)
  for(let i=0;i<index.length;i+=3){faces.push(vertex+index[i],vertex+index[i+1],vertex+index[i+2]);if(part.doubleSided)faces.push(vertex+index[i+2],vertex+index[i+1],vertex+index[i])}
  vertex+=n;counts[wheel]=(counts[wheel]||0)+n
 }
 for(const part of model.parts){add(part);if(kind==='buggy'&&/WheelRear/.test(part.name))add(part,true)}
 const vertices=new Uint8Array(vertex*20);let offset=0;for(const p of output){vertices.set(p,offset);offset+=p.length}
 const data={vertices,indices:new Uint32Array(faces)}
 const defs=materials.map((m,i)=>{const p=m.pbrMetallicRoughness||{},name=m.name||'',color=p.baseColorFactor?.slice(0,3).map(v=>Math.pow(v,1/2.2))||[.3,.32,.34];if(/tire/i.test(name))color.splice(0,3,.035,.038,.042);if(kind==='buggy'&&/Paint 1 Carmine/.test(name))color.splice(0,3,.06,.47,.51);return {name,color,rough:p.roughnessFactor??.5,metal:p.metallicFactor??.2,paint:kind==='supercar'?name==='Body_Color':name==='Paint 1 Carmine'}})
 return {...data,materials:defs,sourceTriangles:model.parts.reduce((n,p)=>n+(p.indices?.length||p.p.length/3)/3,0),counts}
}
function pack(kind,data){
 const {vertices,indices}=data,position=new Float32Array(vertices.length/20*3),dv=new DataView(vertices.buffer)
 for(let i=0;i<vertices.length/20;i++)for(let j=0;j<3;j++)position[i*3+j]=dv.getInt16(i*20+j*2,true)/8192
 const levels=kind==='scout'?[]:[['full',vertices,indices]]
 // Weld UV/normal seams only in new distant-rival LODs. Full selected geometry stays untouched.
 const weld=new Map(),remap=new Uint32Array(vertices.length/20),blocks=[],coords=[]
 for(let i=0;i<remap.length;i++){const o=i*20,key=[dv.getInt16(o,true),dv.getInt16(o+2,true),dv.getInt16(o+4,true),dv.getInt16(o+6,true)].join(',');let id=weld.get(key);if(id===undefined){id=blocks.length;weld.set(key,id);blocks.push(vertices.subarray(o,o+20));coords.push(position[i*3],position[i*3+1],position[i*3+2])}remap[i]=id}
 const welded=new Uint8Array(blocks.length*20);for(let i=0;i<blocks.length;i++)welded.set(blocks[i],i*20)
 const wi=Uint32Array.from(indices,i=>remap[i]),wp=new Float32Array(coords)
 // New cars retain full geometry when selected/nearby; distant rivals get a separate LOD.
 for(const [name,count] of [['mid',45000],['far',12000]]){
  const target=Math.min(indices.length,Math.floor(count*3/3)*3)
  const [simplified,error]=simplifier.simplify(wi,wp,3,target,.08,[])
  levels.push([name,welded,simplified]);console.log(kind,name,simplified.length/3,'error',error)
 }
 const stats={sourceTriangles:data.sourceTriangles,materials:data.materials,groups:data.counts,lods:{}}
 for(const [name,source,index0] of levels){const index=new Uint32Array(index0),[map,n]=encoder.reorderMesh(index,true,true),v=new Uint8Array(n*20)
  for(let i=0;i<map.length;i++)if(map[i]!==0xffffffff)v.set(source.subarray(i*20,i*20+20),map[i]*20)
  const a=encoder.encodeVertexBuffer(v,n,20),b=encoder.encodeIndexBuffer(new Uint8Array(index.buffer),index.length,4),header=new Uint32Array([n,index.length,a.length,b.length])
  writeFileSync(`game/assets/${kind}-${name}.bin`,Buffer.concat([new Uint8Array(header.buffer),a,b]));stats.lods[name]={vertices:n,triangles:index.length/3,packedBytes:16+a.length+b.length,decodedBytes:v.length+index.byteLength}
 }
 return stats
}
const info={}
for(const [kind,file] of [['supercar','ferrari.glb'],['buggy','CarConcept.glb']]){info[kind]=pack(kind,await convert(kind,'art/vehicles/'+file));console.log(kind,info[kind].lods.full)}
const b=readFileSync('game/assets/truck.bin'),[nv,ni,a,c]=new Uint32Array(b.buffer,b.byteOffset,4),vertices=new Uint8Array(nv*20),indices=new Uint32Array(ni)
decoder.decodeVertexBuffer(vertices,nv,20,b.subarray(16,16+a));decoder.decodeIndexBuffer(new Uint8Array(indices.buffer),ni,4,b.subarray(16+a,16+a+c))
const dv=new DataView(vertices.buffer)
for(let i=0;i<0;i++){const o=i*20,part=Math.floor(dv.getInt16(o+6,true)/8),y=dv.getInt16(o+2,true)/8192
 if(!(part>0&&part<5)){
  // Expedition-derived Scout: keep every authored detail/UV/AO; subtly lower the upper cabin.
  if(y>1.6)dv.setInt16(o+2,Math.round((1.6+(y-1.6)*.88)*8192),true)
 }
}
info.scout=pack('scout',{vertices,indices,materials:null,sourceTriangles:ni/3,counts:{originalRig:true}});info.scout.lods.full={vertices:nv,triangles:ni/3,packedBytes:b.length,decodedBytes:vertices.length+indices.byteLength,sharedOriginal:true}
writeFileSync('source/web/detailed-materials.js','// Generated by tools/pack-detailed.mjs\nexport const DETAILED_MODELS='+JSON.stringify(info)+'\n')
writeFileSync('art/vehicles/model-stats.json',JSON.stringify(info,null,2)+'\n')
console.log('Detailed cars packed.')
