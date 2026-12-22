import * as T from 'three'
import {crow} from './crow.js'
// A neutral, orbitable inspection stage for the actual WebGL player mesh.
const params=new URLSearchParams(location.search)
const capture=params.has('capture')
if(capture)document.body.classList.add('capture')
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:capture})
const canvas=renderer.domElement
document.querySelector('main').appendChild(canvas)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(12,1,.02,100)
const uniform=value=>({value})
const bird=crow({time:uniform(0),strike:uniform(0),storm:uniform(0),gridMin:uniform(new T.Vector3()),
 lamps:uniform(Array.from({length:12},()=>new T.Vector4(0,0,0,0))),radiance:uniform(null),env:uniform(null)},true)
const u=bird.obj.material.uniforms
u.studio.value=true
scene.add(bird.obj)
renderer.setClearColor(0xfbfbfa)
const shade=new T.Mesh(new T.PlaneGeometry(3,3),new T.ShaderMaterial({
 vertexShader:`varying vec2 ground;void main(){ground=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 ground;uniform float amount;
 float contact(vec2 d,vec2 width){vec2 x=d/width;return exp(-dot(x,x));}
 void main(){
  float a=contact(ground+vec2(.02,.048),vec2(.24,.438))*.138;
  for(int j=-1;j<=1;j+=2){
   float s=float(j);
   vec2 d=ground-vec2(s*.081,.034-s*.072);
   a+=contact(d,vec2(.04,.093))*.32+contact(d,vec2(.082,.159))*.14;
  }
  gl_FragColor=vec4(.19,.17,.158,amount*a);
 }`,
 uniforms:{amount:uniform(1)},transparent:true,depthWrite:false,side:T.DoubleSide}))
