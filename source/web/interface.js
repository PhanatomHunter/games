import {fillIcons,icon} from './graphics.js'
import {cameras,clamp} from './camera.js'
import {earned,total} from './expedition.js'
import {qualityPreference,ULTRA} from './quality.js'

export const $=id=>document.getElementById(id)
export const areas=[
  ['Mesa Valley','Open desert, low hills and dry riverbeds',1],
  ['Golden Dunes','Wind-carved sand ridges and steep, low-grip slopes',2],
  ['Red Canyon','Rock shelves and rough riverbeds between shaded sandstone cliffs',3],
  ['Knife Ridge','Exposed highland rock slopes with steep drops on both sides',4]
]
export const initial={skin:0,site:0,sound:true,volume:.62,music:.66,quality:ULTRA,autoQuality:true,sway:true,assist:true,touch:false}
export function preferences(){
  const result={...initial}
  const smallTouch=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<1024
  try {
    const obj=JSON.parse(localStorage.getItem('dust-ridge-v1'))
    for(const name in result)if(typeof obj?.[name]===typeof result[name])result[name]=obj[name]
    Object.assign(result,qualityPreference(obj,smallTouch))
  }catch{}
  result.site=clamp(Math.round(result.site),0,areas.length-1);result.skin=result.skin?1:0
  result.volume=clamp(result.volume,0,1)
  result.music=clamp(result.music,0,1)
  return result
}
export function save(settings){
  try{localStorage.setItem('dust-ridge-v1',JSON.stringify(settings))}catch{}
}
export function rating(el,n){
  el.innerHTML=[0,1,2,3].map(i=>'<i class="'+(n>i?'on':'')+'"></i>').join('')
  el.setAttribute('aria-label','Difficulty '+n+' / 4')
}
export function garageUI(prefs,mask){
  const pad=v=>String(v).padStart(2,'0')
  $('siteName').textContent=areas[prefs.site][0]
  $('skinNum').textContent=pad(prefs.skin+1)+' / 02'
  $('siteNum').textContent=earned(mask,prefs.site)+' / 4'
  rating($('location').querySelector('.rating'),areas[prefs.site][2])
  document.querySelectorAll('[data-skin]').forEach((e,i)=>e.setAttribute('aria-pressed',String(i===prefs.skin)))
  for(const el of document.querySelectorAll('[data-action=audio]')){
    el.innerHTML=icon(prefs.sound?'volume':'mute')
    el.setAttribute('aria-label',prefs.sound?'Mute sound':'Enable sound')
    el.title=(prefs.sound?'Mute sound':'Enable sound')+' · M'
  }
  const fs=document.querySelector('[data-action=fullscreen]')
  fs.hidden=!document.fullscreenEnabled
  fs.innerHTML=icon(document.fullscreenElement?'shrink':'expand')
  fs.setAttribute('aria-label',document.fullscreenElement?'Windowed mode':'Fullscreen')
  document.body.classList.toggle('touch',prefs.touch||matchMedia('(pointer:coarse)').matches)
}
const keys=[
 ['Throttle / forward','W','↑'],['Brake / hold to reverse','S','↓'],['Steering','A','D','←','→'],
 ['Handbrake','Space'],['4H / 4L transfer range','L'],['Camera / look behind','C','V'],
 ['Recover to a recent safe position','R'],['Expedition map','Tab'],['Photo mode / toggle HUD','P','H'],['Fullscreen / sound','F','M'],['Pause / back','Esc']
]
export function showDialog(page,prefs,s,mask){
  const dialog=$('dialog')
  const titles={pause:'Pause',help:'Controls',options:'Settings',location:'Starting region',confirmReset:'Reset expedition checkpoints'}
  $('dialogTitle').textContent=titles[page]
  $('dialogKicker').textContent=page==='pause'?'DUST RIDGE  /  FREE ROAM':'EXPEDITION  /  4×4'
  let html=''
  if(page==='pause'){
    const btn=(name,title,svg)=>'<button data-action="'+name+'" class="'+(name==='resume'?'go-btn':'')+'">'+icon(svg)+title+'</button>'
    html='<div class="stats"><span>Distance driven<b>'+(s[32]/1000).toFixed(2)+' km</b></span><span>Top speed<b>'+Math.round(s[33]*3.6)+' km/h</b></span><span>Elevation<b>'+Math.round(s[38]+534)+' m</b></span></div><div class="menu-list">'+
      btn('resume','Resume driving','play')+btn('map','Expedition map　·　'+total(mask)+' / 16','map')+btn('rescue','Recover vehicle','reset')+btn('photo','Photo mode','camera')+btn('help','Controls','keyboard')+btn('options','Settings','settings')+btn('home','Return home','home')+'</div>'
  }
  if(page==='location'){
    html='<div class="help">Find each region\'s four expedition flags in any order.　'+total(mask)+' / 16</div><div class="menu-list">'+
      areas.map(([name,desc,n],i)=>'<button data-site="'+i+'" class="'+(i===prefs.site?'chosen':'')+'">'+icon('mountain')+'<span><b>'+name+'　·　'+earned(mask,i)+' / 4</b><small>'+desc+'</small></span><em class="rating"></em></button>').join('')+'</div>'
  }
  if(page==='help'){
    html='<div class="help">Choose Levels for AI championships, Races for quick events, or Free Roam to explore. The original expedition has 16 orange flags to find in any order. Progress saves in this browser. The minimap faces forward; the expedition map faces north.</div>'+keys.map(([title,...buttons])=>'<div class="row"><label>'+title+'</label><div>'+buttons.map(k=>'<kbd>'+k+'</kbd>').join('')+'</div></div>').join('')+
      '<p>Drag to look around and use the mouse wheel to zoom. Below 25 km/h, select <b>4L</b> for low-range crawling. On slopes, watch body roll and tire contact.</p>'+
      '<p>Click the minimap or press Tab to open the expedition map. Select a flag or location for bearing and distance guidance. H toggles the HUD. In photo mode, C switches interior and exterior views.</p>'+
      '<p>Gamepad: left stick steers, RT accelerates and LT brakes. A is the handbrake, X changes transfer range, Y changes camera and B recovers the vehicle.</p>'
  }
  if(page==='options'){
    const flag=(name,title)=>'<div class="row"><label for="pref-'+name+'">'+title+'</label><input type="checkbox" id="pref-'+name+'" data-option="'+name+'" '+(prefs[name]?'checked':'')+'></div>'
    html='<div class="row"><label for="quality">Graphics quality</label><select id="quality" data-option="quality">'+['Performance','High','Ultra'].map((x,k)=>'<option value="'+k+'" '+(k===prefs.quality?'selected':'')+'>'+x+'</option>').join('')+'</select></div>'+
      flag('autoQuality','Automatic quality adjustment')+
      '<div class="help">Automatic mode can adjust quality after sustained slow frames. Select a quality level manually to keep it fixed.</div>'+
      flag('sound','Sound')+'<div class="row"><label for="volume">Master volume</label><input type="range" min="0" max="100" id="volume" value="'+Math.round(prefs.volume*100)+'" data-option="volume"></div>'+
      '<div class="row"><label for="music">Music volume</label><input type="range" min="0" max="100" id="music" value="'+Math.round(prefs.music*100)+'" data-option="music"></div>'+
      flag('sway','Terrain camera motion')+flag('assist','Driving guidance')+flag('touch','Touch controls')+
      '<p>Home / Canyon Light　 /　Driving / Low Gear Ascent</p>'
    if(s[28]<0&&mask)html+='<div class="menu-list"><button data-action="confirmReset">Reset expedition checkpoints　·　'+total(mask)+' / 16</button></div>'
  }
  if(page==='confirmReset'){
    html='<p>This permanently removes the '+total(mask)+' discovered expedition checkpoint records. This cannot be undone. Career cars, coins and upgrades are not reset.</p><div class="menu-list"><button data-action="options">Cancel</button><button data-action="erase">Erase checkpoint records</button></div>'
  }
  $('dialogBody').innerHTML=html
  if(page==='location')$('dialogBody').querySelectorAll('.rating').forEach((el,k)=>rating(el,k+1))
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  dialog.querySelector('button')?.focus({preventScroll:true})
}
let noticeTimer
export function notice(label,ms=1950){
  $('notice').textContent=label
  $('notice').classList.add('active')
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.remove('active'),ms)
}
const compass=['N','NE','E','SE','S','SW','W','NW']
const wheels=[...document.querySelectorAll('.travel>div')]
function put(id,text){let t=String(text);if($(id).textContent!==t)$(id).textContent=t}
export function hud(s,camera,prefs){
  const tilt=s[41]*57.2958,pitch=s[42]*57.2958
  put('altitude','ALT '+Math.round(534+s[38])+' M')
  put('direction',compass[Math.round(s[39]/45)%8])
  put('speed',Math.round(Math.abs(s[13])*3.6))
  put('gear',s[19]<0?'R':(s[20]?'L':'D')+s[19])
  put('range',s[20]?'4L':'4H')
  put('surface',s[35]>.16?'OVERTURNED':s[22]>.066?'AIR':['GRAVEL','ROCK','SAND'][s[26]])
  put('odo',(s[32]/1000).toFixed(2))
  put('roll',Math.round(Math.abs(tilt))+'°')
  put('pitch',Math.round(Math.abs(pitch))+'°')
  $('rpm').style.clipPath='inset(0 '+(100-clamp(s[15]/58,0,100)).toFixed(1)+'% 0 0)'
  for(const [id,angle] of [['roll',tilt],['pitch',pitch]]){
    const row=$(id).parentElement
    row.classList.toggle('risk',Math.abs(angle)>28)
    row.firstElementChild.style.transform='rotate('+angle.toFixed(1)+'deg)'
  }
  wheels.forEach((w,i)=>{
    const n=43+i*14
    w.classList.toggle('off',s[n+4]<120)
    w.firstElementChild.style.transform='scaleY('+clamp((s[n]+.325)/.603,.035,1).toFixed(2)+')'
  })
  const reason=camera.core.e.recoveryReason()
  $('tutor').style.opacity=prefs.assist&&s[29]<5&&!s[35]&&!reason?'1':'0'
  $('overturned').hidden=!reason
  if(reason)put('rescueReason',reason===2?'Vehicle stuck':'Vehicle overturned')
  $('driving').classList.toggle('cabin',camera.mode===1&&!camera.lookBack)
}
