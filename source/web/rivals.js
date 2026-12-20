import {spring,trackingSpring,smoothControls,safeAdvance,stoppingRoom,interpolatePose} from './rival-motion.js'
import {previewSpeed,passingRoom,closestApproach,flowingAim} from './driving-intelligence.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
const NAMES=['DUST FOX','REDLINE','SAND VIPER']
export class HeightCache{
 constructor(ground,limit=2048){this.ground=ground;this.limit=limit;this.cells=new Map();this.misses=0}
 at(x,z){const ix=Math.round(x/2),iz=Math.round(z/2),key=ix+','+iz;let y=this.cells.get(key);if(y===undefined){y=this.ground(ix*2,iz*2);if(!Number.isFinite(y))y=0;this.cells.set(key,y);this.misses++;if(this.cells.size>this.limit)this.cells.delete(this.cells.keys().next().value)}return y}
 smooth(x,z){const ix=Math.floor(x/2)*2,iz=Math.floor(z/2)*2,u=(x-ix)/2,v=(z-iz)/2,a=this.at(ix,iz),b=this.at(ix+2,iz),c=this.at(ix,iz+2),d=this.at(ix+2,iz+2);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v}
}
export class RivalField{
 constructor({points,start,ground,count=3,pace=4.2,navigation=null,difficulty='normal'}){
  this.navigation=navigation;this.difficulty=difficulty;this.points=points;this.start=start;this.heights=new HeightCache(ground);this.elapsed=0;this.accum=0;this.ticks=0;this.pace=pace
  this.prefix=[0];let last=start
  for(const p of points){this.prefix.push(this.prefix.at(-1)+Math.hypot(p.x-last.x,p.z-last.z));last=p}
  this.length=this.prefix.at(-1)
  this.speedPaths=navigation?.paths.map((path,i)=>path?[...path,...(navigation.paths[i+1]?.slice(1,4)||[])]:null)
  const first=points[0],heading=Math.atan2(first.x-start.x,first.z-start.z)
  this.cars=Array.from({length:clamp(count,1,3)},(_,i)=>{const lane=(i%2?1:-1)*(2.4+Math.floor(i/2)*.5),back=5+Math.floor(i/2)*4
   const x=start.x+Math.cos(heading)*lane-Math.sin(heading)*back,z=start.z-Math.sin(heading)*lane-Math.cos(heading)*back
   return {id:i,name:NAMES[i],kind:['buggy','supercar','scout'][i],x,z,prevX:x,prevZ:z,prevYaw:heading,drawX:x,drawZ:z,drawYaw:heading,y:this.heights.at(x,z),yaw:heading,yawRate:0,acceleration:0,heightVelocity:0,pitchVelocity:0,rollVelocity:0,lift:new Float32Array(4),prevLift:new Float32Array(4),drawLift:new Float32Array(4),pitch:0,roll:0,speed:0,spin:0,prevSpin:0,drawSpin:0,steer:0,prevSteer:0,drawSteer:0,gate:0,progress:0,finishTime:null,pace:pace*([1,1.02,.94][i])*({easy:.95,normal:1.2,pro:1.45}[difficulty]||1),lane,braking:false,pathAt:0,pathOverride:null,mode:'RACING',intent:'HOLD LINE',stuckTime:0,reverseFor:0,anchorX:x,anchorZ:z,watchTime:0,recoveries:0,overtakes:0,passSide:i%2?1:-1,passFor:0,lastLead:null,guideAfter:0,guideGate:-1,recoveryPath:null,aggression:[.8,1,.65][i]}
  })
  if(navigation?.grid)for(const c of this.cars){const id=navigation.grid.nearest(c,15);if(id>=0){const p=navigation.grid.point(id);c.x=c.prevX=c.drawX=p.x;c.z=c.prevZ=c.drawZ=p.z;c.y=this.heights.at(c.x,c.z)}}
  if(navigation?.grid)for(const c of this.cars){const path=navigation.paths[0]||[];let aim=path[0];for(const p of path){if(!navigation.grid.visible(c,p))break;aim=p;if(Math.hypot(p.x-c.x,p.z-c.z)>12)break}if(aim&&Math.hypot(aim.x-c.x,aim.z-c.z)>.5)c.yaw=c.prevYaw=c.drawYaw=Math.atan2(aim.x-c.x,aim.z-c.z)}
 }
 // Fixed 20 Hz decisions; no additional WASM worlds, timers or network AI.
 update(dt,player=null){
  if(!(dt>0)||!Number.isFinite(dt))return
  this.accum=Math.min(.25,this.accum+dt)
  while(this.accum>=.05-1e-9){this.accum-=.05;this.elapsed+=.05;this.ticks++;for(const car of this.cars){car.prevX=car.x;car.prevZ=car.z;car.prevYaw=car.yaw;car.prevSpin=car.spin;car.prevSteer=car.steer;car.prevY=car.y;car.prevPitch=car.pitch;car.prevRoll=car.roll;car.prevLift.set(car.lift);this.step(car,.05,player)}}
  const blend=clamp(this.accum/.05,0,1);for(const c of this.cars)interpolatePose(c,blend)
 }
 step(c,dt,player){
  if(this.navigation)return this.smartStep(c,dt,player)
  if(c.finishTime!==null)return
  let target=this.points[c.gate];if(!target)return
  const previous=c.gate?this.points[c.gate-1]:this.start,dx=target.x-c.x,dz=target.z-c.z,d=Math.hypot(dx,dz)
  const segx=target.x-previous.x,segz=target.z-previous.z,len=Math.hypot(segx,segz)||1
  const projection=((c.x-previous.x)*segx+(c.z-previous.z)*segz)/(len*len)
  const cross=Math.abs((c.x-previous.x)*segz-(c.z-previous.z)*segx)/len
  if(d<9||(projection>=1&&cross<15)){
   c.gate++;if(c.gate>=this.points.length){c.progress=this.length;c.speed=0;c.finishTime=this.elapsed;return}
   target=this.points[c.gate]
  }
  const prev=c.gate?this.points[c.gate-1]:this.start
  const tx=target.x-c.x,tz=target.z-c.z,dist=Math.hypot(tx,tz)||1
  let desired=Math.atan2(tx,tz)
  // Gentle lane separation, plus reactive local avoidance. Never speed-rubber-band to the player.
  let offset=c.lane*Math.min(1,dist/22)
  if(player){const ax=player.x-c.x,az=player.z-c.z;if(Math.hypot(ax,az)<6&&ax*Math.sin(c.yaw)+az*Math.cos(c.yaw)>0)offset+=c.id%2?2:-2}
  desired=Math.atan2(tx+Math.cos(desired)*offset,tz-Math.sin(desired)*offset)
  const turn=angle(desired-c.yaw);c.yaw+=clamp(turn,-1.7*dt,1.7*dt);c.steer=clamp(turn,-.55,.55)
  const aheadY=this.heights.at(c.x+Math.sin(c.yaw)*4,c.z+Math.cos(c.yaw)*4)
  const grade=Math.abs(aheadY-c.y)/4
  const next=this.points[c.gate+1],corner=next?Math.abs(angle(Math.atan2(next.x-target.x,next.z-target.z)-desired)):0
  let goal=c.pace*(.68+.32*Math.cos(this.elapsed*.12+c.id))
  goal*=clamp(1-grade*.65,.3,1)*clamp(1-Math.abs(turn)*.36,.3,1)
  if(dist<22)goal*=clamp(1-corner*.17,.48,1)
  c.braking=goal<c.speed-.3;c.speed+=clamp(goal-c.speed,-4*dt,2.1*dt)
  c.x+=Math.sin(c.yaw)*c.speed*dt;c.z+=Math.cos(c.yaw)*c.speed*dt;c.spin=angle(c.spin+c.speed*dt/.59)
  this.suspension(c,dt)
  const sx=target.x-prev.x,sz=target.z-prev.z,l=Math.hypot(sx,sz)||1
  const t=clamp(((c.x-prev.x)*sx+(c.z-prev.z)*sz)/(l*l),0,1)
  c.progress=Math.max(c.progress,this.prefix[c.gate]+t*l)
 }
 smartStep(c,dt,player){
  if(c.finishTime!==null){if(Math.abs(c.speed)>.01){smoothControls(c,0,0,dt);const distance=safeAdvance(c,dt,this.navigation.grid);c.spin=angle(c.spin+distance/.59);this.suspension(c,dt)}return}
  const nav=this.navigation,grid=nav.grid,gate=this.points[c.gate];if(!gate)return
  if(Math.hypot(c.x-gate.x,c.z-gate.z)<8){
   c.gate++;c.pathAt=0;c.pathOverride=null;c.stuckTime=0
   if(c.gate===this.points.length){c.progress=this.length;c.finishTime=this.elapsed;c.mode='FINISHED';c.intent='FINISHED';return}
  }
  if(c.guideGate===c.gate||c.recoveries-c.guideAfter>=3)return this.guidedStep(c,dt)
  const target=this.points[c.gate],path=c.pathOverride||nav.paths[c.gate]||[target]
  while(c.pathAt<path.length-1&&(Math.hypot(c.x-path[c.pathAt].x,c.z-path[c.pathAt].z)<1.1||(Math.hypot(c.x-path[c.pathAt].x,c.z-path[c.pathAt].z)<3.8&&grid.visible(c,path[c.pathAt+1]))))c.pathAt++
  // Corner-cutting is allowed only when the sampled collider corridor is clear.
  if(c.pathAt<path.length-1&&grid.visible(c,path[c.pathAt+1]))c.pathAt++
  const point=path[Math.min(c.pathAt,path.length-1)],nextPoint=path[c.pathAt+1]||(!c.pathOverride?nav.paths[c.gate+1]?.[1]:null)
  let aim=flowingAim(c,point,nextPoint,grid),desired=Math.atan2(aim.x-c.x,aim.z-c.z),gap=grid.clearance(c.x,c.z)
  let goal=previewSpeed(c,c.pathOverride?path:(this.speedPaths[c.gate]||path),c.pathAt,c.pace),intent='RACING LINE';c.plannedSpeed=goal
  const peers=this.cars.filter(other=>other!==c&&other.finishTime===null)
  if(player)peers.push({id:99,x:player.x,z:player.z,speed:player.speed||0,yaw:player.yaw??desired})
  let leader=null,leadDistance=Infinity
  for(const other of peers){const dx=other.x-c.x,dz=other.z-c.z,ahead=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),side=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw);if(ahead>0&&ahead<leadDistance&&Math.abs(side)<3.1){leader=other;leadDistance=ahead}}
  c.passFor=Math.max(0,c.passFor-dt)
  if(c.passFor>0&&c.lastLead!==null){const remembered=peers.find(p=>p.id===c.lastLead);if(remembered){const forward=(remembered.x-c.x)*Math.sin(c.yaw)+(remembered.z-c.z)*Math.cos(c.yaw);if(forward< -5){c.overtakes++;c.lastLead=null;c.passFor=0}else if(!leader&&Math.hypot(remembered.x-c.x,remembered.z-c.z)<22){leader=remembered;leadDistance=Math.max(0,forward)}}}
  if(leader&&leadDistance<Math.max(13,c.speed*1.5)&&(leader.speed<c.pace*.96||c.passFor>0)){
   if(c.passFor<=0){const left={x:c.x+Math.cos(desired)*4+Math.sin(desired)*10,z:c.z-Math.sin(desired)*4+Math.cos(desired)*10},right={x:c.x-Math.cos(desired)*4+Math.sin(desired)*10,z:c.z+Math.sin(desired)*4+Math.cos(desired)*10};const ls=grid.visible(c,left,1.7)&&passingRoom(c,left,peers.filter(p=>p!==leader)),rs=grid.visible(c,right,1.7)&&passingRoom(c,right,peers.filter(p=>p!==leader))
    if(ls||rs){c.passSide=ls&&rs?c.passSide:ls?1:-1;c.passFor=2.4;c.lastLead=leader.id}
   }
   if(c.passFor>0){const d=Math.max(7,Math.min(13,c.speed*1.1)),pass={x:leader.x+Math.sin(desired)*d+Math.cos(desired)*c.passSide*3.8,z:leader.z+Math.cos(desired)*d-Math.sin(desired)*c.passSide*3.8}
    if(grid.visible(c,pass)&&passingRoom(c,pass,peers.filter(p=>p!==leader))){desired=Math.atan2(pass.x-c.x,pass.z-c.z);intent=c.passSide>0?'PASS LEFT':'PASS RIGHT';goal*=1+.04*c.aggression}else c.passFor=0
   }
   if(c.passFor<=0){goal=Math.min(goal,Math.max(0,leader.speed+(leadDistance-6)*.55));intent='FOLLOWING'}
   if(leadDistance<3.0&&(leader.id===99||c.id>leader.id)){goal=0;intent='YIELDING'}
  }else if(c.lastLead!==null&&c.passFor<=0){const other=peers.find(p=>p.id===c.lastLead);if(other&&(other.x-c.x)*Math.sin(c.yaw)+(other.z-c.z)*Math.cos(c.yaw)<-2)c.overtakes++;c.lastLead=null}
  // Separation predicts nearby traffic positions instead of treating cars as scenery.
  for(const other of peers){const dx=other.x-c.x,dz=other.z-c.z,d=Math.hypot(dx,dz),prediction=closestApproach(c,other),t=prediction.time,fx=prediction.x,fz=prediction.z,future=prediction.distance,predicted=d<Math.max(14,c.speed*1.8)&&t>.12&&future<3.2
   const ahead=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),side=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw),parallel=Math.abs(angle((other.yaw||0)-c.yaw))<.5
   if(predicted&&d>.01){const away=Math.atan2(-fx,-fz);desired+=clamp(angle(away-desired),-.7,.7)*.6
    if(other.id===99||c.id>other.id||parallel&&ahead>0)goal=Math.min(goal,Math.max(0,(d-4)*.6));intent='PREDICTIVE YIELD'
   }else if(d<4.4&&d>.01){
    // Cars alongside or behind must not impose a walking-speed cap on
    // the car in front. Keep lateral room without a mutual-yield convoy.
    if(Math.abs(side)>.2)desired-=Math.sign(side)*.22*(1-d/4.4)
    if(Math.abs(side)<2.7&&ahead>-.5){goal=Math.min(goal,Math.max(0,(d-2.7)*2));intent='GIVING ROOM'}
   }
  }
  let turn=angle(desired-c.yaw)
  goal*=clamp(Math.cos(Math.min(Math.PI/2,Math.abs(turn))),.12,1)
  const y=this.heights.at(c.x,c.z),ahead=this.heights.at(c.x+Math.sin(c.yaw)*3,c.z+Math.cos(c.yaw)*3),grade=Math.abs(ahead-y)/3
  goal*=clamp(1-grade*.55,.4,1)
  // Choose a clear swept corridor. Never force a straight line through a blocked grid cell.
  const reach=Math.max(3,Math.min(9,c.speed*.7+2)),current=c.yaw
  let chosen=null,best=Infinity
  for(const offset of [0,.3,-.3,.65,-.65,1.05,-1.05,1.5,-1.5,2.1,-2.1,3.14]){const heading=desired+offset,p={x:c.x+Math.sin(heading)*reach,z:c.z+Math.cos(heading)*reach};if(!grid.visible(c,p))continue;const score=Math.abs(offset)*1.3+Math.abs(angle(heading-current))*.2;if(score<best){best=score;chosen=heading}if(offset===0)break}
  if(chosen===null){for(const offset of [0,.6,-.6,1.2,-1.2,2,-2,3.14]){const heading=desired+offset,p={x:c.x+Math.sin(heading)*1.1,z:c.z+Math.cos(heading)*1.1};if(grid.visible(c,p)){chosen=heading;goal=Math.min(goal,1.2);break}}}
  if(chosen!==null){if(Math.abs(angle(chosen-desired))>.2){intent='AVOIDING OBSTACLE';goal*=.65}desired=chosen;turn=angle(desired-c.yaw)}
  else {goal=0;intent='REPLANNING';const fresh=grid.path(c,target,16);if(fresh){c.pathOverride=fresh;c.pathAt=Math.min(1,fresh.length-1);aim=fresh[c.pathAt];desired=Math.atan2(aim.x-c.x,aim.z-c.z);turn=angle(desired-c.yaw)}}
  c.watchTime+=dt
  if(c.watchTime>=2.5){const moved=Math.hypot(c.x-c.anchorX,c.z-c.anchorZ);if(moved<.7){c.stuckTime+=c.watchTime}else c.stuckTime=0;c.watchTime=0;c.anchorX=c.x;c.anchorZ=c.z}
  if(c.stuckTime>=2.5&&c.reverseFor<=0){c.reverseFor=1.15;c.recoveries++;c.stuckTime=0;c.pathOverride=grid.path(c,target,18)||c.pathOverride;c.pathAt=0}
  c.mode=c.reverseFor>0?'RECOVERING':intent.startsWith('PASS')?'OVERTAKING':intent==='PREDICTIVE YIELD'||intent==='GIVING ROOM'?'YIELDING':intent==='FOLLOWING'||intent==='YIELDING'?'FOLLOWING':intent==='AVOIDING OBSTACLE'?'AVOIDING':'RACING'
  if(c.reverseFor>0){c.reverseFor-=dt;goal=-1.7;turn=-c.passSide*.8;intent='REVERSING / REPLAN'}
  goal=goal<0?goal:Math.min(goal,stoppingRoom(c,grid,turn))
  smoothControls(c,turn,goal,dt)
  const distance=safeAdvance(c,dt,grid)
  c.replanCooldown=Math.max(0,(c.replanCooldown||0)-dt)
  if(c.blockedThisStep&&c.replanCooldown<=0){const fresh=grid.path(c,target,18);c.replanCooldown=.7;if(fresh){c.pathOverride=fresh;c.pathAt=0;intent='LOCAL OBSTACLE REPLAN'}}
  if(c.speed===0&&Math.abs(distance)<.00001&&goal>0){c.mode='AVOIDING';intent='BLOCKED / REPLAN'}
  c.spin=angle(c.spin+distance/.59);c.intent=intent
  this.suspension(c,dt)
  const prev=c.gate?this.points[c.gate-1]:this.start,dx=target.x-prev.x,dz=target.z-prev.z,l=Math.hypot(dx,dz)||1,t=clamp(((c.x-prev.x)*dx+(c.z-prev.z)*dz)/(l*l),0,1)
  c.progress=Math.max(c.progress,this.prefix[c.gate]+t*l)
 }
 guidedStep(c,dt){
  const grid=this.navigation.grid,target=this.points[c.gate]
  if(c.guideGate!==c.gate){c.guideGate=c.gate;c.guideAfter=c.recoveries;c.recoveryPath=grid.path(c,target,18);c.recoveryAt=0}
  const path=c.recoveryPath;if(!path){c.mode='BLOCKED';c.speed=0;return}
  let point=path[c.recoveryAt],distance=Math.hypot(point.x-c.x,point.z-c.z)
  if(distance<.35&&c.recoveryAt<path.length-1){c.recoveryAt++;point=path[c.recoveryAt];distance=Math.hypot(point.x-c.x,point.z-c.z)}
  const desired=Math.atan2(point.x-c.x,point.z-c.z),turn=angle(desired-c.yaw)
  const goal=Math.abs(turn)>.5?0:Math.min(3.8,c.pace*.55,distance*2)
  smoothControls(c,turn,Math.min(goal,stoppingRoom(c,grid,turn)),dt)
  const travel=safeAdvance(c,dt,grid)
  if(c.blockedThisStep){c.recoveryPath=grid.path(c,target,18);c.recoveryAt=0}
  c.spin=angle(c.spin+travel/.59);c.mode='RECOVERING';c.intent='CAREFUL RECOVERY LINE';c.braking=true
  this.suspension(c,dt)
  const prev=c.gate?this.points[c.gate-1]:this.start,dx=target.x-prev.x,dz=target.z-prev.z,l=Math.hypot(dx,dz)||1,t=clamp(((c.x-prev.x)*dx+(c.z-prev.z)*dz)/(l*l),0,1);c.progress=Math.max(c.progress,this.prefix[c.gate]+t*l)
 }
 suspension(c,dt){
  const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),heights=[],h=this.heights.smooth(c.x,c.z)
  for(const [x,z] of [[1.06,1.38],[-1.06,1.38],[1.06,-1.62],[-1.06,-1.62]])heights.push(this.heights.smooth(c.x+x*cos+z*sin,c.z-x*sin+z*cos))
  const groundPitch=Math.atan2((heights[2]+heights[3]-heights[0]-heights[1])*.5,3),groundRoll=Math.atan2((heights[0]+heights[2]-heights[1]-heights[3])*.5,2.12)
  const pitch=clamp(groundPitch+clamp(-(c.acceleration||0)*.008,-.04,.04),-.7,.7),roll=clamp(groundRoll+clamp(-(c.yawRate||0)*c.speed*.004,-.06,.06),-.7,.7)
  const ys=trackingSpring(c.y,c.heightVelocity||0,c.lastTerrainHeight??h,h,15,dt),ps=spring(c.pitch,c.pitchVelocity||0,pitch,12,dt),rs=spring(c.roll,c.rollVelocity||0,roll,12,dt)
  c.y=ys.value;c.heightVelocity=ys.velocity;c.lastTerrainHeight=h;c.pitch=ps.value;c.pitchVelocity=ps.velocity;c.roll=rs.value;c.rollVelocity=rs.velocity
  const hubs=[[1.06,1.38],[-1.06,1.38],[1.06,-1.62],[-1.06,-1.62]],blend=1-Math.exp(-dt*16)
  for(let i=0;i<4;i++){const [x,z]=hubs[i],plane=c.y-z*Math.sin(c.pitch)+x*Math.sin(c.roll);c.lift[i]+=(clamp(heights[i]-plane,-.22,.22)-c.lift[i])*blend}
 }
 playerProgress(gate,x,z){if(gate>=this.points.length)return this.length;const a=gate?this.points[gate-1]:this.start,b=this.points[gate],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(l*l),0,1);return this.prefix[gate]+l*t}
 placing(gate,x,z){const p=this.playerProgress(gate,x,z);return 1+this.cars.filter(c=>c.finishTime!==null||c.progress>p+.5).length}
 finishPlace(seconds){return 1+this.cars.filter(c=>c.finishTime!==null&&c.finishTime<=seconds).length}
 get stats(){return {cars:this.cars.length,ticks:this.ticks,terrainCache:this.heights.cells.size,terrainSamples:this.heights.misses,rateHz:20,navigation:!!this.navigation,recoveries:this.cars.reduce((n,c)=>n+c.recoveries,0),overtakes:this.cars.reduce((n,c)=>n+c.overtakes,0)}}
}
