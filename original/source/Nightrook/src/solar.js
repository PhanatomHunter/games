import {Vector2,Vector3,MathUtils} from 'three'

const duration=3000
const ease=MathUtils.smoothstep
const direction=(x,y,z)=>new Vector3(x,y,z).normalize()
const moon=direction(-.39,1,-.26),noon=direction(.49,.88,-.38),dusk=direction(.20,.151,.969)
const dawn=direction(.8,.035,-.61)
const lights=[moon,noon,dusk],colors=[new Vector2(),new Vector2(1,0),new Vector2(0,1)]

// Follow a unit arc so shadows and the solar disk share a direction even
// when the next transition starts halfway through the previous one.
function arc(out,a,b,t){
 if(t<=0)return out.copy(a)
 if(t>=1)return out.copy(b)
 const angle=a.angleTo(b)
 if(angle<.001)return out.lerpVectors(a,b,t).normalize()
 return out.copy(a).multiplyScalar(Math.sin(angle*(1-t))).addScaledVector(b,Math.sin(angle*t)).normalize()
}

export function solarClock(u,windows){
 const sky=u.daylight.value,light=u.sunDir.value
 const fromSky=new Vector2(),fromLight=new Vector3(),horizon=new Vector3()
 let target=0,start=0,active=false,fromGlow=0
 function reset(){
  active=false;target=0;windows.reset()
  sky.copy(colors[0]);light.copy(moon);u.sunGlow.value=0
 }
 function next(now){
  // Snapshot what is on screen, including any partially blended twilight.
  fromSky.copy(sky);fromLight.copy(light);fromGlow=u.sunGlow.value
  horizon.set(light.x,.012,light.z).normalize()
  target=(target+1)%lights.length
  windows.begin(target)
  start=now;active=true
 }
 function update(now,playDt=0){
  if(!active){
   if(target===0&&playDt>0)windows.tick(playDt)
   return
  }
  const t=MathUtils.clamp((now-start)/duration,0,1)
  windows.sample(t)
  const f=ease(t,0,1)
  sky.lerpVectors(fromSky,colors[target],f)
  if(target===0&&fromGlow>0){
   // Set below the skyline before handing the shadow atlas to moonlight.
   const set=ease(t,0,.54)
   u.sunGlow.value=fromGlow*(1-set)
   if(t<.54)arc(light,fromLight,horizon,set)
   else arc(light,horizon,moon,ease(t,.54,1))
  }else if(target===1&&fromGlow===0){
   // Move the night key to the eastern horizon before revealing the disk.
   if(t<.32)arc(light,fromLight,dawn,ease(t,0,.32))
   else arc(light,dawn,noon,ease(t,.32,1))
   u.sunGlow.value=ease(t,.32,.72)
  }else{
   arc(light,fromLight,lights[target],f)
   u.sunGlow.value=MathUtils.lerp(fromGlow,target===0?0:1,f)
  }
  if(t===1){
   active=false
   if(target===0)windows.startNight()
  }
 }
 return {reset,next,update,get target(){return target},get active(){return active}}
}
