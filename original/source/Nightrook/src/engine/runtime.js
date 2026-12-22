import {openBackend} from '../../../Engine/Render/web/backend.mjs'
import {AdaptiveQuality,modes,platform,tiers} from '../../../Engine/Render/web/quality.mjs'

const el=id=>document.getElementById(id)
function read(id,fallback){
 try{return localStorage.getItem('nightrook.'+id)??fallback}catch{return fallback}
}
function save(id,value){
 try{localStorage.setItem('nightrook.'+id,value)}catch{}
}
// This scene has two shadow cascades and a mist-filled horizon. Cap the
// combined target working set separately from the resident sector budget.
export function settings(base,caps){
 const i=tiers.indexOf(base.tier),mobile=base.os!=='desktop',low=base.stage>=3?0:i
 const choose=values=>values[i]
 const shadow=Math.min(base.shadow,caps.maxSide)
 const samples=base.samples?caps.samples:0
 return Object.freeze({...base,index:i,mobile,shadow,samples,
  pixels:Math.min(base.pixels,mobile?base.pixels:4608000),
  farShadow:Math.min(shadow,Math.round(shadow*.75)),
  area:i>=1,soft:i===3&&!mobile&&base.stage<2,
  mirrorSteps:base.ssr?(i===3?22:13):0,
  indirect:low===3&&!mobile,contact:base.contact,
  ambientTaps:Math.min(base.taps,i===3?16:10),
  bloomLevels:mobile?Math.min(1,base.bloom):[0,1,2,3][low],
  volumeScale:mobile?[.30,.35,.40,.47][low]:[.33,.44,.56,.67][low],
  fogSteps:Math.min(base.steps,mobile?16:32),nearRate:base.shadowRate*(i===3?2:3),
  farRate:base.shadowRate*(i===3?9:13),
  horizon:choose([100,114,128,132]),detail:Math.max(30,Math.min(43,42*base.lod)),
  middle:Math.max(53,Math.min(77,73*base.lod)),post:low,
  texture:Math.min(base.texture,caps.maxSide),maxSide:caps.maxSide,
  lightCount:mobile?Math.min(i+1,3):choose([2,3,4,4]),
  budget:base.streamMiB*1048576})
}
export async function openRuntime(canvas,params){
 const os=platform(navigator),backend=await openBackend(canvas,os,{preferGPU:params.get('backend')!=='webgl2'})
 const {gl,info}=backend
 const hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
 const counts=fmt=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)||[])
 const depth=counts(gl.DEPTH_COMPONENT24),color=counts(hdr?gl.RGBA16F:gl.RGBA8)
 const caps={hdr,maxSamples:gl.getParameter(gl.MAX_SAMPLES),samples:Math.max(0,...color.filter(n=>n<=4&&depth.includes(n))),
  maxSide:Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS)),
  gpu:info.renderer,compressed:['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc'].filter(x=>gl.getExtension(x))}
 Object.assign(info,caps)
 const selected=params.get('tier')||read('tier','AUTO')
 const q=new AdaptiveQuality(info,modes.includes(selected)?selected:'AUTO')
 const fx={focus:read('focus','1')==='1',motion:read('motion','1')==='1'}
 const state={backend,q,fx,caps,info,external:params.get('profile')==='external',
  profile:settings(q.current,caps),fps:0,lastMS:0,events:[],get path(){return backend.device?'WebGL 2 + WebGPU':'WebGL 2'}}
 q.onChange=base=>{
  state.profile=settings(base,caps)
  state.events.push([Math.round(performance.now()),q.mode,q.tier,q.stage])
  if(state.events.length>24)state.events.shift()
  state.change?.(state.profile)
  state.refresh?.()
 }
 // Ignore tab changes, shader warmup, context resets and pause time.
 let warmup=20
 state.reset=()=>{q.reset();state.lastMS=0;warmup=12}
 state.sample=ms=>{
  if(!(ms>0)||!Number.isFinite(ms)||document.hidden||backend.lost)return
  if(warmup>0){warmup--;return}
  state.lastMS=state.lastMS ? .92*state.lastMS+.08*ms : ms
  state.fps=1000/state.lastMS
  q.sample(ms,backend.timer.ms)
 }
 return state
}
export function bindPanel(runtime,pipe,world){
 const {backend,q,fx}=runtime,debug=el('telemetry')
 const status=()=>{
  const s=world.stats,p=runtime.profile
  const dims=pipe.size
  const ms=backend.timer.ms,stage=q.stage?' · DRS '+q.stage:''
  return [q.tier+stage,Math.round(runtime.fps)+' FPS',ms!=null?'GPU '+ms.toFixed(1)+' ms':'GPU —',dims.join(' × '),
          runtime.path,s.visible+' / '+s.active+' sectors',(s.bytes/1048576).toFixed(1)+' / '+p.streamMiB+' MiB']
 }
 function refresh(){
  for(const b of document.querySelectorAll('[data-tier]'))b.setAttribute('aria-pressed',String(q.mode===b.dataset.tier))
  for(const key of ['motion','focus']){
   const b=el(key),enabled=runtime.profile.post>0
   b.disabled=!enabled
   b.setAttribute('aria-pressed',String(enabled&&fx[key]))
   b.lastElementChild.textContent=enabled?fx[key]?'On':'Off':'Off'
  }
  const s=status()
  el('currentTier').textContent=(q.mode==='AUTO'?'Auto · ':'')+s[0]
  el('perfdata').textContent=s.slice(1,4).join(' ')
  el('adapter').textContent=runtime.path+' · '+runtime.info.platform.toUpperCase()+' · '+q.score+' / 100'
  el('gpuDetail').textContent=runtime.info.renderer
  el('residency').textContent=s.slice(5).join(' · ')
  el('meter').setAttribute('aria-pressed',String(!debug.hidden))
  if(!debug.hidden)debug.textContent=s.slice(0,4).join('   ')+'\n'+s.slice(4).join('   ')
 }
 runtime.refresh=refresh
 for(const b of document.querySelectorAll('[data-tier]'))b.onclick=()=>{
  if(backend.lost)return
  save('tier',b.dataset.tier);q.set(b.dataset.tier);runtime.reset();runtime.preview?.()
 }
 for(const key of ['motion','focus'])el(key).onclick=()=>{
  fx[key]=!fx[key];save(key,fx[key]?'1':'0');refresh();runtime.preview?.()
 }
 function toggle(){debug.hidden=!debug.hidden;refresh()}
 el('meter').onclick=toggle
 addEventListener('keydown',e=>{if(e.code==='F3'&&!e.repeat){e.preventDefault();toggle()}})
 refresh()
 return ()=>{if(!debug.hidden)refresh()}
}
