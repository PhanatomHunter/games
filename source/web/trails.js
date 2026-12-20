import {program} from './gl.js'
import marksVS from '../shaders/marks.vert'
import marksFS from '../shaders/marks.frag'
import dustVS from '../shaders/dust.vert'
import dustFS from '../shaders/dust.frag'
import fleckVS from '../shaders/grains.vert'
import fleckFS from '../shaders/grains.frag'
import atmosphere from '../shaders/atmos.glsl'

const code=src=>src.replace('#include <atmos>',atmosphere)
const bytes=32
function instances(gl,vao){
  const data=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,data)
  for(let i=6;i<=7;++i){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,bytes,(i-6)*16)
    gl.vertexAttribDivisor(i,1)
  }
  gl.bindVertexArray(null)
  return data
}
export class Trails{
  constructor(gl,core,make){
    this.gl=gl
    const {e}=core
    this.mark=program(gl,marksVS,code(marksFS),'tread')
    this.dust=program(gl,dustVS,code(dustFS),'plume')
    this.grit=make(e.buildChip())
    this.gritBuffer=instances(gl,this.grit.vao)
    this.dustVao=gl.createVertexArray()
    this.dustBuffer=instances(gl,this.dustVao)
    this.grain=program(gl,fleckVS,fleckFS,'ballistic sand')
    this.grainVao=gl.createVertexArray()
    this.grainBuffer=instances(gl,this.grainVao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.grainBuffer)
    gl.bufferData(gl.ARRAY_BUFFER,(2392+1850)*bytes,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.dustBuffer)
    gl.bufferData(gl.ARRAY_BUFFER,(576+238)*bytes,gl.DYNAMIC_DRAW)
    this.cap=e.markCapacity()
    this.trackVao=gl.createVertexArray()
    this.trackBuffer=gl.createBuffer()
    this.stamps=new Float32Array(e.memory.buffer,e.marks(),this.cap*8)
    gl.bindVertexArray(this.trackVao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.trackBuffer)
    gl.bufferData(gl.ARRAY_BUFFER,this.cap*bytes,gl.DYNAMIC_DRAW)
    for(const [a,size,offset] of [[0,3,0],[1,2,12],[2,3,20]]){
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a,size,gl.FLOAT,false,bytes,offset)
    }
    gl.bindVertexArray(null)
    this.version=-1;this.previous=0
  }
  drawGround(renderer,vp=renderer.vp){
    const {gl,core:{s,e}}=renderer
    this.gravel()
    const epoch=e.markVersion(),serial=e.markSerial()
    if(this.version!==epoch){this.version=epoch;this.previous=0}
    if(!serial)return
    const {cap,mark,stamps}=this
    gl.bindVertexArray(this.trackVao)
    if(this.previous!==serial){
      gl.bindBuffer(gl.ARRAY_BUFFER,this.trackBuffer)
      let offset=this.previous%cap
      let count=serial-this.previous
      if(count>=cap){offset=0;count=cap}
      const first=Math.min(cap-offset,count)
      gl.bufferSubData(gl.ARRAY_BUFFER,offset*bytes,stamps,offset*8,first*8)
      if(count>first)gl.bufferSubData(gl.ARRAY_BUFFER,0,stamps,0,(count-first)*8)
      this.previous=serial
    }
    gl.drawBuffers([gl.COLOR_ATTACHMENT0])
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.DST_COLOR,gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-.6,-1)
    gl.depthMask(false)
    mark.use();mark.m('uVP',vp);mark.f('uClock',s[29])
    gl.drawArrays(gl.TRIANGLES,0,Math.min(cap,serial))
    gl.depthMask(true)
    gl.disable(gl.BLEND);gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
  }
  prepare(renderer,time){
    const {gl,core:{e}}=renderer
    const quality=renderer.quality
    this.wind=new Float32Array(e.memory.buffer,e.weather(time,quality),3)
    const upload=(buffer,a,n,b,m)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      if(n)gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(e.memory.buffer,a,n*8))
      if(m)gl.bufferSubData(gl.ARRAY_BUFFER,n*bytes,new Float32Array(e.memory.buffer,b,m*8))
      return n+m
    }
    this.dustCount=upload(this.dustBuffer,e.windPuffs(),e.windCount(),e.puffs(),e.puffCount())
    this.grains=upload(this.grainBuffer,e.windGrains(),e.windGrainCount(),e.grains(),e.grainCount())
    this.stones=e.debrisCount()
    if(this.stones){
      gl.bindBuffer(gl.ARRAY_BUFFER,this.gritBuffer)
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(e.memory.buffer,e.debris(),this.stones*8),gl.DYNAMIC_DRAW)
    }
  }
  gravel(){
    if(!this.stones)return
    const gl=this.gl
    gl.bindVertexArray(this.grit.vao)
    gl.drawElementsInstanced(gl.TRIANGLES,this.grit.count,this.grit.type,0,this.stones)
  }
  drawAir(renderer,cam,view,time,garage,sun,near,far,vp,canvas){
    const {gl}=renderer
    const p=this.dust
    gl.bindVertexArray(this.dustVao)
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    p.use()
    p.m('uVP',vp);p.m('uSunVP',renderer.sunVP);p.m('uWideVP',renderer.wideVP)
    p.v('uWind',this.wind);p.f('uTime',time)
    p.v('uEye',cam.eye);p.v('uSun',sun);p.xy('uClip',near,far)
    p.v('uRight',[view[0],view[4],view[8]])
    p.v('uUp',[view[1],view[5],view[9]])
    p.v('uLook',[-view[2],-view[6],-view[10]])
    p.xy('uPixel',1/canvas.width,1/canvas.height)
    p.tex('uDepth',2);p.tex('uShadow',3);p.tex('uWideShadow',4)
    renderer.bind(3,renderer.shadow.z);renderer.bind(4,renderer.wide.z)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,this.dustCount)
    if(this.grains){
      const g=this.grain;g.use()
      g.m('uVP',vp);g.m('uSunVP',renderer.sunVP);g.v('uSun',sun);g.v('uEye',cam.eye)
      g.tex('uDepth',2);g.tex('uShadow',3);g.xy('uPixel',1/canvas.width,1/canvas.height)
      gl.bindVertexArray(this.grainVao)
      gl.drawArraysInstanced(gl.TRIANGLES,0,12,this.grains)
    }
    gl.disable(gl.BLEND);gl.bindVertexArray(null)
  }
}
