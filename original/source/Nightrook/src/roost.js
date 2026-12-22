import * as T from 'three'
import {roofSurfaces} from './engine/roof-contact.js'
const V=T.Vector3
const {sin,cos,min,max,hypot,atan2,abs,PI}=Math
export const foot=.26
export const wrap=a=>atan2(sin(a),cos(a))
export const ease=(t)=>t*t*(3-2*t)
const pad=.36
// A path is tested against the swept body, including the full clearance
// used by the flight solver. Local anchors are converted once to world metres.
function clear(a,b,boxes,support){
 const x0=min(a.x,b.x)-.4,x1=max(a.x,b.x)+.4
 const y0=min(a.y,b.y)-.245,y1=max(a.y,b.y)+.42
 const z0=min(a.z,b.z)-.4,z1=max(a.z,b.z)+.4
 for(const v of boxes){
  if(v===support)continue
  if(x1<v[0]||y1<v[1]||z1<v[2]||x0>v[3]||y0>v[4]||z0>v[5])continue
  let lo=0,hi=1
  for(let j=0;j<3;j++){
   const p=a.getComponent(j),d=b.getComponent(j)-p
   const n=v[j]-(j===1?.238:.389),f=v[j+3]+(j===1?.238:.389)
   if(abs(d)<1e-7){if(p<n||p>f){lo=2;break}}
   else {const enter=(n-p)/d,exit=(f-p)/d;lo=max(lo,min(enter,exit));hi=min(hi,max(enter,exit))}
   if(lo>hi)break
  }
  if(lo<=hi)return false
 }
 return true
}
function landingSite(blocks,pos,origin,heading){
 const start=pos.clone().add(origin),list=[],boxes=[],limit=start.y>35?78:28
 const frontX=sin(heading),frontZ=-cos(heading)
 for(const b of blocks.values()){
  const dx=b.x*34+17,dy=b.y*26,dz=b.z*34+17
  if(abs(dx-start.x)>limit+32||abs(dz-start.z)>limit+32||abs(dy+13-start.y)>limit+18)continue
  function record(a,i){
   return [a[i]+dx,a[i+1]+dy,a[i+2]+dz,a[i+3]+dx,a[i+4]+dy,a[i+5]+dz]
  }
  if(!b.bounds)continue
  const byIndex=[]
  for(let j=0;j<b.bounds.length;j+=6){
   const box=record(b.bounds,j)
   if(box[0]<start.x+limit+1&&box[3]>start.x-limit-1&&box[2]<start.z+limit+1&&box[5]>start.z-limit-1&&box[4]>=start.y-limit&&box[1]<=start.y+limit){
    boxes.push(box);byIndex[j/6]=box
   }
  }
  function sample(box,surface=null){
   const w=box[3]-box[0],d=box[5]-box[2]
   const roof=surface?surface.kind!=='awning':box[4]-box[1]>.25
   const margin=surface ? .51 : .92
   if(w<=margin*2||d<=margin*2||abs(start.y-box[4])>limit+2)return
   // Retain the existing flat terrace choices. On a pitched roof include
   // the point directly under the bird and tighter samples around equipment.
   const spacing=surface?1.09:1.65,nx=Math.ceil(w/spacing),nz=Math.ceil(d/spacing)
   function offer(x,z){
    const px=x-start.x,pz=z-start.z
    if(px*px+pz*pz>limit*limit)return
    const y=(surface?surface.height(x,z):box[4])+foot,py=y-start.y
    const dist=hypot(px,py,pz)
    if(!Number.isFinite(y)||dist>limit)return
    const edge=min(x-box[0],z-box[2],box[3]-x,box[5]-z)
    const bias=surface?(roof?4.48:.26):roof?2.3:0
    const cost=dist+.15*max(0,py)+.65*max(0,-frontX*px-frontZ*pz)
       +2.4*max(0,(surface ? .89 : 1.66)-edge)-.25*min(edge,2.4)-bias
    list.push({box,to:new V(x,y,z),cost,roof,dist,surface,kind:surface?.kind??(roof?'terrace':'deck')})
   }
   if(surface)offer(max(box[0]+margin,min(box[3]-margin,start.x)),max(box[2]+margin,min(box[5]-margin,start.z)))
   for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
    offer(box[0]+margin+(w-2*margin)*k/nx,box[2]+margin+(d-2*margin)*j/nz)
   }
  }
  if(b.decks)for(let i=0;i<b.decks.length;i+=6)sample(record(b.decks,i))
  for(const roof of roofSurfaces(b,dx,dy,dz,byIndex))sample(roof.box,roof)
 }
 list.sort((a,b)=>a.cost-b.cost)
 const open=[]
 for(const c of list){
  const t=c.to,up=t.clone();up.y+=.84
  // Ignore only this sheet for the final vertical descent. Never cross
  // it when coming from below, or ignore a different roof or equipment.
  if(c.surface)up.y=max(up.y,c.box[4]+.66)
  if(!clear(t,up,boxes,c.surface?.box))continue
  const apex=up.clone();apex.y=max(apex.y,start.y+.09)
  // Approach side-on and flare, or clear an edge from above. For a
  // long dive, keep the final descent over the roof vertical.
  if(clear(start,up,boxes))return {...c,points:[start,up,t]}
  if(clear(start,apex,boxes)&&clear(apex,up,boxes))return {...c,points:[start,apex,t]}
  if(!c.surface&&clear(start,t,boxes))return {...c,points:[start,t]}
  if(open.length<60)open.push({...c,up})
  if(open.length>=60)break
 }
 // Around an overhang: first get clear of the wall, then fly in from the lane.
 for(let length of [1.9,4,7,11])for(let dir=0;dir<8;dir++){
  const p=start.clone().add(new V(length*sin(dir*PI/4),0,-length*cos(dir*PI/4)))
  if(!clear(start,p,boxes))continue
  for(const c of open){
   const q=p.clone();q.y=c.up.y
   if(clear(p,q,boxes)&&clear(q,c.up,boxes))return {...c,points:[start,p,q,c.up,c.to]}
  }
 }
 return null
}
export function makeRoost(world,lib,wing,state){
 let departure=null
 let site=null,phase='fly',elapsed=0,duration=0,step=0,walk=0,blend=0,launch=0
 function reset(){
  departure=null
  site=null;phase='fly';elapsed=duration=step=walk=blend=launch=0
 }
 function land(pos,origin,yaw){
  if(phase!=='fly')return false
  const candidate=landingSite(world.blocks,pos,origin,yaw)
  if(!candidate)return false
  departure=null;site=candidate;phase='landing';elapsed=walk=step=launch=0
  const path=site.points
  site.lengths=[0]
  for(let i=1;i<path.length;i++)site.lengths.push(site.lengths[i-1]+path[i].distanceTo(path[i-1]))
  duration=1.12+site.lengths.at(-1)/8.2
  state.fill(0,3)
  return true
 }
 function takeoff(){
  if(phase==='fly')return
  departure=site?.surface
  phase='fly';site=null;walk=0;launch=.76
  state.fill(0,3);state[4]=3.4
 }
 function tick(dt,pos,origin,heading,count,x,z,face,walkTarget){
  const prev=pos.clone()
  if(phase==='landing'){
   elapsed=min(elapsed+dt,duration)
   // The supporting toes touch the roof before the primaries fold.
   const t=min(1,elapsed/(duration-.30))
   const distances=site.lengths,points=site.points,s=distances.at(-1)*(1-(1-t)**1.46)
   let i=1
   while(i<distances.length-1&&distances[i]<s)i++
   const f=(s-distances[i-1])/max(.000001,distances[i]-distances[i-1])
   pos.lerpVectors(points[i-1],points[i],min(1,f)).sub(origin)
   const dx=pos.x-prev.x,dz=pos.z-prev.z
   if(hypot(dx,dz)>.0001)heading+=wrap(atan2(dx,-dz)-heading)*(1-Math.exp(-dt*8))
   pos.toArray(state);state.fill(0,3)
   blend=ease(T.MathUtils.clamp(1-(duration-elapsed)/.62,0,1))
   if(elapsed>=duration){
    phase='walk';blend=1;pos.copy(site.to).sub(origin);pos.toArray(state)
   }
  }else if(phase==='walk'){
   const [l,,a,r,,b]=site.box
   const mag=max(1,hypot(x,z))
   lib.ground_step(wing,1.46*x/mag,1.46*z/mag,dt,l+pad-origin.x,a+pad-origin.z,r-pad-origin.x,b-pad-origin.z,count)
   pos.fromArray(state)
   if(site.surface){
    // Integrate horizontal motion in the same Rust sweeps used on terraces,
    // then constrain height to the visual triangles at the resolved point.
    const height=site.surface.height(pos.x+origin.x,pos.z+origin.z)
    if(Number.isFinite(height))pos.y=height+foot-origin.y
    else {pos.copy(prev);state[3]=state[5]=0}
    pos.toArray(state)
   }
   if(face!=null)heading=face
   else{
    // Finish a short key tap even if the feet stop before the turn ends.
    const direction=hypot(x,z)>.02?atan2(x,-z):walkTarget
    if(direction!=null)heading+=wrap(direction-heading)*(1-Math.exp(-dt*14))
   }
   const dist=pos.distanceTo(prev)
   step+=dist*PI/.185
   walk=T.MathUtils.damp(walk,min(1,dist/max(.001,dt*1.11)),18,dt)
  }else{
   launch=max(0,launch-dt)
   if(!launch)departure=null
   blend=max(0,blend-dt*3.5)
  }
  return heading
 }
 // The two feet can straddle adjacent corrugations. Sample each foot in
 // its own local frame so the body stays upright even on cross slopes.
 function feet(pos,origin,yaw,target){
  const surface=site?.surface
  if(!surface||blend<.36)return target.set(0,0,0,0)
  const c=cos(yaw),s=sin(yaw),size=.848
  function offset(side){
   const x=side*.078*size
   const z=(side*(.062*(1-walk)+.109*cos(step)*walk)-.043)*size
   const y=surface.height(pos.x+origin.x+c*x-s*z,pos.z+origin.z+s*x+c*z)
   return Number.isFinite(y)?(y-(pos.y+origin.y-foot))/size:0
  }
  return target.set(offset(-1),offset(1),c*surface.gx+s*surface.gz,c*surface.gz-s*surface.gx)
 }
 return {reset,land,takeoff,tick,feet,get support(){return site?.surface??departure},get mode(){return phase},get ground(){return phase==='walk'},
  get flight(){return phase==='fly'},get pose(){return blend},get launch(){return launch},
  get walk(){return walk},get step(){return step},get site(){return site}}
}
