// A destination is a bearing, never a prescribed track. Keep a transfer
// fixed while crossing another area's Voronoi boundary en route.
export function nearest(points,mask,site,x,z,previous=null){
  let next=null,best=Infinity
  for(let i=4*site;i<4*site+4;i++){
    if(mask&(1<<i))continue
    const cp=points[i]
    const score=Math.hypot(cp.x-x,cp.z-z)*(previous===cp?.81:1)
    if(score<best){best=score;next=cp}
  }
  return next
}
export function nextRegion(points,mask,site,x,z){
  for(let n=1;n<4;n++){
    const point=nearest(points,mask,(site+n)%4,x,z)
    if(point)return point
  }
  return null
}
