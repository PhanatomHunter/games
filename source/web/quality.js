export const HIGH=1,ULTRA=2

// Older builds saved a device default on every visit, even if the player
// never touched the selector. Only a non-default tier shows a clear choice.
export function qualityPreference(saved,smallTouch){
  const tier=saved?.quality
  const valid=Number.isInteger(tier)&&tier>=0&&tier<=ULTRA
  const oldDefault=smallTouch?0:HIGH
  const manual=saved?.autoQuality===false||(saved?.autoQuality==null&&tier!==oldDefault)
  return valid&&manual?{quality:tier,autoQuality:false}:{quality:ULTRA,autoQuality:true}
}

// Ultra uses two 3072-pixel shadow maps. Avoid requesting that tier when
// the WebGL implementation cannot fit them, even before timing a frame.
export const autoStart=maxSide=>maxSide<3072?HIGH:ULTRA

export class QualityMonitor {
  constructor(){this.reset()}
  reset(){
    this.warmup=1.5
    this.windows=0
    this.elapsed=this.frames=this.slow=0
  }
  // Only count continuous, visible gameplay. A single slow frame, such as
  // loading a chunk, should not reduce detail for the rest of the session.
  sample(dt,active){
    if(!active){this.reset();return false}
    if(!(dt>0))return false
    dt=Math.min(dt,.1)
    if(this.warmup>0){this.warmup-=dt;return false}
    this.frames++
    this.elapsed+=dt
    if(dt>1/45)this.slow++
    if(this.elapsed<2)return false
    const low=this.frames/this.elapsed<42&&this.slow*3>this.frames
    this.windows=low?this.windows+1:0
    this.elapsed=this.frames=this.slow=0
    return this.windows===2
  }
}
