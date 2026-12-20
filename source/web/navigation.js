const CELL=3,TILE=48,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
class Heap{
 constructor(){this.a=[]}
 push(id,score){const a=this.a;let n=a.length;a.push({id,score});while(n){const p=(n-1)>>1;if(a[p].score<=score)break;a[n]=a[p];n=p}a[n]={id,score}}
 pop(){const a=this.a,first=a[0],last=a.pop();if(a.length){let n=0;while(n*2+1<a.length){let c=n*2+1;if(c+1<a.length&&a[c+1].score<a[c].score)c++;if(a[c].score>=last.score)break;a[n]=a[c];n=c}a[n]=last}return first}
 get length(){return this.a.length}
}
export class NavigationGrid{
 constructor({x,z,width,height,cells,radius=1.65,maxSlope=1.15}){Object.assign(this,{x,z,width,height,cells,radius,maxSlope});this.searches=0;this.expanded=0;this.failures=0}
 id(ix,iz){return ix>=0&&iz>=0&&ix<this.width&&iz<this.height?iz*this.width+ix:-1}
 cell(x,z){return this.id(Math.floor(x/CELL)-this.x,Math.floor(z/CELL)-this.z)}
 point(id){return {x:(this.x+id%this.width+.5)*CELL,z:(this.z+Math.floor(id/this.width)+.5)*CELL}}
 walk(id,radius=this.radius){return id>=0&&id<this.width*this.height&&this.cells[id*3+2]>=radius&&this.cells[id*3+1]<this.maxSlope}
 passable(x,z,radius=this.radius){return this.walk(this.cell(x,z),radius)}
 clearance(x,z){const id=this.cell(x,z);return id<0?0:this.cells[id*3+2]}
 components(){if(this.labels)return;const n=this.width*this.height,labels=new Int32Array(n).fill(-1),queue=new Int32Array(n),sizes=[];let group=0
  for(let root=0;root<n;root++){if(labels[root]>=0||!this.walk(root))continue;let first=0,last=1;queue[0]=root;labels[root]=group
   while(first<last){const id=queue[first++],x=id%this.width,z=Math.floor(id/this.width);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const next=this.id(x+dx,z+dz);if(!this.walk(next)||labels[next]>=0)continue;if(dx&&dz&&(!this.walk(this.id(x+dx,z))||!this.walk(this.id(x,z+dz))))continue;if(Math.abs(this.cells[next*3]-this.cells[id*3])/(CELL*(dx&&dz?1.414214:1))>1.05)continue;labels[next]=group;queue[last++]=next}}sizes.push(last);group++
  }this.labels=labels;this.componentSizes=sizes
 }
 nearest(p,maxDistance=24,component=-1){this.components();const ix=Math.floor(p.x/CELL)-this.x,iz=Math.floor(p.z/CELL)-this.z,r=Math.ceil(maxDistance/CELL);let found=-1,score=Infinity
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const id=this.id(ix+i,iz+j);if(!this.walk(id)||(component>=0?this.labels[id]!==component:this.componentSizes[this.labels[id]]<40))continue;const q=this.point(id),d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<=maxDistance**2&&d<score){found=id;score=d}}
  return found
 }
 visible(a,b,radius=this.radius){
  let x=Math.floor(a.x/CELL)-this.x,z=Math.floor(a.z/CELL)-this.z;const ex=Math.floor(b.x/CELL)-this.x,ez=Math.floor(b.z/CELL)-this.z,dx=b.x-a.x,dz=b.z-a.z,sx=Math.sign(dx),sz=Math.sign(dz),tx=dx?CELL/Math.abs(dx):Infinity,tz=dz?CELL/Math.abs(dz):Infinity
  let mx=dx?(((this.x+x+(sx>0?1:0))*CELL-a.x)/dx):Infinity,mz=dz?(((this.z+z+(sz>0?1:0))*CELL-a.z)/dz):Infinity
  for(let steps=0;steps<this.width+this.height+4;steps++){
   if(!this.walk(this.id(x,z),radius))return false;if(x===ex&&z===ez)return true
   if(Math.abs(mx-mz)<1e-9){if(!this.walk(this.id(x+sx,z),radius)||!this.walk(this.id(x,z+sz),radius))return false;x+=sx;z+=sz;mx+=tx;mz+=tz}
   else if(mx<mz){x+=sx;mx+=tx}else{z+=sz;mz+=tz}
  }return false
 }
 path(from,to,maxGoalDistance=15){
  this.searches++;const start=this.nearest(from,45),component=start<0?-1:this.labels[start],end=start<0?-1:this.nearest(to,maxGoalDistance,component);if(start<0||end<0){this.failures++;return null}
  const total=this.width*this.height,g=new Float32Array(total).fill(Infinity),parent=new Int32Array(total).fill(-1),closed=new Uint8Array(total),open=new Heap(),goal=this.point(end)
  const estimate=id=>{const p=this.point(id);return Math.hypot(p.x-goal.x,p.z-goal.z)/CELL}
  g[start]=0;open.push(start,estimate(start));let count=0
  while(open.length&&count<total){const id=open.pop().id;if(closed[id])continue;closed[id]=1;count++;if(id===end)break
   const ix=id%this.width,iz=Math.floor(id/this.width)
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const next=this.id(ix+dx,iz+dz);if(!this.walk(next)||closed[next])continue
    if(dx&&dz&&(!this.walk(this.id(ix+dx,iz))||!this.walk(this.id(ix,iz+dz))))continue
    const vertical=Math.abs(this.cells[id*3]-this.cells[next*3]),length=dx&&dz?1.414214:1;if(vertical/(length*CELL)>1.05)continue
    const slope=this.cells[next*3+1],gap=this.cells[next*3+2],cost=length*(1+slope*slope*3+2/Math.max(1,gap))+vertical*.12,score=g[id]+cost
    if(score<g[next]){g[next]=score;parent[next]=id;open.push(next,score+estimate(next))}
   }
  }
  this.expanded+=count;if(!closed[end]){this.failures++;return null}
  const raw=[];for(let id=end;id!==-1;id=parent[id]){raw.push(this.point(id));if(id===start)break}raw.reverse()
  const path=[raw[0]];let at=0
  while(at<raw.length-1){let next=at+1;for(let k=next+1;k<Math.min(raw.length,at+22);k++){if(this.visible(raw[at],raw[k]))next=k;else break}path.push(raw[next]);at=next}
  return path
 }
}
export class TerrainNavigator{
 constructor(sampleTile,limit=256){this.sampleTile=sampleTile;this.tiles=new Map();this.limit=limit;this.sampled=0;this.events=new Map()}
 grid(points,start,margin=42){const all=[start,...points],minX=Math.floor((Math.min(...all.map(p=>p.x))-margin)/TILE),maxX=Math.floor((Math.max(...all.map(p=>p.x))+margin)/TILE),minZ=Math.floor((Math.min(...all.map(p=>p.z))-margin)/TILE),maxZ=Math.floor((Math.max(...all.map(p=>p.z))+margin)/TILE),width=(maxX-minX+1)*16,height=(maxZ-minZ+1)*16,cells=new Float32Array(width*height*3)
  for(let tz=minZ;tz<=maxZ;tz++)for(let tx=minX;tx<=maxX;tx++){const key=tx+','+tz;let tile=this.tiles.get(key);if(!tile){tile=new Float32Array(this.sampleTile(tx,tz));this.tiles.set(key,tile);this.sampled++;if(this.tiles.size>this.limit)this.tiles.delete(this.tiles.keys().next().value)}
   for(let j=0;j<16;j++){const row=((tz-minZ)*16+j)*width+(tx-minX)*16;cells.set(tile.subarray(j*16*3,(j+1)*16*3),row*3)}
  }
  return new NavigationGrid({x:minX*16,z:minZ*16,width,height,cells})
 }
 prepare(points,start,key=''){
  if(key&&this.events.has(key))return this.events.get(key)
  const before=this.sampled,grid=this.grid(points,start),paths=[],targets=[];let from=start,complete=true
  for(const point of points){let path=grid.path(from,point);if(!path)path=grid.path(from,point,60);paths.push(path);if(!path){complete=false;targets.push({...point})}else{from=path.at(-1);targets.push({...from})}}
  const event={grid,paths,targets,complete,stats:{tilesSampled:this.sampled-before,cells:grid.width*grid.height,searches:grid.searches,expanded:grid.expanded,unroutable:paths.filter(p=>!p).length}}
  if(key){this.events.set(key,event);if(this.events.size>18)this.events.delete(this.events.keys().next().value)}return event
 }
}
