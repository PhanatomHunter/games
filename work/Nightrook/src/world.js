import {ChunkManager} from '../../Engine/Render/web/stream.mjs'
import {bakeVolume} from '../../Engine/Render/web/volume.mjs'
import {districtJobs} from './engine/jobs.js'
import {prepareDetail,sectorBounds,visibleSectors} from './engine/visibility.js'
import * as T from 'three'
import {windowLights,switchOffset,switchCount} from './window-lights.js'
import {probes} from './radiance.js'
import { vertex, fragment } from './surfaces.js'
import cooler from '../build/cooler.bin'
import supper from '../build/supper.bin'
import cupboard from '../build/cupboard.bin'
import yard from '../build/yard.bin'
import produce from '../build/produce.bin'
import sill from '../build/sill.bin'
import feed from '../build/feed.bin'
import rack from '../build/rack.bin'
import ac from '../build/ac.bin'
import antenna from '../build/aerial.bin'
import reservoir from '../build/tank.bin'
import {buildDistrict,roll} from './engine/district.js'
export {roll}
const V=T.Vector3
function geometry(base,values,radius=43){
 const g=new T.InstancedBufferGeometry()
 g.index=base.index
 for(const [k,v] of Object.entries(base.attributes))g.setAttribute(k,v)
 const buffer=new T.InstancedInterleavedBuffer(values,12)
 for(const [i,name] of ['aCenter','aSize','aStyle'].entries())g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4))
 g.instanceCount=values.length/12;g.boundingSphere=new T.Sphere(new V(0,13,0),radius)
 return g
}
function machineMesh(ac){
 const buffer=new T.InterleavedBuffer(new Float32Array(ac.buffer,ac.byteOffset,ac.byteLength/4),9)
 const g=new T.BufferGeometry()
 for(const [i,key] of ['position','normal','acColor'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,3,i*3))
 g.setAttribute('uv',new T.BufferAttribute(new Float32Array(buffer.count*2),2))
 return g
}
export function makeWorld(scene,lib,uniforms,seed,runtime,code){
 let profile=runtime.profile
 const {backend}=runtime
 const stats={active:0,visible:0,blocked:0,bytes:0,evictions:0,culledParts:0,webgpuBakes:0,cpuBakes:0}
 const jobs=districtJobs(lib,code,profile.jobs,new URLSearchParams(location.search).get('worker')!=='off')
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms})
 const mechanical=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,defines:{MACHINE:1}})
 const depth=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',colorWrite:false})
 // Thin plumes rise from selected vents. The billboard only bounds a
 // volume of noise, so its curl and illumination remain in world space.
 const plumeShape=new T.PlaneGeometry(),sheet=new T.BoxGeometry(1,1,1,31,1,1)
 const steam=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`
 attribute vec4 aCenter,aStyle;
 varying vec3 vWorld;varying vec2 vUv;varying float power;
 void main(){
   float t=aStyle.w;
   float phi=aCenter.w*1.57079633;
   vec3 vent=(modelMatrix*vec4(aCenter.xyz,1.)).xyz+vec3(sin(phi),.0,cos(phi))*.49;
   float size=1.47+1.53*fract(t*47.);
   float d=length(vent-cameraPosition);
   vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
   vWorld=vent+right*(position.x*size*.92)+vec3(.19,1.,.014)*size*uv.y;
   power=(1.-smoothstep(23.,38.,d))*smoothstep(.4,2.,d);
   vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
 }`,fragmentShader:`${probes}
 varying vec3 vWorld;varying vec2 vUv;varying float power;
 uniform float time;uniform vec3 shift;uniform sampler3D cloud;
 void main(){
   vec3 p=(vWorld+shift)*.0625+time*vec3(-.012,-.037,.006);
   float f=texture(cloud,p).r;
   float billow=texture(cloud,p*2.5+f*.052).r;
   float x=abs(vUv.x-.5+vUv.y*(f-.5)*.41);
   float mask=(1.-smoothstep(.026,.141+vUv.y*.425,x))*smoothstep(.0,.139,vUv.y)*(1.-smoothstep(.22,1.,vUv.y));
   vec4 l=lightAt(vWorld);
   gl_FragColor=vec4(vec3(.074,.153,.201)+practical(l.rg)*.94,mask*power*.37*smoothstep(.16,.825,.55*f+.45*billow));
 }`})
 const cloth=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,side:T.DoubleSide})
 const assets=new Map([[22,machineMesh(cooler)],[21,machineMesh(supper)],[14,machineMesh(sill)],[15,machineMesh(feed)],[16,machineMesh(rack)],[17,machineMesh(produce)],[18,machineMesh(yard)],[19,machineMesh(cupboard)],[7,new T.PlaneGeometry(1,1,14,10)]])
 depth.uniforms={time:uniforms.time}
 const blocks=new Map(),base=new T.BoxGeometry(),unit=machineMesh(ac),dish=machineMesh(antenna),tank=machineMesh(reservoir),bulb=new T.SphereGeometry(.5,10,7),marker=new T.SphereGeometry(.5,6,4)
 const buffer=(ptr,count)=>new Float32Array(lib.memory.buffer,ptr,count)
 const collision=buffer(lib.bounds_pointer(),2048*6)
 let last=new V(1e5,1e5,1e5),offset=new V(),lights=[],counter=0,nearby=[],revision=0,checked=-1,qualityDirty=true
 const bases=new Map([...assets,[0,base],[4,sheet],[5,bulb],[9,unit],[12,dish],[13,tank],[20,plumeShape]])
 function district(job,part){
  const {x,y,z,id:key,lod}=job
  const {buckets,stalls,bounds,lights,shapes,decks,roofs}=part
  const group=new T.Group(),detail=[]
  const b={key,group,lod,stalls,x,y,z,bounds,lights,shapes,decks,roofs,height:Math.min(26,(lib.skyline(x,z,seed)-8*y)*3.25),detail,box:sectorBounds(buckets),occluder:new T.Box3()}
  // A bridge can extend into the safety envelope even when its owner
  // drops to LOD 1. Use the union of physical boxes, independent of draw LOD.
  if(bounds){
   b.solids=new T.Box3()
   const p=new V()
   for(let i=0;i<bounds.length;i+=3)b.solids.expandByPoint(p.fromArray(bounds,i))
  }
  let bytes=roofs.byteLength,shown=false
  for(const [k,a] of buckets){
   bytes+=a.byteLength
   const surface=k===0||k===4
   const shader=surface||k===5?mat:k===20?steam:k===7?cloth:mechanical
   const geo=geometry(k===5&&lod?marker:bases.get(k),a,surface?42:30),mesh=new T.Mesh(geo,shader)
   // Draw-level bounds exclude long electrical cables from unrelated props.
   const bounds=sectorBounds([[k,a]])
   bounds.getBoundingSphere(geo.boundingSphere)
   mesh.layers.enable(k===20?2:1)
   if(surface||k===13||k===22||k===21||k===17||k===18)mesh.layers.enable(3)
   mesh.matrixAutoUpdate=false
   if(!surface&&lod===0) {
    geo.attributes.aCenter.data.setUsage(T.DynamicDrawUsage)
    prepareDetail(mesh,k,a);detail.push(mesh)
   }
   group.add(mesh)
  }
  function show(on){
   if(shown===on)return
   shown=on;revision++
   if(on){
    group.position.set(x*34+17,y*26,z*34+17).sub(offset)
    group.visible=true
    scene.add(group);blocks.set(key,b)
   }else{
    scene.remove(group);if(blocks.get(key)===b)blocks.delete(key)
   }
  }
  function release(){for(const m of group.children)m.geometry.dispose()}
  return {bytes,show,release,dispose(){show(false);release()}}
 }
 const cache=new ChunkManager(async(req,signal)=>{
  const data=await jobs.request(req,signal)
  if(signal.aborted)throw signal.reason
  return district(req,data)
 },{budget:profile.budget,concurrency:profile.jobs,onError:e=>{stats.error=String(e);qualityDirty=true}})
 function populate(pos,org,sync=false){
  const X=pos.x+org.x,Y=pos.y+org.y,Z=pos.z+org.z,ox=Math.floor(X/34),oy=Math.floor(Y/26),oz=Math.floor(Z/34)
  const requests=[]
  for(let y=oy-5;y<=oy+5;y++)for(let z=oz-4;z<=oz+4;z++)for(let x=ox-4;x<=ox+4;x++){
   const distance=Math.hypot(34*x+17-X,26*y+13-Y,34*z+17-Z)
   if(distance>profile.horizon)continue
   const top=lib.skyline(x,z,seed)
   if(y*8>=top)continue
   const nearRoof=Y>25&&y*8+8>=top&&Math.hypot(34*x+17-X,34*z+17-Z)<45
   const id=[x,y,z].join(','),item=cache.items.get(id)
   const lod=distance<profile.detail+(item?.lod===0?4:0)?0:nearRoof||distance<profile.middle+(item?.lod<2?5:0)?1:2
   const req={id,x,y,z,seed,distance,lod,city:true,estimate:item?.lod===lod?item.resource.bytes:[413000,158000,25500][lod]}
   // Never depend on a queued job for physics or a deliberate QA teleport.
   if((sync||distance<35)&&item?.lod!==lod){
    cache.active.get(id)?.abort.abort()
    cache.install(req,district(req,buildDistrict(lib,req)))
   }
   requests.push(req)
  }
  cache.update(requests)
  last.copy(pos);qualityDirty=false
 }
 async function prepare(pos,org){
  populate(pos,org)
  while(cache.busy||cache.queue.length)await new Promise(r=>setTimeout(r,8))
  if(stats.error)throw Error(stats.error)
 }
 // The probe grid covers more than the near shadow cascade. Rebuild
 // on quantized camera moves. The interior stays locked to integer metres.
 const grid=new T.Data3DTexture(new Uint8Array(lib.memory.buffer,lib.resolve_probes(),88*76*88*4),88,76,88)
 grid.format=T.RGBAFormat
 grid.magFilter=grid.minFilter=T.LinearFilter
 uniforms.radiance.value=grid
 const indices=new T.Data3DTexture(new Uint16Array(lib.memory.buffer,lib.light_index(),44*38*44*4),44,38,44)
 indices.type=T.UnsignedShortType;indices.format=T.RGBAIntegerFormat;indices.internalFormat='RGBA16UI'
 indices.minFilter=indices.magFilter=T.NearestFilter
 const packed=new Float32Array(switchOffset+switchCount)
 const direct=new T.DataTexture(packed,256,packed.length/(256*4),T.RGBAFormat,T.FloatType)
 direct.minFilter=direct.magFilter=T.NearestFilter
 const windows=windowLights(direct)
 function updateLamps(){
  // The nearest lamps also feed the crow shader and the post-process halos.
  const cutoff=lights[12]?.score??250
  uniforms.lamps.value.forEach((l,i)=>{
   const p=lights[i]
   if(p)l.set(p.u,p.v,p.w,p.k*windows.values[p.slot]*T.MathUtils.smoothstep(cutoff-p.score,0,Math.max(1,cutoff*.38)))
   else l.set(0,0,0,0)
  })
 }
 uniforms.lightIndex.value=indices;uniforms.lightList.value=direct
 const probeStart=uniforms.gridMin.value,anchor=new V(1e6,1e6,1e6)
 // A second, coarser volume holds the spill of actual lamp rows into
 // the mist. Each active market extends over its own stack of houses.
 const vapor=new Uint8Array(56**3),heat=new T.Data3DTexture(vapor,56,56,56)
 heat.format=T.RedFormat;heat.magFilter=heat.minFilter=T.LinearFilter
 uniforms.marketLight.value=heat
 function plume(x,y,z){
  const x0=Math.max(Math.ceil(x-4),0),x1=Math.min(Math.floor(x+4),55)
  const y0=Math.max(Math.ceil(y-3),0),y1=Math.min(Math.floor(y+3),55)
  const z0=Math.max(Math.ceil(z-4),0),z1=Math.min(Math.floor(z+4),55)
  for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++){
   const d=(k-z)**2+1.62*(j-y)**2
   for(let i=x0;i<=x1;i++){
    const r=d+(i-x)**2
    if(r>16)continue
    const index=i+56*(j+56*k)
    vapor[index]=Math.min(255,vapor[index]+46*(1-r/16)/(2+r*.47))
   }
  }
 }
 // WebGPU bakes the broad market-light volume asynchronously. The
 // old field keeps its own anchor until a complete new field is ready.
 let version=0,activeBake=false,pending=null
 const heatAnchor=new V()
 function publish(task,values){
  if(task.id!==version)return
  if(values){for(let i=0;i<vapor.length;i++)vapor[i]=values[4*i];stats.webgpuBakes++}
  else{
   vapor.fill(0)
   const a=task.p
   for(let i=0;i<a.length;i+=8)plume(a[i],a[i+1],a[i+2])
   stats.cpuBakes++
  }
  heatAnchor.copy(task.min)
  uniforms.heatMin.value.copy(heatAnchor).sub(offset)
  heat.needsUpdate=true
 }
 async function bake(task){
  if(!backend.device||!task.p.length||backend.lost){publish(task,null);return}
  if(activeBake){pending=task;return}
  activeBake=true
  try{
   const values=await backend.execute({webgpu:d=>bakeVolume(d,task.p,56,56,56,'haze'),webgl2:()=>null})
   if(!values&&backend.device&&backend.gpuError)backend.device.destroy()
   publish(task,values)
  }finally{
   activeBake=false
   if(pending){const next=pending;pending=null;bake(next)}
  }
 }
 backend.onDeviceLost=()=>{anchor.set(1e6,1e6,1e6);runtime.refresh?.()}
 function illuminate(pos,org,reset){
  const x=12*Math.round((org.x+pos.x)/12)-44,y=8*Math.round((org.y+pos.y)/8)-38,z=12*Math.round((org.z+pos.z)/12)-44
  probeStart.set(x,y,z).sub(org);uniforms.heatMin.value.copy(heatAnchor).sub(org)
  if(!reset&&x===anchor.x&&y===anchor.y&&z===anchor.z)return
  anchor.set(x,y,z)
  const points=[]
  for(const b of blocks.values()){
   const q=b.stalls
   for(let i=0;i<q.length;i+=3){
    const u=(b.x*34+17+q[i]-x+68)*.25-.5,v=(b.y*26+q[i+1]-y+74)*.25-.5,w=(b.z*34+17+q[i+2]-z+68)*.25-.5
    if(u>=-4&&u<60&&v>=-4&&v<60&&w>=-4&&w<60)points.push(u,v,w,4,46,0,0,0)
   }
  }
  const task={id:++version,p:new Float32Array(points),min:new V(x-68,y-74,z-68)}
  if(reset&&backend.device)publish(task,null)
  bake(task)
  lib.clear_probes()
  for(const b of blocks.values())if(b.lights){
   const dx=34*b.x+17-x,dy=26*b.y-y,dz=34*b.z+17-z
   if(dx< -23||dy< -32||dz< -23||dx>111||dy>82||dz>111)continue
   buffer(lib.lights(),b.lights.length).set(b.lights)
   buffer(lib.emitter_shapes(),b.shapes.length).set(b.shapes)
   buffer(lib.solids(),b.bounds.length).set(b.bounds)
   lib.light_block(dx,dy,dz,b.bounds.length/6,b.lights.length/4)
  }
  const n=(lib.active_lights()+1)*4
  packed.set(buffer(lib.lamp_records(),n));packed.set(buffer(lib.emitter_records(),n),8192*4)
  lib.resolve_probes();grid.needsUpdate=indices.needsUpdate=direct.needsUpdate=true
 }
 function stream(pos,org,initial=false,support=null){
  let moved=!org.equals(offset)
  if(moved){
   for(const b of blocks.values())b.group.position.add(offset).sub(org)
   offset.copy(org)
  }
  const dirty=qualityDirty
  if(initial||dirty||moved||last.distanceToSquared(pos)>6.25)populate(pos,org,initial)
  const changed=initial||moved||checked!==revision
  checked=revision
  if(changed||++counter%6===0){
   nearby=[];lights=[]
   for(const b of blocks.values())if(b.bounds){
    nearby.push(b)
    if(b.lod)continue
    const {x,y,z}=b.group.position
    for(let i=0;i<b.lights.length;i+=4){
     let u=x+b.lights[i],v=y+b.lights[i+1],w=z+b.lights[i+2],k=b.lights[i+3]
     let score=((u-pos.x)**2+(v-pos.y)**2+(w-pos.z)**2)/Math.abs(k)
     if(score<250)lights.push({score,u,v,w,k,slot:Math.round(b.shapes[i]/4)})
    }
   }
   lights.sort((a,b)=>a.score-b.score)
  }
  illuminate(pos,org,initial||dirty)
  Object.assign(stats,jobs.stats,{active:blocks.size,bytes:cache.bytes,evictions:cache.evicted,resident:cache.items.size})
  let count=0
  // Broad phase, then a continuous sweep in Rust. Only nearby solids can
  // intersect the next motion or the camera arm, even on a slow frame.
  for(const b of nearby){
   const {x,y,z}=b.group.position,a=b.bounds,u=pos.x-x,v=pos.y-y,w=pos.z-z
   const {min,max}=b.solids
   if(min.x>u+8||max.x<u-8||min.y>v+8||max.y<v-8||min.z>w+8||max.z<w-8)continue
   for(let i=0;i<a.length;i+=6){
    if(a[i]>u+8||a[i+3]<u-8||a[i+1]>v+8||a[i+4]<v-8||a[i+2]>w+8||a[i+5]<w-8)continue
    const k=count*6
    collision[k]=x+a[i]-.39;collision[k+1]=y+a[i+1]-.24;collision[k+2]=z+a[i+2]-.39
    collision[k+3]=x+a[i+3]+.39;collision[k+4]=y+a[i+4]+.24;collision[k+5]=z+a[i+5]+.39
    // Replace only the occupied roof envelope with its local height.
    // The covering can be lower than the uphill end by more than a foot.
    if(support&&support.matches(b,a,i)){
     const top=support.height(pos.x+org.x,pos.z+org.z)
     if(Number.isFinite(top))collision[k+4]=top-org.y+.238
    }
    if(++count==2048)return count
   }
  }
  return count
 }
 return {depth,stream,blocks,stats,prepare,windows,updateLamps,get backlog(){return cache.queue.length+cache.busy},
  visibility(camera,height,shadow){visibleSectors(blocks,camera,profile,height,stats,shadow)},
  configure(p){profile=p;cache.budget=p.budget;cache.concurrency=p.jobs;qualityDirty=true},
  release(){for(const item of cache.items.values())item.resource.release()},
  restore(){anchor.set(1e6,1e6,1e6);qualityDirty=true;grid.needsUpdate=indices.needsUpdate=direct.needsUpdate=heat.needsUpdate=true},
  dispose(){cache.dispose();jobs.dispose();version++;pending=null}
 }
}
