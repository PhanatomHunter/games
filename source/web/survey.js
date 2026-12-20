import {paintRaceMap,raceTelemetry,mapPoint} from './race-map.js'
import {mat4} from 'gl-matrix'
import {program} from './gl.js'
import vertex from '../shaders/world.vert'
import fragment from '../shaders/survey.frag'
import {icon} from './graphics.js'
import {clamp} from './camera.js'
import {$,areas} from './interface.js'
import {Expedition,earned,format,total,label} from './expedition.js'
import {Radar} from './radar.js'
const north=[0,0,1],I=mat4.create()

export class Survey extends Expedition{
  constructor(renderer,mixer){
    super(renderer,mixer)
    this.program=program(renderer.gl,vertex,fragment,'survey')
    this.range=1
    this.radar=new Radar(this)
    this.flags=this.points.map(cp=>{
      const el=document.createElement('button')
      el.type='button'
      el.className='map-flag'
      el.onclick=()=>this.choose(cp)
      $('survey').appendChild(el)
      return el
    })
    this.pins=areas.map(([name],i)=>{
      const el=document.createElement('button')
      el.type='button';el.setAttribute('aria-label',name+' map marker')
      el.innerHTML=icon('mountain')+'<span>'+name+'</span><small></small>'
      el.className='landmark'
      el.onclick=()=>this.set(this.places[i*2],this.places[i*2+1],name,i)
      $('survey').appendChild(el)
      return el
    })
    this.raceCanvas=document.createElement('canvas');this.raceCanvas.id='raceMap';this.raceCanvas.hidden=true;this.raceCanvas.setAttribute('aria-hidden','true');$('survey').prepend(this.raceCanvas)
    this.raceCard=document.createElement('section');this.raceCard.id='raceMapCard';this.raceCard.hidden=true;this.raceCard.setAttribute('aria-label','Race navigation');$('survey').append(this.raceCard)
    this.clear()
  }
  drawRace(race,w,h,metres){
    const s=this.renderer.core.s,player={x:s[0],z:s[2],yaw:s[40],speed:s[13]},info=raceTelemetry(race,player),ctx=this.raceCanvas.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1)
    this.raceCanvas.width=Math.round(w*dpr);this.raceCanvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.save();ctx.beginPath();ctx.rect(10,10,w-20,h-20);ctx.clip();paintRaceMap(ctx,race,player,p=>mapPoint(player,p,metres,w,h));ctx.restore()
    for(const e of [...this.flags,...this.pins])e.hidden=true
    $('mapTarget').hidden=$('mapClear').hidden=true;$('mapHint').hidden=true;$('mapInfo').hidden=false
    $('mapScore').textContent=`LAP ${info.lap}/${info.laps}`;$('surveySite').textContent='GOLD: NEXT · ARROWS: RIVALS'
    $('mapInfo').textContent=`${info.arrow} ${info.direction} · ${Math.round(info.distance)} m TO GATE ${info.gate}`
    const left=Math.ceil(info.remaining),clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
    this.raceCard.innerHTML=`<small>RACE TELEMETRY · PAUSED WHILE MAP IS OPEN</small><b>${race.spec.name}</b><div><strong>LAP ${info.lap} / ${info.laps}</strong><strong>P${info.place} / ${info.field}</strong><strong>${clock}</strong></div><p>GATE ${info.gate} / ${info.gates} · ${info.overallGate} / ${info.totalGates} TOTAL</p><p>GOLD = NEXT · WHITE = LATER · F = FINISH</p>`
    $('survey').setAttribute('aria-label',`Race map. Lap ${info.lap} of ${info.laps}. Position ${info.place} of ${info.field}. Next gate ${info.gate}.`)
  }
  zoom(delta){
    this.range=clamp(this.range+delta,0,3)
    this.dirty=true
  }
  get metres(){
    const race=this.renderer.expansion?.race
    if(race){const s=this.renderer.core.s,padX=Math.max(70,innerWidth*.5-40),padY=Math.max(65,innerHeight*.5-120);let fit=0;for(const p of (race.mapRoutes?.slice(0,race.spec.gatesPerLap||race.points.length).flat()||race.points))fit=Math.max(fit,Math.abs(p.x-s[0])/padX,Math.abs(p.z-s[2])/padY);return [.4,Math.max(.55,fit*1.08),Math.max(1,fit*1.5),Math.max(2,fit*2.4)][this.range]}
    const far=[1020,1580,2050][this.renderer.quality]*Math.max(innerWidth,innerHeight)/Math.hypot(innerWidth,innerHeight)
    // At the default zoom keep the local stations clear of the edge UI.
    let fit=0
    for(const point of this.points)if(point.site===this.site){
      const {s}=this.renderer.core
      fit=Math.max(fit,Math.abs(point.x-s[0])/Math.max(98,innerWidth*.5-35),
        Math.abs(point.z-s[2])/Math.max(69,innerHeight*.5-(innerHeight<510?74:108)))
    }
    const middle=Math.min(far*.81,Math.max(794,far*.59))
    const radius=[144,Math.min(middle*.85,Math.max(375,fit*Math.max(innerWidth,innerHeight)*.5)),middle,far][this.range]
    return 2*radius/Math.max(innerWidth,innerHeight)
  }
  target(x,y){
    if(this.renderer.expansion?.race)return
    const {s}=this.renderer.core
    this.set(s[0]-(x-innerWidth/2)*this.metres,s[2]-(y-innerHeight/2)*this.metres)
  }
  surface(buffer,x,z,gap,mini=false){
    const {gl,core:{s},world}=this.renderer
    const view=mat4.lookAt([], [s[0],s[1]+1100,s[2]],s,north)
    const vp=mat4.multiply([],mat4.ortho([], -x,x,-z,z,.1,2100),view)
    // A vertical projection of the live mesh. A marker therefore uses the
    // same XZ coordinates as the contact solver, even after long drives.
    buffer.bind()
    gl.drawBuffers([gl.COLOR_ATTACHMENT0])
    gl.clearColor(.84,.763,.61,1)
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const p=this.program
    p.use();p.m('uVP',vp);p.m('uModel',I);p.f('uSpacing',gap)
    p.xy('uPixel',mini?0:1/buffer.width,mini?0:1/buffer.height)
    p.f('uMini',+mini)
    for(const mesh of world){
      const [a,,b,r]=mesh.bounds
      if(Math.abs(a-s[0])<=x+r&&Math.abs(b-s[2])<=z+r)mesh.draw()
    }
  }
  draw(){
    this.dirty=false
    const {gl,canvas,core:{s},gBuffer,programs}=this.renderer
    const w=innerWidth,h=innerHeight,metres=this.metres
    const gap=[2,5,10,10][this.range]
    this.surface(gBuffer,metres*w*.5,metres*h*.5,gap)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height)
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
    programs.finish.use();programs.finish.xy('uPixel',1/canvas.width,1/canvas.height)
    this.renderer.bind(0,gBuffer.list[0]);gl.drawArrays(gl.TRIANGLES,0,3)
    $('surveySite').textContent=areas[this.site][0]+'  ·  '+earned(this.mask,this.site)+' / 4'
    $('mapScore').textContent=total(this.mask)+' / 16'
    $('mapHeight').textContent=Math.round(534+s[38])+' m'
    $('mapVehicle').style.transform='translate(-50%,-50%) rotate('+s[39]+'deg)'
    $('mapSpacing').textContent=gap+' m'
    const scale=[500,250,100,50,25,10].find(d=>d/this.metres<Math.min(w*.19,181))||10
    $('mapScale').style.width=scale/this.metres+'px'
    $('mapScale').textContent=scale+' m'
    $('closer').disabled=this.range===0
    $('wider').disabled=this.range===3
    const race=this.renderer.expansion?.race
    this.raceCanvas.hidden=this.raceCard.hidden=!race
    $('survey').classList.toggle('race-map-active',!!race)
    if(!race)$('survey').setAttribute('aria-label','Expedition map')
    $('survey').querySelector('.map-title h2').textContent=race?'Race map':'Expedition map'
    $('survey').querySelector('.map-title small').textContent=race?'CIRCUIT / RACE GUIDANCE':'EXPEDITION / 4×4'
    if(race){this.drawRace(race,w,h,metres);return}
    const isSmall=w<720||h<520
    const marginX=isSmall?55:Math.max(89,.11*Math.min(w,h)),marginY=Math.min(.23*h,isSmall?85:Math.max(120,.14*h))
    const placed=[]
    const pin=(el,a,b,waypoint)=>{
      let dx=(s[0]-a)/this.metres,dy=(s[2]-b)/this.metres
      let ratio=Math.max(1,Math.abs(dx)/(w*.5-marginX),Math.abs(dy)/(h*.5-marginY))
      let l=w*.5+dx/ratio,t=h*.5+dy/ratio
      if(!waypoint){
        el.classList.toggle('beyond',ratio>1)
        const n=earned(this.mask,this.pins.indexOf(el))
        el.querySelector('small').textContent=n+'/4  ·  '+format(Math.hypot(dx,dy)*this.metres)
        for(const pair of placed)if(Math.abs(pair[0]-l)<(isSmall?91:147)&&Math.abs(pair[1]-t)<49){
          t=pair[1]+(pair[1]>h*.5?-55:55)
        }
        placed.push([l,t])
      }
      el.style.left=l+'px';el.style.top=t+'px'
      el.hidden=false
    }
    const d=this.destination||this.transfer
    for(let i=0;i<this.pins.length;i++){
      const el=this.pins[i],a=this.places[2*i],b=this.places[2*i+1]
      if((this.range<2&&d?.id!==i)||i===this.site||d?.site===i||Math.hypot(s[0]-a,s[2]-b)<Math.max(10,metres*68)){
        el.hidden=true;continue
      }
      el.setAttribute('aria-pressed',String(d?.id===i))
      pin(el,a,b,false)
    }
    // The full map keeps north up. Cluster distant regions into their base
    // label rather than hiding the contours under overlapping markers.
    for(let i=0;i<this.flags.length;i++){
      const cp=this.points[i],el=this.flags[i]
      const dx=(s[0]-cp.x)/metres,dy=(s[2]-cp.z)/metres
      const x=w/2+dx,y=h/2+dy
      const active=(d||this.focus)?.cp===i
      const other=cp.site!==this.site&&!active
      const blocked=other&&(metres>2.35||placed.some(p=>Math.abs(x-p[0])<marginX&&Math.abs(y-p[1])<52))
      el.hidden=blocked||x<22||x>w-22||y<(isSmall?61:89)||y>h-(isSmall?62:89)||Math.hypot(dx,dy)<21
      if(el.hidden)continue
      el.style.left=x+'px';el.style.top=y+'px'
      const done=!!(this.mask&(1<<i))
      el.setAttribute('aria-pressed',String(active))
      el.classList.toggle('done',done)
      el.classList.toggle('small',other||this.range===3||Math.hypot(dx,dy)<43)
      el.title=label(i)+'  '+cp.title+(done?'  ✓':'  ·  '+format(this.distance(cp)))
      el.setAttribute('aria-label',cp.title+(done?' completed':' select'))
      el.innerHTML=icon(done?'check':'flag')+'<small>'+label(i)+'</small>'
    }
    $('mapTarget').hidden=true
    $('mapClear').hidden=!this.destination
    $('mapInfo').hidden=!d
    $('mapHint').hidden=!!d
    if(d){
      if(d.id===-1||(d.cp!=null?this.flags[d.cp].hidden:this.pins[d.id]?.hidden))pin($('mapTarget'),d.x,d.z,true)
      const distance=Math.hypot(s[0]-d.x,s[2]-d.z)
      const area=d.site!=null&&d.site!==this.site?areas[d.site][0]+'  ›  ':''
      $('mapInfo').textContent=area+d.title+'  ·  '+format(distance)+(w>640?'  ·  Elevation '+Math.round(534+d.y)+' m':'')
    }
  }
}
