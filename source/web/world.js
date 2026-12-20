// The leaves of a camera-relative quadtree are C++-generated, indexed 3D
// chunks. When subdivisions change, swap coherent groups to avoid holes.
export class World {
  constructor(e,make){
    this.e=e
    this.make=make
    this.visible=[]
    this.cache=new Map()
    this.pending=[]
    this.tick=0
    this.bytes=0
  }
  get(x,z,lod,span){
    const key=[x,z,lod,span].join('/')
    let entry=this.cache.get(key)
    if(!entry){
      entry={x,z,lod,span,key,used:this.tick,mesh:null}
      this.cache.set(key,entry)
    }
    entry.used=this.tick
    return entry
  }
  create(entry){
    const {x,z,lod,span}=entry
    entry.mesh=this.make(this.e.buildTile(x,z,lod,span))
    this.bytes+=entry.mesh.bytes
  }
  plan(x,z,q){
    this.tick++
    const cx=Math.floor(x/48),cz=Math.floor(z/48)
    const set=[]
    const cut=[0,1.8,3.45,6.25,11.25,19.5,31.4]
    const radius=[23,35,45][q]
    const detail=[.75,1,1.17][q]
    const visit=(i,j,span)=>{
      const dx=Math.max(0,Math.abs(i+span/2-cx-.5)-span/2)
      const dz=Math.max(0,Math.abs(j+span/2-cz-.5)-span/2)
      const d=Math.hypot(dx,dz)
      if(d>radius)return
      const lod=Math.log2(span)+2
      if(span>1&&d<cut[lod]*detail){
        const s=span>>1
        visit(i,j,s);visit(i+s,j,s);visit(i,j+s,s);visit(i+s,j+s,s)
      }else{
        const k=span===1?(d<cut[1]*detail?0:d<cut[2]*detail?1:2):lod
        set.push(this.get(i,j,k,span))
      }
    }
    const range=Math.ceil(radius/16)+1,bx=Math.floor(cx/16),bz=Math.floor(cz/16)
    for(let i=bx-range;i<=bx+range;i++)for(let j=bz-range;j<=bz+range;j++)visit(i*16,j*16,16)
    this.pending=set.filter(a=>!a.mesh)
    this.next=set
    this.cx=cx;this.cz=cz;this.quality=q
  }
  update(pos,q,instant=false){
    const [x,,z]=pos,cx=Math.floor(x/48),cz=Math.floor(z/48)
    if(cx!==this.cx||cz!==this.cz||this.quality!==q)this.plan(x,z,q)
    if(!this.next)return false
    const start=performance.now()
    while(this.pending.length){
      this.create(this.pending.pop())
      if(!instant&&performance.now()-start>2.65)return false
    }
    this.visible=this.next.map(a=>a.mesh)
    this.next=null
    for(const [key,a] of this.cache){
      if(a.used<this.tick-2||(a.used<this.tick&&(this.bytes>[81,165,246][q]*1024*1024||instant))){
        if(a.mesh){this.bytes-=a.mesh.bytes;a.mesh.dispose()}
        this.cache.delete(key)
      }
    }
    return true
  }
}
