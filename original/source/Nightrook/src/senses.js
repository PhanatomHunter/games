import * as T from 'three'
import {probes} from './radiance.js'
import {roll} from './world.js'
import music from '../assets/petrichor.ogg'
import market from '../assets/market.ogg'
import rain from '../assets/rain.ogg'
export function makeAudio(){
 let context,master,hush,wind,volume,voices,muted=false,paused=false,air,noise,lastBeat=-9
 async function start(){
  if(context){if(context.state!=='running')await context.resume().catch(()=>{});return}
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return
  const c=context=new Audio()
  if(c.state!=='running')c.resume().catch(()=>{})
  master=c.createGain();master.gain.value=0
  let limiter=c.createDynamicsCompressor();limiter.threshold.value=-10;limiter.ratio.value=6
  master.connect(limiter).connect(c.destination)
  const track=(source,type='gain')=>{
   const g=c.createGain();source.connect(g);g.connect(master);return g
  }
  noise=c.createBuffer(1,2*c.sampleRate,c.sampleRate)
  let a=noise.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  let n=c.createBufferSource();n.buffer=noise;n.loop=true;wind=c.createBiquadFilter();wind.type='lowpass';wind.frequency.value=300
  n.connect(wind);air=track(wind);air.gain.value=.1;n.start()
  adjust()
  async function load(data,gain){
   const node=c.createBufferSource()
   const g=track(node);g.gain.value=gain
   // Some WebKit builds cannot decode Vorbis. Preserve wind and movement.
   try{node.buffer=await c.decodeAudioData(data.slice().buffer)}
   catch{node.disconnect();g.disconnect();return null}
   node.loop=true;node.start()
   return g
  }
  ;[hush,voices,volume]=await Promise.all([load(rain,.36),load(market,.075),load(music,.255)])
 }
 function adjust(){
  if(!master)return
  master.gain.setTargetAtTime(muted||paused?0:.74,context.currentTime,.1)
 }
 function tick(speed,depth,phase,stroke){
  if(!context)return
  const t=context.currentTime
  wind.frequency.setTargetAtTime(180+speed*27,t,.16)
  air.gain.setTargetAtTime(.025+speed*.014,t,.2)
  if(voices)voices.gain.setTargetAtTime(.036+.16*depth,t,.8)
  if(hush)hush.gain.setTargetAtTime(.29+.006*speed,t,.3)
  if(volume)volume.gain.setTargetAtTime(.245+speed*.002,t,.5)
  if(stroke>.22&&Math.cos(phase)<-.63&&t-lastBeat>.285){
   lastBeat=t
   const s=context.createBufferSource();s.buffer=noise;s.playbackRate.value=.83
   const f=context.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1170,t);f.frequency.exponentialRampToValueAtTime(147,t+.226)
   const g=context.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.26*stroke,t+.044);g.gain.exponentialRampToValueAtTime(.0001,t+.263)
   s.connect(f).connect(g).connect(master);s.start(t,.422);s.stop(t+.29)
  }
 }
 function bell(n){
  if(!context)return
  const t=context.currentTime
  for(let i=0;i<(n%7?3:7);i++){
   let o=context.createOscillator(),g=context.createGain(),q=t+.081*i
   o.type='sine';o.frequency.value=[523.25,783.99,1046.5,1174.66,1568,2093,2349.32][i]
   g.gain.setValueAtTime(.0001,q);g.gain.exponentialRampToValueAtTime(.073/(1+.34*i),q+.013);g.gain.exponentialRampToValueAtTime(.0001,q+1.73)
   o.connect(g).connect(master);o.start(q);o.stop(q+1.76)
  }
 }
 function step(land){
  if(!context||!noise)return
  const t=context.currentTime
  for(const [delay,frequency,level] of [[0,land?374:1730,land?.18:.047],[.021,land?170:704,land?.14:.027]]){
   const s=context.createBufferSource(),g=context.createGain(),f=context.createBiquadFilter()
   const at=t+delay
   f.type='bandpass';f.Q.value=1.74;f.frequency.value=frequency*(.94+.12*Math.random())
   g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+(land?.175:.083))
   s.buffer=noise;s.connect(f).connect(g).connect(master);s.start(at,.37);s.stop(at+.19)
  }
 }
 return {start,tick,bell,step,mute(v){muted=v;adjust()},pause(v){paused=v;adjust()}}
}
export function weather(scene,uniforms){
 const geom=new T.BufferGeometry(),p=[],drops=[]
 for(let i=0;i<7200;i++){
  const r=a=>roll(i,a,33,19)
  for(let tip=0;tip<2;tip++){
   p.push(r(1)*32,r(2)*28,r(3)*32)
   drops.push(tip,r(4),r(5))
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geom.setAttribute('drop',new T.Float32BufferAttribute(drops,3))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
 vertexShader:`${probes}
 attribute vec3 drop;
 uniform float time;uniform vec3 shift;varying vec4 rain;
 void main(){
  vec3 bound=vec3(32.,28.,32.);
  vec3 flow=vec3(.86+sin(.49*time)*.29,-9.-drop.y*5.,-.52);
  vec3 p=mod(position+flow*time-cameraPosition-shift+bound*.5,bound)-bound*.5;
  vec3 center=cameraPosition+p;
  vec4 g=lightAt(center);
  float fade=(1.-smoothstep(7.,14.,length(p)))*smoothstep(.96,3.3,length(p));
  float alpha=mix(.022,.126,drop.z*drop.z)*fade*(1.-.84*g.a);
  rain=vec4(vec3(.264,.467,.671)+practical(g.rg)*3.,alpha*(1.-drop.x*.72));
  gl_Position=projectionMatrix*viewMatrix*vec4(center+flow*drop.x*(.006+.018*drop.z),1.);
 }`,
 fragmentShader:`varying vec4 rain;void main(){gl_FragColor=rain;}`})
 const mesh=new T.LineSegments(geom,mat);mesh.frustumCulled=false;mesh.layers.enable(2);scene.add(mesh)
 return density=>geom.setDrawRange(0,Math.floor(7200*density)*2)
}
function feather(){
 let path=new T.Shape()
 path.moveTo(0,-.42);path.bezierCurveTo(-.188,-.34,-.166,.2,.049,.55)
 path.bezierCurveTo(.101,.41,.164,.176,.123,.037);path.lineTo(.074,.012);path.lineTo(.12,.019)
 path.bezierCurveTo(.125,-.127,.095,-.285,.014,-.41);path.lineTo(.015,-.56);path.lineTo(-.005,-.55);path.closePath()
 let g=new T.ShapeGeometry(path,14),a=g.attributes.position
 for(let i=0;i<a.count;i++)a.setZ(i,.24*a.getY(i)**2-.43*Math.abs(a.getX(i)))
 let mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:new T.Color(3.65,1.47,.24),side:T.DoubleSide}))
 let rim=new T.Mesh(new T.CylinderGeometry(.002,.008,1.02,6),new T.MeshBasicMaterial({color:new T.Color(6.,4.3,1.)}))
 rim.position.set(0,-.04,.074);mesh.add(rim)
 return mesh
}
export function currents(scene,seed,got){
 let lost=new Set(),cache=[],key='',particles=[],models=[],serial=0
 const original=feather()
 const glowMat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexShader:`
 varying vec2 st;
 void main(){st=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);gl_Position=projectionMatrix*(p+vec4(position.xy*4.5,0.,0.));}`,
 fragmentShader:`varying vec2 st;void main(){float d=length(st);gl_FragColor=vec4(1.,.442,.044,.52*exp(-12.*d));}`})
 const sprite=new T.PlaneGeometry()
 for(let i=0;i<21;i++){
  let group=new T.Group(),model=original.clone();group.add(model,new T.Mesh(sprite,glowMat));scene.add(group)
  models.push({group,model})
 }
 let dust=new T.BufferGeometry(),array=new Float32Array(3*450)
 const attr=new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage)
 dust.setAttribute('position',attr)
 let motes=new T.Points(dust,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying float alpha;void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;
   gl_PointSize=clamp(24./(-p.z),1.5,8.);
   alpha=smoothstep(.18,2.1,-p.z);
  }`,
  fragmentShader:`varying float alpha;void main(){
   float g=dot(gl_PointCoord-.5,gl_PointCoord-.5);
   gl_FragColor=vec4(2.,.94,.19,alpha*exp(-15.*g));
  }`}))
 motes.frustumCulled=false;scene.add(motes)
 function update(pos,origin,t,dt,flock){
  const at=pos.clone().add(origin)
  let X=Math.round(at.x/34),Y=Math.round((at.y-1.7)/26),Z=Math.round(at.z/34)
  let id=[X,Y,Z].join()
  if(id!==key){
   key=id;cache=[]
   for(let x=X-2;x<=X+2;x++)for(let y=Y-3;y<=Y+3;y++)for(let z=Z-2;z<=Z+2;z++){
    let k=[x,y,z].join(),r=roll(x,y,z,seed)
    if(k==='0,0,0'||lost.has(k))continue
    let first=x===0&&y===0&&(z===-1||z===-2)
    if(!first&&r>.49)continue
    let center=new T.Vector3(x*34+(first?0:r*4-1),y*26+1.7+(first?0:roll(x,y,z,42)*9-4.5),z*34+(first&&z===-1?9:0))
    cache.push({k,center,r})
   }
  }
  for(const c of cache)c.d=c.center.distanceTo(at)
  cache.sort((a,b)=>a.d-b.d)
  let n=0,idx=0
  function spark(v){if(n<450){v.sub(origin).toArray(array,3*n);n++}}
  function burst(c,count){
   serial++
   for(let i=0;i<count;i++){
    let angle=6.28*roll(i,2,serial,count),s=.4+3.7*roll(i,4,serial,count)
    particles.push({v:c.clone(),dv:new T.Vector3(Math.cos(angle)*s,s*.84-1.2,Math.sin(angle)*s),life:.512+1.04*roll(i,6,7,count)})
   }
  }
  for(const c of cache){
   if(idx>=models.length||c.d>60)break
   let v=c.center.clone();v.y+=.19*Math.sin(t*1.86+c.r*11)
   if(v.distanceTo(at)<2.24){
    lost.add(c.k);key='';got();burst(v,72);continue
   }
   const {group,model}=models[idx++];group.visible=true;group.position.copy(v).sub(origin)
   group.scale.setScalar(Math.min(1,(60-c.d)*.14)*.86)
   model.rotation.set(.13,Math.sin(t*1.41+c.r*13)*1.27+t*.31,-.49+.14*Math.sin(t*2.19))
   if(c.d<35)for(let i=0;i<12;i++){
    let a=i*17.07+c.r,dist=.24+.33*Math.sin(i*.17)
    spark(v.clone().add(new T.Vector3(Math.cos(a+t)*dist,((a+t*.71)%2.4)-1.35,Math.sin(a+t)*dist)))
   }
  }
  for(;idx<models.length;idx++)models[idx].group.visible=false
  if(flock>0&&particles.length<250&&dt>0)burst(at,1)
  for(const s of particles){s.life-=dt;s.v.addScaledVector(s.dv,dt);s.dv.y-=dt*1.53;spark(s.v.clone())}
  particles=particles.filter(s=>s.life>0);dust.setDrawRange(0,n);attr.needsUpdate=true
 }
 return {update,reset(){lost.clear();key='';particles=[]}}
}
