from pathlib import Path
import json,hashlib,subprocess,sys,urllib.request,socket
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];report={'checks':{},'errors':[]}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
# Functional preservation, not merely asset existence.
unchanged=['battle.js','models.js','director.js','cels.js','grade.js','volumes.js','sunlight.js','effects.js','detonation.js','shrapnel.js','sound.js','score.js','motors.js','powder.js','foundry.js','foundry.bin','grenade.glb','title.webp','title.css','terrain.js','riverside.js','surface.js','portrait.js','badge.js','arcade.js']
assert all(sha(R/'source'/p)==sha(R/'original/src'/p) for p in unchanged)
assert sha(R/'native/core.wasm')==sha(R/'original/build/core.wasm')
report['checks']['unchangedSimulationAssetsShadersAudio']=unchanged+['core.wasm']
# Fresh local launcher serves exact final bytes and exposes no source files.
sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
p=subprocess.Popen([sys.executable,'start_play.py','--no-browser','--port',str(port)],cwd=R,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
try:
 lines=[]
 while True:
  line=p.stdout.readline();lines.append(line)
  if 'Ctrl+C' in line:break
  if not line:raise RuntimeError('Launcher failed: '+''.join(lines))
 base='http://127.0.0.1:'+str(port)
 assert hashlib.sha256(urllib.request.urlopen(base+'/MetalSug4D.html').read()).hexdigest()==sha(R/'MetalSug4D.html')
 for path in ['/source/main.js','/start_play.py','/../README.txt']:
  try:urllib.request.urlopen(base+path);raise AssertionError('Source exposed')
  except urllib.error.HTTPError as e:assert e.code==404
 report['checks']['localLauncherExactBytesAndRestrictedRoutes']=True
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
  ctx=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
  page=ctx.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
  page.add_init_script('window.requestAnimationFrame=cb=>(window.__nextFrame=cb,1);')
  page.goto(base+'/MetalSug4D.html#8');page.wait_for_selector('[data-ready=true]',timeout=120000)
  assert page.locator('#rtsTouchCommands').is_visible()
  for el in page.locator('#rtsTouchCommands button').all():
   box=el.bounding_box();assert box['height']>=44 and box['width']>=44
  state=page.evaluate('''()=>{
    const before=missionReport();
    document.querySelector('[data-command="select"]').click();
    const selected=missionReport().selected.length;
    document.querySelector('[data-command="stop"]').click();
    document.querySelector('[data-command="ally"]').click();
    document.querySelector('[data-command="slug"]').click();
    const after=missionReport();document.querySelector('[data-command="slug"]').click();
    return {before,after,selected,resourcesAfterExtra:missionReport().resources};
  }''')
  assert state['selected']>0
  assert len(state['after']['units'])==len(state['before']['units'])+1
  assert state['after']['resources']==state['before']['resources']-100
  assert state['resourcesAfterExtra']==state['after']['resources']
  page.reload();page.wait_for_selector('[data-ready=true]',timeout=120000)
  tank=page.evaluate("""()=>{let before=missionReport();document.querySelector('[data-command=slug]').click();let after=missionReport();document.querySelector('[data-command=ally]').click();return {before,after,end:missionReport()};}""")
  assert len(tank['after']['units'])==len(tank['before']['units'])+1
  assert tank['after']['resources']==tank['before']['resources']-300
  assert tank['end']['resources']==tank['after']['resources']
  report['checks']['largeRTSTouchCommandsRecruitCostsAndNoOverspend']=True
  page.screenshot(path=str(R/'screenshots/final-strategy.png'),timeout=120000)
  # Final counter placement and original GL scene remain valid.
  page.evaluate("document.querySelector('[data-mode=\"1\"]').click();window.__nextFrame(performance.now()+100);")
  assert page.evaluate("document.getElementById('game').getContext('webgl2').getError()") == 0
  page.screenshot(path=str(R/'screenshots/final-landscape.png'),timeout=120000)
  # Touch-preference default and final phone UI size, including portrait.
  page.set_viewport_size({'width':390,'height':844})
  page.evaluate('window.__nextFrame(performance.now()+200)')
  page.screenshot(path=str(R/'screenshots/final-portrait.png'),timeout=120000)
  page.evaluate("document.getElementById('pause').click()")
  page.screenshot(path=str(R/'screenshots/phone-settings.png'),timeout=120000)
  assert page.locator('#controlSize').input_value()=='100'
  assert page.locator('#phoneSettings').is_visible()
  assert not report['errors'],report['errors']
  b.close()
finally:p.terminate();p.wait(timeout=10)
report['status']='PASS';report['sha256']=sha(R/'MetalSug4D.html');report['bytes']=(R/'MetalSug4D.html').stat().st_size
(R/'final-verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2),flush=True)
