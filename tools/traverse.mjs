// Diagnostic only. Find a reasonable line on a fresh copy of the world and
// drive it with ordinary steering and pedal inputs against the shipping WASM.
// No waypoints from this program are used by the game.
import {readFileSync,writeFileSync} from 'node:fs'
import {instantiate} from '../tests/core.mjs'
import {compile} from './compiler.mjs'
import {prepareArch} from './arch.mjs'
import assert from 'node:assert/strict'

if(!process.argv.includes('--reuse')){
  await prepareArch()
  compile('tools/surface-test.cpp','.work/field.wasm')
}
const {instance:{exports:field}}=await WebAssembly.instantiate(readFileSync('.work/field.wasm'),{math:Math})
field.__wasm_call_ctors?.()
const {e,state:s}=await instantiate()
const stations=new Float32Array(e.memory.buffer,e.checkpointData(),64)
const point=id=>[stations[4*id],stations[4*id+2]]
const heap=[]
function enqueue(id,f,g){
  let i=heap.length
  while(i){
    let parent=(i-1)>>1
    if(heap[parent].f<=f)break
    heap[i]=heap[parent];i=parent
  }
  heap[i]={id,f,g}
}
function pop(){
  const item=heap[0],last=heap.pop()
  if(heap.length){
    let i=0
    while(2*i+1<heap.length){
      let child=2*i+1
      if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++
      if(heap[child].f>last.f)break
      heap[i]=heap[child];i=child
    }
    heap[i]=last
  }
  return item
}
function plan(from,to,margin=7){
  const [ax,az]=point(from),[bx,bz]=point(to)
  const x0=Math.floor(Math.min(ax,bx)/48)-margin,z0=Math.floor(Math.min(az,bz)/48)-margin
  const w=(1+margin+Math.floor(Math.max(ax,bx)/48)-x0)*16
  const h=(1+margin+Math.floor(Math.max(az,bz)/48)-z0)*16
  const n=w*h,cost=new Float32Array(n),alt=new Float32Array(n)
  const index=(x,z)=>Math.floor((x-x0*48)/3)+w*Math.floor((z-z0*48)/3)
  const coords=k=>[3*(k%w)+x0*48+1.5,3*Math.floor(k/w)+z0*48+1.5]
  const done=new Uint8Array(n),came=new Int32Array(n).fill(-1),range=new Float64Array(n).fill(Infinity)
  const tiles=new Set()
  function sample(k){
    const x=(k%w)>>4,z=Math.floor(k/w)>>4,addr=x+z*(w>>4)
    if(tiles.has(addr))return
    tiles.add(addr)
    const data=new Float32Array(field.memory.buffer,field.terrain(x0+x,z0+z),768)
    for(let i=0;i<256;i++){
      const j=(z*16+(i>>4))*w+x*16+(i&15)
      const slope=data[i*3+1],gap=data[i*3+2]
      alt[j]=data[i*3]
      cost[j]=gap<3.3||slope>.66?Infinity:1+2*slope*slope+42*Math.max(slope-.27,0)**2+.033*Math.max(11-gap,0)**2
    }
  }
  const start=index(ax,az),end=index(bx,bz)
  heap.length=0;enqueue(start,0,0);range[start]=0
  while(heap.length){
    const {id:k,g}=pop()
    if(done[k])continue
    done[k]=1
    sample(k)
    const [cx,cz]=coords(k)
    if(Math.hypot(bx-cx,bz-cz)<6){
      const path=[]
      for(let i=k;i!==-1;i=came[i])path.push(coords(i))
      return path.reverse()
    }
    if(k%w===0||k%w===w-1||k<w||k>=n-w)continue
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      let j=k+dz*w+dx
      if(done[j])continue
      sample(j)
      let step=dx&&dz?Math.SQRT2:1
      let gradient=Math.abs(alt[k]-alt[j])/(3*step)
      if(gradient>.66||alt[j]-alt[k]>.50*3*step)continue
      let score=g+step*(cost[j]+gradient*gradient*2)
      if(score>=range[j])continue
      range[j]=score;came[j]=k
      enqueue(j,score+Math.hypot(j%w-end%w,Math.floor(j/w)-Math.floor(end/w)),score)
    }
  }
  throw Error('No safe crossing to '+to)
}
function travel(from,to,path,trace){
  const aim=([x,z])=>Math.atan2(x-s[0],z-s[2])
  const distance=([x,z])=>Math.hypot(x-s[0],z-s[2])
  const [ax,az]=point(from),[x,z]=path[3],end=point(to)
  e.beginRun(from>>2);e.setVisitMask(15<<(from&~3))
  e.spawnAt(ax,az,Math.atan2(x-ax,z-az));e.changeRange()
  let k=0,progress=0,idle=0,roll=0
  for(let frame=0;frame<path.length*78;frame++){
    if(e.visitMask()&(1<<to))return {pass:true,km:(s[32]/1000).toFixed(3),seconds:Math.round(s[29]),roll:Math.round(roll*57.2958)}
    while(k<path.length-1&&distance(path[k])<6.9)k++
    let err=aim(path[k])-s[40]
    err=Math.atan2(Math.sin(err),Math.cos(err))
    let turn=Math.max(-1,Math.min(1,1.49*err))
    let pedal=Math.abs(err)>.65?.62:1
    e.advance(1/30,pedal,0,turn,0)
    if(trace)trace.push([s[29],s[32],s[0],s[2],534+s[38],s[41]*180/Math.PI,turn,pedal].join(','))
    roll=Math.max(roll,Math.abs(s[41]))
    if(progress!==k){progress=k;idle=0}else idle++
    if(e.recoveryReason()||idle>240)break
  }
  return {pass:false,index:k,total:path.length,x:s[0],z:s[2],remaining:distance(end),roll:s[41],stuck:e.recoveryReason(),v:s[13]}
}
const journeys=[[3,5],[7,11],[11,13],[15,3]]
let success=0
for(const [from,to] of journeys){
  const path=plan(from,to)
  const trace=process.argv.includes('--trace')?['seconds,distance_m,x_m,z_m,altitude_m,roll_deg,steer,throttle']:null
  const r=travel(from,to,path,trace)
  if(trace)writeFileSync(`.work/drive-${from+1}-${to+1}.csv`,trace.join('\n')+'\n')
  console.log('Station '+(from+1)+' -> '+(to+1),r)
  success+=Number(r.pass)
}
assert.equal(success,journeys.length)
