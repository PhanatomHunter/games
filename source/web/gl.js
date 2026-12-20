export function program(gl,vs,fs,name){
  const id=gl.createProgram(),linkedShaders=[]
  function shader(type,source){
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(name+' '+gl.getShaderInfoLog(s))
    gl.attachShader(id,s)
    linkedShaders.push(s)
    gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,vs)
  shader(gl.FRAGMENT_SHADER,fs)
  gl.linkProgram(id)
  if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(name+' '+gl.getProgramInfoLog(id))
  for(const shader of linkedShaders)gl.detachShader(id,shader)
  const locations={}
  const at=n=>Object.hasOwn(locations,n)?locations[n]:(locations[n]=gl.getUniformLocation(id,n))
  return {
    id,use:()=>gl.useProgram(id),
    tex:(n,k)=>gl.uniform1i(at(n),k),
    m:(n,v)=>gl.uniformMatrix4fv(at(n),false,v),
    v:(n,v)=>gl.uniform3fv(at(n),v),
    f:(n,x)=>gl.uniform1f(at(n),x),
    xy:(n,x,y)=>gl.uniform2f(at(n),x,y),
    v4:(n,v)=>gl.uniform4fv(at(n),v)
  }
}
export function mesh(gl,data,index,layout){
  const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
  const [stride,...attr]=layout
  attr.forEach(([size,type,norm,offset],i)=>{
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,size,type,!!norm,stride,offset)
  })
  gl.bindVertexArray(null)
  const count=index.length,type=index.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT
  return {vao,count,type,bytes:data.byteLength+index.byteLength,dispose(){gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(ibo)},draw(){gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,type,0)}}
}
export function texture(gl,source,wrap=gl.REPEAT,aniso=1){
  const t=gl.createTexture(),T=gl.TEXTURE_2D
  gl.bindTexture(T,t)
  if(source instanceof Uint8Array)gl.texImage2D(T,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
  else gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,wrap)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,wrap)
  if(aniso>1){
    const ext=gl.getExtension('EXT_texture_filter_anisotropic')
    if(ext)gl.texParameterf(T,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }
  gl.generateMipmap(T)
  source.close?.()
  return t
}
export function target(gl,width,height,colors,depth=false,shadow=false){
  const fbo=gl.createFramebuffer(),F=gl.FRAMEBUFFER,T=gl.TEXTURE_2D
  gl.bindFramebuffer(F,fbo)
  const list=[],attachments=[]
  function layer(format,name,smooth){
    const t=gl.createTexture()
    gl.bindTexture(T,t)
    gl.texStorage2D(T,1,format,width,height)
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,smooth?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,smooth?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    if(shadow){gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(T,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)}
    gl.framebufferTexture2D(F,name,T,t,0)
    return t
  }
  for(let i=0;i<colors;i++){
    const attachment=gl.COLOR_ATTACHMENT0+i
    list.push(layer(gl.RGBA8,attachment,true))
    attachments.push(attachment)
  }
  const z=depth?layer(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,shadow):null
  gl.drawBuffers(shadow?[gl.NONE]:attachments)
  if(shadow)gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incomplete')
  gl.bindFramebuffer(F,null)
  return {fbo,z,list,width,height,
    bind(){gl.bindFramebuffer(F,fbo);gl.viewport(0,0,width,height)},
    dispose(){for(const t of list)gl.deleteTexture(t);if(z)gl.deleteTexture(z);gl.deleteFramebuffer(fbo)}}
}
