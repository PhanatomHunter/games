import {bytes} from './assets.js'

// Stream the compressed sources through the same compressor as the engine.
// Two playback heads let the incoming phrase overlap the previous tail.
// These cue points were measured on the delivered masters, in seconds.
export const music=[
  {file:'lobby',name:'Canyon Light',start:1.045,end:112.8,overlap:1.38},
  {file:'drive',name:'Low Gear Ascent',start:0,end:164.65,overlap:1.05}
]
export class Score{
  constructor(){
    this.requested=0
    this.blocked=false
    this.tracks=music.map(spec=>{
      const track={...spec,layers:[],index:0,level:0}
      const path='assets/'+spec.file+'.mp3'
      const prepare=url=>{
        for(let k=0;k<2;k++){
          const audio=new Audio()
          audio.preload=k?'metadata':'auto'
          audio.setAttribute('playsinline','')
          audio.src=url
          track.layers.push({audio,initial:true,busy:false})
        }
        if(this.ctx)this.connect(track)
      }
      if(window.__packed?.[path]){
        bytes(path).then(raw=>prepare(URL.createObjectURL(new Blob([raw],{type:'audio/mpeg'}))))
      }else prepare(path)
      return track
    })
  }
  connect(track){
    const gain=track.gain=this.ctx.createGain()
    gain.gain.value=0;gain.connect(this.master)
    for(const layer of track.layers){
      layer.node=this.ctx.createMediaElementSource(layer.audio)
      const fader=layer.fader=this.ctx.createGain()
      fader.gain.value=0;layer.node.connect(fader);fader.connect(gain)
    }
  }
  init(ctx,master){
    this.ctx=ctx;this.master=master
    for(const track of this.tracks)if(track.layers.length)this.connect(track)
  }
  activate(){
    // Some devices require play() itself to run inside the input handler.
    const track=this.tracks[this.requested],layer=track.layers[track.index]
    if(layer&&track.gain)this.play(layer,track,true)
  }
  play(layer,track,gesture=false){
    if(layer.busy||!layer.audio.paused)return
    if(!gesture&&(this.blocked||this.ctx.state!=='running'||layer.retryAfter>this.ctx.currentTime))return
    layer.busy=true
    if(layer.initial){layer.audio.currentTime=track.start;layer.initial=false}
    layer.audio.play().then(()=>{this.blocked=false}).catch(err=>{
      if(err.name==='NotAllowedError')this.blocked=true
      layer.retryAfter=this.ctx.currentTime+1.5
    }).finally(()=>layer.busy=false)
  }
  update(index,volume,dt){
    this.requested=index
    const t=this.ctx.currentTime
    for(const [i,track] of this.tracks.entries()){
      if(!track.gain)continue
      const goal=i===index?volume:0
      const a=track.layers[track.index],b=track.layers[1-track.index]
      const value=goal+(track.level-goal)*Math.exp(-dt/(goal>.001?.33:.24))
      track.gain.gain.setTargetAtTime(value,t,.026)
      track.level=value
      if(!goal&&value<.001){
        if(!a.audio.paused)a.audio.pause()
        if(!b.audio.paused)b.audio.pause()
        continue
      }
      if(a.audio.ended||a.audio.currentTime>=track.end){
        a.fader.gain.setTargetAtTime(0,t,.01)
        a.audio.pause();a.initial=true
        track.index=1-track.index
        this.play(b,track)
        b.fader.gain.setTargetAtTime(1,t,.035)
        continue
      }
      this.play(a,track)
      const q=Math.max(0,(a.audio.currentTime-track.end+track.overlap)/track.overlap)
      if(q>0)this.play(b,track)
      a.fader.gain.setTargetAtTime(Math.cos(q*Math.PI*.5),t,.023)
      b.fader.gain.setTargetAtTime(Math.sin(q*Math.PI*.5),t,.023)
    }
  }
}
