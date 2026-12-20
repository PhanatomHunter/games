// Reproducible deterministic real-terrain race comparison, not an FPS benchmark.
import {instantiate} from '../tests/core.mjs'
import {LEVELS,eventSpec} from '../source/web/championship.js'
import {REGIONS} from '../source/web/career-data.js'
import {RivalField} from '../source/web/rivals.js'
import {TerrainNavigator} from '../source/web/navigation.js'
import {readFileSync,writeFileSync} from 'node:fs'
const {e}=await instantiate(),nav=new TerrainNavigator((x,z)=>new Float32Array(e.memory.buffer,e.navTile(x,z),768).slice()),before=JSON.parse(readFileSync('ai-before-phase4.json')),out=[]
for(const l of LEVELS){const s=eventSpec(l),start=REGIONS[s.region],n=nav.prepare(s.points.map(([x,z])=>({x:start.x+x,z:start.z+z})),start),d=new RivalField({start,points:n.targets,navigation:n,ground:(x,z)=>e.ground(x,z),count:s.rivalCount,pace:s.pace})
 let invalid=0;for(let i=0;i<s.time*20&&d.cars.some(c=>c.finishTime===null);i++){d.update(.05);for(const c of d.cars)if(!n.grid.passable(c.x,c.z))invalid++}
 out.push({level:l.id,before:before.find(a=>a.level===l.id).cars,after:d.cars.map(c=>({time:c.finishTime,recoveries:c.recoveries})),blockedSamples:invalid})
}
const unfinished=out.flatMap(a=>a.after).filter(c=>c.time===null).length
const avg=key=>out.flatMap(a=>a[key]).reduce((s,c)=>s+c.time,0)/out.flatMap(a=>a[key]).length
const result={method:'All 12 real-terrain events, normal difficulty, fixed 20-Hz, same pace/terrain/count as 1.3. No player traffic. Baseline recorded before phase4 AI edits. Every tick checked for grid passability; not a continuous collision or phone benchmark.',unfinished,beforeAverageSeconds:avg('before'),afterAverageSeconds:avg('after'),changePercent:(avg('after')/avg('before')-1)*100,beforeRecoveries:out.flatMap(a=>a.before).reduce((s,c)=>s+c.recoveries,0),afterRecoveries:out.flatMap(a=>a.after).reduce((s,c)=>s+c.recoveries,0),events:out}
writeFileSync('ai-comparison.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2))
