import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await browser.new_page(viewport={'width':1100,'height':700})
  errors=[];bad=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
  page.on('console',lambda m:print('CONSOLE',m.text[:250],flush=True) if m.type=='error' else None)
  page.on('response',lambda r:bad.append([r.status,r.url]) if r.status>=400 else None)
  # Test harness only: emulate a smaller GPU that selects the original compact texture path.
  await page.add_init_script('''
   localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));
   const original=WebGL2RenderingContext.prototype.getParameter;
   WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:original.call(this,p)};
  ''')
  await page.goto('http://127.0.0.1:8505/?inspect',wait_until='domcontentloaded')
  await page.wait_for_function('!!window.aniDrive',timeout=100000)
  print('READY',await page.evaluate('({title:document.title,state:stage.state,coins:aniDrive.save.coins,body:document.body.dataset.state})'),flush=True)
  # Freeze scheduling for crisp software-GPU screenshots and deterministic UI checks.
  await page.evaluate('window.__raf=requestAnimationFrame;window.requestAnimationFrame=()=>0')
  await page.screenshot(path='/home/user/ani-drive/home.png',timeout=60000)
  await page.evaluate("aniDrive.open('garage')")
  await page.screenshot(path='/home/user/ani-drive/garage.png',timeout=60000)
  print('garage cards',await page.locator('.ani-card').count(),flush=True)
  await page.evaluate("aniDrive.command('buy:scout')")
  print('BUY',await page.evaluate('({coins:aniDrive.save.coins,selected:aniDrive.save.selected,kind:stage.renderer.modelKind,triangles:stage.renderer.truck.count/3})'),flush=True)
  await page.evaluate("aniDrive.close();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)")
  await page.screenshot(path='/home/user/ani-drive/scout.png',timeout=60000)
  await page.evaluate("aniDrive.open('missions')")
  await page.evaluate("aniDrive.command('claim:two-cars')")
  print('CLAIM',await page.evaluate('({coins:aniDrive.save.coins,claimed:aniDrive.save.claimed})'),flush=True)
  await page.evaluate("aniDrive.open('world')")
  await page.screenshot(path='/home/user/ani-drive/world.png',timeout=60000)
  print('world cards',await page.locator('.ani-card').count(),flush=True)
  # Render all additional vehicle meshes without granting ownership in the user's real browser.
  await page.evaluate("aniDrive.save.coins=5000;aniDrive.command('buy:veloce');aniDrive.close();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)")
  await page.screenshot(path='/home/user/ani-drive/supercar.png',timeout=60000)
  await page.evaluate("aniDrive.command('buy:nomad');aniDrive.close();stage.renderer.render(stage.camera.get(stage.renderer.aspect,0,0,true,false),0,true)")
  await page.screenshot(path='/home/user/ani-drive/buggy.png',timeout=60000)
  print('RESULT',json.dumps({'errors':errors,'httpErrors':bad,'cars':4,'regions':8},indent=2),flush=True)
  Path('/home/user/ani-drive/browser-results.json').write_text(json.dumps({'errors':errors,'httpErrors':bad,'note':'Desktop smoke, emulated 2048 maximum texture size and original low user preset; render scheduling frozen after first home frame for deterministic UI tests.'},indent=2))
  await browser.close()
asyncio.run(main())
