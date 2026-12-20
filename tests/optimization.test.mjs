import {test} from 'node:test'
import assert from 'node:assert/strict'
import {program} from '../source/web/gl.js'
import {readFileSync} from 'node:fs'

test('uniform cache stores both active locations and null locations',()=>{
 let queries=0,detached=0
 const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,
  createProgram:()=>({}),createShader:()=>({}),shaderSource(){},compileShader(){},
  getShaderParameter:()=>true,attachShader(){},deleteShader(){},linkProgram(){},
  getProgramParameter:()=>true,detachShader(){detached++},
  getUniformLocation(id,name){queries++;return name==='unused'?null:{name}},
  uniform1f(){},useProgram(){}}
 const p=program(gl,'vertex','fragment','test')
 for(let i=0;i<100;i++){p.f('used',i);p.f('unused',i)}
 assert.equal(queries,2)
 assert.equal(detached,2)
})

test('texture decode remains sequential while the original compact/full sizes are retained',()=>{
 const s=readFileSync('source/web/render.js','utf8')
 assert.ok(s.includes("Promise.all(files.map(k=>bytes('assets/'+k+'.webp')))"))
 assert.ok(s.includes('await bitmap(files[i],compact?(i%2?1024:2048):0,encoded[i])'))
 assert.ok(s.includes('encoded[i]=null'))
 assert.ok(s.includes('[1200,2056,3024][quality]'))
 assert.ok(s.includes('[1024,2048,3072][quality]'))
})
