// Two instanced meshes. Only joint angles and poses change on each frame.
export class Birds{
  constructor(gl,e,make){
    this.gl=gl
    this.e=e
    this.batches=[0,1].map(type=>{
      const mesh=make(e.buildBird(type))
      const stream=gl.createBuffer()
      gl.bindVertexArray(mesh.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,stream)
      for(let i=0;i<3;i++){
        gl.enableVertexAttribArray(6+i)
        gl.vertexAttribPointer(6+i,4,gl.FLOAT,false,48,16*i)
        gl.vertexAttribDivisor(6+i,1)
      }
      gl.bindVertexArray(null)
      const poses=new Float32Array(e.memory.buffer,e.birdData(type),128*12)
      return {mesh,stream,poses,type,count:0}
    })
  }
  prepare(s,time,gust){
    const {gl,e}=this
    e.flight(s[0],s[2],time,gust)
    for(const b of this.batches){
      b.count=e.birdCount(b.type)
      if(!b.count)continue
      gl.bindBuffer(gl.ARRAY_BUFFER,b.stream)
      gl.bufferData(gl.ARRAY_BUFFER,b.poses,gl.STREAM_DRAW,0,b.count*12)
    }
  }
  draw(){
    const {gl}=this
    for(const b of this.batches)if(b.count){
      gl.bindVertexArray(b.mesh.vao)
      gl.drawElementsInstanced(gl.TRIANGLES,b.mesh.count,b.mesh.type,0,b.count)
    }
  }
}
