import {test} from 'node:test'
import assert from 'node:assert/strict'
import {instantiate} from './core.mjs'

const {e,state:s}=await instantiate()
const eachTire=[43,57,71,85]
function run(seconds,gas=1,brake=0,turn=0,hand=0,fps=60){
  for(let i=0;i<Math.round(seconds*fps);i++)e.advance(1/fps,gas,brake,turn,hand)
}
function close(x,y,tolerance){assert.ok(Math.abs(x-y)<=tolerance,x+' vs '+y)}
function checkState(){
  assert.ok(s.every(Number.isFinite))
  close(Math.hypot(...s.subarray(3,7)),1,.0001)
  assert.ok(s[21]>=0&&s[21]<=4)
  for(const i of eachTire){
    assert.ok(s[i]>=-.32501&&s[i]<=.27801)
    assert.ok(s[i+4]>=0&&s[i+4]<=48000)
  }
}

test('stationary lobby, four valid launch points and parked stance',()=>{
  const locations=new Float32Array(e.memory.buffer,e.sites(),8)
  for(let i=0;i<4;i++){
    e.showroom(i)
    checkState()
    assert.equal(s[28],-1)
    assert.equal(e.changeRange(),-1)
    e.beginRun(i)
    assert.equal(s[21],4)
    assert.equal(s[28],i)
    close(s[0],locations[2*i],.25)
    close(s[2],locations[i*2+1],.25)
    const first=s.slice()
    run(2,0)
    assert.deepEqual(s,first)
    if(i===0)close(eachTire.reduce((n,b)=>n+s[b+4],0),(2050+4*68)*9.81,120)
  }
})
test('throttle loads the rear suspension and turns all four tyres',()=>{
  e.beginRun(0);run(1)
  assert.ok(s[42]>.017&&s[13]>1.9&&s[13]<4)
  assert.ok(s[71]-s[43]>.06&&s[85]-s[57]>.06)
  assert.ok(s[75]+s[89]>1.4*(s[47]+s[61]))
  for(const i of eachTire)assert.ok(s[i+3]>1&&s[i+4]>1000)
  run(1.8)
  const forward=s[13]
  assert.ok(forward>7.1&&forward<13)
  assert.equal(e.changeRange(),-1)
  assert.equal(s[20],0)
  run(.62,0,1)
  assert.ok(s[13]<forward-2)
  run(2.25,0,1)
  assert.equal(s[19],-1)
  assert.ok(s[13]<-1)
  run(2.6)
  assert.ok(s[19]>0&&s[13]>2)
  run(3,0,0,0,1);assert.ok(Math.abs(s[13])<.5)
})
test('front steering uses a larger inner angle and signed yaw',()=>{
  for(const side of [-1,1]){
    e.beginRun(0)
    const initial=s[40]
    run(1.4)
    run(.5,1,0,side*.8)
    assert.ok((s[40]-initial)*side>.05)
    assert.ok(s[45]>s[59]&&s[59]*side>0)
    assert.ok(Math.abs(s[side===1?45:59])>Math.abs(s[side===1?59:45]))
    assert.equal(s[73],0);assert.equal(s[87],0)
  }
})
test('fixed 180 Hz physics gives identical state under different display refresh rates',()=>{
  const drive=fps=>{
    e.beginRun(2)
    for(const turn of [0,.24,-.21,0])run(1,1,0,turn,0,fps)
    checkState()
    assert.equal(s[29],4)
    return s.slice()
  }
  const ref=drive(60)
  for(const f of [24,30,50,90,120,144,165,240])assert.deepEqual(drive(f),ref)
})
test('a single stone moves the wheel without kicking the whole chassis up',()=>{
  // Approach the fixed slab at (-0.88, 4.45) with the left wheels.
  e.beginRun(0);e.spawnAt(.18,12,Math.PI)
  let articulation=0,peakUp=0
  for(let i=0;i<4*180&&s[2]>2;i++){
    const vy=s[8]
    e.advance(1/180,1,0,0,0)
    if(s[2]>7)continue
    articulation=Math.max(articulation,s[43]-s[57])
    peakUp=Math.max(peakUp,(s[8]-vy)*180)
  }
  assert.ok(s[2]<=2&&s[13]>7)
  assert.ok(articulation>.10)
  assert.ok(peakUp<5.5,'upward acceleration '+peakUp+' m/s²')
})
test('4L traverses the ridge at crawl speed with independent wheel articulation',()=>{
  e.beginRun(3);assert.equal(e.changeRange(),1)
  let articulation=0,roll=0
  for(let i=0;i<18*60;i++){
    run(1/60)
    const lift=eachTire.map(k=>s[k])
    articulation=Math.max(articulation,Math.max(...lift)-Math.min(...lift))
    roll=Math.max(roll,Math.abs(s[41]))
    assert.equal(e.recoveryReason(),0)
    checkState()
  }
  assert.ok(articulation>.22&&roll>.34)
  assert.ok(s[32]>60&&s[32]<85&&s[34]<.11&&s[35]===0)
  assert.ok(s[19]===1&&s[33]<6)
  e.rescue()
  assert.equal(s[20],1);assert.equal(s[31],1)
  assert.equal(e.changeRange(),0)
})
test('reckless 4H can overturn the actual chassis and recovery returns to safe ground',()=>{
  e.beginRun(3)
  run(18)
  checkState()
  assert.ok(s[34]>.4&&s[35]>.6)
  assert.equal(e.recoveryReason(),1)
  const length=s[32],top=s[33],old=s.slice(0,3)
  e.rescue()
  checkState()
  assert.equal(s[21],4)
  assert.equal(s[35],0);assert.equal(s[13],0)
  assert.equal(e.recoveryReason(),0)
  assert.equal(s[31],1);assert.equal(s[27],0)
  assert.equal(s[32],length);assert.equal(s[33],top)
  assert.ok(Math.abs(s[41])<.5&&Math.abs(s[42])<.55)
  assert.ok(Math.hypot(old[0]-s[0],old[2]-s[2])>8)
  e.changeRange();run(2);assert.ok(s[32]>length+1)
})
test('low-range hill hold prevents downhill creep after coming to a stop',()=>{
  for(let i=0;i<4;i++){
    e.beginRun(i);e.changeRange();run(3.5);run(3,0)
    const [x,,z]=s
    run(6,0)
    checkState()
    assert.ok(Math.hypot(x-s[0],z-s[2])<.035)
    assert.ok(Math.abs(s[13])<.02)
    assert.equal(e.recoveryReason(),0)
  }
})
test('a truck pinned to sandstone gets a recovery prompt that clears after reversing or recovering',()=>{
  for(const side of [-1,1]){
    e.beginRun(0)
    e.spawnAt(134,264,Math.atan2(.901,.434)+side*Math.PI/2)
    e.changeRange()
    run(6.5)
    assert.equal(e.recoveryReason(),2)
    run(.5,0)
    assert.equal(e.recoveryReason(),2)
    const [x,,z]=s
    if(side===1){
      run(2,0,1)
      assert.ok(s[13]<-1)
    }else {
      e.rescue()
      assert.equal(s[20],1)
      assert.ok(s[21]===4&&s[31]===1)
    }
    assert.equal(e.recoveryReason(),0)
    assert.ok(Math.hypot(s[0]-x,s[2]-z)>1)
  }
})
test('reverse into a tree also offers recovery, but the parking brake does not',()=>{
  e.beginRun(0)
  run(4,1,0,0,1)
  assert.equal(e.recoveryReason(),0)
  e.beginRun(0)
  e.spawnAt(12,134,Math.PI)
  e.changeRange()
  run(4.9,0,1)
  assert.equal(e.recoveryReason(),2)
  e.beginRun(2)
  assert.equal(e.recoveryReason(),0)
})
test('first checkpoint can be found normally from each start',()=>{
  e.setVisitMask(0)
  for(let i=0;i<4;i++){
    e.beginRun(i)
    if(i===3)e.changeRange()
    run(i===3?11:7.5)
    assert.ok(e.visitMask()&(1<<(4*i)))
  }
  assert.equal(e.visitMask(),0x1111)
})
test('all 16 checkpoints are approachable, can be found out of order, and persist across regions',()=>{
  const points=new Float32Array(e.memory.buffer,e.checkpointData(),64)
  e.setVisitMask(0)
  let found=0
  for(const i of [14,2,8,5,0,12,6,11,15,4,10,1,3,13,9,7]){
    const [x,y,z,r]=points.subarray(4*i)
    close(y,e.ground(x,z),.001)
    let reached=false
    for(let k=0;k<12&&!reached;k++){
      e.beginRun(i>>2)
      const a=k*Math.PI/6
      e.spawnAt(x-(r+5)*Math.sin(a),z-(r+5)*Math.cos(a),a)
      if(Math.hypot(s[0]-x,s[2]-z)<r+2||s[21]<3)continue
      e.changeRange()
      assert.equal(e.visitMask(),found)
      run(4)
      reached=!!(e.visitMask()&(1<<i))
      checkState()
    }
    assert.ok(reached,'Unreachable station '+(i+1))
    found|=1<<i
    assert.equal(e.visitMask(),found)
    e.rescue()
    assert.equal(e.visitMask(),found)
  }
  assert.equal(found,65535)
  e.showroom(0);assert.equal(e.visitMask(),65535)
  e.setVisitMask(0);assert.equal(e.visitMask(),0)
})
test('the Smart Mesh arch has a drive-through opening and solid piers',()=>{
  const yaw=Math.atan2(.901,.434),x=134,z=264
  e.beginRun(0);e.setVisitMask(0)
  e.spawnAt(x-.901*23,z-.434*23,yaw);e.changeRange()
  for(let k=0;k<14*60;k++){
    run(1/60)
    close(e.cameraFloor(s[0],s[2]),e.ground(s[0],s[2]),1)
  }
  assert.ok(s[0]>x+17&&s[35]===0)
  assert.equal(e.visitMask(),2)
  for(const side of [-1,1]){
    e.beginRun(0)
    e.spawnAt(x,z,yaw+Math.PI*.5*side);e.changeRange()
    run(8)
    const dist=Math.hypot(s[0]-x,s[2]-z)
    assert.ok(dist<12&&dist>4&&Math.abs(s[13])<.74)
  }
})
