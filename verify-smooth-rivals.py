import asyncio,json,sys
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
  page=await b.new_page(viewport={'width':1000,'height':680});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.add_init_script('''localStorage.setItem('dust-ridge-v1',JSON.stringify({quality:0,autoQuality:false,sound:false}));localStorage.setItem('ani-drive-career-v1',JSON.stringify({version:1,coins:5000,owned:['expedition','scout','veloce','nomad'],selected:'veloce'}));const old=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_TEXTURE_SIZE?2048:old.call(this,p)}''')
  offline='--offline' in sys.argv
  url='file:///home/user/ani-drive/ANI-DRIVE.html?inspect' if offline else 'http://127.0.0.1:8505/?inspect'
  await page.goto(url,wait_until='domcontentloaded',timeout=120000)
  await page.wait_for_function('!!window.aniDrive && aniDrive.plusReady',timeout=110000)
  await page.evaluate('window.requestAnimationFrame=()=>0')
  print('READY',flush=True)
  await page.evaluate("aniDrive.command('level:level-1')")
  motion=await page.evaluate('''()=>{aniDrive.update(3.1,true);const d=aniDrive.race.director,start=d.cars.map(c=>({x:c.x,z:c.z})),changed={height:0,pitch:0,roll:0,wheels:0},prior=d.cars.map(c=>({...c,drawLift:[...c.drawLift]}));let maxSteer=0,maxYawAcceleration=0,maxSubframePositionStep=0,invalid=0,maxGroundError=0;
   for(let i=0;i<2400;i++){const oldTicks=d.ticks;aniDrive.update(1/120,true);for(const c of d.cars){const p=prior[c.id];if(d.ticks===oldTicks){if(Math.abs(c.drawY-p.drawY)>1e-8)changed.height++;if(Math.abs(c.drawPitch-p.drawPitch)>1e-8)changed.pitch++;if(Math.abs(c.drawRoll-p.drawRoll)>1e-8)changed.roll++;if(c.drawLift.some((v,j)=>Math.abs(v-p.drawLift[j])>1e-8))changed.wheels++}maxSubframePositionStep=Math.max(maxSubframePositionStep,Math.hypot(c.drawX-p.drawX,c.drawZ-p.drawZ));if(d.ticks!==oldTicks){maxSteer=Math.max(maxSteer,Math.abs(c.steer-p.steer));maxYawAcceleration=Math.max(maxYawAcceleration,Math.abs(c.yawRate-p.yawRate)/.05)}if(!d.navigation.grid.passable(c.x,c.z))invalid++;maxGroundError=Math.max(maxGroundError,Math.abs(c.y-d.heights.smooth(c.x,c.z)));Object.assign(p,c);p.drawLift=[...c.drawLift]}}
   const graphics=aniDrive.rivalGraphics,poses=d.cars.map(c=>{const p=graphics.pose(c);return {finite:[...p.body,...p.wheel,...p.lift].every(Number.isFinite),renderHeight:p.body[13],drawHeight:c.drawY,articulation:[...p.lift]}});
   const r=stage.renderer,c=d.cars[0],view=stage.camera.get(r.aspect,0,0,false,false);view.eye=[c.x+8,c.y+4,c.z+10];view.focus=[c.x,c.y+.8,c.z];view.fov=.8;view.cabin=false;r.render(view,0,false);
   return {changedBetweenTicks:changed,maxSteerStep:maxSteer,maxYawAcceleration,maxSubframePositionStep,maxGroundError,blockedSamples:invalid,poses,cars:d.cars.map((c,i)=>({moved:Math.hypot(c.x-start[i].x,c.z-start[i].z),mode:c.mode,speed:c.speed})),glError:r.gl.getError(),navigation:d.navigation.complete}}
  ''')
  assert motion['glError']==0 and motion['navigation'] and motion['blockedSamples']==0,motion
  assert all(c['moved']>15 for c in motion['cars']),motion
  assert all(n>100 for n in motion['changedBetweenTicks'].values()),motion
  assert all(p['finite'] and abs(p['renderHeight']-p['drawHeight'])<.0001 for p in motion['poses']),motion
  assert motion['maxSteerStep']<=.09501 and motion['maxYawAcceleration']<=14.001,motion
  assert motion['maxSubframePositionStep']<.12,motion
  await page.screenshot(path='/home/user/ani-drive/smooth-rivals.png',timeout=60000)
  before=await page.evaluate('aniDrive.race.director.elapsed')
  await page.evaluate("aniDrive.open('garage');aniDrive.update(.25,true)")
  assert await page.evaluate('aniDrive.race.director.elapsed')==before
  await page.evaluate("aniDrive.command('return')")
  await page.set_viewport_size({'width':390,'height':844})
  await page.evaluate("aniDrive.open('championship')")
  mobile=await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth,english:!/[\\uac00-\\ud7a3]/.test(document.body.innerText)})')
  assert mobile['width']==390 and mobile['english'],mobile
  assert not errors,errors
  result={'url':url,'motion':motion,'pause':'PASS','mobile':mobile,'errors':errors,'method':'Software WebGL, original Low preset and test-only 2048 texture cap. RAF frozen after load. 2400 synthetic 120Hz updates (20 seconds) with a parked player, rival body/wheel matrix checks, one rendered race close-up. Not human playtesting or real-phone FPS proof.'}
  Path('smooth-offline-results.json' if offline else 'smooth-browser-results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2),flush=True)
  await b.close()
asyncio.run(main())
