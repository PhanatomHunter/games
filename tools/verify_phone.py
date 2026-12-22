from pathlib import Path
import json,time
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];O=R/'screenshots';O.mkdir(exist_ok=True)
report={'method':'Offline Chromium software WebGL2, touch emulation. Not real-phone FPS testing. Original renderer software-GPU fallback unchanged.','checks':{},'errors':[],'externalRequests':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
 ctx=b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,device_scale_factor=1)
 p=ctx.new_page();p.on('pageerror',lambda e:report['errors'].append(str(e)))
 p.route('https://**',lambda route:(report['externalRequests'].append(route.request.url),route.abort()))
 p.route('http://**',lambda route:(report['externalRequests'].append(route.request.url),route.abort()))
 s=lambda:p.evaluate('missionReport()')
 def wait(dt=.1):p.wait_for_function('(t)=>missionReport().time>=t',arg=s()['time']+dt,timeout=120000)
 def tap(sel):p.locator(sel).tap(timeout=20000)
 def shot(name):p.screenshot(path=str(O/(name+'.png')),timeout=120000)
 def center(sel,id):
  r=p.locator(sel).bounding_box();return {'id':id,'x':r['x']+r['width']/2,'y':r['y']+r['height']/2}
 p.goto((R/'MetalSug4D.html').as_uri(),wait_until='load');p.wait_for_selector('[data-ready=true]',timeout=120000)
 assert s()['title'];shot('phone-title');report['checks']['offlineBoot']=True
 tap('#deploy');wait(.15);shot('phone-landscape')
 assert s()['frozenSceneryTransforms']>0
 # Board / exit, jump, grenade: actual touch buttons, original gameplay.
 tap('[data-act=mount]');wait(.1);assert s()['mounted'];tap('[data-act=mount]');wait(.1);assert not s()['mounted']
 tap('[data-act=jump]');wait(.05);assert s()['position'][1]>0
 tap('[data-act=grenade]');wait(.1);assert s()['bombs']==4
 report['checks']['boardExitJumpGrenade']=True
 cd=ctx.new_cdp_session(p)
 def event(typ,points):cd.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':points})
 j=center('#stick',1);f=center('[data-act=fire]',2);before=s()
 event('touchStart',[j]);event('touchStart',[j,f]);j['x']+=35;event('touchMove',[j,f]);wait(.6);event('touchEnd',[]);wait(.15);after=s()
 assert after['position'][0]>before['position'][0]+1 and after['bulletsFired']>before['bulletsFired']
 wait(.2);assert s()['bulletsFired']==after['bulletsFired'];assert s()['position'][0]==after['position'][0]
 report['checks']['simultaneousMoveFireRelease']=True
 # Pause fully idles JS loop, settings save, mirrored controls.
 tap('#pause');p.wait_for_function('missionReport().paused && !missionReport().framePending',timeout=30000);a=s();assert a['paused'] and not a['framePending']
 p.wait_for_timeout(400);assert s()['time']==a['time']
 p.locator('#controlSize').fill('115');p.locator('#leftHanded').check()
 tap('#resume');wait(.1)
 assert p.locator('#stick').bounding_box()['x']>p.locator('#actions').bounding_box()['x']
 report['checks']['idlePauseAndLeftHanded']=True
 # All view modes still render and both original graphics styles stay selectable.
 for mode in range(1,9):
  tap('[data-mode="%d"]'%mode);wait(1.15);a=s();assert a['mode']==mode
  assert a['triangles']>1000
  if mode in (4,8):shot('phone-view-%d'%mode)
 report['checks']['allEightModes']=True
 assert not p.locator('#stick').is_visible()
 tap('[data-mode="4"]');wait(1.15)
 before=s()['yaw'];event('touchStart',[{'id':5,'x':420,'y':140}]);event('touchMove',[{'id':5,'x':480,'y':130}]);event('touchEnd',[]);wait(.1)
 assert s()['yaw']>before+.2;report['checks']['touchLook']=True
 before=s()['pixel'];tap('#style');wait(.8);assert s()['pixel']!=before;report['checks']['styleToggle']=True
 # Portrait and narrow landscape layouts: touch targets, scrollable modes, rotation.
 for width,height in [(390,844),(360,800),(667,375),(844,390)]:
  p.set_viewport_size({'width':width,'height':height});wait(.15)
  bounds=p.evaluate('''()=>[...document.querySelectorAll('#actions button,#stick,#controls button')].filter(e=>e.getClientRects().length).map(e=>{let r=e.getBoundingClientRect();return {id:e.id||e.dataset.act,x:r.x,y:r.y,w:r.width,h:r.height}})''')
  for r in bounds:
   assert r['x']>=-1 and r['y']>=-1 and r['x']+r['w']<=width+1 and r['y']+r['h']<=height+1,(width,height,r)
   assert r['w']>=43 and r['h']>=43,r
  if width==390:shot('phone-portrait')
 report['checks']['fourViewportBoundsAnd44pxTargets']=True
 # Pointer cancellation and resizing while fire is held must not leave stuck input.
 f=center('[data-act=fire]',7);event('touchStart',[f]);wait(.1);event('touchCancel',[]);wait(.15);n=s()['bulletsFired'];wait(.2);assert s()['bulletsFired']==n
 report['checks']['pointerCancel']=True
 tap('#pause');p.reload();p.wait_for_selector('[data-ready=true]',timeout=120000)
 assert p.locator('#controlSize').input_value()=='115' and p.locator('#leftHanded').is_checked()
 assert s()['title'] and not s()['framePending'];report['checks']['preferenceReloadAndIdleTitle']=True
 # Restore defaults for screenshots/user package; saves here are test-context only.
 assert not report['errors'],report['errors'];assert not report['externalRequests'],report['externalRequests']
 b.close()
report['status']='PASS';(R/'phone-verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2),flush=True)
