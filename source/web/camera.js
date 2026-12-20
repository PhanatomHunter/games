import {vec3} from 'gl-matrix'

export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const mix=(x,y,t)=>x+(y-x)*t
export const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k)}
const approach=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-dt*rate))
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const up=[0,1,0]
const rotated=(q,x,y,z)=>vec3.transformQuat([], [x,y,z],q)
const add=(a,b)=>vec3.add([],a,b)
export const cameras=['Chase camera','Cockpit','Wheel camera','Wide camera','Hood camera']

export class Camera {
  constructor(core){
    this.core=core
    this.mode=0
    this.site=0
    this.sway=1
    this.reset()
  }
  reset(){
    const {s}=this.core
    this.yaw=s[40]
    this.pos=[...s.slice(0,3)]
    this.target=this.pos.slice()
    this.orbit=0
    this.drag=false
    this.vert=0
    this.zoom=1
    this.x=0
    this.y=0
    this.skip=true
    this.shock=0
    this.impact=0
    this.lookBack=false
    this.velocity=0
    this.still=0
    this.roll=0
    this.slope=s[42]
    this.lobbySway=0
  }
  move(dx,dy){
    this.orbit-=dx*.0052
    this.vert=clamp(this.vert+dy*.004,-.34,1.09)
    this.still=2.8
  }
  dolly(factor){
    this.zoom=clamp(this.zoom*factor,.48,2.7)
    this.still=3.2
  }
  get(aspect,dt,time,garage,photo){
    const {e,s}=this.core
    const q=s.subarray(3,7)
    const stationary=garage||photo
    const p=[s[0],s[1],s[2]]
    if(this.skip){dt=1;this.skip=false}
    const a=1-Math.exp(-dt*16)
    this.x+=angle(this.orbit-this.x)*a;this.y=mix(this.y,this.vert,a)
    this.still-=dt
    if(!this.drag&&!stationary&&this.still<0){
      this.orbit=approach(angle(this.orbit),0,5.1,dt)
      this.vert=approach(this.vert,0,6,dt)
    }
    let view={eye:[],focus:[],up:up.slice(),fov:1,shift:0,rise:0,cabin:false}
    if(stationary&&!(photo&&this.mode===1)){
      this.lobbySway=approach(this.lobbySway,this.drag?0:1,2,dt)
      const bob=garage&&this.still<0?this.lobbySway:0
      const narrow=aspect<.89
      const ridge=garage&&this.site===3
      const angleY=s[40]+(garage?-.69:Math.PI-.71)+this.x+Math.sin(time*.16)*.026*bob
      const elevation=clamp((photo?.195:ridge?.15:.095)+this.y+Math.sin(time*.22)*.008*bob,-.16,1.25)
      let size=.48
      if(garage&&!photo){
        if(narrow){
          size=Math.max(1.04,2*Math.atan(.354/aspect));view.rise=-.105
        }else if(aspect>2.02){
          size=.463;view.shift=-.20
        }else{
          size=2*Math.atan(.437/aspect)
          view.shift=-.245
          if(aspect<1.28)view.shift=-.298
        }
      }else size=Math.max(.51,2*Math.atan(.355/aspect))
      view.focus=[p[0],p[1]+.48,p[2]]
      view.fov=size
      const length=(photo?9.45:ridge?9.98:9.23)*this.zoom
      const radius=length*Math.cos(elevation)
      const x=p[0]+Math.sin(angleY)*radius,z=p[2]+Math.cos(angleY)*radius
      let h=Math.max(e.ground(x,z)+.26,view.focus[1]+Math.sin(elevation)*length)
      if(photo)h=Math.max(e.cameraFloor(x,z)+.2,h)
      view.eye=[x,h,z]
      return view
    }
    this.yaw+=angle(s[40]-this.yaw)*(1-Math.exp(-dt*6.9))
    this.roll=approach(this.roll,s[41],6,dt)
    const contact=s[21],impact=s[23]
    this.shock=Math.max(this.shock*Math.exp(-dt*8.4),clamp((impact-this.impact)*.024,0,.21))*this.sway
    this.impact=impact
    const rumble=contact?clamp(s[25]*.024,0,.046)*this.sway:0
    const bob=(this.shock+rumble)*Math.sin(time*37)*Math.cos(time*18)
    const speed=Math.hypot(s[7],s[9])
    this.velocity=approach(this.velocity,speed,3.3,dt)
    const wobble=clamp(this.roll*.16,-.069,.069)*this.sway
    if((this.mode===1||this.mode===4)&&!this.lookBack){
      const driver=this.mode===1
      const seat=clamp((this.zoom-1)*.432,-.138,.18)
      const lean=smooth(.074,.366,s[42])
      const portrait=clamp((1.02-aspect)/.55,0,1)
      const head=driver?[.416,1.113+bob*.33+.036*lean-.13*seat,.074+.074*lean+.039*portrait-seat]:[0,1.135+bob*.26,.965]
      view.eye=add(p,rotated(q,...head))
      const t=clamp(this.x,-2.16,2.16)+(driver?-.104+.082*portrait:0)
      const pitch=(driver?-.213-.052*lean-.089*portrait:-.139)+clamp(this.y,-.53,.57)
      view.focus=add(view.eye,rotated(q,Math.sin(t)*Math.cos(pitch),Math.sin(pitch),Math.cos(t)*Math.cos(pitch)))
      view.up=rotated(q,0,1,0)
      view.cabin=driver
      view.fov=driver?Math.max(1.208+.39*seat,Math.min(1.65,2*Math.atan(.644/aspect))):.975
      return view
    }
    if(this.mode===2&&!this.lookBack){
      const from=rotated(q,2.37,clamp(-.13+bob*.34+this.y,-.43,.57),-1.09)
      view.eye=add(p,from)
      view.eye[1]=Math.max(view.eye[1],e.ground(view.eye[0],view.eye[2])+.31)
      view.focus=add(p,rotated(q,.65+this.x*1.4,-.07,2.13))
      view.fov=1.1
      view.up=rotated(q,0,1,0)
      return view
    }
    const wide=this.mode===3
    const yaw=this.yaw+this.x+(this.lookBack?Math.PI:0)
    const dir=[Math.sin(yaw),0,Math.cos(yaw)]
    const front=e.ground(p[0]+dir[0]*5,p[2]+dir[2]*5)
    const back=e.ground(p[0]-dir[0]*4,p[2]-dir[2]*4)
    let grade=Math.atan2(front-back,9)
    grade=mix(grade,s[42]*Math.cos(yaw-s[40]),contact>1?.27:.06)
    this.slope=approach(this.slope,clamp(grade,-.66,.58),4.23,dt)
    this.pos[0]=approach(this.pos[0],p[0],20,dt)
    this.pos[1]=approach(this.pos[1],p[1],9,dt)
    this.pos[2]=approach(this.pos[2],p[2],20,dt)
    const speedK=smooth(5,29,this.velocity)
    let distance=(wide?12.5:8.78)*clamp(this.zoom,.78,1.5)
    const elevation=clamp((wide?.411:.226)+this.y-this.slope*.78,-.25,1.27)
    let radius=distance*Math.cos(elevation)
    let top=this.pos[1]+.51+Math.sin(elevation)*distance
    const focusY=approach(this.target[1],p[1]+.48,14,dt)
    this.target[1]=focusY
    // Pull in when a vertical cliff blocks the chase camera. On a rolling
    // slope, lift the camera only as far as needed to keep the rear axle in view.
    let rise=0
    for(let i=3;i<=14;i++){
      const t=i/14,x=this.pos[0]-dir[0]*radius*t,z=this.pos[2]-dir[2]*radius*t
      const y=e.cameraFloor(x,z)+.53
      const lift=(y-mix(focusY,top,t))/t
      if(lift>2.6&&t>.36){
        radius*=Math.max(.36,t-.1);top=mix(focusY,top,t-.07)+.35
        break
      }
      rise=Math.max(rise,Math.min(3.4,lift))
    }
    view.eye=[this.pos[0]-dir[0]*radius,top+rise+bob,this.pos[2]-dir[2]*radius]
    view.focus=[p[0]+dir[0]*.45,focusY+this.slope*.46+bob*.22,p[2]+dir[2]*.45]
    view.up=[-dir[2]*wobble,1,dir[0]*wobble]
    view.rise=wide?.14:.245
    view.fov=Math.max(wide?.935:.86,2*Math.atan(.393/aspect))+.075*speedK
    return view
  }
}
