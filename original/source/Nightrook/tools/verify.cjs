const fs=require('fs'),assert=require('node:assert/strict')
const lib=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('build/nightrook.wasm'))).exports
const values=(p,n)=>new Float32Array(lib.memory.buffer,p,n)
const bytes=new Uint8Array(lib.memory.buffer,lib.mist(),64**3)
assert(bytes.some(x=>x<16)&&bytes.some(x=>x>241))
let ids=new Set(),max=0, total=0
for(let i=0;i<256;i++){
 const x=i%13-6,z=i%21-10,y=(i%25-12)*13
 function collect(){
  const n=lib.build(x,y,z,i+991,0)
  assert(n>170&&n<lib.box_capacity()&&lib.nl()<lib.light_capacity()&&lib.ns()<lib.solid_capacity()&&lib.nm()<lib.machine_capacity());max=Math.max(n,max)
  const a=values(lib.solids(),lib.ns()*6)
  for(let j=0;j<a.length;j+=6){
    const [u,v,w,r,s,t]=a.subarray(j,j+6)
    assert([u,v,w,r,s,t].every(Number.isFinite)&&r>u&&s>v&&t>w)
    for(let px of [17,-17])for(let pz of [17,-17])
      assert(px<u-.8||px>r+.8||pz<w-.8||pz>t+.8,'Vertical corridor')
  }
  return Array.from(a)
 }
 const a=collect()
 lib.build(x,y,z,i+991,1)
 assert.deepEqual(Array.from(values(lib.solids(),lib.ns()*6)),a,'LOD collision mismatch')
 lib.build(z,x,y,113,1);assert.deepEqual(a,collect());total+=a.length/6
 ids.add(a.slice(0,20).join())
}
assert.equal(ids.size,256)
values(lib.bounds_pointer(),6).set([-5,-5,-4,5,5,-3])
let bird=values(lib.wing_pointer(),10)
for(let i=0;i<96;i++)lib.wing_tick(lib.wing_pointer(),0,1,18,0,0,0,1/60,1)
assert(Math.abs(bird[2]+3)<.01)
assert(Math.abs(lib.boom(0,0,0,0,0,-10,1)-.3)<.002)
const result={distinct:ids.size,solids:total,maxInstances:max,first:[...ids][0],sweep:'ok'}
console.log(result)
fs.writeFileSync('build/seeds.json',JSON.stringify(result,null,2))

