// Match the top two triangles of each column of the corrugated box mesh.
// x runs along the eave, z from the high end down to the loose edge.
// All inputs from the district are block-relative, all queries world-space.
const {sin,cos,min,max,abs,floor,tan}=Math
const divisions=31
const kinds=['','roof','awning','bridge']
function panel(data,i,ox,oy,oz){
 const x=ox+data[i],y=oy+data[i+1],z=oz+data[i+2]
 const turn=data[i+3],cs=[1,0,-1,0][turn],sn=[0,1,0,-1][turn]
 const w=data[i+4],h=data[i+5],d=data[i+6],style=data[i+8]
 const theta=data[i+10],hue=data[i+11],c=cos(theta),s=sin(theta)
 const phase=style*83.1
 function column(j,end){
  const u=j/divisions,dx=w*(u-.5)
  let py=h*.5,pz=d*(end-.5)
  if(style>22){
   const wave=sin((u*8+hue)*Math.PI*2)
   py+=.022*wave+.005*sin(dx*7+style)*end
   pz+=end*.012*wave
  }
  if(end){
   py+=.011*sin(dx*21+phase)+sin(dx*2.28+phase)*.028+sin(dx*5.6+phase*.89)*.011
   pz+=.024*cos(dx*4.3+phase)+.043*sin(dx*1.2+phase)
  }
  return [s*py+c*pz,y+c*py-s*pz]
 }
 let strips
 function height(px,pz){
  const u=((px-x)*cs-(pz-z)*sn)/w+.5
  if(u<0||u>1)return -Infinity
  const v=(px-x)*sn+(pz-z)*cs
  const f=u*divisions,j=min(divisions-1,floor(f)),t=f-j
  if(!strips)strips=Array.from({length:divisions+1},(_,k)=>[column(k,0),column(k,1)])
  const [a,b]=strips[j],[e,g]=strips[j+1]
  // BoxGeometry splits a quad along b-e.
  const seam=b[0]+t*(e[0]-b[0]),level=b[1]+t*(e[1]-b[1])
  if(v<seam){
   if(v<a[0]+t*(e[0]-a[0]))return -Infinity
   return level+(v-seam)*(b[1]-a[1])/(b[0]-a[0])
  }
  if(v>b[0]+t*(g[0]-b[0]))return -Infinity
  return level+(v-seam)*(g[1]-e[1])/(g[0]-e[0])
 }
 return {height,gx:-sn*tan(theta),gz:-cs*tan(theta)}
}
export function* roofSurfaces(block,ox,oy,oz,byIndex){
 const data=block.roofs
 if(!data)return
 for(let i=0;i<data.length;){
  const owner=data[i++],kind=kinds[data[i++]],count=data[i++]
  const box=byIndex[owner],start=i
  i+=12*count
  if(!box)continue
  const pieces=[]
  for(let k=start;k<i;k+=12)pieces.push(panel(data,k,ox,oy,oz))
  // LOD changes can re-number the solids. The position and dimensions
  // of the load-bearing envelope are stable within a district.
  const local=block.bounds.slice(owner*6,owner*6+6)
  const {x,y,z}=block
  yield {box,kind,gx:pieces[0].gx,gz:pieces[0].gz,
   matches(other,a,at){
    if(other.x!==x||other.y!==y||other.z!==z)return false
    for(let k=0;k<6;k++)if(abs(a[at+k]-local[k])>.0001)return false
    return true
   },
   height(px,pz){
    let y=-Infinity
    for(const sheet of pieces)y=max(y,sheet.height(px,pz))
    return y
   }
  }
 }
}
