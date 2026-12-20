import {mat4} from 'gl-matrix'
import {VEHICLES,REGIONS,RACES,MISSIONS,SAVE_KEY,freshSave,cleanSave,stat,buyVehicle,claimMission,finishRace} from './career-data.js'
import {selectVehicle} from './vehicles.js'
import {fixtures} from './frontier.js'
import careerStyle from './career.css'
const $=id=>document.getElementById(id)
const money=n=>Math.floor(n).toLocaleString('en-US')
const clock=n=>`${Math.floor(Math.max(0,n)/60)}:${String(Math.floor(Math.max(0,n)%60)).padStart(2,'0')}`
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export class Expansion{
 constructor({renderer,core,camera,prefs,change,action,getState,isPaused,redraw}){
  Object.assign(this,{renderer,core,camera,prefs,change,action,getState,isPaused,redraw})
  try{this.save=cleanSave(JSON.parse(localStorage.getItem(SAVE_KEY)))}catch{this.save=freshSave()}
  this.region=0;this.blocking=false;this.race=null;this.last=null;this.session=false;this.saveClock=0;this.uiClock=0;this.runDistance=0
  this.pickupSet=new Set(this.save.picked)
  this.outposts=REGIONS.map((r,i)=>({x:r.x+60,z:r.z-45,index:i}))
  this.coins=[]
  REGIONS.forEach((r,j)=>{for(let i=0;i<12;i++){const a=i*.72,radius=14+i*7;this.coins.push({id:`${j}-${i}`,x:r.x+Math.sin(a)*radius,z:r.z+Math.cos(a)*radius})}})
  this.models=fixtures(renderer.gl);renderer.expansion=this
  const style=document.createElement('style');style.textContent=careerStyle;document.head.append(style)
  const root=document.createElement('div');root.className='ani-ui';root.id='ani-root';root.innerHTML=`
   <div class="ani-top"><div class="ani-brand">ANI <em>DRIVE</em></div><span class="ani-edition">FRONTIER EXPANSION / 01</span></div>
   <div class="ani-wallet" aria-label="Coin balance"><i>◈</i><b id="ani-coins"></b><small>COINS</small></div>
   <section class="ani-home" aria-label="ANI DRIVE main menu">
    <div class="ani-hero"><div class="ani-kicker">NO ROADS. ALL POSSIBILITY.</div><h1 class="ani-logo">ANI<span>DRIVE</span></h1>
    <p class="ani-tagline">Build your garage. Chase the clock.<br>Find your own way through the <strong>frontier.</strong></p>
    <button class="ani-play" data-ani="explore"><span>EXPLORE THE WORLD</span><small>▶</small></button>
    <div class="ani-subplay"><button data-ani="panel:races">CHECKPOINT RACES ↗</button><button data-ani="panel:missions">MISSIONS</button></div></div>
    <div class="ani-carlabel"><small id="ani-car-kind"></small><h2 id="ani-car-name"></h2><button data-ani="panel:garage">OPEN GARAGE / CHANGE VEHICLE →</button></div>
    <nav class="ani-nav" aria-label="Main menu"><button data-ani="panel:garage">01 / GARAGE</button><button data-ani="panel:world">02 / WORLD</button><button data-ani="panel:missions">03 / CAREER</button><button data-ani="settings">SETTINGS</button></nav>
    <div class="ani-footer">8 REGIONS · 4 VEHICLES · 5 TIME TRIALS · LOCAL CAREER SAVE</div>
   </section>
   <section class="ani-hud"><small id="ani-region"></small><b id="ani-objective"></b><p id="ani-detail"></p></section>
   <div class="ani-racehud" id="ani-racehud" hidden><small id="ani-racename"></small><strong id="ani-racetime"></strong><small id="ani-raceprogress"></small></div>
   <div class="ani-drivebuttons"><button data-ani="panel:missions">MISSIONS</button><button data-ani="panel:world">WORLD</button><button data-ani="return">HOME</button></div>
   <section id="ani-overlay" hidden><div class="ani-panel" role="dialog" aria-modal="true" aria-labelledby="ani-paneltitle"><header><div><small>ANI DRIVE / FRONTIER CAREER</small><h2 id="ani-paneltitle"></h2></div><span class="ani-pill" id="ani-panelcoins"></span><button class="ani-close" data-ani="close" aria-label="Close menu">×</button></header>
    <nav class="ani-tabs"><button data-ani="panel:garage">GARAGE</button><button data-ani="panel:world">WORLD</button><button data-ani="panel:races">RACES</button><button data-ani="panel:missions">MISSIONS</button></nav><div class="ani-content" id="ani-content"></div></div></section>
   <div class="ani-toast" id="ani-toast" role="status"></div>`
  document.body.append(root)
  root.addEventListener('click',e=>{const b=e.target.closest('[data-ani]');if(b)this.command(b.dataset.ani).catch(err=>{console.error(err);this.toast('Could not complete that action. Try again.')})})
  window.addEventListener('keydown',e=>{if(this.blocking){e.stopImmediatePropagation();e.preventDefault();if(e.code==='Escape')this.close()}},true)
  window.addEventListener('pagehide',()=>this.persist())
  this.equip(this.save.selected);this.refresh()
 }
 get canDrive(){return !this.blocking&&(!this.race||this.race.countdown<=0)}
 persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));this.storageFailed=false}catch{this.storageFailed=true}}
 toast(text){$('ani-toast').textContent=text;$('ani-toast').classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>$('ani-toast').classList.remove('show'),3400)}
 refresh(){
  const v=VEHICLES.find(v=>v.id===this.save.selected)||VEHICLES[0]
  $('ani-coins').textContent=money(this.save.coins);$('ani-panelcoins').textContent=`◈ ${money(this.save.coins)} COINS`
  $('ani-car-name').textContent=v.name;$('ani-car-kind').textContent=v.kind.toUpperCase()
  $('ani-region').textContent=REGIONS[this.region].name
  if(this.session){
   $('region').textContent=REGIONS[this.region].name
   document.body.classList.toggle('ani-frontier',this.region>=4)
   const label=document.querySelector('.nav-count>span')
   if(label)label.textContent=this.region>=4?'COINS':'CHECKPOINTS'
   if(this.region>=4)$('regionScore').textContent=this.save.picked.filter(k=>k.startsWith(this.region+'-')).length+' / 12'
  }
  document.body.classList.toggle('ani-racing',!!this.race)
  const next=MISSIONS.find(m=>!this.save.claimed.includes(m.id))
  $('ani-objective').textContent=next?.name||'THE FRONTIER IS YOURS'
  $('ani-detail').textContent=next?`${next.desc} ${Math.min(Math.floor(stat(this.save,next.stat)),next.target)} / ${next.target} · ◈ ${next.reward}`:'All career missions claimed. Keep exploring and racing.'
 }
 equip(id){
  if(!this.save.owned.includes(id))return
  this.save.selected=id;const v=VEHICLES.find(v=>v.id===id)
  selectVehicle(this.renderer,v.model,this.prefs.skin)
  this.persist();this.refresh();this.redraw()
 }
 async command(cmd){
  if(this.starting)return
  const [kind,id]=cmd.split(':')
  if(kind==='panel')return this.open(id)
  if(kind==='close')return this.close()
  if(kind==='settings'){this.close();return this.action('options')}
  if(kind==='explore')return this.start(this.region)
  if(kind==='return'){this.race=null;this.session=false;this.last=null;this.close();$('ani-racehud').hidden=true;return this.change(-1)}
  if(kind==='travel')return this.start(Number(id))
  if(kind==='race'){const race=RACES.find(r=>r.id===id);if(race)return this.start(race.region,race)}
  if(kind==='buy'){
   const v=VEHICLES.find(v=>v.id===id),owned=this.save.owned.includes(id)
   if(!buyVehicle(this.save,id))return this.toast('Not enough coins. Complete missions, collect coins or race.')
   this.equip(id);this.open('garage');this.toast(owned?`${v.name} equipped`:`${v.name} unlocked!`)
  }
  if(kind==='preview'){this.equip(id);this.close();return}
  if(kind==='claim'){
   const m=MISSIONS.find(m=>m.id===id)
   if(claimMission(this.save,id)){this.persist();this.refresh();this.open('missions');this.toast(`MISSION COMPLETE / +${m.reward} COINS`)}
  }
  if(kind==='paint'){this.prefs.skin=1-this.prefs.skin;this.renderer.appearance=this.prefs.skin;this.equip(this.save.selected);this.open('garage')}
  if(kind==='abort'){this.race=null;$('ani-racehud').hidden=true;this.open('races');this.toast('Time trial ended. No coins deducted.')}
 }
 open(tab){
  this.tab=tab;this.blocking=true;document.body.classList.add('ani-open');$('ani-overlay').hidden=false
  this.last=null
  for(const b of document.querySelectorAll('.ani-tabs button')){const active=b.dataset.ani===`panel:${tab}`;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
  $('ani-paneltitle').textContent=({garage:'BUILD YOUR GARAGE',world:'CHOOSE YOUR HORIZON',races:'CHASE THE CLOCK',missions:'MAKE YOUR NAME'})[tab]||'ANI DRIVE'
  const content=$('ani-content');content.scrollTop=0
  content.innerHTML=this[tab+'HTML']();this.refresh();requestAnimationFrame(()=>$('ani-overlay').querySelector('.ani-close').focus({preventScroll:true}))
 }
 close(){this.blocking=false;document.body.classList.remove('ani-open');$('ani-overlay').hidden=true;this.last=null;this.redraw()}
 vehicleArt(v){const color=v.color,round=v.model==='supercar';return `<svg viewBox="0 0 400 150" aria-label="${escape(v.name)} silhouette"><ellipse cx="200" cy="126" rx="156" ry="9" fill="#0005"/><path d="${round?'M35 100L56 78 135 68 170 41 252 43 293 70 351 81 370 108 350 118 45 118Z':v.model==='buggy'?'M44 109L65 91 121 86 150 36 252 36 291 87 352 96 365 116 45 119Z':'M48 112L51 78 112 72 137 32 270 32 280 73 351 80 359 113Z'}" fill="${color}" stroke="#171a1d" stroke-width="5"/><path d="${round?'M150 68L178 47 248 49 276 70Z':'M133 74L146 40 257 40 267 74Z'}" fill="#252e35" stroke="#111" stroke-width="4"/><path d="M48 112H358" stroke="#201e1e" stroke-width="10"/><path d="M64 88H105M309 90H347" stroke="#ffe7b5" stroke-width="7"/><path d="M182 79H266" stroke="#fff1cd" stroke-width="4"/><g fill="#292a2c" stroke="#141618" stroke-width="5"><circle cx="105" cy="112" r="27"/><circle cx="303" cy="112" r="27"/></g><g fill="#b6aa8e" stroke="#191b1e" stroke-width="5"><circle cx="105" cy="112" r="13"/><circle cx="303" cy="112" r="13"/></g></svg>`}
 garageHTML(){return `<p class="ani-intro">Original expedition truck + three original 3D vehicles. Select a vehicle, close the garage and drag the world to inspect it. All cars share the expedition physics rig and cockpit. Coins and ownership save on this browser.</p><div class="ani-grid">${VEHICLES.map(v=>{const owned=this.save.owned.includes(v.id),selected=this.save.selected===v.id;return `<article class="ani-card ${selected?'selected':''}"><span class="ani-type">${escape(v.kind.toUpperCase())} / ${selected?'EQUIPPED':owned?'OWNED':'LOCKED'}</span><h3>${v.name}</h3>${this.vehicleArt(v)}<p>${v.desc}</p><div class="ani-bars">POWER <b>${v.power}</b> / TRAIL RATING <b>${v.grip}</b><span title="Design ratings; vehicles share the expedition physics rig">DESIGN SPECS</span></div><button data-ani="buy:${v.id}" ${!owned&&this.save.coins<v.price?'disabled':''}>${selected?'EQUIPPED ✓':owned?'EQUIP VEHICLE':`UNLOCK / ◈ ${money(v.price)}`}</button>${owned?`<button class="secondary" data-ani="preview:${v.id}">VIEW IN 3D →</button>`:''}</article>`}).join('')}</div><p class="ani-intro" style="margin-top:20px">Paint: ${this.prefs.skin?'RALLY / ALTERNATE':'SIGNATURE'} <button class="ani-pill" data-ani="paint">SWITCH PAINT</button></p>`}
 worldHTML(){return `<p class="ani-intro">Four original expedition regions plus four new frontier destinations. The same continuous procedural terrain connects every destination—travel directly or drive between them. New frontier sectors add coin trails and decorative survey outposts; the original terrain biomes are preserved.</p><div class="ani-worldmap">${REGIONS.map((r,i)=>`<button style="left:${50+r.x/55}%;top:${52-r.z/65}%" data-ani="travel:${i}">${r.name}${this.save.visited.includes(r.id)?' ✓':''}</button>`).join('')}</div><div class="ani-grid">${REGIONS.map((r,i)=>`<article class="ani-card"><span class="ani-type">${r.tag.toUpperCase()} / ${this.save.visited.includes(r.id)?'VISITED':'UNDISCOVERED'}</span><h3>${r.name}</h3><p>${r.desc}</p><footer><span>E ${r.x} / N ${r.z}</span><span>12 COIN PICKUPS</span></footer><button data-ani="travel:${i}">${i===this.region?'EXPLORE THIS REGION':'TRAVEL TO REGION'} →</button></article>`).join('')}</div>`}
 racesHTML(){return `<p class="ani-intro">Solo checkpoint time trials—not AI-opponent races. Pass every physical yellow gate in order before the timer expires. Finish rewards are repeatable; the first finish adds 100 bonus coins. Best times save locally. Menus pause your race timer.</p>${this.race?`<p style="margin-bottom:20px"><button class="ani-pill" data-ani="abort">END CURRENT TIME TRIAL</button></p>`:''}<div class="ani-grid">${RACES.map(r=>`<article class="ani-card"><span class="ani-type">${REGIONS[r.region].name} / ${r.points.length} GATES</span><h3>${r.name}</h3><p>${clock(r.time)} time limit. Collect gates in order; the next one is highlighted in the world.</p><footer><span>BEST ${this.save.best[r.id]?clock(this.save.best[r.id]):'—'}</span><span>◈ ${r.reward} + FIRST-FINISH BONUS</span></footer><button data-ani="race:${r.id}">START TIME TRIAL →</button></article>`).join('')}</div>`}
 missionsHTML(){return `<p class="ani-intro">Complete objectives while exploring or racing, then claim your reward here. ${this.storageFailed?'Storage unavailable: this session cannot be saved.':'Your career is saved locally on this browser.'} Total earned: ◈ ${money(this.save.earned)}.</p><div class="ani-grid">${MISSIONS.map(m=>{const value=stat(this.save,m.stat),claimed=this.save.claimed.includes(m.id),ready=value>=m.target;return `<article class="ani-card"><span class="ani-type">${claimed?'COMPLETED':ready?'REWARD READY':'CAREER OBJECTIVE'} / ◈ ${m.reward}</span><h3>${m.name}</h3><p>${m.desc}</p><div class="ani-progress"><i style="width:${Math.min(100,value/m.target*100)}%"></i></div><footer><span>${Math.min(Math.floor(value),m.target)} / ${m.target}</span><span>${claimed?'REWARD CLAIMED':ready?'CLAIM YOUR COINS':'IN PROGRESS'}</span></footer><button data-ani="claim:${m.id}" ${claimed||!ready?'disabled':''}>${claimed?'CLAIMED ✓':ready?`CLAIM ◈ ${m.reward}`:'KEEP DRIVING'}</button></article>`}).join('')}</div>`}
 async start(index,race=null){
  if(this.starting)return;this.starting=true
  try{
   this.session=false;this.race=null;this.close();this.region=index;const r=REGIONS[index]
   const first=race?.points[0]||[0,1],angle=Math.atan2(first[0],first[1])
   await this.change(r.site,(index>=4||race)?{x:r.x,z:r.z,angle}:null)
   this.runDistance=0;this.session=true;this.last=null
   if(!this.save.visited.includes(r.id)){this.save.visited.push(r.id);this.toast(`DISCOVERED / ${r.name}`)}
   if(race){this.race={spec:race,countdown:3,elapsed:0,index:0,points:race.points.map(([x,z])=>({x:r.x+x,z:r.z+z}))};this.toast(`${race.name} / GET READY`)}
   $('ani-racehud').hidden=!race;this.persist();this.refresh();this.redraw()
  }finally{this.starting=false}
 }
 update(dt,active){
  if(this.renderer.modelSkin!==this.prefs.skin)this.equip(this.save.selected)
  if(!active||!this.session||this.blocking){this.last=null;return}
  const s=this.core.s,x=s[0],z=s[2]
  if(this.last){const d=Math.hypot(x-this.last[0],z-this.last[1]);if(d<50){this.save.distance+=d;this.runDistance+=d}}
  this.last=[x,z];this.save.topSpeed=Math.max(this.save.topSpeed,Math.abs(s[13])*3.6)
  for(const [i,r] of REGIONS.entries())if((x-r.x)**2+(z-r.z)**2<25600){this.region=i;if(!this.save.visited.includes(r.id)){this.save.visited.push(r.id);this.toast(`DISCOVERED / ${r.name}`);this.persist()}}
  for(const c of (this.nearCoins||this.coins))if(!this.pickupSet.has(c.id)&&(x-c.x)**2+(z-c.z)**2<20.25){this.pickupSet.add(c.id);this.save.picked.push(c.id);this.save.pickups++;this.save.coins+=25;this.save.earned+=25;this.toast('+25 COINS');this.persist()}
  if(this.race){const race=this.race
   if(race.countdown>0){race.countdown-=dt;$('ani-racetime').textContent=race.countdown>0?Math.ceil(race.countdown):'GO!'}
   else{
    race.elapsed+=dt;const point=race.points[race.index]
    if(point&&Math.hypot(x-point.x,z-point.z)<18){race.index++;this.toast(`GATE ${race.index} / ${race.points.length}`)}
    if(race.index===race.points.length&&this.onRaceFinish)this.onRaceFinish(race)
    else if(race.elapsed>race.spec.time&&this.onRaceTimeout)this.onRaceTimeout(race)
    else if(race.index===race.points.length){const reward=finishRace(this.save,race.spec.id,race.elapsed);this.toast(`FINISH / ${clock(race.elapsed)} / +${reward} COINS`);this.race=null;$('ani-racehud').hidden=true;this.persist()}
    else if(race.elapsed>race.spec.time){this.toast('TIME EXPIRED / Try another run');this.race=null;$('ani-racehud').hidden=true}
    else $('ani-racetime').textContent=clock(race.spec.time-race.elapsed)
   }
   if(this.race){const point=race.points[race.index],distance=point?Math.round(Math.hypot(x-point.x,z-point.z)):0;const bearing=point?Math.atan2(point.x-x,point.z-z)-s[40]:0;const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(bearing/(Math.PI/4))+80)%8];$('ani-racename').textContent=race.hudTitle||race.spec.name;$('ani-raceprogress').textContent=`GATE ${Math.min(race.index+1,race.points.length)} / ${race.points.length} · ${arrow} ${distance} m`}
  }
  this.saveClock+=dt;this.uiClock+=dt;if(this.saveClock>2){this.persist();this.saveClock=0}if(this.uiClock>.35){this.refresh();this.uiClock=0}
 }
 drawWorld(p,cam,time,garage){
  if(garage||!this.session)return
  const {e,s}=this.core,{matrix:m}=this.models,identity=mat4.create()
  const place=(object,x,y,z,rotation=0)=>{mat4.fromYRotation(m,rotation);m[12]=x;m[13]=y;m[14]=z;p.m('uModel',m);object.draw()}
  for(const o of this.outposts)if(Math.hypot(s[0]-o.x,s[2]-o.z)<650)place(this.models.outpost,o.x,e.ground(o.x,o.z),o.z)
  for(const c of this.coins)if(!this.pickupSet.has(c.id)&&Math.hypot(s[0]-c.x,s[2]-c.z)<150)place(this.models.coin,c.x,e.ground(c.x,c.z)+1.3+Math.sin(time*2.5+c.x)*.15,c.z,time)
  const race=this.race
  if(race){for(let i=race.index;i<Math.min(race.index+2,race.points.length);i++){const point=race.points[i],prev=i?race.points[i-1]:REGIONS[race.spec.region];if(Math.hypot(s[0]-point.x,s[2]-point.z)<800)place(this.models.gate,point.x,e.ground(point.x,point.z),point.z,Math.atan2(point.x-prev.x,point.z-prev.z))}}
  p.m('uModel',identity)
 }
}
