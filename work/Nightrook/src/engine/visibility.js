import * as T from 'three'
import {occluded} from '../../../Engine/Render/web/stream.mjs'
// Only the closed spine is used as an occluder. Open galleries, cables and
// passageways never occlude another draw. shell() guarantees >=3.82m.
const matrix=new T.Matrix4(),frustum=new T.Frustum(),box=new T.Box3(),v=new T.Vector3()
const slab=new T.Box3(new T.Vector3(-3.79,-.01,-3.79),new T.Vector3(3.79,26.01,3.79))
export function sectorBounds(records){
 const b=new T.Box3()
 for(const [,a] of records){
  for(let i=0;i<a.length;i+=12){
   const k=a[i+7],swapped=a[i+3]%2===1
   const solid=k<=4&&a[i+10]===0
   const r=solid?0:k===20?4:(k>=12?2.9:k===10?.19:.31)+.5*Math.hypot(a[i+4],a[i+5],a[i+6])
   const rx=solid?a[i+(swapped?6:4)]*.5+.12:r
   const rz=solid?a[i+(swapped?4:6)]*.5+.12:r
   const ry=solid?a[i+5]*.5+.19:r
   b.min.min(v.set(a[i]-rx,a[i+1]-ry,a[i+2]-rz))
   b.max.max(v.set(a[i]+rx,a[i+1]+ry,a[i+2]+rz))
  }
 }
 return b
}
// Culling uses a padded sphere per costly small prop. Shrinking the solid
// by the same radius proves every ray through the sphere hits opaque space.
function compact(mesh,eye,position,ratio,top){
 const {values,radius,source}=mesh.userData
 const g=mesh.geometry,buf=g.attributes.aCenter.data,dst=buf.array
 let used=0,changed=false
 const ex=eye.x-position.x,ez=eye.z-position.z,ey=eye.y-position.y
 for(let i=0;i<values.length;i+=12){
  const x=values[i],y=values[i+1],z=values[i+2],dx=x-ex,dy=y-ey,dz=z-ez
  const r=radius[i/12]
  const dist2=dx*dx+dy*dy+dz*dz
  if(dist2>30&&dist2>ratio*ratio*r*r)continue
  v.set(x+position.x,y+position.y,z+position.z)
  let outside=false
  for(const p of frustum.planes)if(p.distanceToPoint(v)<-r){outside=true;break}
  if(outside)continue
  const side=3.78-r
  if(side>0&&Math.abs(dx)>1e-5&&Math.abs(dz)>1e-5){
   const sx=side*Math.sign(dx),sz=side*Math.sign(dz)
   const a=Math.max(0,(-sx-ex)/dx,(-sz-ez)/dz)
   const b=Math.min(1,(sx-ex)/dx,(sz-ez)/dz)
   if(b>a&&ey+dy*(a+b)*.5>r&&ey+dy*(a+b)*.5<top-r)continue
  }
  if(source[used/12]!==i){
   source[used/12]=i
   for(let k=0;k<12;k++)dst[used+k]=values[i+k]
   changed=true
  }
  used+=12
 }
 if(changed){buf.clearUpdateRanges();if(used)buf.addUpdateRange(0,used);buf.needsUpdate=true}
 g.instanceCount=used/12
 mesh.visible=used>0
 return (values.length-used)/12
}
export function prepareDetail(mesh,kind,a){
 const radius=new Float32Array(a.length/12)
 for(let j=0;j<a.length;j+=12){
  const scale=Math.max(a[j+4],a[j+5],a[j+6])
  radius[j/12]=(kind===20?4:kind===13?3.4:kind===22||kind===21||kind===12||kind===15||kind===19?2:kind===16?1.84:kind===7?1.25:kind===5?1.01:1.27)*scale+.142
 }
 mesh.userData={values:a.slice(),radius,source:Uint32Array.from(radius,(_,i)=>i*12)}
}
export function visibleSectors(blocks,camera,profile,height,stats,shadow=false){
 matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(matrix)
 const eye=camera.position
 const walls=[]
 if(!shadow)for(const b of blocks.values())if(!b.lod){b.occluder.copy(slab);b.occluder.max.y=b.height;walls.push(b.occluder.translate(b.group.position))}
 let drawn=0,blocked=0,parts=0
 const ratio=height/(Math.tan(camera.fov*Math.PI/360)*(profile.mobile?4.7:2.4))
 for(const b of blocks.values()){
  const g=b.group
  box.copy(b.box).translate(g.position)
  if(!frustum.intersectsBox(box)){g.visible=false;continue}
  if(!shadow&&b.lod===2&&walls.some(w=>occluded(eye,box,w))){g.visible=false;blocked++;continue}
  g.visible=true;drawn++
  if(!shadow&&b.detail.length)for(const mesh of b.detail)parts+=compact(mesh,eye,g.position,ratio,b.height)
 }
 if(!shadow)Object.assign(stats,{visible:drawn,blocked,culledParts:parts})
}

