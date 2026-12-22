import {buildDistrict} from './district.js'
// The native city builder has scratch memory. Each worker owns a different
// WASM instance, so a lighting update never races geometry generation.
export function districtJobs(lib,code,limit,enabled){
 let serial=0,completed=0,fallbacks=0
 const pool=[]
 function close(slot){
  slot.worker.terminate()
  pool.splice(pool.indexOf(slot),1)
  if(slot.task){slot.task.resolve(null);slot.task=null}
 }
 if(enabled&&typeof Worker!=='undefined'){
  const url=URL.createObjectURL(new Blob([NIGHTROOK_WORKER],{type:'text/javascript'}))
  try{
   for(let i=0;i<limit;i++){
    const worker=new Worker(url,{name:'Nightrook '+(i+1)})
    const slot={worker,task:null};pool.push(slot)
    worker.onerror=e=>{e.preventDefault();close(slot)}
    worker.onmessage=({data})=>{
     const t=slot.task
     if(!t||t.id!==data.id)return
     slot.task=null
     if(data.part)completed++
     t.resolve(data.part)
     if(data.error)close(slot)
    }
    worker.postMessage({code})
   }
  }catch{while(pool.length)close(pool[0])}finally{URL.revokeObjectURL(url)}
 }
 return {
  get stats(){return {workers:pool.length,completed,fallbacks}},
  async request(job,signal){
   if(signal.aborted)throw signal.reason
   const slot=pool.find(s=>!s.task)
   if(slot){
    const part=await new Promise(resolve=>{
     const id=++serial;slot.task={id,resolve}
     slot.worker.postMessage({id,job})
    })
    if(signal.aborted)throw signal.reason
    if(part)return part
   }
   // Yield on file viewers which block Blob workers.
   await new Promise(resolve=>setTimeout(resolve,0))
   if(signal.aborted)throw signal.reason
   fallbacks++
   return buildDistrict(lib,job)
  },
  dispose(){while(pool.length)close(pool[0])}
 }
}
