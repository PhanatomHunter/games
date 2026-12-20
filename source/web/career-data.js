export const VEHICLES=[
 {id:'expedition',name:'EXPEDITION 4×4',kind:'Original expedition truck',price:0,power:74,grip:94,color:'#de4327',model:'original',desc:'The original fully detailed expedition truck. Built for technical trails.'},
 {id:'scout',name:'DUNE SCOUT',kind:'Boxy trail off-roader',price:450,power:70,grip:98,color:'#d9a24c',model:'scout',desc:'Full-detail expedition-derived trail variant with lowered upper cabin, roof equipment, interior and working suspension.'},
 {id:'veloce',name:'VELOCE 458',kind:'Redline supercar',price:1200,power:98,grip:62,color:'#ef332b',model:'supercar',desc:'Detailed Ferrari 458 model by vicent091036 (CC BY 4.0), adapted to the desert rig. Full authored bodywork, interior, brakes and wheels, with refined lacquer-red paint, metallic trim and carbon accents.'},
 {id:'nomad',name:'NOMAD XR',kind:'Detailed rally concept',price:1800,power:88,grip:88,color:'#35a7ae',model:'buggy',desc:'Car Concept by Eric Chadwick / DGG (CC BY 4.0), adapted as a teal rally concept. Detailed cockpit, cage, panels, rims and brake assemblies.'}
]
export const REGIONS=[
 {id:'mesa',name:'MESA VALLEY',x:0,z:130,site:0,tag:'Sandstone country',desc:'The original expedition grounds. Wide trails and the western stone arch.'},
 {id:'dunes',name:'GOLDEN DUNES',x:912,z:510,site:1,tag:'Flowing sand',desc:'Read the ridgelines and keep your momentum through the soft sand.'},
 {id:'canyon',name:'RED CANYON',x:-870,z:465,site:2,tag:'Technical trails',desc:'Rock shelves, narrow passages and deep canyon shadows.'},
 {id:'ridge',name:'KNIFE RIDGE',x:310,z:-790,site:3,tag:'High exposure',desc:'The original high country. Low range and careful throttle recommended.'},
 {id:'ember',name:'EMBER FRONTIER',x:2100,z:550,site:0,tag:'NEW / East frontier',desc:'A remote frontier expedition with new rally gates and a survey outpost.'},
 {id:'salt',name:'DUST BASIN',x:-2100,z:-1200,site:0,tag:'NEW / West frontier',desc:'Explore beyond the original expedition destinations into procedural desert.'},
 {id:'sunbreak',name:'SUNBREAK REACH',x:-600,z:2300,site:0,tag:'NEW / North frontier',desc:'A long-range survey sector with coin trails and a remote watchtower.'},
 {id:'outlands',name:'THE OUTLANDS',x:1700,z:-2200,site:0,tag:'NEW / South frontier',desc:'A distant staging post for the longest checkpoint time trial.'}
]
export const RACES=[
 {id:'mesa-sprint',name:'MESA SPRINT',region:0,time:150,reward:220,points:[[35,15],[100,45],[145,115],[70,185],[-30,130],[-35,35]]},
 {id:'dune-loop',name:'DUNE RUNNER',region:1,time:210,reward:300,points:[[30,20],[100,90],[155,155],[75,235],[-30,180],[-75,75],[0,0]]},
 {id:'canyon-trail',name:'CANYON CRAWL',region:2,time:240,reward:350,points:[[20,20],[70,40],[120,100],[60,155],[-35,105],[-15,0]]},
 {id:'frontier-rally',name:'FRONTIER RALLY',region:4,time:240,reward:450,points:[[40,10],[120,80],[210,140],[290,70],[230,-45],[100,-100],[-25,-50],[0,0]]},
 {id:'outlands-enduro',name:'OUTLANDS ENDURO',region:7,time:300,reward:600,points:[[40,40],[140,105],[260,170],[340,80],[290,-90],[170,-170],[30,-130],[-65,-45],[0,0]]}
]
export const MISSIONS=[
 {id:'first-drive',name:'DUST ON THE TIRES',desc:'Drive 250 metres in any vehicle.',stat:'distance',target:250,reward:120},
 {id:'one-km',name:'THE LONG WAY',desc:'Accumulate 1 kilometre of driving.',stat:'distance',target:1000,reward:250},
 {id:'five-km',name:'DESERT NOMAD',desc:'Accumulate 5 kilometres of driving.',stat:'distance',target:5000,reward:700},
 {id:'coins10',name:'GOLD RUSH',desc:'Collect 10 world coin pickups.',stat:'pickups',target:10,reward:150},
 {id:'regions3',name:'BEYOND THE MAP',desc:'Visit 3 expedition regions.',stat:'regions',target:3,reward:240},
 {id:'regions8',name:'FRONTIER EXPLORER',desc:'Visit all 8 expedition regions.',stat:'regions',target:8,reward:800},
 {id:'first-race',name:'AGAINST THE CLOCK',desc:'Complete a checkpoint race before time expires.',stat:'wins',target:1,reward:300},
 {id:'three-races',name:'RALLY REGULAR',desc:'Complete 3 timed checkpoint races.',stat:'wins',target:3,reward:650},
 {id:'speed',name:'OPEN THROTTLE',desc:'Reach 60 km/h.',stat:'topSpeed',target:60,reward:220},
 {id:'two-cars',name:'BUILD A GARAGE',desc:'Own 2 vehicles.',stat:'owned',target:2,reward:200}
]
export const SAVE_KEY='ani-drive-career-v1'
export function freshSave(){return {version:1,coins:500,earned:0,selected:'expedition',owned:['expedition'],claimed:[],visited:[],picked:[],distance:0,pickups:0,wins:0,topSpeed:0,best:{}}}
export function cleanSave(raw){
 const out=freshSave();if(!raw||raw.version!==1)return out
 for(const k of ['coins','earned','distance','pickups','wins','topSpeed'])if(Number.isFinite(raw[k])&&raw[k]>=0)out[k]=Math.min(raw[k],1e9)
 out.owned=[...new Set(['expedition',...(Array.isArray(raw.owned)?raw.owned:[]).filter(x=>VEHICLES.some(v=>v.id===x))])]
 out.selected=out.owned.includes(raw.selected)?raw.selected:'expedition'
 out.claimed=(Array.isArray(raw.claimed)?raw.claimed:[]).filter(x=>MISSIONS.some(m=>m.id===x))
 out.visited=[...new Set((Array.isArray(raw.visited)?raw.visited:[]).filter(x=>REGIONS.some(r=>r.id===x)))]
 out.picked=[...new Set((Array.isArray(raw.picked)?raw.picked:[]).filter(x=>typeof x==='string'&&/^\d+-\d+$/.test(x)))].slice(0,500)
 if(raw.best&&typeof raw.best==='object')for(const race of RACES)if(Number.isFinite(raw.best[race.id])&&raw.best[race.id]>0)out.best[race.id]=raw.best[race.id]
 return out
}
export function stat(save,name){return name==='regions'?save.visited.length:name==='owned'?save.owned.length:save[name]||0}
export function buyVehicle(save,id){const v=VEHICLES.find(v=>v.id===id);if(!v)return false;if(save.owned.includes(id)){save.selected=id;return true}if(save.coins<v.price)return false;save.coins-=v.price;save.owned.push(id);save.selected=id;return true}
export function claimMission(save,id){const m=MISSIONS.find(m=>m.id===id);if(!m||save.claimed.includes(id)||stat(save,m.stat)<m.target)return false;save.claimed.push(id);save.coins+=m.reward;save.earned+=m.reward;return true}
export function finishRace(save,id,seconds){const r=RACES.find(r=>r.id===id);if(!r||!Number.isFinite(seconds)||seconds<0||seconds>r.time)return 0;save.wins++;const bonus=save.best[id]===undefined?100:0;save.best[id]=Math.min(save.best[id]||Infinity,seconds);save.coins+=r.reward+bonus;save.earned+=r.reward+bonus;return r.reward+bonus}
