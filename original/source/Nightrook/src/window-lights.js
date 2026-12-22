// Rows 0..63 hold cluster records and emitter shapes. The final sixteen
// rows pack four household switches per texel without another sampler.
export const switchOffset=256*64*4
export const switchCount=16384
export function windowLights(texture){
 const values=texture.image.data.subarray(switchOffset)
 const minLit=17,maxLit=58
 const fadeRate=()=>1/(.16+.22*Math.random())
 const from=new Float32Array(switchCount),goal=new Float32Array(switchCount)
 const onset=new Float32Array(switchCount),rate=new Float32Array(switchCount)
 const order=new Uint16Array(switchCount-1)
 for(let i=0;i<order.length;i++)order[i]=i+1
 // Use simulation time, never wall time, so a paused tab cannot accumulate
 // pending events. The T transition and night schedule run exclusively.
 let pending=0
 function startNight(){
  pending=0
  for(let id=1;id<switchCount;id++){
   // Start partway through a lit interval. Long intervals are more likely
   // to be in progress, so sample duration with length weighting.
   const span=Math.sqrt(minLit*minLit+(maxLit*maxLit-minLit*minLit)*Math.random())
   onset[id]=.6+span*Math.random()
   rate[id]=fadeRate()
   goal[id]=0
  }
 }
 function tick(dt){
  pending+=dt
  if(pending<1/30-.0001)return
  let changed=false
  for(let id=1;id<switchCount;id++){
   onset[id]-=pending
   if(onset[id]>0)continue
   const x=Math.min(1,-onset[id]*rate[id])
   const fade=x*x*(3-2*x)
   values[id]=goal[id]?fade:1-fade
   changed=true
   if(x===1){
    // Linger in the lit state to preserve the density of the night skyline.
    onset[id]=goal[id]?minLit+(maxLit-minLit)*Math.random():4+8*Math.random()
    rate[id]=fadeRate()
    goal[id]=1-goal[id]
   }
  }
  pending=0
  if(changed)texture.needsUpdate=true
 }
 function reset(){
  startNight()
  values.fill(1) // slot zero is reserved for exterior fixtures
  texture.needsUpdate=true
 }
 function begin(period){
  // A new shuffle per key press, shared by all districts, even those that
  // stream in after the transition starts. Snapshot interrupted fades.
  from.set(values)
  for(let i=order.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1)),tmp=order[i]
   order[i]=order[j];order[j]=tmp
  }
  for(let i=0;i<order.length;i++){
   const id=order[i]
   goal[id]=+(period===0||(period===2&&Math.random()<.63))
   const fade=.032+.045*Math.random()
   onset[id]=.008+.911*i/order.length
   rate[id]=1/fade
  }
 }
 function sample(t){
  for(let id=1;id<values.length;id++){
   const x=(t-onset[id])*rate[id]
   values[id]=x<=0?from[id]:x>=1?goal[id]:from[id]+(goal[id]-from[id])*x*x*(3-2*x)
  }
  texture.needsUpdate=true
 }
 return {values,reset,begin,sample,startNight,tick}
}
