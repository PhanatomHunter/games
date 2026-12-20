// One buffer per cue. All attacks, natural decays and early reflections are
// mixed on the same sample clock, even when a terrain tile arrives mid-note.
export const sampleRate=32000
export const cues=['checkpoint','region','expedition','button','paint','step','start']
export function samples(name){
  const award=cues.indexOf(name)<3,final=name==='expedition'
  const length=award?(final?2.64:name==='region'?2.27:1.91):name==='start'?.43:.21
  const n=Math.ceil(length*sampleRate)
  const left=new Float32Array(n),right=new Float32Array(n)
  const tau=Math.PI*2
  let seed=4375631
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed/2147483648}
  function voice(delay,hz,vol,attack,decay,pan=0,sweep=0,dry=0){
    const begin=Math.round(delay*sampleRate)
    const end=Math.min(n,begin+Math.ceil((attack+decay*8)*sampleRate))
    const drop=Math.exp(-1/(decay*sampleRate)),slew=Math.exp(-1/(.007*sampleRate))
    const pitch=tau*hz/sampleRate,fade=1/(sampleRate*attack)
    let gain=vol,detune=tau*sweep/sampleRate,phase=0,low=0,last=0
    for(let i=begin;i<end;i++){
      const a=Math.min(1,(i-begin)*fade)
      phase+=pitch+detune;detune*=slew
      let sample=Math.sin(phase)
      if(dry){
        const noise=random()
        low+=.31*(noise-low)
        sample+=dry*(low-last*.67)
        last=low
      }
      sample*=a*a*(3-2*a)*gain
      left[i]+=sample*(1-pan)
      right[i]+=sample*(1+pan)
      if(a>=1)gain*=drop
    }
  }
  if(award){
    // Soft mallets on open fifths, sympathetic low strings and a quieter,
    // slightly off-integer octave. Keep the top end clear of tyre hiss.
    const pluck=(t,f,v,p)=>{
      voice(t,f,v,.009,.256,p)
      voice(t+.004,f*.9981,.34*v,.022,.298,-p)
      voice(t,f*2.007,.38*v,.004,.089,p)
      voice(t,f*3.01,.134*v,.003,.049,-p)
      voice(t+.012,f*.5,.47*v,.042,.326,-p)
    }
    voice(0,130.813,.093,.037,.34)
    voice(.027,195.998,.046,.064,.34,.11)
    pluck(0,392,.163,-.11)
    pluck(.153,523.25,.206,.095)
    if(name!=='checkpoint'){
      pluck(.32,783.99,.122,-.063)
      pluck(.494,523.25,.13,.06)
      if(final){
        pluck(.69,1046.5,.084,.16)
        pluck(.7,261.63,.142,-.03)
      }
    }
    // A small stereo room tail blends the notes into a single gesture.
    for(const [ms,amount] of [[39,.106],[71,.105],[127,.122],[197,.081]]){
      const off=Math.round(ms*.001*sampleRate)
      for(let i=off+65;i<n;i++){
        left[i]+=amount*right[i-off-65]
        right[i]+=amount*left[i-off]
      }
    }
  }else{
    // A short spring, housing and contact rattle for the garage controls.
    const start=name==='start',step=name==='step',paint=name==='paint'
    const f=start?126:paint?257:step?353:319
    const latch=(t,power,tone)=>{
      voice(t,tone,.24*power,.0016,.019,0,tone*1.15)
      voice(t,tone*3.23,.098*power,.0009,.011,.035,134,2.82)
      voice(t,tone*5.78,.098*power,.0008,.007,-.052,216,1.85)
    }
    latch(0,start?1.2:.96,f)
    latch(start?.074:paint?.043:.027,paint?.67:step?.33:.44,f*1.22)
    if(start){
      voice(.065,92,.178,.013,.07,0,67)
      voice(.064,329.63,.098,.006,.058,-.064)
      voice(.102,493.88,.079,.009,.055,.053)
    }else if(paint)voice(.04,659.25,.074,.006,.032,.058)
  }
  const tail=award?2400:480
  for(let i=0;i<tail;i++){
    const k=.5-.5*Math.cos(Math.PI*i/tail)
    left[n-1-i]*=k;right[n-1-i]*=k
  }
  return [left,right]
}
export function soundBank(ctx){
  const bank={}
  for(const name of cues){
    const [l,r]=samples(name)
    const b=ctx.createBuffer(2,l.length,sampleRate)
    b.getChannelData(0).set(l);b.getChannelData(1).set(r)
    bank[name]=b
  }
  return bank
}
