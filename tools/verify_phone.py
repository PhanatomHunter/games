from pathlib import Path
from playwright.sync_api import sync_playwright
import json,time
R=Path(__file__).resolve().parents[1];S=R/'screenshots';S.mkdir(exist_ok=True)
report={'method':'Chromium software WebGL2, Android user-agent, actual touch events and original PERF test preset. Diagnostic harness renders the initial frame and explicit full-pipeline screenshot probes; other functional-test frames run original simulation/camera/streaming with draw submission suppressed to avoid software-GPU backpressure. Production draw loop, effects and quality settings are not reduced. Not a real-phone FPS test.','checks':{},'errors':[],'externalRequests':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
 ctx=b.new_context(viewport={'width':844,'height':390},device_scale_factor=1,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36')
 page=ctx.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.add_init_script('''(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(ts=>{if(window.flightQA&&!window.__nrDraw){window.__nrDraw=flightQA.pipe.draw;flightQA.pipe.draw=(...args)=>{const value=window.__nrDraw(...args);flightQA.pipe.draw=()=>{};return value}}cb(ts)})})()''')
 for pattern in ['http://**','https://**']:page.route(pattern,lambda route:(report['externalRequests'].append(route.request.url),route.abort()))
 def state():return page.evaluate('flightQA.report')
 def frames(n=3):page.wait_for_function('n=>flightQA.report.n>=n',arg=state()['n']+n,polling=100,timeout=180000)
 def tap(sel):page.locator(sel).tap(timeout=30000)
 def shot(name):
  # Freeze only continuous test frames while the software GPU/compositor captures.
  active=state()['loopActive'];page.evaluate('flightQA.renderer.setAnimationLoop(null);window.__nrDraw(flightQA.pose[0],0,0);flightQA.renderer.getContext().finish()')
  assert page.evaluate('flightQA.renderer.getContext().getError()')==0
  page.screenshot(path=str(S/(name+'.png')),timeout=120000)
  if active:page.evaluate('flightQA.renderer.setAnimationLoop(flightQA.render)')
 def check(name,value=True):assert value,(name,state());report['checks'][name]=True;print('PASS',name,flush=True)
 def center(sel,id):
  a=page.locator(sel).bounding_box();return {'id':id,'x':a['x']+a['width']/2,'y':a['y']+a['height']/2}
 page.goto((R/'Nightrook.html').as_uri()+'?qa&title&tier=PERF&backend=webgl2&profile=external',wait_until='load')
 page.wait_for_function('window.flightQA && !document.getElementById("load")',timeout=180000,polling=100)
 page.wait_for_function('!flightQA.report.loopActive',timeout=30000,polling=100)
 check('offlineBootAndIdleTitle',state()['tris']>1000);shot('phone-title')
 tap('#flyNow');frames(3);check('touchStart',state()['started']);shot('phone-landscape')
 cd=ctx.new_cdp_session(page)
 def event(kind,*points):cd.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':list(points)})
 j=center('#stick',1);boost=center('#boost',2);look={'id':3,'x':510,'y':168};before=state()
 event('touchStart',j);j['x']+=28;j['y']-=18;event('touchMove',j)
 event('touchStart',j,boost);event('touchStart',j,boost,look);look['x']+=42;event('touchMove',j,boost,look);frames(4);after=state()
 check('simultaneousSteerClimbBoostOrbit',after['input']['turn']>.2 and after['input']['rise']>.1 and 'boost' in after['held'] and after['camera']['orbit'] and after['heading']!=before['heading'])
 event('touchEnd',look);frames(1);check('cameraReleaseDoesNotStealStick',state()['input']['turn']>.2 and 'boost' in state()['held'])
 event('touchEnd');frames(2);check('allTouchRelease',state()['input']=={'turn':0,'rise':0} and 'boost' not in state()['held'])
 # Two-finger zoom without leaving held inputs behind.
 a={'id':4,'x':470,'y':150};c={'id':5,'x':560,'y':150}
 initialZoom=state()['camera']['zoom'];event('touchStart',a);event('touchStart',a,c);c['x']+=50;event('touchMove',a,c);event('touchEnd');frames(8)
 check('pinchZoom',abs(state()['camera']['zoom']-initialZoom)>.01)
 tap('#view');frames(18);check('firstPerson',state()['camera']['first']);shot('phone-first-person')
 tap('#view');frames(18);check('thirdPerson',not state()['camera']['first'])
 tap('#pilot');frames(6);check('autopilot',state()['auto'] and state()['target'] is not None)
 j=center('#stick',6);event('touchStart',j);j['x']-=28;event('touchMove',j);frames(1);event('touchCancel');frames(2)
 check('manualOverrideAndPointerCancel',not state()['auto'] and state()['input']=={'turn':0,'rise':0})
 tap('#menu');page.wait_for_function('flightQA.report.paused && !flightQA.report.loopActive',timeout=30000,polling=100)
 before=state()['n'];page.wait_for_timeout(300);check('idlePause',state()['n']==before)
 page.locator('#phoneSize').fill('115');page.locator('#phoneLeft').check();tap('#resume');frames(2)
 check('adjustableAndLeftHanded',page.locator('#stick').bounding_box()['x']>page.locator('#boost').bounding_box()['x'])
 # Rotation during held movement must clear state and keep controls in bounds.
 j=center('#stick',7);event('touchStart',j);j['x']+=28;event('touchMove',j);frames(1)
 page.set_viewport_size({'width':390,'height':844});event('touchEnd');frames(2)
 check('rotationClearsMovement',state()['input']=={'turn':0,'rise':0});shot('phone-portrait')
 for w,h in [(390,844),(360,800),(667,375),(844,390)]:
  page.set_viewport_size({'width':w,'height':h});frames(1)
  rects=page.evaluate('''()=>[...document.querySelectorAll('header nav button,#touch button,#stick,#pilot')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{let r=e.getBoundingClientRect();return {id:e.id,x:r.x,y:r.y,w:r.width,h:r.height}})''')
  for r in rects:
   assert r['w']>=43.9 and r['h']>=43.9,(w,h,r)
   assert r['x']>=-1 and r['y']>=-1 and r['x']+r['w']<=w+1 and r['y']+r['h']<=h+1,(w,h,r)
 check('fourViewports44pxBounds')
 # Pause preview time-of-day wakes and then returns to sleep.
 tap('#menu');page.wait_for_function('!flightQA.report.loopActive',timeout=30000,polling=100)
 tap('#phoneTime');page.wait_for_function('flightQA.report.period==="Day"',timeout=5000,polling=100)
 page.wait_for_function('!flightQA.report.transition && !flightQA.report.loopActive',timeout=180000,polling=100)
 check('pausedDayTransition');shot('phone-settings')
 tap('#resume');frames(2);shot('phone-day')
 # Land on the retained authored rooftop start. This uses the real Land action.
 tap('#menu');tap('#home');page.goto((R/'Nightrook.html').as_uri()+'?qa&tier=PERF&backend=webgl2&profile=external&start=rooftops',wait_until='load')
 page.wait_for_function('window.flightQA && flightQA.report.n>0',timeout=180000,polling=100)
 tap('#go');frames(1);tap('#perch');page.wait_for_function('flightQA.report.travel==="walk"',timeout=180000,polling=100)
 check('realRooftopLanding',state()['support'] is not None);shot('phone-walking')
 j=center('#stick',8);before=state();event('touchStart',j);j['y']-=30;event('touchMove',j);frames(5);event('touchEnd');frames(1)
 check('touchWalking',state()['distance']>before['distance'])
 tap('#boost');frames(3);check('touchTakeoff',state()['travel']=='fly')
 tap('#menu');page.reload();page.wait_for_function('window.flightQA',timeout=180000,polling=100)
 check('preferencesReload',page.locator('#phoneSize').input_value()=='115' and page.locator('#phoneLeft').is_checked())
 check('noBrowserErrors',not report['errors']);check('noExternalRequests',not report['externalRequests'])
 report['finalSample']=state();b.close()
report['status']='PASS';(R/'phone-verification.json').write_text(json.dumps(report,indent=2)+'\n');print('ALL PHONE CHECKS PASS',flush=True)
