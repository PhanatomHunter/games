import {test} from 'node:test'
import assert from 'node:assert/strict'
import {autoStart,qualityPreference,QualityMonitor} from '../source/web/quality.js'

const automatic={quality:2,autoQuality:true}
const fixed=quality=>({quality,autoQuality:false})

test('first visits start on Ultra, including small touch screens',()=>{
  for(const touch of [false,true]){
    assert.deepEqual(qualityPreference(null,touch),automatic)
    assert.deepEqual(qualityPreference({quality:1,autoQuality:true},touch),automatic)
    assert.deepEqual(qualityPreference(fixed(99),touch),automatic)
  }
  assert.equal(autoStart(2048),1)
  assert.equal(autoStart(3072),2)
  assert.equal(autoStart(16384),2)
})

test('legacy device defaults migrate without replacing distinct manual choices',()=>{
  assert.deepEqual(qualityPreference({quality:1},false),automatic)
  assert.deepEqual(qualityPreference({quality:0},true),automatic)
  assert.deepEqual(qualityPreference({quality:0},false),fixed(0))
  assert.deepEqual(qualityPreference({quality:2},false),fixed(2))
  assert.deepEqual(qualityPreference({quality:1},true),fixed(1))
  for(const tier of [0,1,2])for(const touch of [false,true]){
    assert.deepEqual(qualityPreference(fixed(tier),touch),fixed(tier))
  }
})

function frames(monitor,fps,seconds){
  let drops=0
  for(let i=0;i<fps*seconds;i++)if(monitor.sample(1/fps,true))drops++
  return drops
}

test('stable 45–144 Hz and isolated loading stalls stay on Ultra',()=>{
  const monitor=new QualityMonitor()
  for(const fps of [45,60,90,120,144]){
    assert.equal(frames(monitor,fps,7),0)
    assert.equal(monitor.sample(1.3,true),false)
  }
})

test('sustained slow driving triggers a single change after warmup',()=>{
  for(const fps of [15,30,40]){
    const monitor=new QualityMonitor()
    assert.equal(frames(monitor,fps,5),0)
    assert.equal(frames(monitor,fps,2),1)
  }
})

test('non-driving frames and recovered performance break a slow streak',()=>{
  const monitor=new QualityMonitor()
  for(let i=0;i<3;i++){
    assert.equal(frames(monitor,30,5),0)
    assert.equal(monitor.sample(.1,false),false)
  }
  assert.equal(frames(monitor,30,4),0)
  assert.equal(frames(monitor,60,4),0)
  assert.equal(frames(monitor,30,2),0)
  monitor.reset()
  assert.equal(frames(monitor,30,5),0)
})
