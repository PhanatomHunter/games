import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
INIT='''
localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));
localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:1200,owned:['expedition','scout'],selected:'scout',distance:1842,picked:['0-1'],claimed:['first-drive']}));
const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)};
'''
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':1280,'height':800});errors=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
  await page.add_init_script(INIT)
  await page.goto('http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded')
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=100000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True)
  initial=await page.evaluate('({save:aniDrive.save,rank:document.querySelector("#ani-rank").textContent,hub:document.querySelectorAll(".ani-hubcard").length})')
  assert initial['save']['distance']==1842 and initial['hub']==3,initial
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-home.png',timeout=60000)
  await page.evaluate("aniDrive.open('championship')")
  levels=await page.evaluate('({count:document.querySelectorAll(".ani-level").length,locked:document.querySelectorAll(".ani-level.locked").length})')
  assert levels=={'count':12,'locked':11},levels
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-levels.png',timeout=60000)
  await page.evaluate("aniDrive.open('workshop');aniDrive.command('upgrade:scout:engine')")
  tuning=await page.evaluate('({coins:aniDrive.save.coins,stage:aniDrive.save.upgrades.scout.engine,torque:stage.core.e.tuningValue(0)})')
  assert tuning['coins']==1020 and tuning['stage']==1 and tuning['torque']>1.07,tuning
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-workshop.png',timeout=60000)
  await page.evaluate("aniDrive.command('level:level-1')")
  start=await page.evaluate('({rivals:aniDrive.race.director.cars.length,bytes:aniDrive.rivalGraphics.bytes,points:aniDrive.race.points.length,positions:aniDrive.race.director.cars.map(c=>[c.x,c.z])})')
  assert start['rivals']==2 and start['bytes']<40000000,start
  await page.evaluate('aniDrive.update(3.1,true);for(let i=0;i<60;i++)aniDrive.update(1/60,true)')
  moving=await page.evaluate('({cars:aniDrive.race.director.cars.map(c=>({x:c.x,z:c.z,speed:c.speed})),stats:aniDrive.race.director.stats,placing:document.querySelector("#ani-racename").textContent})')
  assert moving['stats']['ticks']>=19 and moving['cars'][0]['speed']>0,moving
  assert 'P1 OF 3' in moving['placing'],moving
  before=await page.evaluate('aniDrive.race.director.elapsed')
  await page.evaluate("aniDrive.open('garage');aniDrive.update(.25,true)")
  assert await page.evaluate('aniDrive.race.director.elapsed')==before
  await page.evaluate('aniDrive.close();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,false,false),0,false)')
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-rivals.png',timeout=60000)
  glerror=await page.evaluate('stage.renderer.gl.getError()')
  assert glerror==0,glerror
  finish=await page.evaluate('''()=>{const a=aniDrive,r=a.race,before=a.save.coins;for(const p of r.points){stage.core.e.spawnAt(p.x,p.z,0);a.update(.1,true)}return {result:a.result,finished:a.race===null,stars:a.save.levels['level-1'].stars,coins:a.save.coins-before,tab:a.tab,xp:a.save.xp}}''')
  assert finish['finished'] and finish['stars']==3 and finish['coins']==330 and finish['tab']=='results',finish
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-results.png',timeout=60000)
  await page.evaluate("aniDrive.command('nextevent')")
  assert await page.evaluate('aniDrive.race.spec.level')=='level-2'
  await page.evaluate("aniDrive.command('abort');aniDrive.command('versus:mesa-sprint')")
  third=await page.evaluate('({rivals:aniDrive.race.director.cars.length,bytes:aniDrive.rivalGraphics.bytes})')
  assert third['rivals']==3 and third['bytes']<40000000,third
  await page.evaluate('aniDrive.update(3.1,true);stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,false,false),0,false)')
  assert await page.evaluate('stage.renderer.gl.getError()')==0
  await page.evaluate('aniDrive.race.elapsed=151;aniDrive.update(.1,true)')
  assert await page.evaluate('aniDrive.result.failed && aniDrive.tab==="results"')
  await page.evaluate("aniDrive.command('return')")
  await page.set_viewport_size({'width':390,'height':844})
  await page.evaluate('stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)')
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-mobile-home.png',timeout=60000)
  await page.evaluate("aniDrive.open('championship')")
  await page.wait_for_timeout(400)
  await page.screenshot(path='/home/user/ani-drive/championship-mobile-levels.png',timeout=60000)
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth})')
  assert mobile['width']==mobile['viewport'],mobile
  assert not errors,errors
  result={'initial':initial,'levels':levels,'tuning':tuning,'start':start,'moving':moving,'threeRivals':third,'pausedAt':before,'glerror':glerror,'finish':finish,'mobile':mobile,'errors':errors,'method':'Constrained software WebGL, original Low preset and emulated MAX_TEXTURE_SIZE 2048; RAF frozen after ready. Rival movement simulated with real update calls; finish uses synthetic checkpoint positions, not a human course traversal. Not a phone performance benchmark.'}
  Path('/home/user/ani-drive/championship-results.json').write_text(json.dumps(result,indent=2))
  print(json.dumps(result,indent=2),flush=True)
  await b.close()
asyncio.run(main())
