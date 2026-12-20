import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await browser.new_page(viewport={'width':1100,'height':700})
  errors=[];bad=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
  page.on('response',lambda r:bad.append([r.status,r.url]) if r.status>=400 else None)
  # Test-only smaller software GPU profile; delivery settings are untouched.
  await page.add_init_script('''
   localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));
   const original=WebGL2RenderingContext.prototype.getParameter;
   WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:original.call(this,p)};
  ''')
  await page.goto('file:///home/user/ani-drive/ANI-DRIVE.html?inspect',wait_until='domcontentloaded',timeout=120000)
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=100000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  ready=await page.evaluate('({title:document.title,state:stage.state,coins:aniDrive.save.coins,body:document.body.dataset.state,webgl:!!stage.renderer.gl,torque:stage.core.e.tuningValue(0),hubCards:document.querySelectorAll(".ani-hubcard").length})')
  assert ready['webgl'] and ready['torque']==1 and ready['hubCards']==3 and ready['body']=='home',ready
  print('READY',ready,flush=True)
  await page.evaluate("aniDrive.save.owned.push('veloce');aniDrive.equip('veloce');stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)")
  detail=await page.evaluate('({triangles:stage.renderer.truck.count/3,glError:stage.renderer.gl.getError()})')
  assert detail['triangles']==358346 and detail['glError']==0,detail
  await page.evaluate("aniDrive.command('level:level-1')")
  navigation=await page.evaluate('({complete:aniDrive.race.navigation.complete,rivals:aniDrive.race.director.cars.length,navigation:aniDrive.race.director.stats.navigation})')
  assert navigation['complete'] and navigation['navigation'] and navigation['rivals']==2,navigation
  await page.evaluate("aniDrive.command('return')")
  await page.set_viewport_size({'width':390,'height':844})
  await page.wait_for_timeout(250)
  await page.evaluate('stage.renderer.resize();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)')
  await page.wait_for_timeout(300)
  await page.screenshot(path='/home/user/ani-drive/championship-mobile-home.png',timeout=60000)
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth,canvas:[stage.renderer.gl.canvas.width,stage.renderer.gl.canvas.height]})')
  assert mobile['width']==mobile['viewport'],mobile
  await page.evaluate("aniDrive.open('championship')")
  assert await page.locator('.ani-level').count()==12
  await page.evaluate("aniDrive.open('workshop')")
  assert await page.locator('.ani-upgradegrid .ani-card').count()==3
  assert not errors and not bad,(errors,bad)
  result={'ready':ready,'detailedModel':detail,'navigation':navigation,'mobile':mobile,'errors':errors,'httpErrors':bad,'method':'File URL; original Low preset, software WebGL and test-only emulated 2048 texture capability. RAF frozen after initial load; manual mobile home render. Not an actual phone benchmark.'}
  Path('/home/user/ani-drive/offline-results.json').write_text(json.dumps(result,indent=2)+'\n')
  print('OFFLINE',json.dumps(result),flush=True)
  await browser.close()
asyncio.run(main())
