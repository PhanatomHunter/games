import {RACES,VEHICLES} from './career-data.js'
export const CHAPTERS=['DUST ROOKIES','CANYON LEAGUE','FRONTIER MASTERS']
const schedule=[0,1,0,2,1,2,3,0,3,4,2,4]
const names=['FIRST DUST','DUNE SCHOOL','MESA REMATCH','CANYON CALLING','SANDSTORM RUN','ROCK & ROLL','BEYOND THE RIDGE','VALLEY DOUBLE','FRONTIER FACE-OFF','OUTLANDS CHASE','CANYON CUP','FRONTIER GRAND PRIX']
export const LEVELS=schedule.map((race,i)=>({id:'level-'+(i+1),number:i+1,chapter:Math.floor(i/4),name:names[i],race:RACES[race].id,laps:i>=7?2:1,reverse:i===2||i===5||i===10,rivals:i<2?2:3,pace:7.4+i*.4,reward:180+i*45,xp:90+i*15}))
export const UPGRADE_TYPES=[
 {id:'engine',name:'ENGINE',description:'More engine torque. +8% per stage.',cost:180,max:3},
 {id:'tires',name:'TRAIL TIRES',description:'More tire grip on the original terrain. +6% per stage.',cost:160,max:3},
 {id:'suspension',name:'SUSPENSION',description:'More controlled damping over rough ground. +7% per stage.',cost:200,max:3}
]
export function progression(raw={}){
 const levels={},upgrades={}
 if(raw.levels&&typeof raw.levels==='object')for(const l of LEVELS){const x=raw.levels[l.id];if(!x||typeof x!=='object')continue;levels[l.id]={stars:Math.max(0,Math.min(3,Math.floor(Number(x.stars)||0))),best:Number.isFinite(x.best)&&x.best>0?x.best:null,place:Math.max(1,Math.min(4,Math.floor(Number(x.place)||4)))}}
 for(const v of VEHICLES){const input=raw.upgrades?.[v.id]||{};upgrades[v.id]={};for(const u of UPGRADE_TYPES)upgrades[v.id][u.id]=Math.max(0,Math.min(u.max,Math.floor(Number(input[u.id])||0)))}
 return {aiDifficulty:['easy','normal','pro'].includes(raw.aiDifficulty)?raw.aiDifficulty:'normal',xp:Math.max(0,Math.min(1e8,Number(raw.xp)||0)),levels,upgrades}
}
export const rank=xp=>Math.floor(Math.sqrt(Math.max(0,xp)/100))+1
export const rankProgress=xp=>{const r=rank(xp),low=(r-1)**2*100,high=r*r*100;return {rank:r,current:xp-low,required:high-low,percent:(xp-low)/(high-low)*100}}
export const totalStars=save=>Object.values(save.levels||{}).reduce((a,x)=>a+x.stars,0)
export function unlocked(save,id){const i=LEVELS.findIndex(l=>l.id===id);return i>=0&&(i===0||(save.levels?.[LEVELS[i-1].id]?.stars||0)>=1)}
export function nextLevel(save){return LEVELS.find(l=>unlocked(save,l.id)&&!(save.levels?.[l.id]?.stars>0))||LEVELS[LEVELS.length-1]}
export function upgradePrice(save,vehicle,type){const u=UPGRADE_TYPES.find(x=>x.id===type);if(!u)return Infinity;const stage=save.upgrades?.[vehicle]?.[type]||0;return stage>=u.max?Infinity:u.cost*2**stage}
export function buyUpgrade(save,vehicle,type){if(!save.owned.includes(vehicle)||!VEHICLES.some(v=>v.id===vehicle))return false;const cost=upgradePrice(save,vehicle,type);if(!Number.isFinite(cost)||save.coins<cost)return false;save.upgrades||={};save.upgrades[vehicle]||={engine:0,tires:0,suspension:0};save.coins-=cost;save.upgrades[vehicle][type]++;return true}
export function settleLevel(save,id,place,seconds){
 const l=LEVELS.find(l=>l.id===id)
 if(!l||!unlocked(save,id)||!Number.isInteger(place)||place<1||place>4||!Number.isFinite(seconds)||seconds<=0)return null
 const stars=Math.max(0,4-place),old=save.levels?.[id]||{stars:0,best:null,place:4},improved=Math.max(0,stars-old.stars),first=old.stars===0&&stars>0
 const coins=stars?(first?l.reward:Math.round(l.reward*.25))+improved*50:0
 const xp=stars?(first?l.xp:Math.round(l.xp*.2)):15
 save.levels||={};save.levels[id]={stars:Math.max(old.stars,stars),best:old.best?Math.min(old.best,seconds):seconds,place:Math.min(old.place,place)}
 save.coins+=coins;save.earned+=coins;save.xp=(save.xp||0)+xp;if(stars)save.wins++
 return {stars,coins,xp,first,improved,place,seconds,level:l.id,next:LEVELS[l.number]?.id||null}
}
export function eventSpec(level){
 const base=RACES.find(r=>r.id===level.race),points=base.points.filter((p,i,a)=>!(i===a.length-1&&p[0]===0&&p[1]===0)).map(p=>p.slice())
 if(level.reverse)points.reverse();points.push([0,0]);const course=[];for(let i=0;i<level.laps;i++)course.push(...points.map(p=>p.slice()))
 return {...base,name:level.name,time:base.time*level.laps+30,points:course,level:level.id,laps:level.laps,gatesPerLap:points.length,rivalCount:level.rivals,pace:level.pace}
}
