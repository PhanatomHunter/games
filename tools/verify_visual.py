"""Fixed-input framebuffer equivalence, independent of changed DOM touch UI."""
from pathlib import Path
import json,hashlib
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
checks=[]
init='''
(()=>{
 let seed=42881;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 performance.now=()=>1000;
 window.__nextFrame=null;window.requestAnimationFrame=cb=>(window.__nextFrame=cb,1);
 window.__sampleQueries=0;
 const get=WebGL2RenderingContext.prototype.getParameter;
 WebGL2RenderingContext.prototype.getParameter=function(p){if(p===this.MAX_SAMPLES)window.__sampleQueries++;return get.call(this,p);};
})();'''
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
 for mode in [1,4]:
  rows=[]
  for file in ['upstream-index.html','MetalSug4D.html']:
   ctx=b.new_context(viewport={'width':640,'height':360},has_touch=True,is_mobile=True,device_scale_factor=1)
   p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.add_init_script(init)
   p.goto((R/file).as_uri()+'#'+str(mode),wait_until='load');p.wait_for_selector('[data-ready=true]',timeout=120000)
   data=p.evaluate('''()=>{
     const cb=window.__nextFrame;cb(1016.6666667);
     const canvas=document.getElementById('game'),gl=canvas.getContext('webgl2');
     const pixels=new Uint8Array(canvas.width*canvas.height*4);
     gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
     let hash=2166136261,nonblack=0;for(let i=0;i<pixels.length;i++){hash=Math.imul(hash^pixels[i],16777619)>>>0;if(i%4<3&&pixels[i]>8)nonblack++;}
     return {hash,nonblack,width:canvas.width,height:canvas.height,queries:window.__sampleQueries,state:missionReport(),glError:gl.getError()};
   }''')
   assert not errors,errors;assert data['glError']==0;assert data['nonblack']>10000
   rows.append(data);ctx.close()
  a,c=rows;assert a['hash']==c['hash'],(mode,a['hash'],c['hash'])
  assert a['state']['triangles']==c['state']['triangles']
  assert a['queries']==c['queries']==1,(a['queries'],c['queries'])
  checks.append({'mode':mode,'identicalFramebufferHash':a['hash'],'width':a['width'],'height':a['height'],'triangles':c['state']['triangles'],'glError':0,'originalMaxSampleQueries':a['queries'],'optimizedMaxSampleQueries':c['queries'],'frozenTransforms':c['state']['frozenSceneryTransforms']})
  print('VISUAL EQUIVALENCE PASS',checks[-1],flush=True)
 b.close()
report={'status':'PASS','method':'Same seeded RNG, fixed startup clock, two controlled frames, 640x360 offline Chromium software WebGL2. Raw scene framebuffer hashes and triangle counts compared against unmodified upstream. Does not assess real hardware speed or all eight views visually.','checks':checks}
(R/'visual-preservation.json').write_text(json.dumps(report,indent=2)+'\n')
