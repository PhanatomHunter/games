import {readFileSync} from 'node:fs'
export const instantiate=async (path='game/core.wasm')=>{
 const {instance:{exports:e}}=await WebAssembly.instantiate(readFileSync(path),{math:Math})
 e.__wasm_call_ctors()
 const state=new Float32Array(e.memory.buffer,e.frame(),99)
 return {e,state}
}
