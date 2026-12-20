import {raceTelemetry,raceRoute} from './race-map.js'
import {DETAILED_MODELS} from './detailed-models.js'
import {TerrainNavigator} from './navigation.js'
import {Expansion} from './career.js'
import {VEHICLES,REGIONS,RACES,SAVE_KEY,finishRace} from './career-data.js'
import {CHAPTERS,LEVELS,UPGRADE_TYPES,progression,rankProgress,totalStars,unlocked,nextLevel,upgradePrice,buyUpgrade,settleLevel,eventSpec} from './championship.js'
import {RivalField} from './rivals.js'
import {RivalRenderer} from './rival-renderer.js'
import {mat4} from 'gl-matrix'
import plusCSS from './championship.css'
const $=id=>document.getElementById(id)
const put=(id,text)=>{const el=$(id);if(el&&el.textContent!==String(text))el.textContent=text}
const money=n=>Math.floor(n).toLocaleString('en-US')
const clock=n=>n===null||n===undefined?'—':`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}.${Math.floor(n%1*10)}`
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n)
export class ChampionshipExpansion extends Expansion{
 constructor(options){
  let previous={};try{previous=JSON.parse(localStorage.getItem(SAVE_KEY))||{}}catch{}
  super(options)
  Object.assign(this.save,progression(previous));this.plusReady=true;this.navigator=new TerrainNavigator((x,z)=>new Float32Array(this.core.e.memory.buffer,this.core.e.navTile(x,z),768).slice());this.rivalGraphics=new RivalRenderer(this.renderer);this.identity=mat4.create();this.cachedRegion=-1;this.performance={aiMs:0,updates:0}
  const css=document.createElement('style');css.textContent=plusCSS;document.head.append(css)
  // Cache immutable decoration heights once, not at render frequency.
  for(const c of [...this.coins,...this.outposts])c.y=this.core.e.ground(c.x,c.z)
  this.nearCoins=[];this.nearOutposts=[];this.nearClock=1
  document.querySelector('.ani-edition').textContent='RACE NAVIGATION + COMPETITIVE AI / 06'
  document.querySelector('.ani-tagline').innerHTML='Outdrive your rivals. Build your machine.<br>From desert rookie to <strong>frontier champion.</strong>'
  const play=document.querySelector('.ani-play');play.dataset.ani='continue';play.innerHTML='<span>CONTINUE CAREER</span><small>▶</small>'
  document.querySelector('.ani-subplay').innerHTML='<button data-ani="explore">FREE ROAM ↗</button><button data-ani="panel:championship">RACE LEVELS</button>'
  document.querySelector('.ani-nav').innerHTML='<button data-ani="panel:garage">GARAGE</button><button data-ani="panel:workshop">WORKSHOP</button><button data-ani="panel:world">WORLD</button><button data-ani="panel:missions">MISSIONS</button><button data-ani="settings">SETTINGS</button>'
  document.querySelector('.ani-tabs').insertAdjacentHTML('afterbegin','<button data-ani="panel:championship">LEVELS</button><button data-ani="panel:workshop">UPGRADES</button>')
  document.querySelector('.ani-home').insertAdjacentHTML('beforeend','<div class="ani-drivercard"><span class="ani-rank" id="ani-rank">1</span><div><small>DRIVER RANK / LOCAL CAREER</small><b id="ani-xp"></b><div class="ani-xpbar"><i id="ani-xpfill"></i></div></div><strong id="ani-stars"></strong></div><section class="ani-dashboard" id="ani-dashboard" aria-label="Career home hub"></section>')
  document.querySelector('.ani-footer').textContent='NO ENERGY TIMERS · NO PAY-TO-WIN · YOUR PACE'
  document.querySelector('#ani-root').insertAdjacentHTML('beforeend','<div id="ani-standings" class="ani-standings" hidden></div>')
  const alert=document.createElement('div');alert.id='raceAlert';alert.hidden=true;alert.setAttribute('role','status');$('ani-root').append(alert)
  this.applyUpgrades();this.persist();this.refresh()
 }
 applyUpgrades(){const u=this.save.upgrades?.[this.save.selected]||{};this.core.e.setTuning?.(u.engine||0,u.tires||0,u.suspension||0)}
 equip(id){super.equip(id);this.applyUpgrades()}
 refresh(){super.refresh();if(!this.plusReady)return
  const r=rankProgress(this.save.xp);put('ani-rank',r.rank);put('ani-xp',`${Math.floor(r.current)} / ${r.required} XP`);$('ani-xpfill').style.width=r.percent+'%';put('ani-stars',`${totalStars(this.save)} / 36 ★`)
  const next=nextLevel(this.save),vehicle=VEHICLES.find(v=>v.id===this.save.selected),u=this.save.upgrades[vehicle.id],key=[next.id,totalStars(this.save),vehicle.id,u.engine,u.tires,u.suspension,this.save.coins].join('/')
  if(key!==this.hubKey){this.hubKey=key;$('ani-dashboard').innerHTML=`<button class="ani-hubcard featured" data-ani="continue"><small>UP NEXT / ${CHAPTERS[next.chapter]}</small><b>${String(next.number).padStart(2,'0')} / ${next.name}</b><span>${next.rivals} AI RIVALS · ${next.laps} LAP${next.laps>1?'S':''} <em>RACE →</em></span></button><button class="ani-hubcard" data-ani="panel:garage"><small>MY GARAGE / ${this.save.owned.length} OF 4 OWNED</small><b>${vehicle.name}</b><span>CHOOSE YOUR MACHINE <em>→</em></span></button><button class="ani-hubcard" data-ani="panel:workshop"><small>WORKSHOP / ${u.engine+u.tires+u.suspension} OF 9 STAGES</small><b>TUNE. RACE. REPEAT.</b><span>ENGINE · GRIP · DAMPING <em>→</em></span></button>`}
 }
 async command(cmd){if(this.starting)return;const [kind,id,extra]=cmd.split(':')
  if(kind==='aidifficulty'){if(['easy','normal','pro'].includes(id)){this.save.aiDifficulty=id;this.persist();this.open(this.tab==='races'?'races':'championship');this.toast('AI pace updated for your next event.')}return}
  if(kind==='continue'){const level=nextLevel(this.save);return this.startLevel(level.id)}
  if(kind==='level')return this.startLevel(id)
  if(kind==='versus'){const race=RACES.find(r=>r.id===id);if(race)return this.start(race.region,{...race,name:race.name+' / VERSUS',rivalCount:3,pace:7.5,laps:1,gatesPerLap:race.points.length})}
  if(kind==='upgrade'){
   if(buyUpgrade(this.save,id,extra)){this.applyUpgrades();this.persist();this.open('workshop');this.toast('UPGRADE FITTED / Ready for the next race')}
   else this.toast('Upgrade unavailable: check ownership, stage or coins.')
   return
  }
  if(kind==='retry'){const event=this.lastEvent;if(event?.level)return this.startLevel(event.level);if(event)return this.start(event.region,event)}
  if(kind==='nextevent'){const id=this.result?.next;if(id&&unlocked(this.save,id))return this.startLevel(id);return this.open('championship')}
  if(kind==='panel'&&id==='garage'){await super.command(cmd);this.addGarageUpgradeLinks();return}
  if(kind==='return'||kind==='abort'){$('ani-standings').hidden=true;document.body.classList.remove('ani-versus');clearTimeout(this.toastTimer);$('ani-toast').classList.remove('show')}
  return super.command(cmd)
 }
 async startLevel(id){const level=LEVELS.find(l=>l.id===id);if(!level||!unlocked(this.save,id))return this.toast('Finish the previous level in the top three to unlock this event.');const event=eventSpec(level);return this.start(event.region,event)}
 async start(index,event=null){
  if(this.starting)return
  this.applyUpgrades();await super.start(index,event);if(!this.plusReady)return
  this.nearClock=1;this.lastEvent=event
  if(this.race){this.race.start=REGIONS[index];for(const p of this.race.points)p.y=this.core.e.ground(p.x,p.z)
   if(event.rivalCount){const start=REGIONS[index],navigation=this.navigator.prepare(this.race.points,start,event.level||event.id+'-versus');this.race.points=navigation.targets.map(p=>({...p,y:this.core.e.ground(p.x,p.z)}));this.race.navigation=navigation;this.race.director=new RivalField({points:this.race.points,start,ground:(x,z)=>this.core.e.ground(x,z),count:event.rivalCount,pace:event.pace||7.5,navigation,difficulty:this.save.aiDifficulty});this.rivalGraphics.ensure(this.race.director.cars)}
  }
  if(this.race){delete this.race.mapRoutes;raceRoute(this.race)}
  this.standingsKey=null;this.updateStandings()
  document.body.classList.toggle('ani-versus',!!this.race?.director);$('ani-standings').hidden=!this.race?.director;this.persist();this.refresh()
 }
 open(tab){super.open(tab);if(!this.plusReady)return
  if(tab==='championship')put('ani-paneltitle','THE ROAD TO CHAMPION')
  if(tab==='workshop')put('ani-paneltitle','BUILD YOUR ADVANTAGE')
  if(tab==='modelinfo')put('ani-paneltitle','THE FULL-DETAIL GARAGE')
  if(tab==='results')put('ani-paneltitle',this.result?.failed?'NEXT TIME IS YOURS':'FINISH LINE')
  if(tab==='garage')this.addGarageUpgradeLinks()
 }
 vehicleArt(v){return super.vehicleArt(v.model==='buggy'?{...v,model:'supercar'}:v)}
 garageHTML(){return super.garageHTML().replace('Original expedition truck + three original 3D vehicles.','Full-detail expedition truck, expedition-derived Scout, and two detailed licensed sports/concept models.').replace('All cars share the expedition physics rig and cockpit.','All cars share the expedition physics rig and driving cockpit. Full authored geometry is used for the selected vehicle; distant rivals use separate LODs.')}
 addGarageUpgradeLinks(){if(!this.plusReady)return;const content=$('ani-content');for(const [i,b] of [...content.querySelectorAll('.ani-bars')].entries()){const v=VEHICLES[i],n=v.model==='original'?645214:DETAILED_MODELS[v.model].lods.full.triangles;b.innerHTML=`FULL MODEL <b>${n.toLocaleString('en-US')} TRIANGLES</b>`}if(content.querySelector('.ani-garage-links'))return;content.insertAdjacentHTML('afterbegin',`<div class="ani-garage-links"><span>RANK ${rankProgress(this.save.xp).rank} · ${totalStars(this.save)} STARS · ${this.save.owned.length}/4 VEHICLES</span><button data-ani="panel:workshop">UPGRADE EQUIPPED CAR →</button><button data-ani="panel:modelinfo">MODEL DETAILS / CREDITS</button></div>`)}
 difficultyHTML(){return `<div class="ani-ai-settings"><div><small>RIVAL PACE</small><b>YOUR RACE. YOUR CHALLENGE.</b><span>Applies to the next start. Cruise is relaxed; Club is faster; Pro is the toughest. Collider-aware in every mode.</span></div><nav>${[['easy','CRUISE'],['normal','CLUB'],['pro','PRO']].map(([id,label])=>`<button data-ani="aidifficulty:${id}" aria-pressed="${this.save.aiDifficulty===id}">${label}</button>`).join('')}</nav></div>`}
 championshipHTML(){return `${this.difficultyHTML()}<p class="ani-intro">12 race levels across 3 chapters. Finish in the top three to unlock the next event. 1st = ★★★ · 2nd = ★★ · 3rd = ★. Replay for a better finish and a personal best. No vehicle purchase is required to enter an unlocked level. Rival pace is fixed per event, with no catch-up rubber-banding.</p><div class="ani-career-summary"><strong>${totalStars(this.save)}<small>/ 36 STARS</small></strong><span>DRIVER RANK ${rankProgress(this.save.xp).rank}<br>${Math.floor(this.save.xp)} TOTAL XP</span></div>${CHAPTERS.map((chapter,ch)=>`<h3 class="ani-chapter">0${ch+1} / ${chapter}</h3><div class="ani-levelgrid">${LEVELS.filter(l=>l.chapter===ch).map(l=>{const ready=unlocked(this.save,l.id),record=this.save.levels[l.id];return `<article class="ani-level ${ready?'':'locked'} ${record?.stars?'complete':''}"><span class="ani-levelnum">${String(l.number).padStart(2,'0')}</span><span class="ani-levelstars">${stars(record?.stars||0)}</span><h3>${l.name}</h3><p>${l.rivals} AI RIVALS · ${l.laps} LAP${l.laps>1?'S':''}${l.reverse?' · REVERSE':''}</p><small>◈ ${l.reward} + STAR BONUS · ${l.xp} XP</small><small>BEST ${clock(record?.best)}</small><button data-ani="level:${l.id}" ${ready?'':'disabled'}>${ready?(record?.stars?'RACE AGAIN →':'START LEVEL →'):'LOCKED / FINISH LEVEL '+(l.number-1)}</button></article>`}).join('')}</div>`).join('')}`}
 workshopHTML(){const v=VEHICLES.find(v=>v.id===this.save.selected),u=this.save.upgrades[v.id];return `<div class="ani-workshopcar"><div>${this.vehicleArt(v)}</div><section><small>EQUIPPED VEHICLE</small><h3>${v.name}</h3><p>These upgrades change the original physics engine—not just the stat bars. Stage zero preserves the base handling. Every purchase is a permanent local-career unlock for this vehicle.</p><button class="ani-pill" data-ani="panel:garage">CHANGE CAR →</button></section></div><div class="ani-upgradegrid">${UPGRADE_TYPES.map(t=>{const value=u[t.id],price=upgradePrice(this.save,v.id,t.id);return `<article class="ani-card"><span class="ani-type">PERMANENT / STAGE ${value} OF 3</span><h3>${t.name}</h3><div class="ani-upgradestages">${[1,2,3].map(n=>`<i class="${n<=value?'fitted':''}"></i>`).join('')}</div><p>${t.description}</p><strong class="ani-upgradeeffect">+${Math.round(value*({engine:8,tires:6,suspension:7}[t.id]))}% FITTED</strong><button data-ani="upgrade:${v.id}:${t.id}" ${!Number.isFinite(price)||this.save.coins<price?'disabled':''}>${Number.isFinite(price)?`FIT STAGE ${value+1} / ◈ ${money(price)}`:'FULLY UPGRADED ✓'}</button></article>`}).join('')}</div><p class="ani-intro" style="margin-top:20px">No consumables, energy timers, repair fees or real-money purchases. You can race and explore as often as you like.</p>`}
 modelinfoHTML(){return `<p class="ani-intro">The selected car and nearby rivals use full-detail geometry. Separate reduced meshes are used only for new rivals beyond 55 m and 140 m. The original player truck and world graphics are not reduced. Polygon counts describe geometry, not a guarantee of identical art quality.</p><div class="ani-grid">${VEHICLES.map(v=>{const m=v.model==='original'?null:DETAILED_MODELS[v.model];return `<article class="ani-card"><span class="ani-type">FULL DETAIL / ${v.model==='original'||v.model==='scout'?'EXPEDITION FAMILY':'LICENSED AUTHORED MODEL'}</span><h3>${v.name}</h3><strong class="ani-upgradeeffect">${(m?.lods.full.triangles||645214).toLocaleString('en-US')} TRIANGLES</strong><p>${v.desc}</p></article>`}).join('')}</div><p class="ani-intro" style="margin-top:22px">Ferrari 458 Italia model by vicent091036, distributed through the three.js examples, CC BY 4.0. Car Concept by Eric Chadwick, © Darmstadt Graphics Group GmbH, based on a CC0 model by Unity Fan, CC BY 4.0. Adaptations include materials, scale, wheel rigging, baked AO, omitted logo/plate surfaces and distant LODs. No affiliation or endorsement is implied. Full source/license references are bundled in art/vehicles/ATTRIBUTION.md and the in-game credits. Scout is a detailed expedition-derived variant, not a separate third-party SUV.</p>`}
 racesHTML(){return `${this.race?'<p style="margin-bottom:20px"><button class="ani-pill" data-ani="abort">END CURRENT EVENT</button></p>':''}<div class="ani-racefeature"><div><small>THE MAIN EVENT</small><h3>RACE THE RIVALS</h3><p>12 championship levels, live AI opponents and up to 36 stars.</p></div><button data-ani="panel:championship">OPEN CHAMPIONSHIP →</button></div><p class="ani-intro">Quick races are unlocked from the start. Choose AI Versus for live rivals or Solo Trial to chase your best time. AI uses collider-sampled A* routes, safe passing, yielding and recovery. Rivals remain non-contact arcade cars rather than full extra player-physics simulations.</p><div class="ani-grid">${RACES.map(r=>`<article class="ani-card"><span class="ani-type">${REGIONS[r.region].name} / ${r.points.length} GATES</span><h3>${r.name}</h3><p>${Math.floor(r.time/60)}:${String(r.time%60).padStart(2,'0')} LIMIT · BEST ${clock(this.save.best[r.id])}</p><footer><span>◈ ${r.reward}</span><span>NO ENTRY FEE</span></footer><button data-ani="versus:${r.id}">AI VERSUS / 3 RIVALS →</button><button class="secondary" data-ani="race:${r.id}">SOLO TIME TRIAL</button></article>`).join('')}</div>`}
 resultsHTML(){const r=this.result;if(!r)return '<p class="ani-intro">Complete an event to see results.</p>';const level=r.level&&LEVELS.find(l=>l.id===r.level);return `<div class="ani-resultshero"><small>${r.failed?'TIME EXPIRED':r.director?'AI VERSUS / RACE COMPLETE':'SOLO TIME TRIAL'}</small><strong>${r.failed?'DNF':r.director?'P'+r.place:'FINISH'}</strong><h3>${r.name}</h3>${level?`<div class="ani-resultstars">${stars(r.stars||0)}</div>`:''}<p>${clock(r.seconds)} <span>+◈ ${r.coins} / +${r.xp} XP</span></p></div>${r.board?.length?`<div class="ani-resultboard">${r.board.map((x,i)=>`<div class="${x.you?'you':''}"><b>${i+1}</b><span>${x.name}</span><strong>${clock(x.time)}</strong></div>`).join('')}</div>`:''}<div class="ani-resultactions">${r.next&&unlocked(this.save,r.next)?'<button data-ani="nextevent">NEXT LEVEL →</button>':''}<button data-ani="retry">RACE AGAIN</button><button data-ani="panel:workshop">UPGRADES</button><button data-ani="return">HOME</button></div><p class="ani-intro" style="margin-top:18px;text-align:center">${r.failed?'No entry fee lost. Try a different line, a different car or an upgrade.':level?'Your best stars and time are saved. Replay whenever you want.':'Rewards and your best time have been saved on this browser.'}</p>`}
 onRaceFinish(race){
  const director=race.director,place=director?director.finishPlace(race.elapsed):1,level=race.spec.level
  let result
  if(level)result=settleLevel(this.save,level,place,Math.max(.01,race.elapsed))
  else{const coins=finishRace(this.save,race.spec.id,race.elapsed),xp=director?70:35;this.save.xp+=xp;result={coins,xp,stars:0,place,seconds:race.elapsed}}
  this.finishPanel(race,{...result,failed:false,level,director:!!director})
 }
 onRaceTimeout(race){this.finishPanel(race,{coins:0,xp:0,stars:0,place:4,seconds:race.elapsed,failed:true,level:race.spec.level,director:!!race.director})}
 finishPanel(race,result){
  clearTimeout(this.toastTimer);$('ani-toast').classList.remove('show')
  const board=race.director?[...race.director.cars.map(c=>({name:c.name,time:c.finishTime,you:false})),{name:'YOU',time:result.failed?null:race.elapsed,you:true}].sort((a,b)=>(a.time??Infinity)-(b.time??Infinity)):[]
  this.result={...result,name:race.spec.name,board};this.lastEvent=race.spec;this.race=null;$('ani-racehud').hidden=true;$('ani-standings').hidden=true;document.body.classList.remove('ani-versus');this.persist();this.refresh();this.open('results')
 }
 update(dt,active){
  if(!this.plusReady)return super.update(dt,active)
  const race=this.race,enabled=active&&this.session&&!this.blocking
  if(enabled&&race?.director&&race.countdown<=0){const t=performance.now();race.director.update(dt,{x:this.core.s[0],z:this.core.s[2],speed:this.core.s[13],yaw:this.core.s[40]});this.performance.aiMs=performance.now()-t;this.performance.updates++}
  super.update(dt,active)
  $('raceAlert').hidden=true
  if(enabled&&this.race){const r=this.race,s=this.core.s,info=raceTelemetry(r,{x:s[0],z:s[2],yaw:s[40],speed:s[13]})
   r.wrongWayFor=info.wrongWay?(r.wrongWayFor||0)+dt:0
   if(r.wrongWayFor>1.2){$('raceAlert').hidden=false;put('raceAlert','↶ WRONG WAY · FOLLOW THE GOLD ROUTE')}
   const label=document.querySelector('.nav-count>span');if(label)label.textContent='LAP';put('regionScore',`${info.lap} / ${info.laps}`)
   const line=$('bearingLine');line.hidden=false;line.firstElementChild.hidden=false;line.firstElementChild.style.transform=`rotate(${info.relative}rad)`;const guidance=`GATE ${info.gate}/${info.gates} · ${Math.round(info.distance)} m`;if(line.lastElementChild.textContent!==guidance)line.lastElementChild.textContent=guidance
   const progress=document.querySelectorAll('.nav-progress i');progress.forEach((el,i)=>el.classList.toggle('on',i<(info.gate-1)/info.gates*progress.length));$('nav').classList.remove('finished')
   put('ani-raceprogress',`GATE ${info.gate} / ${info.gates} · ${info.arrow} ${info.direction} · ${Math.round(info.distance)} m`)
  }
  if(enabled){this.nearClock+=dt;if(this.nearClock>.2){this.nearClock=0;const x=this.core.s[0],z=this.core.s[2];this.nearCoins=this.coins.filter(c=>!this.pickupSet.has(c.id)&&(c.x-x)**2+(c.z-z)**2<160**2);this.nearOutposts=this.outposts.filter(c=>(c.x-x)**2+(c.z-z)**2<650**2);this.updateStandings()}}
 }
 updateStandings(){const r=this.race;if(!r?.director)return;const d=r.director,s=this.core.s,progress=d.playerProgress(r.index,s[0],s[2]),place=d.placing(r.index,s[0],s[2]),rows=[...d.cars.map(c=>({name:c.name,progress:c.progress,time:c.finishTime,status:c.mode})),{name:'YOU',progress,time:null,status:'PLAYER'}].sort((a,b)=>Math.abs(b.progress-a.progress)<.5?(a.name==='YOU'?-1:b.name==='YOU'?1:0):b.progress-a.progress),key=rows.map(x=>x.name+'/'+(x.time!==null?'F':x.status)).join('/')
  if(this.standingsKey!==key){this.standingsKey=key;$('ani-standings').innerHTML=rows.map((c,i)=>`<div class="${c.name==='YOU'?'you':''}"><b>${i+1}</b><span>${c.name}</span><small>${c.time!==null?'FINISHED':c.status==='PLAYER'?'':c.status}</small></div>`).join('')}
  const lap=Math.min(r.spec.laps||1,Math.floor(r.index/(r.spec.gatesPerLap||r.points.length))+1);r.hudTitle=`${r.spec.name} / P${place} OF ${d.cars.length+1} / LAP ${lap}`;put('ani-racename',r.hudTitle)
 }
 drawWorld(p,cam,time,garage){
  if(garage||!this.session||!this.plusReady)return
  const s=this.core.s,m=this.models.matrix,place=(object,x,y,z,rotation=0)=>{mat4.fromYRotation(m,rotation);m[12]=x;m[13]=y;m[14]=z;p.m('uModel',m);object.draw()}
  for(const o of this.nearOutposts)place(this.models.outpost,o.x,o.y,o.z)
  for(const c of this.nearCoins)if(!this.pickupSet.has(c.id))place(this.models.coin,c.x,c.y+1.3+Math.sin(time*2.5+c.x)*.15,c.z,time)
  const race=this.race;if(race)for(let i=race.index;i<Math.min(race.index+2,race.points.length);i++){const point=race.points[i],prev=i?race.points[i-1]:REGIONS[race.spec.region];if((s[0]-point.x)**2+(s[2]-point.z)**2<800**2)place(this.models.gate,point.x,point.y,point.z,Math.atan2(point.x-prev.x,point.z-prev.z))}
  p.m('uModel',this.identity)
 }
 drawRivals(p){if(this.race?.director)this.rivalGraphics.draw(p,this.race.director.cars)}
 drawRivalShadows(p){if(this.race?.director)this.rivalGraphics.draw(p,this.race.director.cars,true)}
}
