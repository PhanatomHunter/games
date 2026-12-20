import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':960,'height':640});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.add_init_script('''localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:5000,owned:['expedition','scout','veloce','nomad'],selected:'veloce'}));const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)}''')
  await page.goto('http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded')
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=110000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True)
  wheels={}
  for car in ['expedition','scout','veloce','nomad']:
   wheels[car]=await page.evaluate('''id=>{aniDrive.equip(id);const r=stage.renderer,s=stage.core.s,e=stage.core.e;e.showroom(0);stage.camera.reset();const original=s.slice();const before=[46,60,74,88].map(i=>s[i]);e.beginRun(0);for(let i=0;i<240;i++)e.advance(1/60,1,0,0,0);const after=[46,60,74,88].map(i=>s[i]);s.set(original);const view=stage.camera.get(r.aspect,0,0,true,false),gl=r.gl,pixels=()=>{const a=new Uint8Array(r.canvas.width*r.canvas.height*4);gl.readPixels(0,0,r.canvas.width,r.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a};r.render(view,0,true);const m0=[...r.wheel],a=pixels();for(let j=0;j<4;j++)s[46+14*j]=after[j];r.render(view,0,true);const m1=[...r.wheel],b=pixels();let changed=0,total=0;for(let i=0;i<a.length;i+=4){const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(delta>12)changed++;total+=delta}const changes=Array.from({length:4},(_,j)=>Math.max(...m1.slice(j*16,j*16+16).map((v,i)=>Math.abs(v-m0[j*16+i]))));s.set(original);return {before,after,matricesChanged:changes,changedPixels:changed,pixelDifference:total,glError:gl.getError(),triangles:r.truck.count/3}}''',car)
   assert wheels[car]['glError']==0,wheels[car]
   assert all(d>.001 for d in wheels[car]['matricesChanged']),wheels[car]
   assert wheels[car]['changedPixels']>30,wheels[car]
   print(car,wheels[car]['changedPixels'],'wheel-only changed pixels',flush=True)
  panels={}
  # Exercise the original help/settings modal, not only the career panels.
  for action in ['help','options']:
   await page.evaluate("aniDrive.command('return')")
   await page.locator('#home [data-action='+action+']').click(force=True)
   text=await page.locator('#dialog').inner_text()
   assert not any('\uac00'<=c<='\ud7a3' for c in text),text
   panels[action]=text
   await page.keyboard.press('Escape')
  await page.evaluate("aniDrive.open('championship');aniDrive.command('aidifficulty:pro')")
  await page.evaluate("aniDrive.command('level:level-1')")
  race=await page.evaluate('''()=>{aniDrive.update(3.1,true);const d=aniDrive.race.director;const old=d.cars.map(c=>({x:c.x,z:c.z}));for(let i=0;i<1200;i++)aniDrive.update(1/60,true);const r=stage.renderer;r.render(stage.camera.get(r.aspect,0,0,false,false),0,false);return {navigation:aniDrive.race.navigation.complete,cars:d.cars.map((c,i)=>({moved:Math.hypot(c.x-old[i].x,c.z-old[i].z),speed:c.speed,spin:c.spin,drawSpin:c.drawSpin,mode:c.mode})),glError:r.gl.getError()}}''')
  assert race['navigation'] and race['glError']==0 and all(c['moved']>15 for c in race['cars']),race
  await page.evaluate("aniDrive.command('return')")
  await page.set_viewport_size({'width':390,'height':844})
  mobile={}
  for panel in ['garage','championship','workshop']:
   await page.evaluate('(t)=>aniDrive.open(t)',panel)
   await page.wait_for_timeout(80)
   mobile[panel]=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth,korean:/[\\uac00-\\ud7a3]/.test(document.body.innerText)})')
   assert mobile[panel]['width']==390 and not mobile[panel]['korean'],mobile
  assert not errors,errors
  result={'wheels':wheels,'panels':panels,'race':race,'mobile':mobile,'errors':errors,'method':'Software WebGL / Low / 2048 max texture emulation; fixed camera and identical chassis/terrain between wheel-only pixel captures. Wheel angles from 240 actual WASM throttle steps. Synthetic 20-second AI race. Not phone FPS proof.'}
  Path('english-motion-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2),flush=True)
  await b.close()
asyncio.run(main())
