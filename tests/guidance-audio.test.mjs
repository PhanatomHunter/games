import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nearest,nextRegion} from '../source/web/route.js'
import {cues,samples,sampleRate} from '../source/web/cues.js'
import {instantiate} from './core.mjs'
const {e}=await instantiate()
const coords=new Float32Array(e.memory.buffer,e.checkpointData(),64)
const points=Array.from({length:16},(_,i)=>({
  x:coords[4*i],z:coords[4*i+2],site:i>>2,cp:i
}))

test('all four region completions guide to the next unfinished region in lobby order',()=>{
  let cases=0
  for(let site=0;site<4;site++){
    const {x,z}=points[site*4+3]
    for(let mask=0;mask<=65535;mask++){
      if((mask>>>(4*site)&15)!==15)continue
      assert.equal(nearest(points,mask,site,x,z),null)
      const cp=nextRegion(points,mask,site,x,z)
      if(mask===65535){assert.equal(cp,null);continue}
      assert.ok(cp&&!(mask&(1<<cp.cp)))
      const expected=[1,2,3].map(d=>(site+d)%4).find(i=>(mask>>>(4*i)&15)!==15)
      assert.equal(cp.site,expected)
      for(const p of points)if(p.site===expected&&!(mask&(1<<p.cp))){
        assert.ok(Math.hypot(cp.x-x,cp.z-z)<=Math.hypot(p.x-x,p.z-z))
      }
      ++cases
    }
  }
  assert.equal(cases,4*4095)
})
test('the destination does not flicker between nearly equidistant flags',()=>{
  const [p,q]=points
  const x=(p.x+q.x)/2,z=(p.z+q.z)/2
  assert.equal(nearest(points,12,0,x+1,z),q)
  assert.equal(nearest(points,12,0,x+1,z,p),p)
  assert.equal(nearest(points,13,0,x+1,z,p),q)
})
test('UI samples have a soft attack and tail and leave headroom',()=>{
  for(const cue of cues){
    const [l,r]=samples(cue)
    assert.equal(l.length,r.length)
    for(const channel of [l,r]){
      let peak=0
      for(const s of channel)peak=Math.max(peak,Math.abs(s))
      assert.ok(peak>.22&&peak<.69)
      assert.equal(Math.abs(channel[0]),0)
      assert.equal(Math.abs(channel.at(-1)),0)
      assert.ok(channel.slice(-20).every(v=>Math.abs(v)<.0001))
    }
  }
})
test('discovery and completion cues each sustain a connected stereo phrase',()=>{
  let tail=0
  for(const name of ['checkpoint','region','expedition']){
    const [data]=samples(name)
    assert.ok(data.length>tail)
    tail=data.length
    const hop=sampleRate*.01
    for(let i=0;i<sampleRate*.91;i+=hop){
      const energy=data.subarray(i,i+hop).reduce((a,v)=>a+v*v,0)
      assert.ok(Math.sqrt(energy/hop)>.0011)
    }
  }
})
