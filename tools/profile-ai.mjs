// Isolated CPU-side diagnostic: not a renderer, phone, FPS or total-memory benchmark.
import {performance} from 'node:perf_hooks'
import {writeFileSync} from 'node:fs'
import {instantiate} from '../tests/core.mjs'
import {LEVELS,eventSpec} from '../source/web/championship.js'
import {REGIONS} from '../source/web/career-data.js'
import {RivalField} from '../source/web/rivals.js'
import {TerrainNavigator} from '../source/web/navigation.js'
const {e}=await instantiate(),spec=eventSpec(LEVELS.at(-1)),start=REGIONS[spec.region],points=spec.points.map(([x,z])=>({x:start.x+x,z:start.z+z})),navigator=new TerrainNavigator((x,z)=>new Float32Array(e.memory.buffer,e.navTile(x,z),768).slice())
e.beginRun(0);let t=performance.now();const navigation=navigator.prepare(points,start);const planningMs=performance.now()-t
const field=new RivalField({start,points:navigation.targets,navigation,ground:(x,z)=>e.ground(x,z),count:3,pace:spec.pace}),samples=[]
for(let i=0;i<4000;i++){const t=performance.now();field.update(.05);samples.push(performance.now()-t)}
samples.sort((a,b)=>a-b)
const result={method:'Isolated Node CPU timing of 4000 20-Hz intelligent-rival updates, 3 active rivals on actual Outlands terrain with collider-sampled A* navigation, passing, prediction and recovery. Includes no rendering, UI, original player simulation, loading, GPU memory or phone hardware.',planningMs,navigation:navigation.stats,samples:samples.length,meanMs:samples.reduce((a,b)=>a+b,0)/samples.length,medianMs:samples[Math.floor(samples.length*.5)],p95Ms:samples[Math.floor(samples.length*.95)],maxMs:samples.at(-1),stats:field.stats,elapsedSimulatedSeconds:field.elapsed,allCarsStillRacing:field.cars.every(c=>c.finishTime===null)}
writeFileSync('ai-profile.json',JSON.stringify(result,null,2)+'\n');console.log(result)
