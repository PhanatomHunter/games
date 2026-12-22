// World-space waypoints stay fixed while the renderer rebases its origin.
// Each junction is 34 m from its neighbours. Scan the actual extended
// balconies, awnings and crosswalks since those can intrude into a lane.
const {min,max,abs,sin,cos,atan2,hypot,round,PI}=Math
const angle=x=>atan2(sin(x),cos(x))
const clamp=(x,a,b)=>min(b,max(a,x))

export function makePilot(blocks,seed){
 let goal,phase,leg,delay,blocked,desired,climb,pace,timeout,visits
 const boxes=[]
 function reset(){
  goal=null;phase=leg=delay=blocked=climb=pace=0;visits=[]
 }
 reset()

 function choose(x,y,z,h){
  const cx=round(x/34),cz=round(z/34)
  // Alternate a few longer glides with a bank into a new street.
  const signature=sin(seed*.41+leg*1.74)
  const preferred=leg%3===1||leg%5===4?(signature<0?-1:1)*PI*.5:0
  let best=-Infinity
  for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){
   const dx=i*34-x,dz=j*34-z,dist=hypot(dx,dz)
   if(dist<6.1||dist>43)continue
   const key=i+','+j,delta=angle(atan2(dx,-dz)-h)
   // In a passage, first reach one of its two ends before banking.
   const diagonal=min(abs(dx),abs(dz))
   let score=cos(delta-preferred)*1.28+.52*cos(delta)-max(0,diagonal-6)*.34
   if(visits.includes(key))score-=3
   if(score<=best)continue
   best=score
   goal={x:i*34,z:j*34,y:y+(leg?8.3*sin(leg*1.16+seed*.07)+2.4*cos(leg*.45):0),key}
  }
  timeout=10
  leg++
 }
 // Store only solids in the sensing volume, relative to the bird.
 function scan(x,y,z){
  boxes.length=0
  for(const b of blocks.values()){
   const a=b.bounds
   if(!a)continue
   const u=b.x*34+17-x,v=b.y*26-y,w=b.z*34+17-z
   if(abs(u)>49||abs(w)>49||v>15||v< -42)continue
   for(let i=0;i<a.length;i+=6){
    const x0=u+a[i],x1=u+a[i+3],y0=v+a[i+1],y1=v+a[i+4],z0=w+a[i+2],z1=w+a[i+5]
    if(x0>21||x1< -21||z0>21||z1< -21||y0>13||y1< -13)continue
    boxes.push(x0,y0,z0,x1,y1,z1)
   }
  }
 }
 // Sweep a padded flight volume. Slab parameters are metres along
 // the horizontal ray. An initially overlapped margin may be exited.
 function clear(yaw,slope,range,pad){
  const dx=sin(yaw),dz=-cos(yaw),ix=1/(dx||1e-9),iy=1/(slope||1e-9),iz=1/(dz||1e-9)
  const px=.39+pad,py=.24+pad*.68
  for(let i=0;i<boxes.length;i+=6){
   const a=(boxes[i]-px)*ix,b=(boxes[i+3]+px)*ix
   const c=(boxes[i+1]-py)*iy,d=(boxes[i+4]+py)*iy
   const e=(boxes[i+2]-px)*iz,f=(boxes[i+5]+px)*iz
   const start=max(min(a,b),min(c,d),min(e,f))
   if(start<0||start>=range)continue
   if(start<=min(max(a,b),max(c,d),max(e,f)))range=start
  }
  return range
 }
 function plan(x,y,z,h,state){
  scan(x,y,z)
  const dx=goal.x-x,dz=goal.z-z,dist=hypot(dx,dz)
  // Compensate for the response time of wing_tick, with a shorter
  // horizon at junctions so a bank cuts only the inside of a corner.
  const bearing=atan2(dx-state[3]*.23,-dz+state[5]*.23)
  const slope=clamp((goal.y-y-state[4]*.13)/max(dist,8),-.42,.42)
  const range=min(18,dist+1.5)
  let best=-Infinity,chosen=0,open=0
  // An elevated dwelling may span the entire lane. Include level flight
  // and allow either climb or dive even when the next junction is steeply
  // below/above us. The candidates still obey the absolute pitch limit.
  const options=[0,-slope,.13,-.13,.27,-.27,.41,-.41,.55,-.55,.7,-.7,.85,-.85,1,-1]
  for(const turn of [0,.15,-.15,.32,-.32,.59,-.59,1.04,-1.04,1.58,-1.58,2.19,-2.19,PI]){
   if(best>range-.4*abs(turn)*range)break
   const yaw=bearing+turn
   for(const lift of options){
    const pitch=slope+lift
    if(abs(pitch)>.61)continue
    const safe=clear(yaw,pitch,range,.76)
    const free=safe===range?safe:clear(yaw,pitch,range,0)
    const value=safe*.62+free*.38-range*(.40*abs(turn)+.29*abs(lift))
      -.30*abs(pitch-climb)-.29*abs(angle(yaw-h))
    if(value>best){best=value;desired=yaw;chosen=pitch;open=free}
   }
   if(open>=range&&abs(turn)>=.59)break
  }
  // A wing-length probe into the current turn also catches a wall
  // directly ahead when automatic flight is engaged at high speed.
  const front=clear(h,climb,6,0)
  pace=min(8.6+.83*sin(phase*.56),max(1.1,front*2.26),max(1.4,open*1.65))
  if(dist<10)pace=min(pace,5.9+.6*(dist-6))
  climb=chosen
 }
 function steer(dt,pos,origin,h,state){
  phase+=dt;delay-=dt
  const x=pos.x+origin.x,y=pos.y+origin.y,z=pos.z+origin.z
  if(goal&&hypot(goal.x-x,goal.z-z)<6.1){
   visits.push(goal.key)
   if(visits.length>14)visits.shift()
   goal=null
  }
  if(state[9]>.08&&hypot(state[3],state[5])<1.9)blocked+=dt
  else blocked=0
  timeout-=dt
  if(blocked>.65||timeout<=0){
   // If the bird entered a deep recess, look back to the last crossing.
   visits=[];blocked=0
   choose(x,y,z,h+PI);delay=0
  }
  if(!goal){choose(x,y,z,h);delay=0}
  if(delay<=0){plan(x,y,z,h,state);delay=.135}
  const diff=angle(desired-h)
  const turn=clamp(diff*2.48,-1,1)
  const speed=pace*clamp(1.-.65*abs(diff),.07,1.)
  const rise=clamp(speed*climb,-5.3,5.3)
  return {turn,speed,rise}
 }
 return {steer,reset,get target(){return goal}}
}

