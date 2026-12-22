import * as T from 'three'
import {wrap,ease} from './roost.js'
const {min,max,sin,cos,PI}=Math
const damp=T.MathUtils.damp,clamp=T.MathUtils.clamp
// Collision volumes include a flight envelope. Contract it to the near-plane
// radius before casting, so landing on a deck doesn't collapse the camera.
function room(boxes,count,o,d){
 let fraction=1
 for(let i=0;i<count*6;i+=6){
  let entry=0,exit=fraction
  for(let j=0;j<3;j++){
   const x=o.getComponent(j),v=d.getComponent(j),diff=j===1?.144:.294
   const lo=boxes[i+j]+diff-x,hi=boxes[i+3+j]-diff-x
   if(Math.abs(v)<.00001){if(lo>0||hi<0){entry=2;break}}
   else{
    const a=lo/v,b=hi/v
    entry=max(entry,min(a,b));exit=min(exit,max(a,b))
   }
   if(entry>exit)break
  }
  if(entry<=exit)fraction=min(fraction,entry)
 }
 return fraction
}
export function makeView(camera,lib){
 const boxes=new Float32Array(lib.memory.buffer,lib.bounds_pointer(),2048*6)
 const origin=new T.Vector3(),arm=new T.Vector3()
 let following=false,cameraTurn=null,eyeMix=0,shiftView=null
 const turnSeconds=1
 const zoomSteps=[]
 let zoomFrame=null
 let perched=false,stanceTurn=null,landingOffset=0,extension=1
 let flightRush=0,bank=0,flightPitch=0,eyeTilt=0,lateral=0
 let first,az,el,zoom,angle,elevation,scale,orbit,base,lean,walkYaw,ground,distance=0,cut,orbitWeight
 function beginTurn(){
  cameraTurn={time:0,angle,elevation,scale,weight:orbitWeight}
 }
 function center(){
  // Discard whole revolutions before returning, including after long drags.
  if(orbit){
   angle=wrap(angle)
   beginTurn()
  }
  zoomSteps.length=0;zoomFrame=null
  az=el=0;zoom=1;orbit=false
 }
 function reset(){
  eyeMix=0;shiftView=null;perched=false;stanceTurn=null;landingOffset=0;extension=1
  flightRush=bank=flightPitch=eyeTilt=lateral=0
  center();cameraTurn=null;following=false;first=ground=false;orbitWeight=0;scale=1;angle=elevation=lean=walkYaw=base=0;cut=true
 }
 reset()
 function toggle(heading){
  // Keep both endpoints attached to the moving bird. A second V starts
  // from the current lens and offset, including a partial orbit return.
  first=!first
  shiftView={time:0,from:eyeMix}
  center()
  if(ground&&!following){
   angle=wrap(base+angle-heading)
   walkYaw=base=heading
  }
  beginTurn()
 }
 // The input axes stay fixed while the camera turns. Carry the old view
 // into the new reference frame and ease along the shortest remaining arc.
 function faceWalk(side,advance,steering){
  if(!side&&!advance)return
  if(!steering){following=false;return}
  const target=walkYaw+Math.atan2(side,advance)
  if(target!==base){
   angle=wrap(base+angle-target)
   beginTurn()
  }
  base=target;following=true
 }
 function orbitBy(dx,dy){
  if(first)return
  if(!orbit){az=angle;el=elevation;zoom=scale}
  orbit=true;zoomFrame=null
  az-=dx*PI*2/max(770,innerWidth*.78)
  el=clamp(el-dy*PI/max(560,innerHeight),-1.15,1.3)
 }
 function zoomBy(delta){
  if(first||!delta)return
  if(!orbit){
   az=angle;el=elevation;zoom=scale
   zoomFrame={time:0,from:orbitWeight}
   orbit=true
  }
  // Reverse from the displayed distance without waiting for queued ticks.
  if((zoom-scale)*delta<0){
   zoomSteps.length=0
   zoom=scale
  }
  const next=clamp(zoom*Math.exp(clamp(delta,-200,200)*.00155),.31,2.13)
  if(next!==zoom)zoomSteps.push({time:0,change:next-zoom})
  zoom=next
 }
 function updateZoom(dt,rate){
  // Superpose each tick's eased displacement so trackpads never restart the ramp.
  scale=zoom
  for(let i=zoomSteps.length-1;i>=0;i--){
   const step=zoomSteps[i]
   step.time+=dt
   if(step.time>=turnSeconds)zoomSteps.splice(i,1)
   else scale-=step.change*(1-ease(step.time/turnSeconds))
  }
  if(zoomFrame){
   zoomFrame.time=min(turnSeconds,zoomFrame.time+dt)
   orbitWeight=T.MathUtils.lerp(zoomFrame.from,1,ease(zoomFrame.time/turnSeconds))
   if(zoomFrame.time===turnSeconds)zoomFrame=null
  }else orbitWeight=damp(orbitWeight,orbit?1:0,rate,dt)
 }
 function groundLook(dx,dy){
  if(!orbit){az=angle;el=elevation;zoom=scale}
  orbit=true;zoomFrame=null
  az+=dx*.004
  el=clamp(el-dy*.0035,-1.03,1.05)
 }
 function update(dt,t,roost,pos,heading,yaw,tilt,turn,state,rush,auto,count,bob,altitude){
  // Start when a landing route is accepted, independently of how long
  // the bird takes to reach the roof. A cancelled approach reverses here.
  const landingOrWalking=!roost.flight
  const changing=perched!==landingOrWalking
  if(changing){
   perched=landingOrWalking
   landingOffset=(perched&&!first&&!orbit) ? .73 : 0
   stanceTurn={time:0,from:lean,start:base,delta:wrap(yaw+landingOffset-base),yaw}
   if(!perched){following=false;beginTurn()}
  }
  if(stanceTurn){
   const s=stanceTurn
   // The first frame interval precedes the input, especially on a cold shader compile.
   if(!changing)s.time=min(turnSeconds,s.time+dt)
   const f=ease(s.time/turnSeconds)
   lean=T.MathUtils.lerp(s.from,+perched,f)
   // Unwrap the moving heading to avoid reversing at the +/- pi seam.
   s.delta+=wrap(yaw-s.yaw);s.yaw=yaw
   base=s.start+s.delta*f
   if(s.time===turnSeconds)stanceTurn=null
  }else if(!roost.ground||!ground)base=yaw+landingOffset
  if(roost.ground&&!ground)walkYaw=base
  ground=roost.ground
  if(shiftView){
   shiftView.time=min(turnSeconds,shiftView.time+dt)
   eyeMix=T.MathUtils.lerp(shiftView.from,+first,ease(shiftView.time/turnSeconds))
   if(shiftView.time===turnSeconds)shiftView=null
  }
  if(orbit)cameraTurn=null
  if(cameraTurn){
   cameraTurn.time=min(turnSeconds,cameraTurn.time+dt)
   const remaining=1-ease(cameraTurn.time/turnSeconds)
   angle=cameraTurn.angle*remaining
   elevation=cameraTurn.elevation*remaining
   scale=1+(cameraTurn.scale-1)*remaining
   orbitWeight=cameraTurn.weight*remaining
   if(cameraTurn.time===turnSeconds)cameraTurn=null
  }else{
   const rate=orbit?21:6.8
   angle=damp(angle,az,rate,dt)
   elevation=damp(elevation,el,rate,dt)
   updateZoom(dt,rate)
  }
  const bearing=base+angle
  const lerp=T.MathUtils.lerp
  // Landing resets the flight physics immediately. Keep the last flight
  // framing as the outgoing endpoint, including boost and bank.
  if(!perched){
   flightRush=rush;bank=state[6]
   eyeTilt=tilt*.76-.068
   flightPitch=tilt-.112-.031*cos(.24*t)*(auto?1:0)-.186*T.MathUtils.smoothstep(altitude,31,75)
   lateral=clamp(.266*sin(.48*t)+turn*.647,-.65,.65)*(auto?.98:.33)
  }
  const eyePitch=lerp(eyeTilt,-.183,lean)+elevation
  const eyeFov=lerp(79+flightRush*5,74,lean)
  const follow=clamp(3.54*(1.61/camera.aspect),3.41,5.83)+.27*flightRush
  const range=lerp(follow,clamp(1.59*1.61/camera.aspect,1.48,2.52),lean)*scale
  const pitch=clamp(lerp(flightPitch,-.195,lean)+elevation,-1.42,1.21)
  const aim=(1-orbitWeight)*lerp(.519,.10,lean)*scale
  const side=(1-orbitWeight)*lateral*(1-lean)
  origin.copy(pos);origin.y+=lerp(.061*lean+.045*orbitWeight,.119+.084*lean+bob*.19,eyeMix)
  arm.set(-sin(bearing)*range*cos(pitch)+cos(bearing)*side,-sin(pitch)*range+aim,cos(bearing)*range*cos(pitch)+sin(bearing)*side)
  const full=arm.length(),safe=room(boxes,count,origin,arm)*full
  // Only damp recovery from an obstruction, not the eased camera path.
  extension=min(safe/full,cut?1:damp(extension,1,7,dt))
  const ratio=extension
  distance=full*ratio
  arm.multiplyScalar(ratio*(1-eyeMix))
  arm.x+=sin(bearing)*.232*eyeMix
  arm.z-=cos(bearing)*.232*eyeMix
  camera.position.copy(origin).addScaledVector(arm,eyeMix>0?room(boxes,count,origin,arm):1)
  camera.rotation.set(lerp(pitch,eyePitch,eyeMix),-bearing+side*.192*(1-eyeMix),lerp((1-orbitWeight)*.103,.22,eyeMix)*bank*(1-lean),'YXZ')
  camera.fov=lerp(lerp(59+7.2*flightRush,49,lean),eyeFov,eyeMix)
  camera.updateProjectionMatrix();cut=false
  return lerp(ratio,1,eyeMix)
 }
 return {reset,center,toggle,faceWalk,orbitBy,zoomBy,groundLook,update,
  get first(){return first},get eyeMix(){return eyeMix},get bearing(){return base+angle},get walkTarget(){return following?base:null},get walkBearing(){return walkYaw},
  get active(){return orbit},get data(){return {first,eyeMix,perchMix:lean,fov:camera.fov,orbit,angle:wrap(angle),elevation,pitch:camera.rotation.x,distance:distance*(1-eyeMix),zoom:scale,bearing:base+angle,walkAxis:walkYaw}}}
}
