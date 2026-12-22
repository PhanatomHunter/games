export function roll(x,y,z,k){
 let a=Math.imul(x,19349663)^Math.imul(y,73856093)^Math.imul(z,83492791)^Math.imul(k,22086287)
 a=Math.imul(a^a>>>16,0x7feb352d);a=Math.imul(a^a>>>15,0x846ca68b)
 return ((a^a>>>16)>>>0)/4294967296
}
function drape(x,y,z,seed,ceiling){
 // Catenary-like bundles drawn as connected segments in the block frame.
 const data=[],r=i=>roll(x,y,z,i+seed)
 for(let axis=0;axis<2;axis++){
  for(let j=0;j<3;j++){
   let s=axis*1111+j*80
   if(r(s+1)<.15)continue
   let h=2+22*r(s+2),d=1.05+3.1*r(s+3),u=(r(s+4)-.5)*8.6,
       v=(r(s+5)-.5)*8.6,lift=(r(s+6)-.5)*5, count=1+Math.floor(r(s+7)*3)
   for(let k=0;k<count;k++){
    const yy=t=>h+lift*t-(d+k*.27)*4*t*(1-t)+.17*k, width=(k==0?.051:.022)
    if(h+Math.max(0,lift)>ceiling(axis))continue
    let dx=32,dz=v-u,theta=axis?Math.atan2(-dx,dz):Math.atan2(-dz,dx),L=Math.hypot(dx,dz)
    for(let i=0;i<14;i++){
     const t=(i+.5)/14,p=1+32*t,q=u+(v-u)*t+.09*k,a=yy(i/14),b=yy((i+1)/14)
     data.push(axis?q:p,(a+b)*.5,axis?p:q,theta,Math.hypot(L/14,b-a)+.021,width,width,10,0,1,Math.atan2(b-a,L/14),0)
    }
   }
  }
 }
 return data
}

export function buildDistrict(lib,{x,y,z,seed,lod,city=false}){
 const buffer=(p,n)=>new Float32Array(lib.memory.buffer,p,n)
  const n=(city?lib.city_build:lib.build)(x,y,z,seed,lod),arr=buffer(lib.boxes(),12*n)
  const shapes=lod===2?null:buffer(lib.emitter_shapes(),lib.nl()*4).slice()
  // In the GPU batch, window tile occupies five low bits. Cardinal area
  // emitters use only -1, 0, 1 for tangent.x, leaving room for the same ID.
  const homes=new Uint16Array(lib.memory.buffer,lib.home_runs(),lib.home_count()*5)
  for(let r=0;r<homes.length;r+=5){
   const slot=homes[r+4]
   for(let i=homes[r]*12;i<homes[r+1]*12;i+=12){
    if(arr[i+7]===1||arr[i+7]===2)arr[i+8]+=32*slot
   }
   if(shapes)for(let i=homes[r+2]*4;i<homes[r+3]*4;i+=4){
    if(shapes[i+2]>0)shapes[i]+=4*slot
   }
  }
  const wires=lod===2?[]:drape(x,y,z,seed,axis=>city?3.25*Math.min(lib.skyline(x,z,seed),lib.skyline(x+1-axis,z+axis,seed))-26*y:Infinity)
  const data=new Float32Array(arr.length+wires.length),round=[],aerials=[],tanks=[]
  const props=new Map(),stalls=[]
  let used=0
  for(let i=0;i<arr.length;i+=12){
   const kind=arr[i+7]
   if(kind===6&&arr[i+11]===1)stalls.push(arr[i],arr[i+1],arr[i+2])
   if(kind===4&&!lod){
    if(!props.has(4))props.set(4,[])
    props.get(4).push(...arr.subarray(i,i+12))
   }else if((kind===7||kind>=14)&&!(kind===7&&arr[i+4]<.07)){
    if(!props.has(kind))props.set(kind,[])
    const part=props.get(kind)
    for(let j=0;j<12;j++)part.push(arr[i+j])
   }else if(kind===12||kind===13){const group=kind===12?aerials:tanks;for(let j=0;j<12;j++)group.push(arr[i+j])}
   else if(kind===5||kind===6||kind===11){for(let j=0;j<12;j++)round.push(arr[i+j])}
   else{for(let j=0;j<12;j++)data[used++]=arr[i+j]}
  }
  data.set(wires,used);used+=wires.length

 const buckets=[[0,data.slice(0,used)],[5,new Float32Array(round)],[12,new Float32Array(aerials)],[13,new Float32Array(tanks)]]
 for(const [kind,values] of props)buckets.push([kind,new Float32Array(values)])
 if(lib.nm()){
  const mounts=buffer(lib.machines(),lib.nm()*12).slice(),outlets=[]
  buckets.push([9,mounts])
  for(let i=0;i<mounts.length;i+=12)if(mounts[i+11]<.25)outlets.push(...mounts.subarray(i,i+12))
  if(outlets.length)buckets.push([20,new Float32Array(outlets)])
 }
 // Pack authored roof runs alongside the collision box they belong to. Keep
 // the panel data even at middle LOD, which draws all sheets in the box batch.
 const roofData=[]
 if(city&&lod!==2){
  const runs=buffer(lib.roof_runs(),lib.roof_count()*5)
  for(let i=0;i<runs.length;i+=5){
   const count=runs[i+2],stride=runs[i+3]
   roofData.push(runs[i],runs[i+4],count)
   for(let j=0;j<count;j++){
    const at=(runs[i+1]+j*stride)*12
    roofData.push(...arr.subarray(at,at+12))
   }
  }
 }
 const roofs=new Float32Array(roofData)
 const decks=city?buffer(lib.platforms(),lib.platform_count()*6).slice():null
 const bounds=lod===2?null:buffer(lib.solids(),lib.ns()*6).slice()
 const lights=lod===2?null:buffer(lib.lights(),lib.nl()*4).slice()
 return {buckets:buckets.filter(([,a])=>a.length),bounds,lights,shapes,decks,roofs,stalls:new Float32Array(stalls)}
}