shade.rotation.x=-Math.PI/2;shade.position.y=-.307;scene.add(shade)
const sets={
 // target, yaw, elevation, frame width and height, pose
 side:[[0,.073,.143],-88,2.5,1.241,.844,1],
 head:[[0,.326,-.18],-108,8,.52,.336,1],
 // Last three entries are phase in cycles, flapping effort and bank.
 lift:[[0,.411,.035],-62,-3,2.137,1.471,0,.284,.883,-.175],
 drive:[[0,-.302,.026],-122,-8,2.36,1.45,0,.732,.94,0],
 bank:[[0,.26,.04],87,-15,2.18,1.605,0,.243,.787,.794],
 reach:[[0,.266,0],-90,0,1.867,1.315,0,.112,.909,.19],
 spread:[[0,.044,.035],103,-52,1.86,2.67,0,.462,.55,-.23],
 glide:[[0,.023,.051],0,33,2.694,.87,0],
 wing:[[.678,.073,.025],9,62,1.47,.8,0],
 land:[[0,.16,0],-154,6,2.39,1.19,.518],
 // Reference angles for the side bank, recovery and rear flare.
 rise:[[0,.353,.043],-112,7,2.21,1.4,0,.274,.594,-.209],
 roll:[[0,.39,.046],-78,-4,2.45,1.65,0,.204,.711,.573],
 rear:[[0,.01,.034],-15,18,2.61,1.15,0,.511,.17,.031],
 fan:[[0,.18,.068],11,11,2.68,1.163,.478,.34,0,-.18],
 back:[[0,.072,.142],17,43,1.42,1.345,1],
 airborne:[[0,.12,.034],-78,-11,1.99,1.27,0],
 belly:[[0,.015,0],153,-26,2.73,1.18,0]
}
let yaw,pitch,zoom,mode,play=false,clock=0,time=0
const cycle=document.querySelector('#cycle'),slider=document.querySelector('#progress')
let dirty=true,manual=false
const target=new T.Vector3()
const sun=document.querySelector('#sun'),orbit=document.querySelector('#circle')
let circling=false,lightAngle=Number(params.get('light'))||0
const axis=new T.Vector3(0,1,0)
function aimLight(){
 if(lightAngle>180||lightAngle< -180)lightAngle=((lightAngle+180)%360+360)%360-180
 sun.value=lightAngle
 sun.setAttribute('aria-valuetext',Math.round(lightAngle)+'°')
 u.studioLight?.value.set(-.44,.809,-.458).applyAxisAngle(axis,lightAngle*Math.PI/180)
 dirty=true
}
function rotateLamp(on){
 circling=on
 orbit.setAttribute('aria-pressed',on)
 orbit.textContent=on?'Stop rotation':'Rotate light'
}
sun.oninput=()=>{rotateLamp(false);lightAngle=Number(sun.value);aimLight()}
orbit.onclick=()=>rotateLamp(!circling)
aimLight()
const motion=document.querySelector('#motion')
function choose(id){
 if(play)toggle()
 mode=Object.hasOwn(sets,id)?id:'side'
 const [focus,az,el]=sets[mode]
 cycle.hidden=!['lift','drive','bank','glide','reach','spread','rise','roll','rear'].includes(mode)
 manual=false
 slider.value=1000*(sets[mode][6]??0)
 target.fromArray(focus);yaw=az*Math.PI/180;pitch=el*Math.PI/180;zoom=1;clock=0
 document.querySelectorAll('[data-set]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.set===mode))
 dirty=true
}
function display(){
 const [focus,,,w,h,pose,at=0,effort=0,bank=0]=sets[mode]
 const fly=pose<.05,land=pose<1&&!fly
 const dynamic=!cycle.hidden&&(play||manual)
 const length=Math.max(w/camera.aspect,h,dynamic?Math.max(2.23,2.63/camera.aspect):0)*(capture?1:innerWidth<740?1.19:1.255)*zoom
 const distance=.5*length/Math.tan(camera.fov*Math.PI/360)
 target.y=dynamic?.07:focus[1]
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(target)
 camera.lookAt(target)
 const phase=clock*4.55+at*Math.PI*2
 if(!cycle.hidden)slider.value=((phase/Math.PI*.5)%1+1)%1*1000
 u.time.value=clock
 shade.material.uniforms.amount.value=pose===1?1:land?.82:0
 bird.obj.rotation.set(0,0,-.68*bank,'YXZ')
 bird.update(phase,fly?(dynamic?.956:effort):0,0,bank,Math.abs(bank)*.5,0,
             land&&manual?.5+.5*Math.cos(clock*2.02):pose,phase,manual&&pose===1?.86:0)
 renderer.render(scene,camera)
 dirty=false
}
function resize(){
 renderer.setPixelRatio(capture?1:Math.min(2,devicePixelRatio))
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirty=true
}
function animate(now){
 const dt=Math.min(.05,(now-time)*.001)
 if(play){clock+=dt;dirty=true}
 if(circling){lightAngle+=dt*42;aimLight()}
 time=now
 if(dirty)display()
 requestAnimationFrame(animate)
}
function toggle(){
 manual=true;play=!play;motion.textContent=play?'Stop motion':'Play motion';dirty=true
}
slider.oninput=()=>{
 if(play)toggle()
 manual=true
 clock=(Number(slider.value)*.001-(sets[mode][6]??0))*Math.PI*2/4.55
 dirty=true
}
motion.onclick=toggle
addEventListener('resize',resize)
addEventListener('keydown',e=>{
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
 if(e.code==='KeyR'){rotateLamp(false);lightAngle=0;aimLight();choose(mode)}
})
document.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>choose(b.dataset.set))
const fingers=new Map()
const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
function changeScale(f){zoom=T.MathUtils.clamp(zoom*f,.13,3.1);dirty=true}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)}
canvas.onpointermove=e=>{
 const last=fingers.get(e.pointerId);if(!last)return
 if(fingers.size>1){const d=gap();fingers.set(e.pointerId,e);changeScale(d/Math.max(.1,gap()));return}
 yaw-=(e.x-last.x)*.007
 pitch=T.MathUtils.clamp(pitch+(e.y-last.y)*.007,-1.54,1.54)
 fingers.set(e.pointerId,e);dirty=true
}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId)
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{e.preventDefault();changeScale(Math.exp(e.deltaY*.0012))}
canvas.addEventListener('webglcontextrestored',()=>dirty=true)
choose(params.get('angle')||'lift');resize()
function ready(){
 if(!u.tracts.value.image||!u.barbs.value.image){requestAnimationFrame(ready);return}
 display();document.body.dataset.ready='yes'
 requestAnimationFrame(animate)
}
ready()
