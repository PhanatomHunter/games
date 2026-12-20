import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
INIT='''
localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));
localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:50,owned:['expedition','scout'],selected:'scout'}));
const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)};
'''
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':1100,'height':700});errors=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
  await page.add_init_script(INIT)
  await page.goto('http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded')
  await page.wait_for_function('!!window.aniDrive',timeout=100000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True)
  await page.evaluate('aniDrive.start(0)')
  drive=await page.evaluate('''()=>{const a=aniDrive,e=stage.core.e;const start=[stage.core.s[0],stage.core.s[2]];for(let i=0;i<240;i++){e.advance(1/60,1,0,0,0);a.update(1/60,true)}return {start,end:[stage.core.s[0],stage.core.s[2]],distance:a.save.distance,speed:a.save.topSpeed,coins:a.save.coins,state:stage.state}}''')
  assert drive['state']=='drive' and drive['distance']>1,drive
  print('DRIVE',drive,flush=True)
  await page.evaluate("aniDrive.command('race:mesa-sprint')")
  await page.evaluate('aniDrive.update(3.1,true)')
  await page.evaluate('stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,false,false),0,false)')
  await page.screenshot(path='/home/user/ani-drive/race.png',timeout=60000)
  race=await page.evaluate('''()=>{const a=aniDrive,r=a.race;const before=a.save.coins;for(const p of r.points){stage.core.e.spawnAt(p.x,p.z,0);a.update(.1,true)}return {finished:a.race===null,wins:a.save.wins,earned:a.save.coins-before,best:a.save.best['mesa-sprint']}}''')
  assert race['finished'] and race['wins']==1 and race['earned']>=320,race
  print('RACE',race,flush=True)
  await page.evaluate('aniDrive.start(4)')
  frontier=await page.evaluate('({x:stage.core.s[0],z:stage.core.s[2],visited:aniDrive.save.visited,tiles:stage.renderer.land.cache.size})')
  assert abs(frontier['x']-2100)<2 and 'ember' in frontier['visited'],frontier
  print('FRONTIER',frontier,flush=True)
  await page.evaluate('aniDrive.update(.1,true);stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,false,false),0,false)')
  await page.screenshot(path='/home/user/ani-drive/frontier.png',timeout=60000)
  await page.evaluate("aniDrive.open('missions')")
  await page.screenshot(path='/home/user/ani-drive/missions.png',timeout=60000)
  await page.set_viewport_size({'width':390,'height':844})
  await page.evaluate("aniDrive.open('garage')")
  await page.screenshot(path='/home/user/ani-drive/mobile-garage.png',timeout=60000)
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth})')
  assert mobile['width']==mobile['viewport'],mobile
  print('MOBILE',mobile,flush=True)
  result={'drive':drive,'race':race,'frontier':frontier,'mobile':mobile,'errors':errors,'method':'Software WebGL with emulated 2048 max texture size and original Low preset. Scheduling frozen after ready; original WASM physics advanced deterministically. Race gates checked by synthetic positions, not a full human-driven traversal.'}
  Path('/home/user/ani-drive/gameplay-results.json').write_text(json.dumps(result,indent=2));print('ERRORS',errors,flush=True)
  await b.close()
asyncio.run(main())
