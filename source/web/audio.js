import {Score} from './score.js'
import {soundBank} from './cues.js'
// A four-stroke V8 fires four times per crank revolution. The two exhaust
// banks, induction, body resonance and wind are mixed independently, with
// continuous changes in filter cutoffs and gain. No recorded loops are needed.
export class Mixer {
  constructor(volume,enabled,music){
    this.volume=volume
    this.enabled=enabled
    this.music=music
    this.score=new Score()
    this.bump=0
    this.lastGear=1
    this.lastContacts=4
    this.nextStone=0
  }
  get locked(){
    return !!(this.enabled&&this.ctx&&(this.ctx.state!=='running'||this.score.blocked))
  }
  unlock(gesture=true){
    if(!this.enabled||!window.AudioContext)return
    if(!this.ctx)this.init()
    const ctx=this.ctx
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})
    if(gesture&&this.music>0)this.score.activate()
  }
  init(){
    const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
    const master=this.master=ctx.createGain()
    master.gain.value=this.volume*.77
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-13;limiter.ratio.value=4
    master.connect(limiter);limiter.connect(ctx.destination)
    this.bank=soundBank(ctx)
    this.bed=ctx.createGain()
    this.bed.connect(master)
    this.score.init(ctx,this.bed)
    const bus=ctx.createBiquadFilter()
    bus.type='lowpass';bus.frequency.value=2600;bus.Q.value=.38
    bus.connect(this.bed);this.bus=bus
    const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const pending=[]
    ctx.addEventListener('statechange',()=>{
      if(ctx.state==='running')for(const source of pending.splice(0))source.start()
    })
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
    this.noise=noise
    const voice=(type,freq,Q,wave)=>{
      const g=ctx.createGain(),filter=ctx.createBiquadFilter()
      filter.type=type;filter.frequency.value=freq;filter.Q.value=Q
      const osc=wave?ctx.createOscillator():ctx.createBufferSource()
      if(wave){
        const a=new Float32Array(wave.length+1);a.set(wave,1)
        osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(a.length),a));osc.frequency.value=24
      }else{osc.buffer=noise;osc.loop=true;osc.playbackRate.value=.72+.48*Math.random()}
      g.gain.value=.0001
      osc.connect(filter);filter.connect(g);g.connect(bus)
      if(ctx.state==='running')osc.start()
      else pending.push(osc)
      return {g:g.gain,f:filter.frequency,p:osc.frequency}
    }
    this.motor=voice('lowpass',360,.7,[.16,.36,.11,.8,.16,.28,.08,.44,.12,.114,.05,.149,.12,.044,.049,.13,.02,.03,.04,.066])
    this.exhaust=voice('lowpass',435,1,[.05,.61,.16,.72,.24,.05,.24,.32,.13,.05,.06,.15])
    this.whine=voice('lowpass',2050,.75,[.8,.32,.16,.063])
    this.bass=voice('lowpass',118,.65,[.78,.61,.17,.08])
    this.air=voice('lowpass',720,.43)
    this.intake=voice('bandpass',316,.95)
    this.gravel=voice('bandpass',1800,.55)
    this.tyres=voice('lowpass',355,1.45)
    this.landing=voice('lowpass',173,1.1)
    this.damper=voice('bandpass',900,1.11)
  }
  cue(name,rate=1){
    const ctx=this.ctx
    if(!ctx||!this.enabled)return
    const src=ctx.createBufferSource()
    src.buffer=this.bank[name]
    src.playbackRate.value=rate
    src.connect(this.master)
    const t=ctx.currentTime+.006
    if(src.buffer.duration>1){
      const p=this.bed.gain
      p.cancelScheduledValues(t)
      p.setValueAtTime(p.value,t)
      p.linearRampToValueAtTime(.72,t+.055)
      p.setTargetAtTime(1,t+.41,.295)
    }
    src.start(t)
  }
  click(action){
    if(action==='next'||action==='previous')this.cue('step',action==='next'?1.06:.95)
    else if(action==='skin'||action==='site')this.cue('paint')
    else if(action==='start')this.cue('start')
    else this.cue('button',action==='back'?.83:1)
  }
  gravelHit(impact,side){
    const ctx=this.ctx,t=ctx.currentTime
    const src=ctx.createBufferSource()
    src.buffer=this.noise
    const filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    filter.type='bandpass';filter.Q.value=2.3
    filter.frequency.value=790+Math.random()*2470
    const pan=ctx.createStereoPanner()
    pan.pan.value=side*.68
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.linearRampToValueAtTime(.058+impact*.147,t+.002)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.055+.043*impact)
    src.connect(filter).connect(gain).connect(pan).connect(this.bus)
    src.start(t,Math.random()*2,.11)
  }
  tick(pitch=480,duration=.055,gain=.047){
    if(!this.enabled||!this.ctx)return
    const ctx=this.ctx,t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain()
    o.type='triangle';o.frequency.setValueAtTime(pitch,t);o.frequency.exponentialRampToValueAtTime(pitch*.57,t+duration)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    o.connect(g);g.connect(this.master);o.start(t);o.stop(t+duration+.01)
  }
  update(s,driving,cabin,active,dt,inGame,gust){
    if(!this.ctx||this.ctx.state!=='running')return
    const t=this.ctx.currentTime
    const set=(p,v,k=.064)=>p.setTargetAtTime(v,t,k)
    set(this.master.gain,this.enabled&&active?this.volume*.77:0,.041)
    const rpm=Math.max(800,s[15]),speed=Math.abs(s[13]),load=s[17],road=s[26],ground=s[21]/4
    const intensity=driving?1:0
    const volume=!inGame?.68:driving?.39-.085*load:.225
    this.score.update(inGame?1:0,this.enabled&&active?this.music*volume:0,dt)
    const flutter=1+.0081*Math.sin(t*26.7)+.0038*Math.cos(t*53.3)
    const rev=rpm/60*flutter
    const turn=(v,f,g,cutoff)=>{
      set(v.p,f,.027);set(v.g,intensity*g);set(v.f,cutoff,.048)
    }
    set(this.bus.frequency,cabin&&driving?1760:5480)
    turn(this.motor,rev,.195+load*.194,285+rpm*.26+load*387)
    turn(this.exhaust,rev*1.009,.108+load*.173,285+load*600+rpm*.12)
    turn(this.bass,rev*2,.132+load*.088,90+rpm*.022)
    turn(this.whine,124+speed*28+rev*4,.003+load*.013,1340)
    const noise=(v,g,h)=>{set(v.g,g);set(v.f,h)}
    noise(this.intake,(load*.197+.039)*intensity,140+rev*5.9)
    noise(this.air,.026+.096*gust+.011*Math.sin(t*.88)+speed*.0044*intensity,330+620*gust+speed*48)
    noise(this.gravel,Math.min(speed*.0067,.098)*ground*intensity,road===1?1870:2790)
    noise(this.tyres,(speed*.0057+s[24]*.22)*ground*intensity,road===2?355:486)
    if(driving&&this.enabled&&active){
      if(ground>0&&speed>1.78&&t>this.nextStone){
        const r=Math.min(1,.011*speed+.74*s[25]+.46*s[24])
        const side=s[47]+s[75]>s[61]+s[89]?-1:1
        this.gravelHit(r*(road===2?.47:1),side)
        this.nextStone=t+(.075+Math.random()*.19)*(1.26-r*.71)*(road===2?2.65:1)
      }
      if(s[23]>this.bump+1.2||(!this.lastContacts&&s[21]))this.tick(68+Math.random()*21,.176,Math.min(.33,.04+s[23]*.041))
      if(s[19]!==this.lastGear)this.tick(146,.085,.064)
    }
    this.bump=s[23];this.lastGear=s[19];this.lastContacts=s[21]
    noise(this.landing,Math.min(.81,s[23]*.138)*intensity,165)
    noise(this.damper,Math.min(.133,s[25]*.214)*intensity,780+speed*21)
  }
  silence(){if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.028)}
}
