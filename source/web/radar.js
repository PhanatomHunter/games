import {paintRaceMap} from './race-map.js'
import {target} from './gl.js'
import {clamp} from './camera.js'

// The minimap is a north-up orthographic render of the live 3D tile meshes,
// cached locally and turned with the vehicle. Async readback avoids a GPU
// stall in the driving loop and is needed only after a substantial move.
const size=512,halfSpan=278,pi=Math.PI,tau=pi*2
const ink='#201b19',cream='#fff5d8',gold='#ffad23',mint='#66e2b4'
function circle(ctx,r,fill,stroke,width){
  ctx.beginPath();ctx.arc(0,0,r,0,tau)
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function marker(ctx,angle,done,focus,beyond,waypoint){
  ctx.save()
  const scale=focus?1.12:.86
  ctx.scale(scale,scale)
  if(beyond){
    ctx.rotate(angle)
    ctx.beginPath();ctx.moveTo(0,-10.8);ctx.lineTo(8,3.7);ctx.lineTo(0,1.6);ctx.lineTo(-8,3.7);ctx.closePath()
    ctx.fillStyle=gold;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2.3;ctx.stroke()
  }else{
    if(focus)circle(ctx,16,null,cream,2)
    circle(ctx,12,done?mint:focus?gold:ink,focus||done?ink:cream,1.8)
    ctx.fillStyle=ctx.strokeStyle=focus||done?ink:cream;ctx.lineWidth=2.27
    if(done){
      ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(-1,4);ctx.lineTo(6,-4);ctx.stroke()
    }else if(waypoint)circle(ctx,4.8,null,ink,2.8)
    else{
      ctx.beginPath();ctx.moveTo(-4.5,6);ctx.lineTo(-4.5,-6);ctx.stroke()
      ctx.beginPath();ctx.moveTo(-4.5,-5.7);ctx.lineTo(6,-5.7);ctx.lineTo(4,-2);ctx.lineTo(6,1.4);ctx.lineTo(-4.5,1.4);ctx.fill()
    }
  }
  ctx.restore()
}
export class Radar{
  constructor(map){
    this.map=map
    const {gl}=map.renderer
    this.ctx=document.getElementById('radar').getContext('2d')
    this.atlas=document.createElement('canvas')
    this.atlas.width=this.atlas.height=size
    this.image=this.atlas.getContext('2d')
    this.rgba=this.image.createImageData(size,size)
    this.buffer=target(gl,size,size,1,true)
    this.pbo=gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,this.rgba.data.byteLength,gl.STREAM_READ)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.pixels=new Uint8Array(this.rgba.data.buffer)
    this.scale=133
    this.reset()
  }
  reset(){
    if(this.fence)this.map.renderer.gl.deleteSync(this.fence)
    this.fence=null
    this.origin=null
  }
  updateCache(x,z){
    const {gl}=this.map.renderer
    if(this.fence){
      const state=gl.clientWaitSync(this.fence,0,0)
      if(state===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(this.fence)
      this.fence=null
      if(state!==gl.WAIT_FAILED){
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo)
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,this.pixels)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
        this.image.putImageData(this.rgba,0,0)
        this.origin=this.request
      }
    }
    if(this.origin&&Math.hypot(this.origin[0]-x,this.origin[1]-z)<73)return
    this.request=[x,z]
    this.map.surface(this.buffer,halfSpan,halfSpan,5,true)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pbo)
    gl.bufferData(gl.PIXEL_PACK_BUFFER,this.pixels.byteLength,gl.STREAM_READ)
    gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,0)
    this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null)
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height)
    gl.disable(gl.DEPTH_TEST)
  }
  draw(dt){
    const {map,ctx,origin}=this
    const {s}=map.renderer.core
    const x=s[0],z=s[2],yaw=s[40]
    this.updateCache(x,z)
    this.scale+=(126+clamp(Math.abs(s[13])-3,0,18)*3.3-this.scale)*(1-Math.exp(-1.8*dt))
    const scale=88/this.scale
    ctx.setTransform(2.1,0,0,2.1,210,210)
    ctx.clearRect(-100,-100,200,200)
    ctx.lineCap='round';ctx.lineJoin='round'
    circle(ctx,97,'#1e1b19e8','#fff4dca6',1.6)
    ctx.save();circle(ctx,88,'#977656');ctx.clip()
    if(origin){
      ctx.save()
      ctx.rotate(yaw)
      ctx.translate((x-origin[0])*scale,(z-origin[1])*scale)
      ctx.scale(1,-1)
      const a=halfSpan*scale
      ctx.drawImage(this.atlas,-a,-a,2*a,2*a)
      ctx.restore()
    }
    // Field of view tint, with an unambiguous player arrow at centre.
    ctx.fillStyle='rgba(255,251,223,.19)';ctx.beginPath()
    ctx.moveTo(0,0);ctx.lineTo(-65,-90);ctx.lineTo(65,-90);ctx.closePath();ctx.fill()
    if(!this.vignette){
      this.vignette=ctx.createRadialGradient(0,0,42,0,0,91)
      this.vignette.addColorStop(0,'#3a180000');this.vignette.addColorStop(1,'#2b140953')
    }
    ctx.fillStyle=this.vignette;ctx.fillRect(-90,-90,180,180)
    const race=map.renderer.expansion?.race
    if(race){ctx.save();circle(ctx,86);ctx.clip();paintRaceMap(ctx,race,{x,z,yaw,speed:s[13]},p=>{const dx=(x-p.x)*scale,dy=(z-p.z)*scale;return {x:dx*Math.cos(yaw)-dy*Math.sin(yaw),y:dx*Math.sin(yaw)+dy*Math.cos(yaw)}},{mini:true,yaw});ctx.restore()}
    ctx.restore()
    ctx.save();ctx.rotate(yaw)
    for(let i=0;i<24;i++){
      ctx.fillStyle=i%6?'#fff4d986':cream
      ctx.fillRect(-.84,-94,1.68,i%6?2.6:5)
      ctx.rotate(tau/24)
    }
    ctx.restore()
    ctx.save();ctx.translate(88*Math.sin(yaw),-88*Math.cos(yaw))
    circle(ctx,11.5,ink)
    ctx.font='800 18px Gauge, sans-serif';ctx.textAlign='center';ctx.fillStyle=cream;ctx.fillText('N',0,6)
    ctx.restore()
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const plot=(cp,focus)=>{
      const dx=(x-cp.x)*scale,dy=(z-cp.z)*scale
      const distance=Math.hypot(dx,dy)
      const done=cp.cp!=null&&!!(map.mask&(1<<cp.cp))
      const beyond=distance>73
      if(!focus&&beyond){
        if(cp.site===map.site&&!done){
          ctx.save()
          ctx.translate(81*(dx*cos-dy*sin)/distance,81*(dx*sin+dy*cos)/distance)
          circle(ctx,4.2,cream,ink,2)
          ctx.restore()
        }
        return
      }
      const k=distance>73?77/distance:1
      ctx.save();ctx.translate(k*(dx*cos-dy*sin),k*(dx*sin+dy*cos))
      marker(ctx,Math.atan2(dx,-dy)+yaw,done,focus,beyond,cp.cp==null)
      ctx.restore()
    }
    if(!race){for(const cp of map.points)if(cp!==map.focus)plot(cp,false);if(map.focus)plot(map.focus,true)}
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(10,10);ctx.lineTo(0,6);ctx.lineTo(-10,10);ctx.closePath()
    ctx.lineWidth=5;ctx.strokeStyle=ink;ctx.stroke()
    ctx.lineWidth=2.2;ctx.strokeStyle=cream;ctx.stroke()
    ctx.fillStyle='#f84c16';ctx.fill()
  }
}
