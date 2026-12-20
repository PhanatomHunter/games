import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':1180,'height':760});errors=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
  await page.add_init_script('''localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:5000,owned:['expedition','scout','veloce','nomad'],selected:'veloce',distance:1900,upgrades:{veloce:{engine:2,tires:1,suspension:0}}}));const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)}''')
  await page.goto('http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded')
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=110000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True);models={}
  for car in ['veloce','nomad','scout']:
   await page.evaluate('(id)=>{aniDrive.equip(id);stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)}',car)
   await page.wait_for_timeout(300)
   await page.screenshot(path=f'/home/user/ani-drive/detail-{car}.png',timeout=60000)
   models[car]=await page.evaluate('({triangles:stage.renderer.truck.count/3,bytes:stage.renderer.truck.bytes,glError:stage.renderer.gl.getError(),model:stage.renderer.modelKind})')
   assert models[car]['triangles']>300000 and models[car]['glError']==0,models[car]
  assert await page.evaluate('aniDrive.save.distance')==1900
  await page.evaluate("aniDrive.open('championship');aniDrive.command('aidifficulty:pro')")
  assert await page.evaluate('aniDrive.save.aiDifficulty')=='pro'
  await page.evaluate("aniDrive.command('level:level-1')")
  nav=await page.evaluate('({complete:aniDrive.race.navigation.complete,stats:aniDrive.race.navigation.stats,points:aniDrive.race.points.length,ai:aniDrive.race.director.stats,pace:aniDrive.race.director.cars[0].pace})')
  assert nav['complete'] and nav['stats']['unroutable']==0 and nav['ai']['navigation'],nav
  await page.evaluate('aniDrive.update(3.1,true);for(let i=0;i<1200;i++)aniDrive.update(1/60,true);stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,false,false),0,false)')
  await page.wait_for_timeout(300)
  await page.screenshot(path='/home/user/ani-drive/detail-ai-race.png',timeout=60000)
  race=await page.evaluate('({glError:stage.renderer.gl.getError(),rivalBytes:aniDrive.rivalGraphics.bytes,drawnRivalTriangles:aniDrive.rivalGraphics.drawnTriangles,cars:aniDrive.race.director.cars.map(c=>({x:c.x,z:c.z,mode:c.mode,intent:c.intent,speed:c.speed})),hud:document.querySelector("#ani-racename").textContent})')
  assert race['glError']==0 and all(abs(c['x'])>10 or abs(c['z']-130)>10 for c in race['cars']),race
  before=await page.evaluate('aniDrive.race.director.elapsed')
  await page.evaluate("aniDrive.open('garage');aniDrive.update(.25,true)")
  assert await page.evaluate('aniDrive.race.director.elapsed')==before
  finish=await page.evaluate("()=>{aniDrive.close();const r=aniDrive.race;for(const p of r.points){stage.core.e.spawnAt(p.x,p.z,0);aniDrive.update(.1,true)}return {tab:aniDrive.tab,stars:aniDrive.result.stars,reward:aniDrive.result.coins,next:aniDrive.result.next}}")
  assert finish['tab']=='results' and finish['stars']==3 and finish['reward']==330,finish
  await page.evaluate("aniDrive.command('return')")
  await page.set_viewport_size({'width':390,'height':844});await page.wait_for_timeout(350)
  await page.evaluate('stage.renderer.resize();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)')
  await page.screenshot(path='/home/user/ani-drive/detail-mobile-home.png',timeout=60000)
  await page.evaluate("aniDrive.open('championship')")
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth,difficulty:document.querySelector(".ani-ai-settings button[aria-pressed=true]").textContent})')
  assert mobile['width']==390 and mobile['difficulty']=='PRO',mobile
  assert not errors,errors
  result={'models':models,'navigation':nav,'race':race,'finish':finish,'mobile':mobile,'errors':errors,'method':'Constrained software WebGL, original Low preset, emulated MAX_TEXTURE_SIZE 2048; RAF frozen after load, manual render calls and synthetic AI updates. No actual-phone FPS claim.'}
  Path('/home/user/ani-drive/detail-ai-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2),flush=True)
  await b.close()
asyncio.run(main())
