import {World} from './world.js'
import {Flora} from './flora.js'
import {Birds} from './birds.js'
import {Trails} from './trails.js'
import atmosphere from '../shaders/atmos.glsl'
import {mat4,vec3,quat} from 'gl-matrix'
import {program,mesh,texture,target} from './gl.js'
import {bitmap,bytes,truckMesh} from './assets.js'
import common from '../shaders/common.frag'
import truckVS from '../shaders/truck.vert'
import cabinFS from '../shaders/cabin.frag'
import truckFS from '../shaders/truck.frag'
import worldVS from '../shaders/world.vert'
import worldFS from '../shaders/world.frag'
import full from '../shaders/full.vert'
import skyFS from '../shaders/sky.frag'
import cloudVS from '../shaders/cloud.vert'
import cloudFS from '../shaders/cloud.frag'
import depthFS from '../shaders/depth.frag'
import inkFS from '../shaders/ink.frag'
import finishFS from '../shaders/finish.frag'
import lampVS from '../shaders/lamp.vert'
import lampFS from '../shaders/lamp.frag'

const I=mat4.create(),Y=[0,1,0],Z=[0,0,1],com=[0,1,-.12]
const centres=[[1.06,.59,1.38],[-1.06,.59,1.38],[1.06,.59,-1.62],[-1.06,.59,-1.62]]
const sun=vec3.normalize([],[-.73,.831,.392])
const near=.115,far=2450
const addCommon=src=>src.replace('#include <common>',common).replace('#include <atmos>',atmosphere)
const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0))
function inFrustum(m,c){
  const [x,y,z,r]=c
  const w=m[3]*x+m[7]*y+m[11]*z+m[15]
  if(w < -r || w > 2180+r)return false
  const u=Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])
  const v=Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])
  return u<w+r*Math.hypot(m[0],m[4],m[8],1)&&v<w+r*Math.hypot(m[1],m[5],m[9],1)
}
export class Renderer {
  constructor(canvas,core,quality=2){
    this.canvas=canvas
    this.core=core
    this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',depth:false,stencil:false})
    if(!this.gl)throw Error('A WebGL 2 browser with hardware acceleration is required.')
    this.maxSide=this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)
    this.vp=mat4.create()
    this.inv=mat4.create()
    this.sunVP=mat4.create()
    this.wideVP=mat4.create()
    this.rangeVP=mat4.create()
    this.detailVP=mat4.create()
    this.body=mat4.create()
    this.forward=vec3.create()
    this.wheel=new Float32Array(64)
    this.centres=new Float32Array(12)
    this.lift=new Float32Array(4)
    this.appearance=0
    this.quality=quality
    this.ink=1
    this.world=[]
    this.frame=0
    this.resolution=1
    this.drawCalls=0
  }
  async load(status,site){
    const {gl,core}=this
    const {e}=core
    status(.18)
    this.programs={
      terrain:program(gl,worldVS,addCommon(worldFS),'terrain'),
      truck:program(gl,truckVS,addCommon(truckFS),'vehicle'),
      cabin:program(gl,worldVS,cabinFS,'interior'),
      sky:program(gl,full,addCommon(skyFS),'sky'),
      cloud:program(gl,cloudVS,addCommon(cloudFS),'clouds'),
      lamp:program(gl,lampVS,lampFS,'lamps'),
      groundShadow:program(gl,worldVS,depthFS,'land shadow'),
      shadow:program(gl,truckVS,depthFS,'truck shadow'),
      ink:program(gl,full,inkFS,'contour'),
      finish:program(gl,full,finishFS,'FXAA')
    }
    const files=['UNITE','UNITE-rm','RALLY-38','RALLY-38-rm']
    const compact=this.maxSide<4096||(matchMedia('(pointer:coarse)').matches&&this.quality===0)
    const textures=Promise.all(files.map(k=>bytes('assets/'+k+'.webp')))
    const vehicle=truckMesh()
    const make=ic=>{
      if(e.meshError())throw Error('C++ world geometry capacity exceeded')
      const n=e.vertexCount()
      const data=new Uint8Array(e.memory.buffer,e.vertexData(),n*32)
      const idx=new Uint32Array(e.memory.buffer,e.indexData(),ic)
      const shape=mesh(gl,data,n<=65535?new Uint16Array(idx):idx,[32,
        [3,gl.FLOAT,0,0],[3,gl.BYTE,1,12],[1,gl.UNSIGNED_BYTE,0,15],[4,gl.UNSIGNED_BYTE,1,16],[2,gl.FLOAT,0,20],[1,gl.FLOAT,0,28]])
      const b=new Float32Array(e.memory.buffer,e.meshBounds(),6)
      shape.bounds=[(b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2,.5*Math.hypot(b[3]-b[0],b[4]-b[1],b[5]-b[2])]
      return shape
    }
    this.flora=new Flora(gl,e,make)
    this.trails=new Trails(gl,core,make)
    this.wake=new Float32Array(e.memory.buffer,e.plantWake(),12*4)
    this.land=new World(e,ic=>{
      const tile=make(ic)
      if(e.plantCount()>0)tile.plants=new Float32Array(e.memory.buffer,e.plantBuffer(),9*e.plantCount()).slice()
      return tile
    })
    e.showroom(site)
    this.land.update(core.s,this.quality,true)
    this.world=this.land.visible
    status(.54)
    await yieldUI()
    this.heli=make(e.buildHeli())
    this.birds=new Birds(gl,e,make)
    this.stations=new Float32Array(e.memory.buffer,e.checkpointData(),16*4)
    this.staff=make(e.buildStation())
    this.staffMatrix=mat4.create()
    this.clouds=make(e.buildClouds())
    this.cabin=make(e.buildCabin())
    this.rear=target(gl,640,180,2,true)
    this.rearInk=target(gl,640,180,1)
    const {vertices,indices}=await vehicle
    this.truck=mesh(gl,vertices,indices,[20,[4,gl.SHORT,0,0],[3,gl.BYTE,1,8],
      [1,gl.UNSIGNED_BYTE,1,11],[2,gl.UNSIGNED_SHORT,1,12],[4,gl.UNSIGNED_BYTE,1,16]])
    status(.64)
    const encoded=await textures
    this.maps=[]
    for(let i=0;i<encoded.length;i++){
      const image=await bitmap(files[i],compact?(i%2?1024:2048):0,encoded[i])
      encoded[i]=null
      this.maps.push(texture(gl,image,gl.CLAMP_TO_EDGE,compact?4:8))
      status(.68+.25*i/3)
      await yieldUI()
    }
    for(const p of [this.programs.truck,this.programs.terrain]){
      p.use()
      ;['uPaint','uRM','uShadow','uDetailShadow','uWideShadow'].forEach((n,i)=>p.tex(n,i))
      p.tex('uRangeShadow',6)
      p.v('uSun',sun);
    }
    this.programs.sky.use()
    this.programs.sky.v('uSun',sun)
    this.programs.ink.use()
    this.programs.ink.tex('uColor',0)
    this.programs.ink.tex('uGeometry',1)
    this.programs.ink.tex('uDepth',2)
    this.programs.ink.xy('uClip',near,far)
    this.programs.finish.use()
    this.programs.finish.tex('uColor',0)
    this.resize(true)
    status(.97)
  }
  resize(force=false){
    const {gl,canvas,quality}=this
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    const cap=Math.min(this.maxSide,[1200,2056,3024][quality])
    const scale=this.resolution*Math.min(cap/Math.max(w,h),Math.max(devicePixelRatio,[.8,1,1.17][quality]),[1,1.6,2][quality])
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
    if(!force&&canvas.width===width&&canvas.height===height)return
    canvas.width=width;canvas.height=height
    this.gBuffer?.dispose();this.comic?.dispose()
    this.gBuffer=target(gl,width,height,2,true)
    this.comic=target(gl,width,height,1)
    this.aspect=w/h
    if(force||!this.shadow){
      this.shadow?.dispose();this.fine?.dispose();this.wide?.dispose();this.rangeShadow?.dispose()
      const big=Math.min(this.maxSide,[1024,2048,3072][quality]),small=[768,1536,2048][quality]
      this.shadow=target(gl,big,big,0,true,true)
      this.fine=target(gl,small,small,0,true,true)
      this.wide=target(gl,big,big,0,true,true)
      this.rangeShadow=quality?target(gl,small,small,0,true,true):null
      this.rangeCentre=null
      this.wideCentre=null
      this.shadowCentre=null
    }
  }
  setQuality(k){this.quality=k;this.resolution=1;this.resize(true)}
  vehicle(s,garage){
    const {wheel,body,centres:pos,lift}=this
    mat4.fromRotationTranslation(body,s.subarray(3,7),s)
    mat4.translate(body,body,[-com[0],-com[1],-com[2]])
    vec3.transformQuat(this.forward,Z,s.subarray(3,7))
    for(let j=0;j<4;j++){
      const h=centres[j],id=43+14*j
      const m=wheel.subarray(j*16,(j+1)*16)
      const travel=lift[j]=s[id]
      mat4.translate(m,body,[h[0],h[1]+travel,h[2]])
      pos.set(m.subarray(12,15),j*3)
      mat4.rotateY(m,m,j<2&&garage ? .19 : s[id+2])
      mat4.rotateX(m,m,s[id+3])
      mat4.translate(m,m,[-h[0],-h[1],-h[2]])
    }
  }
  setVehicle(p,vp){
    p.use();p.f('uSteer',this.core.s[16]);p.f('uScout',this.modelKind==='scout'?1:0)
    p.m('uVP',vp);p.m('uBody',this.body);p.m('uWheel[0]',this.wheel);p.v4('uLift',this.lift)
  }
  bind(unit,t){
    const gl=this.gl
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,t)
  }
  lightMatrix(out,centre,span,depth){
    const proj=mat4.ortho([], -span,span,-span,span,.1,depth*2)
    const view=mat4.lookAt([],vec3.scaleAndAdd([],centre,sun,depth),centre,Y)
    mat4.multiply(out,proj,view)
  }
  markers(p,reach,eye=null){
    const {s,e}=this.core
    if(s[28]<0)return
    const mask=e.visitMask(),m=this.staffMatrix
    for(let i=0;i<this.stations.length;i+=4){
      const q=this.stations
      if((q[i]-s[0])**2+(q[i+2]-s[2])**2>reach*reach)continue
      // Keep a tall flag from sweeping across the lens as it passes behind
      // the truck. It still casts a shadow and stays on the survey map.
      if(eye&&(q[i]-eye[0])**2+(q[i+2]-eye[2])**2<7.84)continue
      mat4.fromYRotation(m,-.33+.41*Math.sin(i*3.39))
      m[12]=q[i];m[13]=q[i+1];m[14]=q[i+2]
      p.m('uModel',m)
      p.f('uVisited',(mask>>>(i>>2))&1)
      this.staff.draw()
    }
    p.m('uModel',I)
  }
  shadows(t,garage){
    const {gl,shadow,fine,programs,core:{s},sunVP,detailVP}=this
    const centre=s.subarray(0,3)
    const plants=programs.groundShadow
    plants.use()
    plants.v('uWind',this.trails.wind)
    plants.v('uCar',centre);plants.v('uForward',this.forward);plants.v4('uWake[0]',this.wake)
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE)
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1)
    if(this.rangeShadow&&(!this.rangeCentre||vec3.distance(this.rangeCentre,centre)>183)){
      // A slowly moving outer cascade anchors distant mesas to their
      // foothills. Nearby plants and moving props use the inner maps.
      this.rangeCentre=vec3.clone(centre)
      this.lightMatrix(this.rangeVP,centre,1130,2050)
      this.rangeShadow.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
      plants.m('uVP',this.rangeVP);plants.m('uModel',I);plants.f('uTime',t)
      for(const chunk of this.world){
        const [x,,z,r]=chunk.bounds
        const distance=Math.hypot(x-centre[0],z-centre[2])
        if(distance+r>81&&distance<r+1590)chunk.draw()
      }
    }
    if(!this.wideCentre||vec3.distance(this.wideCentre,centre)>68){
      this.wideCentre=vec3.clone(centre)
      this.lightMatrix(this.wideVP,centre,370,730)
      this.wide.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
      const p=programs.groundShadow;p.use();p.m('uVP',this.wideVP);p.m('uModel',I);p.f('uTime',t)
      for(const chunk of this.world){
        const [x,,z,r]=chunk.bounds
        if(Math.hypot(x-centre[0],z-centre[2])<r+590)chunk.draw()
      }
      this.flora.draw(1,this.wideVP)
    }
    if(!this.shadowCentre||vec3.distance(this.shadowCentre,centre)>9.5){
      this.shadowCentre=vec3.clone(centre)
      this.lightMatrix(sunVP,centre,81,176)
      shadow.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
      const p=programs.groundShadow;p.use();p.m('uVP',sunVP);p.m('uModel',I);p.f('uTime',t)
      for(const chunk of this.world){
        const [x,,z,r]=chunk.bounds
        if(Math.hypot(x-centre[0],z-centre[2])<r+133)chunk.draw()
      }
      this.markers(p,108)
      this.flora.draw(2,sunVP)
    }
    this.lightMatrix(detailVP,centre,5.6,24)
    fine.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
    if(this.quality>0){
      const p=programs.groundShadow;p.use();p.m('uVP',detailVP);p.m('uModel',I);p.f('uTime',t)
      for(const chunk of this.world){
        const [x,,z,r]=chunk.bounds
        if(Math.hypot(x-centre[0],z-centre[2])<r+14)chunk.draw()
      }
      this.markers(p,14)
      this.flora.draw(3,detailVP)
      this.birds.draw()
      this.trails.gravel()
    }
    this.setVehicle(programs.shadow,detailVP)
    this.truck.draw()
    this.expansion?.drawRivalShadows?.(programs.shadow)
    gl.disable(gl.POLYGON_OFFSET_FILL)
  }
  environmentValues(p,cam,time){
    p.m('uVP',this.vp)
    p.v('uEye',cam.eye);p.v('uCar',this.core.s.subarray(0,3))
    p.m('uWideVP',this.wideVP);p.m('uSunVP',this.sunVP);p.m('uDetailVP',this.detailVP)
    p.m('uRangeVP',this.rangeVP)
    p.f('uTime',time);p.f('uQuality',this.quality)
  }
  sky(vp,inv,eye,time){
    const {gl,programs}=this
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    let p=programs.sky
    p.use();p.m('uInv',inv);p.v('uEye',eye);p.f('uTime',time)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.DEPTH_TEST)
    p=programs.cloud;p.use()
    p.m('uVP',vp);p.v('uEye',eye);p.f('uTime',time);p.v('uSun',sun)
    this.clouds.draw()
    gl.clear(gl.DEPTH_BUFFER_BIT)
  }
  compose(cam,view,vp,gBuffer,comic,time,garage,mirror){
    const {gl}=this
    gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST)
    comic.bind()
    const p=this.programs.ink;p.use()
    p.f('uQuality',this.quality);p.f('uInk',this.ink*(mirror?.59:1))
    p.xy('uPixel',1/gBuffer.width,1/gBuffer.height)
    this.bind(0,gBuffer.list[0]);this.bind(1,gBuffer.list[1]);this.bind(2,gBuffer.z)
    gl.drawArrays(gl.TRIANGLES,0,3)
    this.trails.drawAir(this,cam,view,time,garage,sun,near,far,vp,gBuffer)
    if(!mirror&&!cam.cabin){
      const lamp=this.programs.lamp
      lamp.use();lamp.m('uVP',vp);lamp.m('uBody',this.body);lamp.v('uEye',cam.eye)
      lamp.v('uRight',[view[0],view[4],view[8]])
      lamp.v('uUp',[view[1],view[5],view[9]])
      lamp.f('uBrake',this.core.s[18]);lamp.tex('uDepth',2)
      lamp.xy('uClip',near,far);lamp.xy('uPixel',1/gBuffer.width,1/gBuffer.height)
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,6)
      gl.disable(gl.BLEND)
    }
  }
  mirror(time){
    const {gl,core:{s},programs:pr,rear,body}=this
    const eye=vec3.transformMat4([], [0,2.73,-2.12],body)
    const focus=vec3.transformMat4([], [0,2.33,-9],body)
    const up=vec3.transformQuat([],Y,s.subarray(3,7))
    const view=mat4.lookAt([],eye,focus,up)
    const vp=mat4.multiply([],mat4.perspective([], .414,512/144,near,far),view)
    rear.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
    this.sky(vp,mat4.invert([],vp),eye,time)
    let p=pr.terrain;p.use();this.environmentValues(p,{eye},time)
    p.m('uVP',vp);p.v('uForward',this.forward);p.v('uWheelPos[0]',this.centres);p.m('uModel',I)
    for(const chunk of this.world)if(inFrustum(vp,chunk.bounds))chunk.draw()
    this.markers(p,130,eye)
    this.flora.draw(1,vp)
    this.birds.draw()
    this.trails.drawGround(this,vp)
    this.compose({eye},view,vp,rear,this.rearInk,time,false,true)
    gl.enable(gl.DEPTH_TEST)
  }
  interior(cam){
    const {gl,core:{s},programs:{cabin:p},body,vp}=this
    p.use();p.m('uModel',body);p.m('uVP',vp);p.v('uSun',sun);p.v('uEye',cam.eye)
    p.f('uRpm',s[15]);p.f('uSpeed',Math.abs(s[13])*3.6);p.f('uGear',s[19]);p.f('uRange',s[20])
    p.f('uSteer',s[16]);p.f('uRoll',s[41]);p.f('uPitch',s[42]);p.v4('uLift',this.lift)
    p.v4('uContact',[s[47],s[61],s[75],s[89]].map(k=>k>120?1:0))
    p.tex('uRear',5);this.bind(5,this.rearInk.list[0])
    this.cabin.draw()
    this.bind(5,null)
  }
  render(cam,time,garage=false){
    const {gl,core:{s},canvas,programs:pr,vp,inv,gBuffer,comic,maps}=this
    const projection=mat4.perspective([],cam.fov,this.aspect,near,far)
    projection[8]+=cam.shift||0
    projection[9]+=cam.rise||0
    const view=mat4.lookAt([],cam.eye,cam.focus,cam.up||Y)
    mat4.multiply(vp,projection,view);mat4.invert(inv,vp)
    if(this.land.update(s,this.quality,!this.land.visible.length || Math.hypot(this.land.cx-s[0]/48,this.land.cz-s[2]/48)>4)){
      this.world=this.land.visible
      this.shadowCentre=this.wideCentre=null
    }
    this.flora.stage(this.world,s,this.quality)
    this.vehicle(s,garage)
    this.trails.prepare(this,time)
    this.birds.prepare(s,time,this.trails.wind[1])
    pr.terrain.use();pr.terrain.v4('uWake[0]',this.wake)
    pr.terrain.v('uWind',this.trails.wind)
    pr.terrain.tex('uRootMap',7)
    pr.terrain.v('uRootFrame',this.flora.rootFrame)
    this.bind(7,this.flora.rootMap)
    this.shadows(time,garage)
    this.bind(2,this.shadow.z);this.bind(3,this.fine.z);this.bind(4,this.wide.z)
    this.bind(6,this.rangeShadow?.z||this.wide.z)
    if(cam.cabin){
      this.mirror(time)
      this.bind(2,this.shadow.z);this.bind(3,this.fine.z)
    }
    this.bind(0,this.customMaps?.[0]||maps[this.appearance*2]);this.bind(1,this.customMaps?.[1]||maps[this.appearance*2+1])
    gBuffer.bind()
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.sky(vp,inv,cam.eye,time)
    let p=pr.terrain;p.use();this.environmentValues(p,cam,time)
    p.v('uForward',this.forward)
    p.v('uWheelPos[0]',this.centres)
    p.m('uModel',I)
    let calls=0
    for(const chunk of this.world)if(inFrustum(vp,chunk.bounds)){chunk.draw();++calls}
    this.drawCalls=calls
    this.markers(p,365,cam.eye)
    this.expansion?.drawWorld(p,cam,time,garage)
    this.flora.draw(0,vp)
    this.birds.draw()
    this.trails.drawGround(this)

    p.use()
    const m=mat4.create(),angle=time*.082
    const loc=garage?vec3.rotateY([],[95+Math.cos(angle)*7,13.5+Math.sin(angle)*1.38,-83+Math.sin(angle)*8],[0,0,0],s[40])
      :[Math.cos(angle)*65,42+Math.sin(angle*.38)*7,Math.sin(angle)*65]
    vec3.add(loc,loc,s)
    loc[1]=Math.max(loc[1],this.core.e.ground(loc[0],loc[2])+9)
    mat4.translate(m,m,loc);mat4.rotateY(m,m,garage ? s[40]+.22+Math.sin(angle)*.24:-angle)
    mat4.rotateZ(m,m,.072);mat4.rotateX(m,m,.061);p.m('uModel',m)
    if(!garage||Math.abs(s[40])<.1)this.heli.draw()
    p=pr.truck;this.setVehicle(p,vp)
    this.environmentValues(p,cam,time)
    p.f('uBrake',s[18])
    p.f('uCabin',cam.cabin?1:0);p.f('uRpm',s[15]);p.f('uSpeed',Math.abs(s[13])*3.6)
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)
    this.truck.draw()
    this.expansion?.drawRivals?.(p)
    gl.disable(gl.CULL_FACE)
    if(cam.cabin)this.interior(cam)
    this.compose(cam,view,vp,gBuffer,comic,time,garage,false)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,canvas.width,canvas.height)
    p=pr.finish;p.use()
    p.xy('uPixel',1/canvas.width,1/canvas.height)
    this.bind(0,comic.list[0])
    gl.drawArrays(gl.TRIANGLES,0,3)
    ++this.frame
  }
}
