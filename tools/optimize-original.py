from pathlib import Path
base=Path('source/web')
def patch(name,a,b):
 p=base/name;s=p.read_text();assert a in s,(name,a[:70]);p.write_text(s.replace(a,b))
# Parallel transfer, sequential decode/upload. No texture resizing or quality changes.
patch('render.js',"import {bitmap,truckMesh} from './assets.js'","import {bitmap,bytes,truckMesh} from './assets.js'")
patch('render.js',"const textures=Promise.all(files.map((k,i)=>bitmap(k,compact?(i%2?1024:2048):0)))", "const textures=Promise.all(files.map(k=>bytes('assets/'+k+'.webp')))")
patch('render.js',"const bitmaps=await textures\n    this.maps=[]\n    for(let i=0;i<bitmaps.length;i++){\n      this.maps.push(texture(gl,bitmaps[i],gl.CLAMP_TO_EDGE,compact?4:8))", "const encoded=await textures\n    this.maps=[]\n    for(let i=0;i<encoded.length;i++){\n      const image=await bitmap(files[i],compact?(i%2?1024:2048):0,encoded[i])\n      encoded[i]=null\n      this.maps.push(texture(gl,image,gl.CLAMP_TO_EDGE,compact?4:8))")
patch('assets.js','export async function bitmap(file,side){\n  const blob=new Blob([await bytes(\'assets/\'+file+\'.webp\')]',"export async function bitmap(file,side,encoded){\n  const blob=new Blob([encoded||await bytes('assets/'+file+'.webp')]")
# Cache absent/inactive uniforms as well as existing ones.
patch('gl.js','const at=n=>locations[n]??(locations[n]=gl.getUniformLocation(id,n))','const at=n=>Object.hasOwn(locations,n)?locations[n]:(locations[n]=gl.getUniformLocation(id,n))')
# Deleted shaders remain attached after link in the original; detach them now.
patch('gl.js','const id=gl.createProgram()','const id=gl.createProgram(),linkedShaders=[]')
patch('gl.js','gl.attachShader(id,s)\n    gl.deleteShader(s)','gl.attachShader(id,s)\n    linkedShaders.push(s)\n    gl.deleteShader(s)')
patch('gl.js',"if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(name+' '+gl.getProgramInfoLog(id))", "if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(name+' '+gl.getProgramInfoLog(id))\n  for(const shader of linkedShaders)gl.detachShader(id,shader)")
# Reuse the keyboard/touch membership function rather than allocating arrays/functions every driving frame.
patch('main.js','function step(dt){',"const touchValues=[]\n  const on=(a,b,c)=>Number(keys.has(a)||keys.has(b)||touchValues.includes(c))\n  function step(dt){")
patch('main.js',"const inputs=[...touches.values()]\n      const on=(a,b,c)=>Number(keys.has(a)||keys.has(b)||inputs.includes(c))", "touchValues.length=0\n      for(const value of touches.values())touchValues.push(value)")
# Some browsers still schedule hidden frames. Skip GPU and simulation work explicitly.
patch('main.js','const frame=ms=>{\n    const dt=',"const frame=ms=>{\n    if(document.hidden){previous=ms;requestAnimationFrame(frame);return}\n    const dt=")
print('Original-preserving optimizations applied. No asset, shader, world, quality or physics changes.')
