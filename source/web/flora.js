// Mesh and instance transforms come from the C++ world. Each draw groups
// one species at one level of detail, including the shadow maps.
const isShrub=type=>type===1||type>=6
// Small, world-aligned field of occlusion around the actual plant roots.
// It is sampled by the ground itself so there are no floating shadow quads
// on steep slopes. Whole-metre updates keep every sample fixed in the sand.
const span=48,pixels=16,side=span*pixels
export class Flora {
  constructor(gl,e,make){
    this.gl=gl
    this.batches=[]
    this.origin=null
    this.rootMap=gl.createTexture()
    this.rootData=new Uint8Array(side*side)
    this.rootFrame=new Float32Array([0,1/span,0])
    const T=gl.TEXTURE_2D
    gl.bindTexture(T,this.rootMap)
    gl.texStorage2D(T,1,gl.R8,side,side)
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    for(let species=0;species<e.plantTypes();species++){
      for(let lod=0;lod<3;lod++){
        const object=make(e.buildPlant(species,lod))
        const instance=gl.createBuffer()
        gl.bindVertexArray(object.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,instance)
        for(let j=0;j<2;j++){
          gl.enableVertexAttribArray(6+j)
          gl.vertexAttribPointer(6+j,4,gl.FLOAT,false,32,j*16)
          gl.vertexAttribDivisor(6+j,1)
        }
        gl.bindVertexArray(null)
        const shrub=isShrub(species)
        const data=new Float32Array((species===0?28000:shrub?2200:1200)*8)
        const visible=species||lod<2?new Float32Array(data.length):null
        this.batches.push({object,instance,data,count:0,lod,species,visible,shrub})
      }
    }
  }
  shadeRoot(x,z,size,shrub){
    const m=this.rootData
    const u=(x-this.rootFrame[0])*pixels-.5,v=(z-this.rootFrame[2])*pixels-.5
    const radius=pixels*size*(shrub ? .79 : .62)
    const left=Math.max(0,Math.ceil(u-radius)),right=Math.min(side-1,u+radius)
    const top=Math.max(0,Math.ceil(v-radius)),bottom=Math.min(side-1,v+radius)
    const scale=1/(radius*radius),strength=shrub?122:86
    for(let j=top;j<=bottom;j++){
      const row=1-(j-v)*(j-v)*scale
      for(let i=left;i<=right;i++){
        const f=row-(i-u)*(i-u)*scale
        if(f>0){
          const k=j*side+i
          m[k]=Math.max(m[k],strength*f*f*f)
        }
      }
    }
  }
  stage(chunks,pos,q){
    const {gl,batches}=this
    const x=pos[0],z=pos[2]
    if(chunks===this.chunks&&this.origin&&q===this.quality&&Math.hypot(x-this.origin[0],z-this.origin[1])<5)return
    this.chunks=chunks;this.origin=[x,z];this.quality=q
    this.rootFrame[0]=Math.round(x)-span/2
    this.rootFrame[2]=Math.round(z)-span/2
    this.rootData.fill(0)
    for(const b of batches)b.count=0
    const scale=[.68,1,1.27][q]
    for(const chunk of chunks){
      const a=chunk.plants
      if(!a)continue
      for(let i=0;i<a.length;i+=9){
        const distance=Math.hypot(x-a[i+1],z-a[i+3])
        const d=distance/scale
        const type=a[i]
        const shrub=isShrub(type)
        if(d>(type===0?95:shrub?175:390))continue
        const size=shrub ? .67+.39*a[i+4]*a[i+8] : 1
        const lod=type===0?(d<19?0:d<46?1:2):shrub?(d<17*size?0:d<54*size?1:2):(d<26?0:d<89?1:2)
        const b=batches[type*3+lod],offset=b.count*8
        if(offset+8>b.data.length)continue
        if(distance<24&&(shrub||type===0))this.shadeRoot(a[i+1],a[i+3],a[i+4]*a[i+8],shrub)
        for(let j=0;j<8;j++)b.data[offset+j]=a[i+1+j]
        b.count++
      }
    }
    gl.activeTexture(gl.TEXTURE7)
    gl.bindTexture(gl.TEXTURE_2D,this.rootMap)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,side,side,gl.RED,gl.UNSIGNED_BYTE,this.rootData)
    for(const {count,instance,data,visible} of batches)if(count&&!visible){
      gl.bindBuffer(gl.ARRAY_BUFFER,instance)
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW,0,count*8)
    }
  }
  draw(pass=0,vp){
    const {gl}=this
    // Cull trees, shrubs and nearby blades against the camera/light frustum.
    // The smallest distant grass is cheaper to draw as a single static batch.
    const m=vp,ortho=m[15]===1
    const xmargin=Math.hypot(m[0],m[4],m[8],ortho?0:1)
    const ymargin=Math.hypot(m[1],m[5],m[9],ortho?0:1)
    for(const {object,count,species,lod,data,visible,instance,shrub} of this.batches){
      if(!count||(pass===1&&species===0)||(pass===2&&lod===2)||(pass===3&&lod!==0))continue
      let n=count
      if(visible){
        n=0
        const height=species===0 ? .51 : shrub ? .61 : 2.6
        const radius=species===0 ? 1.67 : shrub ? 1.95 : 5.5
        for(let i=0;i<count*8;i+=8){
          const x=data[i],z=data[i+2],y=data[i+1]+data[i+3]*height,r=data[i+3]*Math.max(1,data[i+7])*radius
          const w=m[3]*x+m[7]*y+m[11]*z+m[15]
          if(w < -r||Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>w+r*xmargin||
            Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>w+r*ymargin)continue
          for(let j=0;j<8;j++)visible[8*n+j]=data[i+j]
          ++n
        }
        if(!n)continue
        gl.bindBuffer(gl.ARRAY_BUFFER,instance)
        gl.bufferData(gl.ARRAY_BUFFER,visible,gl.STREAM_DRAW,0,n*8)
      }
      gl.bindVertexArray(object.vao)
      gl.drawElementsInstanced(gl.TRIANGLES,object.count,object.type,0,n)
    }
  }
}
