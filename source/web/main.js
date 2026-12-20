import {loadDetailedModels} from './detailed-models.js'
import {engine} from './assets.js'
import {ChampionshipExpansion as Expansion} from './career-plus.js'
import {Renderer} from './render.js'
import {Camera,cameras,clamp} from './camera.js'
import {Mixer} from './audio.js'
import {press} from './feedback.js'
import {Survey} from './survey.js'
import {initGraphics} from './graphics.js'
import {autoStart,QualityMonitor,HIGH,ULTRA} from './quality.js'
import {$,areas,preferences,save,garageUI,showDialog,hud,notice} from './interface.js'

const later=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const state=x=>document.body.dataset.state=x
function progress(v){
  $('loaded').style.width=100*v+'%'
  $('percent').textContent=Math.round(v*100)+'%'
  $('loadinfo').textContent=v<.22?'Opening the frontier':v<.65?'Building the desert':v<.94?'Preparing your garage':'Starting ANI DRIVE'
}
function fail(err){
  console.error(err)
  state('loading')
  $('loadinfo').textContent=err.message||'Unable to load the game.'
  $('percent').textContent=''
  $('retry').hidden=false
}
$('retry').onclick=()=>window.location.reload()
initGraphics()
async function main(){
  const prefs=preferences()
  const mixer=new Mixer(prefs.volume,prefs.sound,prefs.music)
  const audioButton=document.querySelector('#home [data-action=audio]')
  let unlockingAudio=false
  function onGesture(event){
    if(event.type!=='pointerup')unlockingAudio=mixer.locked&&
      (audioButton.contains(event.target)||event.code==='KeyM')
    if(mixer.locked||!mixer.ctx)mixer.unlock()
  }
  for(const type of ['pointerdown','pointerup','keydown'])document.addEventListener(type,onGesture,{capture:true})
  function soundPrompt(){
    const waiting=mixer.locked
    if(audioButton.classList.contains('awaiting')===waiting)return
    audioButton.classList.toggle('awaiting',waiting)
    const text=waiting||!prefs.sound?'Enable sound':'Mute sound'
    audioButton.setAttribute('aria-label',text)
    audioButton.title=text+' · M'
  }
  // Prewarm the audio graph during loading. Browsers that permit autoplay
  // can start directly on the first lobby frame.
  mixer.unlock(false)
  const canvas=$('scene'),dialog=$('dialog')
  let page='home',panel='',returnPage='home',inGame=false,busy=true,muted=false,clean=false
  let expansion=null
  let worldTime=0,previous=0,view=null,gameCam=0,drawScene=true
  const keys=new Set(),touches=new Map(),pointers=new Map()
  const core=await engine()
  const {e,s}=core
  const camera=new Camera(core)
  camera.site=prefs.site
  const renderer=new Renderer(canvas,core,prefs.quality)
  const qualityMonitor=new QualityMonitor()
  if(prefs.autoQuality)renderer.quality=prefs.quality=autoStart(renderer.maxSide)
  let switchAt=0
  function park(){
    switchAt=0
    camera.site=prefs.site
    e.showroom(prefs.site)
    worldTime=0
    camera.reset()
    renderer.shadowCentre=renderer.wideCentre=null
    canvas.classList.remove('scouting')
    drawScene=true
  }
  function sync(){
    save(prefs);garageUI(prefs,survey.mask)
    renderer.appearance=prefs.skin
    camera.sway=prefs.sway?1:0
    mixer.enabled=prefs.sound;mixer.volume=prefs.volume;mixer.music=prefs.music
    if(!inGame){
      switchAt=camera.site===prefs.site?0:performance.now()+160
      canvas.classList.toggle('scouting',!!switchAt)
    }
    drawScene=true
  }
  progress(.11)
  await renderer.load(progress,prefs.site)
  const survey=new Survey(renderer,mixer)
  await document.fonts.ready
  sync()
  camera.reset()
  // Compile the cockpit, its mirrored render target and the vehicle's lit
  // glass variant behind the loader, so the first view change stays responsive.
  camera.mode=1
  renderer.render(camera.get(renderer.aspect,0,0,false,false),0,false)
  camera.mode=0;camera.reset()
  function draw(dt){
    view=camera.get(renderer.aspect,dt,worldTime,!inGame,page==='photo')
    renderer.render(view,worldTime,!inGame)
    drawScene=false
  }
  draw(0)
  progress(1)
  await later(130)
  state('home')
  busy=false
  mixer.update(s,false,false,!muted&&!document.hidden,.32,false,0)
  soundPrompt()
  const clearInputs=()=>{
    keys.clear();pointers.clear();touches.clear()
    camera.drag=camera.lookBack=false
    document.querySelectorAll('.down').forEach(el=>el.classList.remove('down'))
  }
  const hidePanel=()=>{
    dialog.close();panel=''
    previous=performance.now()
    drawScene=true
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  }
  function show(name){
    clearInputs()
    panel=name;showDialog(name,prefs,s,survey.mask)
    $('overturned').hidden=true
  }
  function back(){
    if(panel){
      if(page==='drive'&&panel!=='pause')show('pause')
      else hidePanel()
    }else if(page==='survey'){
      page='drive';state(page);clearInputs()
      previous=performance.now()
      survey.guidance()
    }else if(page==='photo'){
      page=returnPage;state(page);camera.mode=gameCam
      camera.reset()
    }else if(page==='drive')show('pause')
  }
  async function change(place,spawn=null){
    busy=true;document.body.classList.add('transition')
    qualityMonitor.reset()
    hidePanel();clearInputs()
    $('discovery').hidden=true
    document.body.classList.remove('clean');clean=false
    $('overturned').hidden=true;$('notice').classList.remove('active')
    await later(230)
    inGame=place>=0
    switchAt=0;canvas.classList.remove('scouting')
    if(inGame){e.beginRun(place);if(spawn)e.spawnAt(spawn.x,spawn.z,spawn.angle||0)}
    else park()
    survey.reset()
    garageUI(prefs,survey.mask)
    page=inGame?'drive':'home'
    if(inGame&&place===3)e.changeRange()
    camera.mode=0;camera.reset()
    worldTime=0
    if(inGame){hud(s,camera,prefs);survey.guidance()}
    renderer.land.update(s,prefs.quality,true)
    renderer.world=renderer.land.visible
    renderer.shadowCentre=renderer.wideCentre=null
    if(inGame)survey.radar.draw(0)
    draw(0)
    state(page)
    await later(80)
    previous=performance.now()
    document.body.classList.remove('transition')
    busy=false
    if(inGame){
      mixer.tick(78,.31,.125)
      if(place===3)notice('Knife Ridge / 4L low range')
    }
  }
  async function action(cmd,button=null){
    if(busy)return
    mixer.unlock()
    if(!inGame)press(button||document.querySelector('#home [data-action="'+cmd+'"]'))
    if(cmd!=='audio'){
      if(inGame)mixer.tick()
      else mixer.click(cmd)
    }
    switch(cmd){
      case 'previous':case 'next':
        prefs.site=(prefs.site+areas.length+(cmd==='next'?1:-1))%areas.length;sync();break
      case 'help':case 'options':case 'location':case 'pause':case 'confirmReset':show(cmd);break
      case 'erase':
        if(!inGame){survey.erase();hidePanel();sync();notice('Expedition checkpoint records reset')}
        break
      case 'resume':hidePanel();break
      case 'start':if(expansion)await expansion.start(expansion.region);else await change(prefs.site);break
      case 'home':if(expansion)await expansion.command('return');else await change(-1);break
      case 'back':back();break
      case 'audio':
        if(unlockingAudio&&prefs.sound){
          unlockingAudio=false;mixer.click(cmd)
          break
        }
        prefs.sound=!prefs.sound
        if(prefs.sound&&!prefs.volume)prefs.volume=.62
        sync()
        if(prefs.sound){mixer.unlock();mixer.click(cmd)}
        else mixer.silence()
        break
      case 'fullscreen':
        try{
          if(document.fullscreenElement)await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        }catch{notice('Fullscreen is not available in this browser.')}
        break
      case 'range':{
        const v=e.changeRange()
        notice(v<0?'Slow below 25 km/h to select 4L':v?'4L / low range':'4H / high range')
        break
      }
      case 'camera':
        camera.mode=(camera.mode+1)%cameras.length;camera.reset()
        notice(cameras[camera.mode],1130)
        break
      case 'hud':document.body.classList.toggle('clean',clean=!clean);break
      case 'map':
        clearInputs();hidePanel();page='survey';state(page);survey.dirty=true
        $('overturned').hidden=true;$('notice').classList.remove('active')
        break
      case 'near':survey.zoom(-1);break
      case 'far':survey.zoom(1);break
      case 'clear':survey.clear();break
      case 'photo':
        if(switchAt)park()
        clearInputs();hidePanel();returnPage=page;page='photo';state('photo')
        gameCam=camera.mode;camera.mode=gameCam===1?1:0;camera.reset()
        $('viewLabel').textContent=camera.mode===1?'Exterior view':'Interior view'
        $('overturned').hidden=true
        break
      case 'photoView':
        camera.mode=camera.mode===1?0:1;camera.reset()
        $('viewLabel').textContent=camera.mode===1?'Exterior view':'Interior view'
        break
      case 'capture':
        draw(0)
        canvas.toBlob(blob=>{
          if(!blob){notice('Unable to save the photo.');return}
          const href=URL.createObjectURL(blob),a=document.createElement('a')
          a.href=href;a.download='AniDrive-'+Date.now()+'.png';a.click()
          setTimeout(()=>URL.revokeObjectURL(href),15000)
          notice('Photo saved')
        })
        break
      case 'rescue':
        hidePanel();clearInputs()
        e.rescue();camera.reset();notice('Recovered to a safe position')
        break
    }
  }
  function selectSkin(i){
    prefs.skin=i
    sync()
    press(document.querySelector('[data-skin="'+i+'"]'))
    mixer.click('skin')
  }
  document.addEventListener('click',event=>{
    const b=event.target.closest('button')
    if(!b||busy)return
    if(b.dataset.action)action(b.dataset.action,b).catch(fail)
    else if(b.dataset.skin!=null||b.dataset.site!=null){
      mixer.unlock()
      if(b.dataset.skin!=null)selectSkin(Number(b.dataset.skin))
      else{
        prefs.site=Number(b.dataset.site);hidePanel();sync()
        press($('location'));mixer.click('site')
      }
    }
    if(event.detail>0)b.blur()
  })
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();back()})
  dialog.addEventListener('click',ev=>{
    if(ev.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)back()
  })
  dialog.addEventListener('input',ev=>{
    const node=ev.target,k=node.dataset.option
    if(!k)return
    prefs[k]=node.type==='checkbox'?node.checked:node.type==='range'?Number(node.value)/100:Number(node.value)
    if(k==='volume'){prefs.sound=prefs.volume>0;$('pref-sound').checked=prefs.sound}
    if(k==='quality'||k==='autoQuality'){
      if(k==='quality'){
        prefs.autoQuality=false
        $('pref-autoQuality').checked=false
      }else if(prefs.autoQuality){
        prefs.quality=autoStart(renderer.maxSide)
        $('quality').value=String(prefs.quality)
      }
      qualityMonitor.reset()
      if(prefs.quality!==renderer.quality)renderer.setQuality(prefs.quality)
    }
    sync();mixer.unlock()
  })
  const driveCommands={KeyC:'camera',KeyR:'rescue',KeyL:'range',KeyH:'hud',KeyP:'photo'}
  const driveKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyV']
  window.addEventListener('keydown',ev=>{
    if(busy||ev.metaKey||ev.altKey||ev.ctrlKey||panel)return
    if((ev.code==='Enter'||ev.code==='Space')&&document.activeElement?.tagName==='BUTTON')return
    const k=ev.code
    // Prevent the opening Escape from also cancelling the new modal.
    if(k==='Escape'||driveKeys.includes(k))ev.preventDefault()
    if(k==='Tab'&&(page==='survey'||page==='drive'))ev.preventDefault()
    if(ev.repeat)return
    keys.add(k)
    mixer.unlock()
    if(k==='Escape')action('back')
    else if(k==='Tab'&&page==='drive')action('map')
    else if(page==='survey'&&k==='Tab')action('back')
    else if(page==='survey'&&(k==='Equal'||k==='NumpadAdd'))action('near')
    else if(page==='survey'&&(k==='Minus'||k==='NumpadSubtract'))action('far')
    else if(page==='survey'&&(k==='Delete'||k==='Backspace'))action('clear')
    else if(k==='KeyM')action('audio')
    else if(k==='KeyF')action('fullscreen')
    else if(page==='home'){
      if(k==='Enter'||k==='Space')action('start')
      if(k==='ArrowLeft'||k==='ArrowRight'||k==='KeyA'||k==='KeyD'){
        selectSkin(1-prefs.skin)
      }
      if(k==='ArrowUp'||k==='ArrowDown')action(k==='ArrowUp'?'previous':'next')
      if(k==='KeyP'||k==='KeyC'){
        action('photo')
        if(k==='KeyC')action('photoView')
      }
    }else if(page==='drive'&&driveCommands[k])action(driveCommands[k])
    else if(page==='photo'&&k==='KeyC')action('photoView')
    else if(page==='photo'&&k==='KeyP')back()
  })
  window.addEventListener('keyup',ev=>keys.delete(ev.code))
  function inactive(){
    clearInputs()
    mixer.silence()
    if(inGame&&page==='drive'&&!panel&&!busy)show('pause')
  }
  window.addEventListener('blur',()=>{muted=true;inactive()})
  window.addEventListener('focus',()=>{muted=false;previous=performance.now()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)inactive();else previous=performance.now()})
  document.addEventListener('fullscreenchange',()=>garageUI(prefs,survey.mask))
  const hold=document.querySelectorAll('[data-hold]')
  for(const b of hold){
    b.onpointerdown=event=>{
      b.setPointerCapture(event.pointerId);mixer.unlock()
      b.classList.add('down');touches.set(event.pointerId,b.dataset.hold)
      event.preventDefault()
    }
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=ev=>{
      b.classList.remove('down');touches.delete(ev.pointerId)
    }
  }
  const spread=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  canvas.addEventListener('pointerdown',ev=>{
    if(busy||panel||ev.button!==0)return
    if(page==='survey'){
      survey.target(ev.clientX,ev.clientY)
      mixer.tick(630)
      return
    }
    canvas.setPointerCapture(ev.pointerId)
    camera.drag=true
    pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY})
    mixer.unlock()
  })
  canvas.addEventListener('pointermove',ev=>{
    const prior=pointers.get(ev.pointerId)
    if(!prior)return
    let dist=pointers.size>1?spread():0
    const dx=ev.clientX-prior.x,dy=ev.clientY-prior.y
    pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY})
    if(dist)camera.dolly(dist/spread())
    else camera.move(dx,dy)
  })
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=ev=>{
    pointers.delete(ev.pointerId);camera.drag=pointers.size>0
  }
  canvas.addEventListener('wheel',ev=>{
    ev.preventDefault()
    if(page==='survey'){survey.zoom(Math.sign(ev.deltaY));return}
    if(!busy&&!panel)camera.dolly(Math.exp(clamp(ev.deltaY,-120,120)*.0011))
  },{passive:false})
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();inactive();fail(Error('The graphics context was lost. Please reload the game.'))})
  let oldPads=[]
  function gamepad(dt){
    let pad
    try{pad=navigator.getGamepads?.()[0]}catch{}
    if(!pad||pad.mapping!=='standard')return [0,0,0,0]
    const down=pad.buttons.map(b=>b.pressed)
    const pressed=n=>down[n]&&!oldPads[n]
    if(panel){if(pressed(1)||pressed(9))back()}
    else if(page==='survey'){
      if(pressed(8)||pressed(1))back()
      if(pressed(4))survey.zoom(1)
      if(pressed(5))survey.zoom(-1)
    }
    else if(page==='drive'){
      if(pressed(9))action('pause')
      if(pressed(8))action('map')
      if(pressed(1))action('rescue')
      if(pressed(2))action('range')
      if(pressed(3))action('camera')
      if(Math.abs(pad.axes[2])>.15||Math.abs(pad.axes[3])>.15)camera.move(-pad.axes[2]*540*dt,pad.axes[3]*360*dt)
    }else if(page==='home'){
      if(pressed(0))action('start')
      if(pressed(14)||pressed(15))selectSkin(1-prefs.skin)
      if(pressed(12)||pressed(13))action(pressed(12)?'previous':'next')
    }
    oldPads=down
    let raw=pad.axes[0]
    return [pad.buttons[7].value,pad.buttons[6].value,Math.abs(raw)<.098?0:-Math.sign(raw)*(Math.abs(raw)-.098)/.902,down[0]?1:0]
  }
  const touchValues=[]
  const on=(a,b,c)=>Number(keys.has(a)||keys.has(b)||touchValues.includes(c))
  function step(dt){
    const [throttle,brake,steer,hand]=gamepad(dt)
    if(page==='drive'&&!panel&&!busy&&(!expansion||expansion.canDrive)){
      touchValues.length=0
      for(const value of touches.values())touchValues.push(value)
      camera.lookBack=keys.has('KeyV')
      e.advance(dt,Math.max(throttle,on('KeyW','ArrowUp','gas')),Math.max(brake,on('KeyS','ArrowDown','stop')),
        on('KeyA','ArrowLeft','left')-on('KeyD','ArrowRight','right')+steer,Math.max(hand,on('Space','Space','hand')))
      hud(s,camera,prefs)
      survey.guidance()
    }
  }
  const frame=ms=>{
    if(document.hidden){previous=ms;requestAnimationFrame(frame);return}
    const dt=clamp((ms-previous)*.001,0,.1);previous=ms
    try{
      if(prefs.autoQuality&&prefs.quality===ULTRA&&qualityMonitor.sample(dt,
        page==='drive'&&!busy&&!panel&&!muted&&!document.hidden)){
        prefs.quality=HIGH
        renderer.setQuality(HIGH)
      }
      if(!busy){
        if(switchAt&&ms>=switchAt)park()
        step(dt)
        expansion?.update(dt,page==='drive'&&!panel&&!busy&&!muted)
        if(page==='survey'){
          if(survey.dirty||drawScene){survey.draw();drawScene=false}
        }else{
          if(!panel&&page!=='photo')worldTime+=dt
          if((!panel&&!expansion?.blocking)||drawScene){
            draw(dt)
            if(page==='drive'&&!clean){
              survey.radar.draw(dt)
              survey.drawGoal(prefs.assist)
            }
          }
        }
        mixer.update(s,page==='drive'&&!panel,camera.mode===1,!muted&&!document.hidden,dt,inGame,renderer.trails.wind[1])
        if(page==='home')soundPrompt()
      }
      requestAnimationFrame(frame)
    }catch(err){fail(err)}
  }
  window.addEventListener('resize',()=>{qualityMonitor.reset();renderer.resize();drawScene=true})
  if(new URLSearchParams(location.search).has('inspect'))window.stage={renderer,camera,core,survey,mixer,get view(){return view},get state(){return page}}
  await loadDetailedModels()
  expansion=new Expansion({renderer,core,camera,prefs,change,action,getState:()=>page,isPaused:()=>!!panel||busy,redraw:()=>{drawScene=true}})
  window.aniDrive=expansion
  previous=performance.now()
  requestAnimationFrame(frame)
}
main().catch(fail)
