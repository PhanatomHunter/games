import {openRuntime,bindPanel} from './engine/runtime.js'
import {phoneControls} from './phone.js'
import * as T from 'three'
import code from '../build/nightrook.wasm'
import {makeRoost,wrap} from './roost.js'
import {makeView} from './view.js'
import {makePilot} from './pilot.js'
import {solarClock} from './solar.js'
import {distantCity} from './storm.js'
import {makeWorld} from './world.js'
import {sceneUniforms,pipeline} from './optics.js'
import {crow} from './crow.js'
import {makeAudio,weather,currents} from './senses.js'
const $=id=>document.getElementById(id),{sin,cos,PI,max,min,abs}=Math,V=T.Vector3
const damp=(x,y,w,dt)=>T.MathUtils.damp(x,y,w,dt),clamp=(x,a=-1,b=1)=>max(a,min(b,x))
async function main(){
 const lib=new WebAssembly.Instance(new WebAssembly.Module(code)).exports
 const wing=lib.wing_pointer(),state=new Float32Array(lib.memory.buffer,wing,10)
 const params=new URLSearchParams(location.search)
 let lobby=!params.has('qa')||params.has('title')
 const title=$('titleScreen'),choices=[...$('choices').children]
 const drops=Array.from({length:85},()=>'<path d="M'+Math.random()*400+' '+Math.random()*400+'l-3 18" opacity="'+Math.random()*.24+'"/>').join('')
 title.style.setProperty('--drops','url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" stroke="#b9dcff" stroke-width=".8">'+drops+'</svg>')+'")')
 const runtime=await openRuntime($('game'),params)
 const renderer=new T.WebGLRenderer({context:runtime.backend.gl,canvas:$('game'),powerPreference:'high-performance',antialias:false,alpha:false})
 const camera=new T.PerspectiveCamera(61,1,.052,590),scene=new T.Scene()
 const u=await sceneUniforms(lib,renderer,runtime)
 const seed=Number(params.get('seed'))||407
 const rooftopStart=params.get('start')==='rooftops'
 const world=makeWorld(scene,lib,u,seed,runtime,code)
 const rain=weather(scene,u)
 const pipe=pipeline(renderer,camera,scene,u,world,runtime,rain)
 const skyline=distantCity(scene,lib,u,seed)
 const pilot=makePilot(world.blocks,seed)
 let auto=false
 const roost=makeRoost(world,lib,wing,state),view=makeView(camera,lib)
 const player=crow(u,true),audio=makeAudio()
 scene.add(player.obj,camera);camera.add(player.bill)
 let lastFoot=0
 const flock=[]
 for(let i=0;i<5;i++){
  const bird=crow(u);bird.obj.visible=false;scene.add(bird.obj);flock.push(bird)
 }
 const keys=new Set(),input={turn:0,rise:0},pos=new V(),origin=new V(),frameShift=new V(),frameFrom=new V()
 let phone=null,loopActive=false
 const compassMedia=matchMedia('(max-width:840px)')
 let lastVelocity='',lastAltitude=''
 const flockForward=[4.8,4.05,6.7,7.3,10.2],flockSide=[-2.37,2.2,-1.23,1.28,.15],flockHeight=[.19,.26,1.45,1.81,2.02]
 let t=0,elapsed=0,heading=0,yaw=0,tilt=0,phase=0,stroke=0,started=false,paused=false,muted=false
 let distance=0,collected=0,flash=0,company=0,fold=0,boom=1,speed=0,turn=0,drag,notice=-1,initial=true
 let last=0,n=0,shown=false,stuck=0,avoid=0
 const guide=currents(scene,seed,()=>{
  collected++;flash=.95;audio.bell(collected)
  if(collected%7===0){company=17;toast('Seven feathers · A flock joins you')}
  $('count').textContent=collected%7||7
 })
 function toast(text){$('toast').textContent=text;notice=t+3}
 function setPilot(yes){
  auto=yes;pilot.reset();stuck=avoid=0
  document.body.classList.toggle('auto',yes)
  $('pilot').setAttribute('aria-pressed',String(yes))
  $('mode').textContent=yes?'Autopilot On':'Autopilot'
  $('pilot').title=yes?'Switch to manual flight (Z)':'Engage autopilot (Z)'
  if(yes){keys.clear();release();document.body.classList.remove('hints')}
 }
 function togglePilot(){
  if(!roost.flight)return
  start();setPilot(!auto)
  if(!auto)toast('Manual flight')
  else notice=-1
  $('game').focus()
 }
 function viewChange(){
  if(paused||runtime.backend.lost)return
  release();view.toggle(heading)
  $('view').setAttribute('aria-pressed',String(view.first))
  $('view').title=view.first?'Switch to third person (V)':'Switch to first person (V)'
  toast(view.first?'First person':'Third person · Right-drag to orbit')
  $('game').focus()
 }
 function setMode(){
  document.body.dataset.travel=roost.mode
  $('perch').title=roost.flight?'Land nearby (G)':'Take off (Space)'
  $('perch').setAttribute('aria-pressed',String(!roost.flight))
  $('perch').querySelector('use').setAttribute('href',roost.flight?'#land':'#launch')
  $('hintMode').textContent=roost.flight?'Land':'Take off'
  $('hintKey').textContent=roost.flight?'G':'SPACE'
  $('resume').textContent='Resume'
  $('settings').querySelector('h2').textContent='Paused'
  $('brake').textContent=roost.flight?'Brake':'Landing'
  $('boost').textContent=roost.flight?'Boost':'Take off'
 }
 function land(){
  if(paused||!roost.flight||runtime.backend.lost)return
  start();setPilot(false);keys.clear();release()
  if(!roost.land(pos,origin,heading)){
   toast('No landing spot nearby. Try flying closer to a roof or platform.')
   return
  }
  setMode();$('game').focus();toast('Landing on '+({roof:'a metal roof',awning:'an awning',bridge:'a connecting roof',terrace:'a rooftop',deck:'a platform'})[roost.site.kind])
 }
 function launch(){
  if(paused||roost.flight||runtime.backend.lost)return
  let best=0,chosen=heading
  const count=world.stream(pos,origin,false,roost.support)
  for(const delta of [0,.57,-.57,1.21,-1.21,PI/2,-PI/2,2.32,-2.32,PI]){
   const a=heading+delta
   const safe=lib.boom(pos.x,pos.y,pos.z,5.1*sin(a),1.16,-5.1*cos(a),count)
   const score=safe-.072*abs(delta)
   if(score>best){chosen=a;best=score}
  }
  heading=chosen
  keys.clear();release();roost.takeoff();setMode()
  view.center();$('game').focus();toast('Taking off · Manual flight')
 }
 const periods=['Night','Day','Sunset']
 const solar=solarClock(u,world.windows)
 function cyclePeriod(){
  solar.next(performance.now());wake()
  $('period').textContent=periods[solar.target]
  if(!paused)toast('Time of day · '+periods[solar.target])
 }
 $('clock').onclick=cyclePeriod
 function stormToggle(){
  u.storm.value=u.storm.value?0:1
  $('storm').setAttribute('aria-pressed',String(!!u.storm.value))
  $('storm').lastElementChild.textContent=u.storm.value?'On':'Off'
  if(!paused)toast(u.storm.value?'Lightning on':'Lightning off')
  runtime.preview?.()
 }
 $('storm').onclick=stormToggle
 $('storm').setAttribute('aria-pressed',String(!!u.storm.value))
 $('storm').lastElementChild.textContent=u.storm.value?'On':'Off'
 $('perch').onclick=()=>roost.flight?land():launch()
 $('view').onclick=viewChange
 function reset(){
  roost.reset();view.reset();setMode();solar.reset();$('period').textContent=periods[0];pipe.cut();lastFoot=0;$('view').setAttribute('aria-pressed','false')
  setPilot(false);release()
  if(rooftopStart)pos.set(-17.49,lib.skyline(-1,-1,seed)*3.25+4.68,-27.33)
  else pos.set(0,1.7,-5.9);origin.set(0,0,0)
  state.fill(0);pos.toArray(state)
  t=elapsed=heading=yaw=tilt=phase=stroke=distance=collected=flash=company=fold=speed=turn=0
  if(rooftopStart)heading=yaw=2.685
  $('view').title='Switch to first person (V)'
  boom=1;stuck=avoid=0;notice=-1;initial=true;started=false;guide.reset();keys.clear()
  $('count').textContent='0';document.body.classList.remove('started','hints','clean')
 }
 reset()
 await world.prepare(pos,origin)
 const meter=bindPanel(runtime,pipe,world)
 runtime.preview=()=>{if(paused&&!runtime.backend.lost)pipe.draw(t,0,flash)}
 const select=i=>choices.forEach((b,j)=>b.classList.toggle('selected',i===j))
 choices.forEach((b,i)=>{b.onpointermove=b.onfocus=()=>select(i)})
 function showLobby(show){
  lobby=show
  document.body.classList.toggle('lobby',show)
  title.inert=!show
  $('game').inert=show
  if(show)select(0)
  last=0;runtime.reset()
 }
 showLobby(lobby)
 $('flyNow').onclick=()=>$('go').click()
 $('flyAuto').onclick=togglePilot
 $('configure').onclick=()=>pause(true)
 $('titleFull').onclick=full
 $('titleSound').onclick=mute
 $('home').onclick=()=>{pause(false);reset();showLobby(true);audio.pause(true)}
 function start(){
  wake();if(lobby){showLobby(false);audio.pause(false);$('game').focus()}
  if(!started){started=true;elapsed=0;document.body.classList.add('started','hints')}audio.start()}
 function pause(yes){
  if(!yes&&runtime.backend.lost)return
  paused=yes;keys.clear();release();audio.pause(yes||lobby);runtime.reset()
  runtime.refresh()
  if(yes){
   $('distance').textContent=Math.round(distance).toLocaleString()+' m';$('total').textContent=collected
   $('settings').querySelector('h2').textContent=lobby?'Controls & Settings':'Paused'
   $('resume').textContent=lobby?'Back to Title':'Resume'
   $('settings').showModal()
  }else{$('settings').close();if(!lobby)$('game').focus();last=performance.now()}
  wake()
 }
 function mute(){
  muted=!muted;audio.mute(muted);$('sound').querySelector('use').setAttribute('href',muted?'#mute':'#vol')
  $('titleSound').querySelector('use').setAttribute('href',muted?'#mute':'#vol')
  if(!muted&&!lobby)audio.start()
 }
 async function full(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Fullscreen is unavailable')}
 }
 $('pilot').onclick=togglePilot
 $('go').onclick=()=>{start();$('game').focus()}
 $('wide').onclick=full;$('menu').onclick=()=>pause(true);$('sound').onclick=mute
 $('settings').oncancel=e=>{e.preventDefault();pause(false)}
 $('resume').onclick=()=>{pause(false);if(!lobby)start()};$('restart').onclick=()=>{pause(false);reset()}
 const movement=['KeyW','KeyA','KeyS','KeyD']
 const controls=[...movement,'KeyQ','KeyE','KeyX','Space','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.code
  if(runtime.backend.lost)return
  if((k==='Escape'||k==='KeyP')&&!e.repeat){e.preventDefault();pause(!paused);return}
  if(lobby){
   if(paused||k==='Tab')return
   if((k==='Enter'||k==='Space')&&document.activeElement?.closest('#titleScreen nav'))return
   e.preventDefault()
   const index=choices.findIndex(b=>b.classList.contains('selected'))
   if(k==='ArrowUp'||k==='ArrowDown')choices[(index+(k==='ArrowUp'?2:1))%3].focus()
   if(e.repeat||!shown)return
   if(k==='Enter'||k==='Space')choices[index].click()
   if(k==='KeyZ')togglePilot()
   if(k==='KeyM')mute()
   if(k==='KeyF')full()
   return
  }
  if(k==='KeyT'){e.preventDefault();if(!e.repeat)cyclePeriod();return}
  if(paused)return
  if(k==='KeyV'||k==='KeyG'||k==='KeyC'||k==='KeyL'){
   e.preventDefault()
   if(e.repeat)return
   if(k==='KeyV')viewChange()
   if(k==='KeyG')land()
   if(k==='KeyC'){view.center();toast('Camera reset')}
   if(k==='KeyL')stormToggle()
   return
  }
  if(k==='Space'&&!roost.flight){
   e.preventDefault();if(!e.repeat)launch();return
  }
  if(k==='KeyZ'&&roost.flight){
   e.preventDefault()
   if(!e.repeat)togglePilot()
   return
  }
  if(controls.includes(k)){
   e.preventDefault()
   if((e.repeat&&!keys.has(k))||roost.mode==='landing')return
   if(auto)setPilot(false)
   if(movement.includes(k))view.center()
   if(!started&&k==='Space'){start();return}
   if(!e.repeat)start()
   keys.add(k)
  }else if(!e.repeat){
   if(k==='KeyM')mute()
   if(k==='KeyF')full()
   if(k==='KeyH')document.body.classList.toggle('clean')
   if(k==='KeyR')reset()
   if(k==='Enter'&&document.activeElement?.tagName!=='BUTTON')start()
  }
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>{keys.clear();release()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused&&!lobby)pause(true)})
 const canvas=$('game')
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onwheel=e=>{
  if(paused||view.first)return
  e.preventDefault();view.zoomBy(e.deltaY)
 }
 canvas.onpointerdown=e=>{
  if(paused||drag)return
  const orbit=e.button===2||(!view.first&&roost.ground&&(e.pointerType==='mouse'||e.clientX>innerWidth*.42))
  if(e.button===2&&view.first)return
  canvas.focus()
  if(!orbit)start()
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,orbit,look:e.clientX>innerWidth*.42}
 }
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(drag.orbit||roost.ground&&view.first&&(e.pointerType==='mouse'||drag.look)){
   if(drag.orbit)view.orbitBy(dx,dy)
   else view.groundLook(dx,dy)
   drag.x=e.clientX;drag.y=e.clientY;return
  }
  const d=e.pointerType==='touch'?49:128
  if(auto&&Math.hypot(dx,dy)>5)setPilot(false)
  input.turn=clamp(dx/d);input.rise=clamp(-dy/d)
  $('stick').firstChild.style.transform='translate('+input.turn*27+'px,'+(-input.rise*27)+'px)'
 }
 function release(){drag=null;input.turn=input.rise=0;$('stick').firstChild.style.transform='';phone?.reset()}
 canvas.onlostpointercapture=release;canvas.onpointerup=canvas.onpointercancel=release
 for(const id of ['brake','boost']){
  const b=$(id)
  b.onpointerdown=e=>{if(!roost.flight){if(id==='boost')launch();return}if(auto)setPilot(false);e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(id)}
  b.onlostpointercapture=()=>keys.delete(id)
 }
 runtime.backend.watch(()=>{
  pipe.restore();initial=true;last=0
  requestAnimationFrame(runtime.preview)
  $('resume').disabled=$('restart').disabled=false
  $('resume').textContent='Resume';wake()
 },()=>{
  if(!paused)pause(true)
  pipe.release()
  $('resume').disabled=$('restart').disabled=true
  $('resume').textContent='Restoring GPU…'
 })
 addEventListener('pagehide',e=>{if(!e.persisted)world.dispose()})
 const rose=['N','NE','E','SE','S','SW','W','NW']
 for(let i=-18;i<=90;i++){
  let el=document.createElement('span');el.style.left=i*14+'px'
  if(i%9===0){el.textContent=rose[(i/9+8)%8];el.className='major'}
  $('belt').append(el)
 }
 const press=(...labels)=>+labels.some(k=>keys.has(k))
 function wake(){if(!loopActive){loopActive=true;last=0;renderer.setAnimationLoop(frame)}}
 function sleep(){if(loopActive){loopActive=false;renderer.setAnimationLoop(null)}}
 function frame(now){
  if(runtime.backend.lost||document.hidden||(lobby&&shown)){sleep();return}
  if(paused){
   if(solar.active){solar.update(now);runtime.preview()}else sleep()
   return
  }
  const ms=last?now-last:16.667
  if(last&&runtime.profile.target===30&&ms<30)return
  last=now
  runtime.sample(ms)
  const dt=clamp(ms*.001,0,.069)
  solar.update(now,started?dt:0)
  t+=dt;n++
  if(started)elapsed+=dt
  if(elapsed>6.5)document.body.classList.remove('hints')
  const dif=frameShift.set(0,0,0)
  for(let [axis,step] of [['x',34],['y',26],['z',34]]){
   dif[axis]=Math.round(pos[axis]/step)*step
  }
  if(dif.lengthSq()){pos.sub(dif);origin.add(dif);pos.toArray(state)}
  u.shift.value.set(origin.x%3200,origin.y%22400,origin.z%3200)
  u.quarter.value=.47*sin((origin.z+pos.z)*.015+(origin.y+pos.y)*.035)+.53*sin((origin.x+pos.x)*.024+(origin.z+pos.z)*.008)
  const count=world.stream(pos,origin,initial,roost.support);initial=false
  skyline(pos,origin)
  const from=frameFrom.copy(pos)
  const steering=movement.some(k=>keys.has(k))
  if(view.active&&steering)view.center()
  const accel=roost.flight?press('ShiftLeft','ShiftRight','boost'):0
  const brake=roost.flight?press('KeyX','brake'):0
  const nav=auto?pilot.steer(dt,pos,origin,heading,state):null
  const horizontal=nav?.turn??clamp(press('KeyD','ArrowRight')-press('KeyA','ArrowLeft')+input.turn)
  const vertical=nav?nav.rise/8.1:clamp(press('KeyW','KeyE','Space','ArrowUp')-press('KeyS','KeyQ','ArrowDown')+input.rise)
  if(roost.flight){
   roost.tick(dt,pos,origin,heading,count)
   if(auto||abs(horizontal)>.02||brake||abs(vertical)>.2){stuck=avoid=0}
   else if(started&&elapsed>.5&&speed<1.92)stuck+=dt
   else stuck=0
   if(stuck>.22&&abs(avoid)<.02){
    let best=-1
    for(let delta of [-1.14,1.14,1.62,-1.62,-2.24,2.24,2.92]){
     let a=heading+delta
     const clear=lib.boom(pos.x,pos.y,pos.z,5.7*sin(a),0,-5.7*cos(a),count)
     let score=clear-.093*abs(delta)
     if(score>best){best=score;avoid=delta}
    }
    stuck=0
   }
   let assist=clamp(avoid*3.42,-1.32,1.32)
   avoid-=assist*1.74*dt
   turn=damp(turn,horizontal+assist,7,dt)
   heading+=dt*turn*(1.74+.53*brake-.24*accel)
   let target=nav?nav.speed:started?(brake?0:(7.6+10.2*accel)*(1.-.32*abs(vertical))):0
   let climb=nav?nav.rise:vertical*(accel?13:8.1)
   const lift=clamp(roost.launch/.76,0,1)
   if(lift){target*=1-lift*.94;climb+=lift*4.3}
   // Above the roofs bleed off climbing speed gradually. Horizontal
   // streaming and descending into new neighbourhoods remain unrestricted.
   if(climb>0)climb*=clamp((96-origin.y-pos.y)/6,0,1)
   lib.wing_tick(wing,sin(heading),cos(heading),target,climb,turn,brake,dt,count)
   pos.fromArray(state)
  }else{
   const was=roost.ground
   if(was&&view.first&&(press('ArrowRight')||press('ArrowLeft')))view.groundLook((press('ArrowRight')-press('ArrowLeft'))*dt*510,0)
   // Keep the walk vector fixed as the camera swings back from an orbit.
   const a=steering?view.walkBearing:view.bearing
   const advance=press('KeyW','ArrowUp')-press('KeyS','ArrowDown')+input.rise
   const side=press('KeyD')-press('KeyA')+input.turn+(view.first?0:press('ArrowRight')-press('ArrowLeft'))
   if(was)view.faceWalk(side,advance,steering)
   heading=roost.tick(dt,pos,origin,heading,count,sin(a)*advance+cos(a)*side,-cos(a)*advance+sin(a)*side,view.first?view.bearing:null,view.walkTarget)
   turn=damp(turn,0,9,dt)
   if(roost.ground&&!was){
    setMode();notice=-1;keys.clear();audio.step(true)
   }
  }
  speed=roost.flight?Math.hypot(state[3],state[4],state[5]):pos.distanceTo(from)/max(dt,.0001)
  distance+=pos.distanceTo(from)
  yaw+=wrap(heading-yaw)*(1-Math.exp(-10*dt));tilt=damp(tilt,state[7]*.88,6.5,dt)
  const rush=clamp((speed-9)/9,0,1)
  const beating=started&&(elapsed<1.52||vertical>.03||roost.launch||!roost.flight||accel||brake||speed<4.1||(elapsed%6.1>4.98))
  stroke=damp(stroke,beating?.92:started?.045:.06,beating?6:4,dt)
  phase+=dt*(started?12.63+speed*.235:2.41)
  flash=max(0,flash-1.48*dt);company=max(0,company-dt)
  const sx=sin(yaw),cz=cos(yaw)
  const span=Math.min(lib.boom(pos.x,pos.y,pos.z,cz*1.34,0,sx*1.34,count),lib.boom(pos.x,pos.y,pos.z,-cz*1.34,0,-sx*1.34,count))
  fold=damp(fold,1.-span,13,dt)
  const pose=roost.pose,walk=roost.walk
  const bob=(.026*stroke*-sin(phase)+.024*sin(2.68*t))*max(0,1-pose*2)
  boom=view.update(dt,t,roost,pos,heading,yaw,tilt,turn,state,rush,auto,count,bob,pos.y+origin.y)
  const strain=stroke*(1-pose)
  player.obj.position.copy(pos);player.obj.position.y+=bob*boom
  player.obj.rotation.set((state[7]*.77+.048+.014*sin(t*2.24))*(1-pose),-heading,(state[6]-.084*cos(t*.67))*(1-pose),'YXZ')
  player.obj.scale.setScalar(.848)
  player.setView(view.eyeMix)
  roost.feet(pos,origin,heading,player.soles)
  player.update(phase,strain,fold,turn,brake+abs(turn)*.5,flash,pose,roost.step,walk,t)
  u.talon.value.set(pos.x,pos.y-.26,pos.z,pose)
  u.claws.value.set(cos(heading),sin(heading))
  u.eyeMode.value=view.eyeMix>.5
  if(roost.ground&&walk>.28&&Math.floor(roost.step/PI)!==lastFoot)audio.step(false)
  lastFoot=Math.floor(roost.step/PI)
  for(let i=0;i<flock.length;i++){
   const fellow=flock[i]
   fellow.obj.visible=company>0&&roost.flight
   if(company<=0)continue
   let forward=flockForward[i]+.67*sin(t+i)+max(0,3-company)*6
   let side=flockSide[i]+.22*sin(t+i)
   const fx=sx*forward+cz*side,fy=.33*sin(2*t+i)+flockHeight[i]+forward*sin(tilt),fz=-cz*forward+sx*side
   const clear=lib.boom(pos.x,pos.y,pos.z,fx,fy,fz,count)
   fellow.obj.position.set(pos.x+fx,pos.y+fy,pos.z+fz)
   fellow.obj.rotation.copy(player.obj.rotation)
   fellow.obj.scale.setScalar(.65*min(1,(17-company)*1.5,company,clamp((clear-.38)*1.62,0,1)))
   fellow.update(phase*(1+.007*i)+i*2.33,stroke*.61+.27+.12*sin(t+i),fold,turn,.08,.04)
  }
  guide.update(pos,origin,t,dt,company)
  if(started)audio.tick(speed,.5+.5*sin(-.091*(pos.y+origin.y)),phase,strain)
  if(collected>0&&collected%7===0&&company<=0)$('count').textContent='0'
  const velocityText=String(Math.round(speed*3.6)),altitudeText=String(Math.round(pos.y+origin.y+126.3))
  if(velocityText!==lastVelocity){$('velocity').textContent=velocityText;lastVelocity=velocityText}
  if(altitudeText!==lastAltitude){$('altitude').textContent=altitudeText;lastAltitude=altitudeText}
  if(!compassMedia.matches)$('belt').style.transform='translateX('+(-((view.bearing*180/PI%360+360)%360)*2.8)+'px)'
  $('toast').classList.toggle('show',t<notice)
  pipe.draw(t,rush,flash)
  if(n%24===0)meter()
  if(!shown){$('load').remove();shown=true}
 }
 if(params.has('qa'))window.flightQA={skyline,runtime,pipe,world,camera,renderer,state,player,scene,origin,lib,guide,
  get report(){return {n,loopActive,input:{...input},held:[...keys],origin:origin.toArray(),pos:pos.toArray(),speed,distance,heading,auto,period:periods[solar.target],transition:solar.active,daylight:u.daylight.value.toArray(),sun:u.sunDir.value.toArray(),sunGlow:u.sunGlow.value,travel:roost.mode,site:roost.site?.box,roof:roost.site?.roof,support:roost.site?.kind,surfaceHeight:roost.site?.surface?.height(pos.x+origin.x,pos.z+origin.z)??roost.site?.box[4],gait:roost.step,posture:roost.pose,camera:view.data,bill:player.bill.visible,body:player.obj.visible,storm:u.storm.value,strike:u.strike.value,sky:u.horizon.value,target:auto?pilot.target:null,contact:state[9],collected,company,started,paused,muted,blocks:world.blocks.size,backlog:world.backlog,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,quality:pipe.quality,frameTime:last,display:pipe.size,tier:runtime.q.tier,mode:runtime.q.mode,stage:runtime.q.stage,gpuMs:runtime.backend.timer.ms,fps:runtime.fps,stats:{...world.stats}}},
  teleport(x,y,z,h=0){roost.reset();view.reset();setMode();pipe.cut();origin.set(0,0,0);pos.set(x,y,z);state.fill(0);pos.toArray(state);heading=yaw=h;initial=true},
  get pose(){return [t,phase,stroke,fold,boom]},render:frame}
 phone=phoneControls({canvas,keys,input,view,roost,start,manual:()=>{if(auto)setPilot(false)},allowed:()=>!lobby&&!paused&&!runtime.backend.lost,cyclePeriod})
 wake()
}
main().catch(e=>{console.error(e);$('load').querySelector('span').textContent='Unable to start. Check hardware acceleration and WebGL 2 in Chrome.'})
