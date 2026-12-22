import {weather} from './storm.js'
import * as T from 'three'
import {RenderGraph} from '../../Engine/Render/web/graph.mjs'
import {dimensions} from '../../Engine/Render/web/quality.mjs'
import {streamedMap,textureLoader} from '../../Engine/Render/web/textures.mjs'
import {vs,mist,resolve,filter,grade} from './engine/post.js'
import {makeInteriors} from './interiors.js'
import {makeGlazing} from './glazing.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import sky from '../assets/shanghai_bund-hdri.hdr'
import wall from '../assets/worn_cracked_plaster-Diffuse.jpg'
import wn from '../assets/worn_cracked_plaster-nor_gl.jpg'
import wa from '../assets/worn_cracked_plaster-arm.jpg'
import roof from '../assets/rusty_corrugated_iron-Diffuse.jpg'
import rn from '../assets/rusty_corrugated_iron-nor_gl.jpg'
import ra from '../assets/rusty_corrugated_iron-arm.jpg'
import wear from '../assets/patina.png'
import outside from '../ConceptBoard/images/17.png'
import inside from '../ConceptBoard/images/18.png'
const V=T.Vector3,M=T.Matrix4,U=value=>({value})
export async function sceneUniforms(lib,renderer,runtime,compressed={}){
 const loader=new T.TextureLoader()
 const sources=[wall,wn,wa,roof,rn,ra,outside,inside,wear]
 const codec=textureLoader(renderer,compressed),signal=new AbortController().signal
 const maps=await Promise.all(sources.map(async (url,i)=>{
  const t=await codec.load({ktx2:i<6&&i!==0?compressed.urls?.[i]:null,fallback:()=>loader.loadAsync(url)},signal)
  if(i===0||i===3||i>=6)t.colorSpace=T.SRGBColorSpace
  if(i<6||i===8)t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=Math.min(i>=6?8:4,renderer.capabilities.getMaxAnisotropy());return U(t)
 }))
 const [plaster,wallNormal,wallARM,iron,tinNormal,tinARM,elevation,interior,patina]=maps
 const rooms=U(makeInteriors(interior.value.image,plaster.value.image))
 const streams=maps.map(({value:t},i)=>i===7||t.isCompressedTexture?null:streamedMap(t,sources[i]))
 let limit=0
 runtime.textureLimit=async max=>{
  if(max===limit)return
  limit=max
  await Promise.all(streams.map(async (stream,i)=>{
   if(!stream)return
   const texture=maps[i].value,cap=i===6?Math.max(1024,max):max
   if(!stream.bytes&&Math.max(texture.image.width,texture.image.height)<=cap)return
   await stream.resize(cap)
  }))
 }
 await runtime.textureLimit(runtime.profile.texture)
 const glazing=U(makeGlazing(elevation.value.anisotropy))
 const hdr=new HDRLoader().parse(sky.buffer.slice(sky.byteOffset,sky.byteOffset+sky.byteLength))
 const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type)
 env.flipY=env.generateMipmaps=env.needsUpdate=true;env.minFilter=T.LinearMipMapLinearFilter;env.magFilter=T.LinearFilter;env.wrapS=T.RepeatWrapping
 const density=new T.Data3DTexture(new Uint8Array(lib.memory.buffer,lib.mist(),64**3).slice(),64,64,64)
 density.format=T.RedFormat;density.magFilter=density.minFilter=T.LinearFilter;density.wrapS=density.wrapT=density.wrapR=T.RepeatWrapping;density.needsUpdate=true
 return {sunGlow:U(0),daylight:U(new T.Vector2()),sunDir:U(new V(-.39,1,-.26).normalize()),claws:U(new T.Vector2()),talon:U(new T.Vector4()),eyeMode:U(false),storm:U(matchMedia('(prefers-reduced-motion: reduce)').matches?0:1),strike:U(0),horizon:U(0),heatMin:U(new V()),shadowPixel:U(new T.Vector2()),maxLights:U(4),areaEmitters:U(true),softPenumbra:U(true),patina,plaster,wallNormal,wallARM,iron,tinNormal,tinARM,elevation,glazing,rooms,env:U(env),cloud:U(density),time:U(0),quarter:U(0),
 gridMin:U(new V()),radiance:U(null),marketLight:U(null),lightIndex:U(null),lightList:U(null),shift:U(new V()),lamps:U(Array.from({length:12},()=>new T.Vector4(0,0,0,0))),nearVP:U(new M()),farVP:U(new M()),nearShade:U(null),farShade:U(null)}
}
export function pipeline(renderer,camera,scene,u,world,runtime,rain){
 const {backend,caps,fx,info}=runtime
 let p=runtime.profile,graph=null,frame=0,size=[1,1],key='',force=true,history=false
 const quad=new T.Mesh(new T.PlaneGeometry(2,2)),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 quad.frustumCulled=false
 const shader=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader,uniforms,depthTest:false,depthWrite:false})
 const px=U(new T.Vector2()),fogSize=U(new T.Vector2()),previous=U(new M())
 const common={...u,frame:U(null),zBuffer:U(null),eye:U(camera.position),invView:U(camera.matrixWorld),
  invProj:U(camera.projectionMatrixInverse),projection:U(camera.projectionMatrix),px,steps:U(1),farLimit:U(115)}
 const fog=shader(mist,common)
 const light=shader(resolve,{...common,fogSize,airBuffer:U(null),contact:U(true),indirect:U(false),
  focus:U(true),taps:U(10),lampCount:U(12),mirrorSteps:U(15)})
 const blur=shader(filter,{tex:U(null),off:U(new T.Vector2()),cutoff:U(0)})
 const finish=shader(grade,{src:U(null),bloom1:U(null),bloom2:U(null),bloom3:U(null),bloomLevels:U(0),
  time:u.time,daylight:u.daylight,rush:U(0),flash:U(0),shutter:U(false),zBuffer:common.zBuffer,previous,px})
 const sun=u.sunDir.value,center=new V(),eyeShift=new V(),lastVP=new M(),vp=new M()
 const cascades=[['near',22],['far',67]].map(([name,w])=>{
  const c=new T.OrthographicCamera(-w,w,w,-w,.1,210)
  c.layers.set(3)
  return {name,c,w,anchor:new V(Infinity,Infinity,Infinity),matrix:u[name+'VP'].value}
 })
 const snap=new V(),basis=new T.Quaternion(),inverse=new T.Quaternion()
 function shadow(i,target){
  const {c,w,name,anchor,matrix}=cascades[i]
  u[name+'Shade'].value=target.depthTexture
  if(!force&&anchor.distanceToSquared(camera.position)<(i?144:16)&&frame%(i?p.farRate:p.nearRate)!==0)return
  // Stabilise in light space to keep grilles from crawling on slow turns.
  const unit=2*w/target.width
  c.position.copy(sun);c.lookAt(0,0,0)
  basis.copy(c.quaternion);inverse.copy(basis).invert()
  snap.copy(camera.position).add(u.shift.value).applyQuaternion(inverse)
  snap.x=Math.round(snap.x/unit)*unit;snap.y=Math.round(snap.y/unit)*unit
  center.copy(snap).applyQuaternion(basis).sub(u.shift.value)
  c.position.copy(center).addScaledVector(sun,102);c.updateMatrixWorld()
  matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  world.visibility(c,target.height,true)
  scene.overrideMaterial=world.depth
  try{renderer.setRenderTarget(target);renderer.render(scene,c)}finally{scene.overrideMaterial=null}
  anchor.copy(camera.position)
 }
 function pass(material,out){quad.material=material;renderer.setRenderTarget(out);renderer.render(quad,eye)}
 function target({w,h,z=false,shade=false,samples=0}){
  const rt=new T.WebGLRenderTarget(w,h,{format:shade?T.RedFormat:T.RGBAFormat,
   type:caps.hdr&&!shade?T.HalfFloatType:T.UnsignedByteType,depthBuffer:z,
   depthTexture:z?new T.DepthTexture(w,h,T.UnsignedIntType):null,
   samples,generateMipmaps:false})
  rt.texture.name=shade?'CSM':z?'radiance':'screen'
  return rt
 }
 function rebuild(w,h){
  graph?.dispose();force=true;history=false
  const graphNext=new RenderGraph(target)
  const fw=Math.ceil(w*p.volumeScale),fh=Math.ceil(h*p.volumeScale)
  const stage=(id,inputs,descriptor,cb)=>graphNext.pass(id,inputs,descriptor,cb)
  stage('near',[],{w:p.shadow,h:p.shadow,z:true,shade:true},t=>shadow(0,t))
  stage('far',[],{w:p.farShadow,h:p.farShadow,z:true,shade:true},t=>shadow(1,t))
  stage('surface',['near','far'],{w,h,z:true,samples:p.samples},t=>{
   world.visibility(camera,h,false)
   renderer.setRenderTarget(t);renderer.render(scene,camera)
   common.frame.value=t.texture;common.zBuffer.value=t.depthTexture
  })
  stage('atmosphere',['surface','far'],{w:fw,h:fh},t=>pass(fog,t))
  stage('lighting',['surface','atmosphere'],{w,h},(t,[,a])=>{
   light.uniforms.airBuffer.value=a.texture
   pass(light,t)
  })
  const inputs=['lighting','surface']
  for(let i=0;i<p.bloomLevels;i++){
   const stride=[3,10,25][i],desc={w:Math.ceil(w/stride),h:Math.ceil(h/stride)}
   const prev=i?'bloom'+i:'lighting'
   for(const y of [0,1]){
    const name=(y?'bloom':'horizontal')+(i+1)
    stage(name,[y?'horizontal'+(i+1):prev],desc,(t,[src])=>{
     blur.uniforms.tex.value=src.texture
     blur.uniforms.off.value.set(y?0:(i?1.23:.848)/t.width,y?(i?1.16:.913)/t.height:0)
     blur.uniforms.cutoff.value=!i&&!y?1:0
     pass(blur,t)
    })
   }
   inputs.push('bloom'+(i+1))
  }
  stage('film',inputs,null,(_,[lit,,...layers])=>{
   finish.uniforms.src.value=lit.texture
   for(let k=1;k<=3;k++)finish.uniforms['bloom'+k].value=layers[k-1]?.texture||lit.texture
   pass(finish,null)
  })
  graph=graphNext.compile('film')
  info.passes=graph.steps.map(s=>s.name)
  info.targetMiB=+(graph.pool.reduce((sum,entry)=>{
   const a=entry.resource
   return sum+a.width*a.height*((a.texture.format===T.RedFormat?1:caps.hdr?8:4)+(a.depthBuffer?4:0))*(1+a.samples)
  },0)/1048576).toFixed(1)
  px.value.set(1/w,1/h);fogSize.value.set(fw,fh)
  u.shadowPixel.value.set(1/p.shadow,1/p.farShadow)
  u.softPenumbra.value=p.soft;u.areaEmitters.value=p.area;u.maxLights.value=p.lightCount
  common.steps.value=p.fogSteps;common.farLimit.value=Math.min(115,p.horizon-17)
  light.uniforms.taps.value=p.ambientTaps;light.uniforms.lampCount.value=p.post>0?p.mobile?5:12:0
  light.uniforms.contact.value=p.contact;light.uniforms.indirect.value=p.indirect
  finish.uniforms.bloomLevels.value=p.bloomLevels
 }
 function resize(immediate=false){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),ratio=devicePixelRatio||1
  const next=w+'x'+h+'@'+ratio
  if(!immediate&&key===next)return
  key=next
  const {width,height}=dimensions(p,w,h,ratio,caps.maxSide)
  size=[width,height]
  renderer.setSize(width,height,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  rebuild(width,height)
 }
 function configure(profile){
  p=profile;rain(p.rain);world.configure(p)
  runtime.textureLimit(p.texture).catch(e=>{info.textureError=String(e)})
  resize(true)
 }
 renderer.setClearColor(0x000000,0);renderer.info.autoReset=false
 runtime.change=configure;configure(p)
 const oldPos=new V(),lastSun=new V()
 function draw(time,rush,flash){
  if(backend.lost)return
  resize()
  renderer.info.reset();u.time.value=time
  world.updateLamps()
  weather(time,u,camera.position.y+u.shift.value.y)
  camera.updateMatrixWorld()
  const jump=!eyeShift.equals(u.shift.value)||oldPos.distanceToSquared(camera.position)>25
  // Even the far cascade must follow a moving key on reduced quality tiers.
  force=force||jump||!lastSun.equals(sun)
  lastSun.copy(sun)
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  previous.value.copy(lastVP).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  finish.uniforms.rush.value=rush;finish.uniforms.flash.value=flash
  finish.uniforms.shutter.value=fx.motion&&history&&!jump&&p.post>0
  light.uniforms.focus.value=fx.focus&&p.post>0&&!u.eyeMode.value&&u.talon.value.w<.35
  // On hot devices, sub-sample the SSR march before removing the pass.
  light.uniforms.mirrorSteps.value=p.stage>=2?Math.ceil(p.mirrorSteps*.5):p.mirrorSteps
  if(!runtime.external)backend.timer.begin()
  try{graph.render(frame)}finally{if(!runtime.external)backend.timer.end()}
  oldPos.copy(camera.position);eyeShift.copy(u.shift.value);lastVP.copy(vp)
  history=true;force=false;frame++
 }
 return {draw,info,cut(){history=false;force=true},get size(){return size},get quality(){return p.index?1:0},
  setQuality(q){runtime.q.set(q?'HIGH':'PERF')},
  release(){
   // Old Three.js disposal callbacks reference the dead GL context.
   // Release their VAOs, uniforms and targets before restoration.
   graph?.dispose();graph=null
   world.release()
   const materials=new Set([world.depth,fog,light,blur,finish])
   const geometry=new Set([quad.geometry])
   scene.traverse(o=>{if(o.material)materials.add(o.material);if(o.geometry)geometry.add(o.geometry)})
   for(const m of materials)m.dispose()
   for(const g of geometry)g.dispose()
   for(const slot of Object.values(u))if(slot.value?.isTexture)slot.value.dispose()
  },
  restore(){world.restore();renderer.info.autoReset=false;renderer.setClearColor(0x000000,0);resize(true);runtime.reset()}}
}

