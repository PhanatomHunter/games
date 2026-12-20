// Deterministic local driving helpers. Speeds are m/s; distances are metres.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function previewSpeed(car,path,at,pace,braking=4.2,lateral=3.4){
 // Back-propagate corner limits through braking distance instead of waiting
 // until the current target is reached. Never invent a north-facing last bend.
 let distance=0,previous=car,limit=pace
 const horizon=Math.max(18,car.speed*car.speed/(2*braking)+12)
 for(let i=at;i<path.length&&i<at+9;i++){
  const p=path[i],length=Math.hypot(p.x-previous.x,p.z-previous.z);distance+=length
  const next=path[i+1]
  if(next&&length>.15){const exit=Math.hypot(next.x-p.x,next.z-p.z),bend=Math.abs(angle(Math.atan2(next.x-p.x,next.z-p.z)-Math.atan2(p.x-previous.x,p.z-previous.z)))
   if(exit>.15&&bend>.08){const radius=Math.max(.7,Math.min(length,exit)*.5/Math.max(.04,Math.sin(bend*.5))),corner=Math.sqrt(lateral*radius)
    limit=Math.min(limit,Math.sqrt(corner*corner+2*braking*Math.max(0,distance-2.5)))
   }
  }
  if(distance>horizon)break
  previous=p
 }
 return clamp(limit,.8,pace)
}
export function passingRoom(car,point,peers,sideWidth=3.4){
 // A static clear corridor is insufficient if another car is occupying it.
 const dx=point.x-car.x,dz=point.z-car.z,l2=dx*dx+dz*dz
 if(l2<.01)return false
 for(const other of peers){
  for(const t of [0,.6,1.2]){const x=other.x+Math.sin(other.yaw||0)*(other.speed||0)*t,z=other.z+Math.cos(other.yaw||0)*(other.speed||0)*t
   const u=clamp(((x-car.x)*dx+(z-car.z)*dz)/l2,0,1)
   if(u>.12&&Math.hypot(x-car.x-dx*u,z-car.z-dz*u)<sideWidth)return false
  }
 }
 return true
}
export function closestApproach(a,b,horizon=1.6){
 const dx=b.x-a.x,dz=b.z-a.z,vx=Math.sin(b.yaw||0)*(b.speed||0)-Math.sin(a.yaw)*(a.speed||0),vz=Math.cos(b.yaw||0)*(b.speed||0)-Math.cos(a.yaw)*(a.speed||0),v2=vx*vx+vz*vz
 const time=v2>.001?clamp(-(dx*vx+dz*vz)/v2,0,horizon):0
 return {time,x:dx+vx*time,z:dz+vz*time,distance:Math.hypot(dx+vx*time,dz+vz*time)}
}
export function flowingAim(car,point,next,grid){
 // Start an exit arc before arriving, but only inside a verified clear
 // corridor and within the checkpoint's capture radius.
 if(!next)return point
 const d=Math.hypot(point.x-car.x,point.z-car.z),length=Math.hypot(next.x-point.x,next.z-point.z),look=Math.max(4,Math.min(11,car.speed*.9+3))
 if(d>=look||length<.1)return point
 const extension=Math.min(5,(look-d)*.7,length),t=extension/length,candidate={x:point.x+(next.x-point.x)*t,z:point.z+(next.z-point.z)*t}
 return grid.visible(car,candidate)?candidate:point
}
