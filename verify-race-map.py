import asyncio,json,sys
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':1100,'height':740});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.add_init_script('''localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:5000,owned:['expedition','scout','veloce','nomad'],selected:'veloce'}));const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)}''')
  offline='--offline' in sys.argv
  await page.goto('file:///home/user/ani-drive/ANI-DRIVE.html?inspect' if offline else 'http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded',timeout=120000)
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=110000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True)
  red=await page.evaluate('({model:stage.renderer.modelKind,triangles:stage.renderer.truck.count/3,glError:stage.renderer.gl.getError()})')
  assert red['triangles']==358346 and red['glError']==0,red
  await page.screenshot(path='race-map-red-home.png',timeout=60000)
  await page.evaluate("for(let i=1;i<8;i++)aniDrive.save.levels['level-'+i]={stars:1,place:3,best:140};aniDrive.command('level:level-8')")
  race=await page.evaluate('''()=>{const r=aniDrive.race;aniDrive.update(3.1,true);for(let i=0;i<1200;i++)aniDrive.update(1/60,true);stage.survey.guidance();const renderer=stage.renderer;renderer.render(stage.camera.get(renderer.aspect,0,0,false,false),0,false);stage.survey.radar.draw(.016);return {laps:r.spec.laps,gates:r.spec.gatesPerLap,pace:r.director.cars.map(c=>({kind:c.kind,pace:c.pace,speed:c.speed})),focus:stage.survey.focus.title,hud:document.querySelector('#ani-raceprogress').textContent,nav:document.querySelector('.nav-count').innerText}}''')
  assert race['laps']==2 and race['pace'][1]['pace']>race['pace'][0]['pace'] and 'RACE GATE' in race['focus'],race
  warning=await page.evaluate('''()=>{const s=stage.core.s,oldSpeed=s[13],oldYaw=s[40],r=aniDrive.race,aim=r.mapRoutes[0].find(p=>Math.hypot(p.x-s[0],p.z-s[2])>8)||r.points[0];s[13]=6;s[40]=Math.atan2(aim.x-s[0],aim.z-s[2])+Math.PI;for(let i=0;i<15;i++)aniDrive.update(.1,true);const shown=!document.querySelector('#raceAlert').hidden;s[13]=oldSpeed;s[40]=oldYaw;aniDrive.update(.01,true);return {shown,cleared:document.querySelector('#raceAlert').hidden}}''')
  assert warning['shown'] and warning['cleared'],warning
  await page.keyboard.press('Tab')
  await page.wait_for_timeout(250)
  full=await page.evaluate('''()=>{stage.survey.draw();const c=stage.survey.raceCanvas,p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let painted=0;for(let i=3;i<p.length;i+=4)if(p[i])painted++;return {state:stage.state,title:document.querySelector('.map-title h2').textContent,score:document.querySelector('#mapScore').textContent,card:document.querySelector('#raceMapCard').innerText,info:document.querySelector('#mapInfo').textContent,paintedPixels:painted,hiddenFlags:stage.survey.flags.every(e=>e.hidden),glError:stage.renderer.gl.getError()}}''')
  assert 'LAP 1 / 2' in full['card'] and full['state']=='survey' and full['title']=='Race map' and full['score']=='LAP 1/2' and full['paintedPixels']>1000 and full['hiddenFlags'] and full['glError']==0,full
  await page.screenshot(path='race-map-desktop.png',timeout=60000)
  assert await page.locator('#ani-root').evaluate('(e)=>getComputedStyle(e).display')=='none'
  before=await page.evaluate('aniDrive.race.elapsed')
  await page.evaluate('aniDrive.update(.25,false)')
  assert await page.evaluate('aniDrive.race.elapsed')==before
  await page.evaluate('aniDrive.race.index=aniDrive.race.spec.gatesPerLap;stage.survey.dirty=true;stage.survey.draw()')
  assert await page.locator('#mapScore').inner_text()=='LAP 2/2'
  # Mobile overview retains the complete race UI with the map open.
  await page.set_viewport_size({'width':390,'height':844})
  await page.evaluate('stage.renderer.resize();stage.survey.draw()')
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth,card:document.querySelector("#raceMapCard").getBoundingClientRect().toJSON(),lap:document.querySelector("#mapScore").textContent})')
  assert mobile['width']==390 and mobile['lap']=='LAP 2/2' and mobile['card']['right']<=390,mobile
  await page.screenshot(path='race-map-mobile.png',timeout=60000)
  await page.keyboard.press('Tab')
  await page.evaluate("async()=>{await aniDrive.command('return');await aniDrive.startLevel('level-3')}")
  await page.keyboard.press('Tab')
  await page.evaluate('stage.survey.draw()')
  reverse=await page.evaluate('({reverse:aniDrive.race.spec.name,lap:document.querySelector("#mapScore").textContent,glError:stage.renderer.gl.getError()})')
  assert reverse['lap']=='LAP 1/1' and reverse['glError']==0,reverse
  await page.keyboard.press('Tab')
  await page.evaluate("async()=>{await aniDrive.command('return');await aniDrive.start(0)}")
  await page.keyboard.press('Tab')
  free=await page.evaluate('''()=>{stage.survey.draw();return {hidden:stage.survey.raceCanvas.hidden,title:document.querySelector('.map-title h2').textContent,label:document.querySelector('#survey').getAttribute('aria-label'),glError:stage.renderer.gl.getError()}}''')
  assert free['hidden'] and free['title']=='Expedition map' and free['glError']==0,free
  assert not errors,errors
  result={'wrongWayWarning':warning,'redCar':red,'race':race,'fullMap':full,'mobile':mobile,'reverse':reverse,'freeRoamRestored':free,'errors':errors,'method':'Software WebGL Low, test-only 2048 texture capability; RAF frozen after load. 20-second synthetic race plus a wrong-way heading/speed fixture, real Tab map interaction/manual map renders. Lap 2 and unlocks set as fixtures. Final file URL when --offline is used; not real-phone FPS proof.'}
  Path('race-map-offline-results.json' if offline else 'race-map-browser-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2),flush=True)
  await b.close()
asyncio.run(main())
