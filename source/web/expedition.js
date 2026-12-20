import {icon} from './graphics.js'
import {nearest,nextRegion} from './route.js'
import {$,areas,notice} from './interface.js'

const titles=[
  'Twin Rocks','Western Arch','Dry Wash','South Hill',
  'Wind Crest','Golden Peak','Ripple Dunes','Sand Basin',
  'Canyon Floor','Redwall Pass','Shaded Ford','Sandstone Lookout',
  'Knife Crest','North Saddle','Sky Peak','Foothills'
]
export const format=n=>n>=1000?(n/1000).toFixed(2)+' km':Math.round(n)+' m'
const progressKey='dust-ridge-stations-v1'
const popcount=n=>{
  let count=0
  for(;n;n&=n-1)++count
  return count
}
export const earned=(mask,region)=>popcount((mask>>>(region*4))&15)
export const total=mask=>popcount(mask&65535)
export function stored(){
  try{return Number(localStorage.getItem(progressKey))&65535}catch{return 0}
}
export function saveProgress(mask){
  try{localStorage.setItem(progressKey,String(mask));return true}catch{return false}
}
export const label=n=>String(n+1).padStart(2,'0')
export function points(renderer){
  const coords=renderer.stations
  return titles.map((title,i)=>{
    const [x,y,z,radius]=coords.subarray(i*4,i*4+4)
    return {x,y,z,radius,title,cp:i,site:i>>2}
  })
}
const put=(el,t)=>{if(el.textContent!==t)el.textContent=t}
export class Expedition{
  constructor(renderer,mixer){
    this.renderer=renderer
    this.mixer=mixer
    this.places=new Float32Array(renderer.core.e.memory.buffer,renderer.core.e.sites(),8)
    this.points=points(renderer)
    this.mask=stored()
    renderer.core.e.setVisitMask(this.mask)
    this.segments=Array.from(document.querySelectorAll('.nav-progress i'))
    this.site=0
    this.focus=null
    this.transfer=null
  }
  reset(){
    this.site=Math.max(0,this.renderer.core.s[28])
    this.clear()
    this.radar?.reset()
    this.focus=null
    this.transfer=null
    clearTimeout(this.celebration)
    $('discovery').hidden=$('goal').hidden=true
    this.refreshHUD()
  }
  clear(){
    this.destination=null
    this.dirty=true
  }
  erase(){
    this.renderer.core.e.setVisitMask(0)
    this.mask=0
    saveProgress(0)
    this.reset()
  }
  distance(p){
    const {s}=this.renderer.core
    return Math.hypot(s[0]-p.x,s[2]-p.z)
  }
  choose(point){
    this.transfer=null
    this.destination=point
    this.dirty=true
  }
  set(x,z,title='Waypoint',id=-1){
    const {e}=this.renderer.core
    const dest={x,z,y:e.ground(x,z),title,id}
    if(this.distance(dest)<10){this.clear();return}
    this.choose(dest)
  }
  refreshHUD(){
    const n=earned(this.mask,this.site)
    $('regionScore').textContent=n+' / 4'
    $('region').textContent=areas[this.site][0]
    $('nav').classList.toggle('finished',n===4)
    for(let i=0;i<4;i++)this.segments[i].classList.toggle('on',!!((this.mask>>>(this.site*4+i))&1))
  }
  reward(i,persisted){
    const site=i>>2,n=earned(this.mask,site),all=total(this.mask)
    const badge=$('discovery')
    clearTimeout(this.celebration)
    $('notice').classList.remove('active')
    badge.hidden=false
    badge.classList.toggle('complete',n===4)
    badge.querySelector('small').textContent=all===16?'DUST RIDGE  /  100%':n===4?'REGION COMPLETE':'CHECKPOINT  '+label(i)
    badge.querySelector('strong').textContent=all===16?'Desert expedition complete':n===4?areas[site][0]+' exploration complete':titles[i]+' discovered'
    badge.querySelector('span').textContent=(persisted?'':'This session / ')+areas[site][0]+'  '+n+' / 4 / TOTAL '+all+' / 16'
    const line=$('nextArea'),next=this.transfer
    line.hidden=!next
    if(next)line.textContent='Next > '+areas[next.site][0]+'  ·  '+next.title+'  '+format(this.distance(next))
    this.celebration=setTimeout(()=>{badge.hidden=true},all===16?5200:n===4?3590:2750)
    this.mixer.cue(all===16?'expedition':n===4?'region':'checkpoint')
  }
  guidance(){
    const {s,e}=this.renderer.core
    const current=e.visitMask(),found=current&~this.mask
    let redraw=current!==this.mask
    this.mask=current
    // Hysteresis prevents flicker when crossing between two base camps.
    const dist=i=>Math.hypot(this.places[2*i]-s[0],this.places[2*i+1]-s[2])
    for(let k=0;k<4;k++)if(dist(k)+22<dist(this.site)){this.site=k;redraw=true}
    if(found){
      const i=31-Math.clz32(found)
      const site=i>>2
      this.transfer=null
      if(earned(current,site)===4){
        this.clear()
        this.transfer=nextRegion(this.points,current,site,s[0],s[2])
      }else if(this.destination?.cp===i)this.clear()
      this.reward(i,saveProgress(current))
    }
    if(redraw)this.refreshHUD()
    const goal=this.destination
    if(goal&&this.distance(goal)<(goal.radius||10)&&(!Number.isInteger(goal.cp)||this.mask&(1<<goal.cp))){
      if(!found)notice(goal.title+' reached')
      this.clear()
    }
    if(!this.destination&&!this.transfer&&current!==65535&&earned(current,this.site)===4){
      // This also covers returning to an already completed start after a reload.
      this.transfer=nextRegion(this.points,current,this.site,s[0],s[2])
    }
    const race=this.renderer.expansion?.race,gate=race?.points[race.index]
    this.focus=gate?{...gate,race:true,title:'RACE GATE '+(race.index%(race.spec.gatesPerLap||race.points.length)+1),radius:18}:this.destination||this.transfer||nearest(this.points,current,this.site,s[0],s[2],this.focus)
    const line=$('bearingLine')
    const focus=this.focus
    line.hidden=false
    line.firstElementChild.hidden=!focus
    if(focus){
      const dx=s[0]-focus.x,dz=focus.z-s[2]
      line.firstElementChild.style.transform='rotate('+(Math.atan2(dx,dz)+s[40])+'rad)'
      const title=focus.site!=null&&focus.site!==this.site?areas[focus.site][0]+' · '+label(focus.cp):focus.title
      put(line.lastElementChild,title+'   '+format(Math.hypot(dx,dz)))
    }else put(line.lastElementChild,current===65535?'All regions explored':'Region explored')
  }
  drawGoal(guide){
    const el=$('goal'),cp=this.focus
    if(!cp||!guide||!$('discovery').hidden){el.hidden=true;return}
    const vp=this.renderer.vp
    const {x,y,z}=cp
    const distance=this.distance(cp)
    // Project every destination through the same camera, including the
    // next region. Leave off-screen guidance to the compass and minimap.
    const height=y+(cp.cp!=null?6.8:2.3)+Math.min(8,distance*.029)
    const w=vp[3]*x+vp[7]*height+vp[11]*z+vp[15]
    if(distance<10.2||w<1){el.hidden=true;return}
    const u=.5+.5*(vp[0]*x+vp[4]*height+vp[8]*z+vp[12])/w
    let v=.5-.5*(vp[1]*x+vp[5]*height+vp[9]*z+vp[13])/w
    if(u<.048||u>.952||v<-.32||v>.73||v<.25&&(u<.31||u>.84)){
      el.hidden=true;return
    }
    el.hidden=false
    const cabin=$('driving').classList.contains('cabin')&&innerWidth/innerHeight>=1.25
    const min=Math.max(innerWidth<680?.245:cabin?.172:.123,(cabin?118:78)/innerHeight)
    v=Math.min(.46,Math.max(min,v))
    el.style.transform='translate(-50%,-100%) translate('+Math.round(innerWidth*u)+'px,'+Math.round(innerHeight*v)+'px)'
    put(el.lastElementChild,format(distance))
    const type=cp.cp==null&&!cp.race?'pin':'flag'
    if(el.dataset.type!==type){el.firstElementChild.innerHTML=icon(type);el.dataset.type=type}
  }
}
