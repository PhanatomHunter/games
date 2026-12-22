// Mobile ergonomics only. Original flight, collision and graphics paths remain.
export function phoneControls({canvas,keys,input,view,roost,start,manual,allowed,cyclePeriod}){
 const $=id=>document.getElementById(id),touch=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0
 document.body.classList.toggle('phone',touch)
 const stick=$('stick'),knob=stick.firstChild,pointers=new Map(),buttons=new Map()
 let owner=null,bounds=null
 const size=$('phoneSize'),left=$('phoneLeft'),out=$('phoneSizeValue')
 let saved={};try{saved=JSON.parse(localStorage.getItem('nightrook.phone')||'{}')||{}}catch{}
 size.value=Number.isFinite(+saved.size)?Math.max(80,Math.min(120,+saved.size)):100;left.checked=saved.left===true
 function reset(){
  owner=null;bounds=null;pointers.clear();input.turn=input.rise=0;knob.style.transform=''
  for(const [id,record]of buttons){keys.delete(id);record.el.classList.remove('down')}buttons.clear()
 }
 function apply(save=false){
  reset();document.documentElement.style.setProperty('--phone-scale',size.value/100)
  document.body.classList.toggle('phone-left',left.checked);out.textContent=size.value+'%'
  if(save)try{localStorage.setItem('nightrook.phone',JSON.stringify({size:+size.value,left:left.checked}))}catch{}
 }
 size.oninput=()=>apply(true);left.onchange=()=>apply(true);apply()
 $('phoneCenter').onclick=()=>view.center();$('phoneTime').onclick=cyclePeriod
 for(const [id,text]of [['boost','Hold to fly faster. On foot: take off.'],['brake','Hold to slow down.']])$(id).setAttribute('aria-label',text)
 if(!touch)return {reset}
 function steer(e){
  const r=bounds;if(!r)return
  const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,radius=r.width*.32,d=Math.hypot(dx,dy)
  const gain=Math.max(0,Math.min(1,(d/radius-.12)/.88))/Math.max(d,1)
  input.turn=dx*gain;input.rise=-dy*gain
  knob.style.transform='translate('+input.turn*radius+'px,'+-input.rise*radius+'px)'
 }
 stick.onpointerdown=e=>{
  e.preventDefault();if(!allowed()||owner!==null||roost.mode==='landing')return
  start();manual();view.center();owner=e.pointerId;bounds=stick.getBoundingClientRect();stick.setPointerCapture(owner);steer(e)
 }
 stick.onpointermove=e=>{if(e.pointerId===owner&&allowed())steer(e)}
 stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e.pointerId!==owner)return;owner=null;bounds=null;input.turn=input.rise=0;knob.style.transform=''
 }
 for(const id of ['boost','brake']){
  const el=$(id)
  el.onpointerdown=e=>{
   e.preventDefault();if(!allowed()||buttons.has(id))return
   if(!roost.flight){if(id==='boost')$('perch').click();return}
   start();manual();el.setPointerCapture(e.pointerId);buttons.set(id,{owner:e.pointerId,el});keys.add(id);el.classList.add('down')
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   const record=buttons.get(id);if(record?.owner!==e.pointerId)return
   buttons.delete(id);keys.delete(id);el.classList.remove('down')
  }
 }
 const span=()=>{const a=[...pointers.values()];return a.length<2?0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
 // Capture phase prevents the old one-pointer canvas handler from stealing the stick.
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;e.preventDefault();e.stopImmediatePropagation()
  if(!allowed())return
  start();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType!=='touch')return;e.preventDefault();e.stopImmediatePropagation()
  const p=pointers.get(e.pointerId);if(!p||!allowed())return
  const old=span(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
  if(pointers.size>=2){view.zoomBy((old-span())*3);return}
  if(roost.ground&&view.first)view.groundLook(dx,dy)
  else view.orbitBy(dx,dy)
 },true)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(e.pointerType!=='touch')return;e.stopImmediatePropagation();pointers.delete(e.pointerId)
 },true)
 for(const name of ['blur','resize','orientationchange','pagehide'])addEventListener(name,reset,{passive:true})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
 return {reset}
}
