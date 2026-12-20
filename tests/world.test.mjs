import {test} from 'node:test'
import assert from 'node:assert/strict'
import {instantiate} from './core.mjs'

const {e,state:s}=await instantiate()
const floats=(address,count)=>new Float32Array(e.memory.buffer,address,count)
const close=(a,b,tol=.0001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
function mesh(ic){
  const n=e.vertexCount()
  assert.ok(n>0&&ic>0&&ic%3===0)
  assert.equal(e.meshError(),0)
  const indices=new Uint32Array(e.memory.buffer,e.indexData(),ic)
  const verts=floats(e.vertexData(),8*n),box=floats(e.meshBounds(),6)
  assert.ok(indices.every(i=>i<n),'index out of mesh')
  assert.ok(box.every(Number.isFinite))
  for(let v=0;v<n;v++){
    for(let a=0;a<3;a++){
      const val=verts[8*v+a]
      if(!(val>=box[a]&&val<=box[a+3]))assert.fail('Vertex outside bounds '+v+', axis '+a)
      if(!Number.isFinite(verts[8*v+a+5]))assert.fail('Non-finite material attribute')
    }
  }
  return verts
}
test('all dynamic, cockpit and scenery meshes use valid triangle indices, attributes and bounds',()=>{
  for(const name of ['buildClouds','buildHeli','buildCabin','buildChip','buildStation'])mesh(e[name]())
  for(let type=0;type<2;type++)mesh(e.buildBird(type))
  for(let type=0;type<e.plantTypes();type++){
    let last=Infinity
    for(let lod=0;lod<3;lod++){
      const n=e.buildPlant(type,lod)
      mesh(n)
      assert.ok(n<last)
      last=n
    }
  }
})
test('sage has distinct silhouettes, rooted stems and consistent bounds at all three distances',()=>{
  const shapes=new Set()
  for(const type of [1,6,7,8]){
    let near
    for(let lod=0;lod<3;lod++){
      e.buildPlant(type,lod)
      const bounds=floats(e.meshBounds(),6).slice()
      if(!lod){near=bounds;shapes.add(near.join(','))}
      else for(let i=0;i<6;i++)close(bounds[i],near[i],.12)
      const n=e.vertexCount(),v=floats(e.vertexData(),8*n)
      const data=new Uint8Array(e.memory.buffer,e.vertexData(),32*n)
      let leaves=0,base=Infinity,top=-Infinity
      for(let i=0;i<n;i++){
        const tag=data[i*32+15],y=v[8*i+1]
        assert.ok(tag===25||tag===26)
        if(tag===26)base=Math.min(base,y)
        else{
          leaves++
          top=Math.max(top,y)
          const flex=v[8*i+6]
          assert.ok(flex>=0&&flex<=1)
        }
      }
      assert.ok(base<0&&top>.6&&leaves>0)
    }
  }
  assert.equal(shapes.size,4)
})
test('each dry blade and seed head connects to a fixed root through shared vertices',()=>{
  for(let lod=0;lod<3;lod++){
    const count=e.buildPlant(0,lod),n=e.vertexCount()
    const ix=new Uint32Array(e.memory.buffer,e.indexData(),count)
    const v=floats(e.vertexData(),8*n),edges=Array.from({length:n},()=>[])
    for(let i=0;i<count;i+=3)for(let j=0;j<3;j++){
      const a=ix[i+j],b=ix[i+(j+1)%3]
      edges[a].push(b);edges[b].push(a)
    }
    const roots=new Set()
    for(let i=0;i<n;i++)if(v[8*i+1]<0&&v[8*i+6]===0)roots.add(i)
    for(const i of roots)for(const j of edges[i])roots.add(j)
    assert.equal(roots.size,n,'detached grass geometry')
  }
})
test('the hillside retains its bushes, orientations and colour variants when tiles stream',()=>{
  const types=new Set()
  function sample(x,z,lod){
    e.buildTile(x,z,lod,1)
    const plants=floats(e.plantBuffer(),e.plantCount()*9),bushes=[]
    for(let k=0;k<plants.length;k+=9){
      const type=plants[k]
      assert.ok(Number.isInteger(type)&&type>=0&&type<e.plantTypes())
      if(type===1||type>=6){
        types.add(type)
        bushes.push(plants.slice(k,k+9))
      }
    }
    return bushes
  }
  for(const z of [7,8]){
    const full=sample(7,z,0)
    assert.deepEqual(sample(7,z,1),full)
    const distant=sample(7,z,2)
    assert.deepEqual(distant,full.slice(0,distant.length))
  }
  assert.deepEqual([...types].sort(),[1,6,7,8])
})
test('negative tiles, the stone arch and distant terrain follow the same contact height at every LOD',()=>{
  const cases=[[0,2,0,1],[-19,9,0,1],[2,5,0,1],[6,-17,1,1],[-14,16,2,1],
    [-6,-6,3,2],[8,4,4,4],[-24,8,5,8],[16,-32,6,16]]
  for(const [x,z,lod,span] of cases){
    const v=mesh(e.buildTile(x,z,lod,span))
    const stride=64*span/(2**lod)+1
    for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
      const k=8*(j*stride+i)
      close(v[k],x*48+i*.75*(2**lod))
      close(v[k+2],z*48+j*.75*(2**lod))
      close(v[k+1],e.ground(v[k],v[k+2]))
    }
    assert.ok(floats(e.plantBuffer(),9*e.plantCount()).every(Number.isFinite))
  }
})
test('adjacent tiles share seam heights and normals across zero',()=>{
  for(const z of [0,2,-8,16]){
    e.buildTile(-1,z,0,1)
    const left=new Uint8Array(e.memory.buffer,e.vertexData(),65*65*32).slice()
    e.buildTile(0,z,0,1)
    const right=new Uint8Array(e.memory.buffer,e.vertexData(),65*65*32)
    for(let j=0;j<65;j++){
      const a=(j*65+64)*32,b=j*65*32
      assert.deepEqual(left.subarray(a,a+16),right.subarray(b,b+16))
    }
  }
})
test('thermal and flock trajectories move in world space and have independent wing motion',()=>{
  function flock(x,t){
    e.flight(x,130,t,.75)
    return [0,1].map(kind=>{
      const n=e.birdCount(kind)
      assert.ok(n>1&&n<=128)
      const a=floats(e.birdData(kind),n*12).slice()
      assert.ok(a.every(Number.isFinite))
      for(let k=0;k<a.length;k+=12){
        assert.ok(a[k+1]>e.ground(a[k],a[k+2])+8)
        assert.ok(a[k+3]>0&&a[k+3]<1.2)
      }
      return a
    })
  }
  const a=flock(0,.5),b=flock(8,.5),c=flock(8,.83)
  for(const k of [0,1]){
    // Distance fading changes apparent size only, never the pose or path.
    assert.deepEqual(a[k].slice(0,3),b[k].slice(0,3))
    assert.deepEqual(a[k].slice(4,12),b[k].slice(4,12))
    assert.ok(Math.abs(c[k][0]-b[k][0])+Math.abs(c[k][2]-b[k][2])>1)
    assert.notEqual(b[k][7],c[k][7])
    assert.notEqual(b[k][8],c[k][8])
  }
})
const counts=()=>[e.puffCount(),e.grainCount(),e.debrisCount()]
const advance=(seconds,gas=1,hand=0)=>{
  for(let i=0;i<60*seconds;i++)e.advance(1/60,gas,0,0,hand)
}
test('tyre spray falls back to earth, tread triangles conform to the ground and a new run clears them',()=>{
  e.beginRun(0);e.weather(4,1)
  advance(.25,0);assert.deepEqual(counts(),[0,0,0])
  const epoch=e.markVersion()
  advance(4)
  const [clouds,sand,stones]=counts()
  assert.ok(clouds>80&&sand>300&&stones>20)
  for(const [ptr,n] of [[e.puffs(),clouds],[e.grains(),sand],[e.debris(),stones]]){
    assert.ok(floats(ptr,n*8).every(Number.isFinite))
  }
  const serial=e.markSerial()
  assert.ok(serial>1000&&serial%3===0&&serial<e.markCapacity())
  const marks=floats(e.marks(),serial*8)
  for(let i=0;i<serial*8;i+=8)close(marks[i+1],e.ground(marks[i],marks[i+2])+.002)
  advance(7,0,1);assert.deepEqual(counts(),[0,0,0])
  const rest=e.markSerial()
  advance(1,0,1);assert.equal(e.markSerial(),rest)
  e.beginRun(1);assert.equal(e.markSerial(),0);assert.ok(e.markVersion()>epoch)
  advance(3);assert.ok(e.grainCount()>100)
  e.rescue();assert.deepEqual(counts(),[0,0,0])
})
test('airborne tyres never add tracks or new grains on the terrain',()=>{
  e.beginRun(3)
  let flight=0,serial=0
  for(let k=0;k<180*11;k++){
    const old=counts(),contacts=s[21]
    e.advance(1/180,1,0,0,0)
    if(s[21]===0&&contacts===0){
      flight++
      assert.equal(e.markSerial(),serial)
      assert.ok(counts().every((v,i)=>v<=old[i]))
    }
    serial=e.markSerial()
  }
  assert.ok(flight>120)
  assert.ok(e.facetCount()<120000)
})
test('wind gusts loft independent sand above the terrain at rest and calm intervals settle it',()=>{
  for(const site of [-1,0,1,2,3])for(const quality of [0,1,2]){
    e.beginRun(site)
    const [vx,gust,vz]=floats(e.weather(4,quality),3)
    assert.ok(gust>.92&&vx>5&&vz>1)
    assert.ok(e.windCount()>0&&e.windCount()<=238)
    const n=e.windGrainCount()
    assert.ok(n>50&&n<=1850)
    assert.ok(floats(e.windPuffs(),e.windCount()*8).every(Number.isFinite))
    const buffer=floats(e.windGrains(),n*8)
    assert.ok(buffer.every(Number.isFinite))
    for(let i=0;i<buffer.length;i+=8){
      const h=buffer[i+1]-e.ground(buffer[i],buffer[i+2])
      assert.ok(h>0&&h<.82)
      assert.ok(buffer[i+3]>0&&buffer[i+7]<0)
    }
    assert.ok(floats(e.weather(10,quality),3)[1]<.08)
    assert.equal(e.windGrainCount(),0)
    assert.deepEqual(counts(),[0,0,0])
  }
})
