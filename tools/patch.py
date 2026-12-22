"""Minimal device/input and allocation patch. Simulation/renderer/quality unchanged."""
from pathlib import Path
import shutil
R=Path(__file__).resolve().parents[1]
for p in (R/'original/source').rglob('*'):
 if p.is_file() and p.suffix in ['.js','.mjs','.css','.html','.cpp','.hpp','.rs']:
  out=R/'work'/p.relative_to(R/'original/source');out.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,out)
S=R/'work/Nightrook/src'
def patch(file,old,new):
 p=S/file;s=p.read_text();assert s.count(old)==1,(file,old[:70],s.count(old));p.write_text(s.replace(old,new))
patch('main.js',"import {openRuntime,bindPanel} from './engine/runtime.js'","import {openRuntime,bindPanel} from './engine/runtime.js'\nimport {phoneControls} from './phone.js'")
patch('main.js'," const keys=new Set(),input={turn:0,rise:0},pos=new V(),origin=new V()"," const keys=new Set(),input={turn:0,rise:0},pos=new V(),origin=new V(),frameShift=new V(),frameFrom=new V()\n let phone=null,loopActive=false\n const compassMedia=matchMedia('(max-width:840px)')\n let lastVelocity='',lastAltitude=''\n const flockForward=[4.8,4.05,6.7,7.3,10.2],flockSide=[-2.37,2.2,-1.23,1.28,.15],flockHeight=[.19,.26,1.45,1.81,2.02]")
patch('main.js'," function release(){drag=null;input.turn=input.rise=0;$('stick').firstChild.style.transform=''}"," function release(){drag=null;input.turn=input.rise=0;$('stick').firstChild.style.transform='';phone?.reset()}")
patch('main.js',' const dif=new V()',' const dif=frameShift.set(0,0,0)') if False else None
# Indentation is significant only to the patch matcher.
patch('main.js','  const dif=new V()','  const dif=frameShift.set(0,0,0)')
patch('main.js','  const from=pos.clone()','  const from=frameFrom.copy(pos)')
p=S/'main.js';s=p.read_text();assert s.count('...pos.toArray()')==3;s=s.replace('...pos.toArray()','pos.x,pos.y,pos.z');s=s.replace('[4.8,4.05,6.7,7.3,10.2][i]','flockForward[i]').replace('[-2.37,2.2,-1.23,1.28,.15][i]','flockSide[i]').replace('[.19,.26,1.45,1.81,2.02][i]','flockHeight[i]');p.write_text(s)
patch('main.js',"  $('velocity').textContent=Math.round(speed*3.6);$('altitude').textContent=Math.round(pos.y+origin.y+126.3)","  const velocityText=String(Math.round(speed*3.6)),altitudeText=String(Math.round(pos.y+origin.y+126.3))\n  if(velocityText!==lastVelocity){$('velocity').textContent=velocityText;lastVelocity=velocityText}\n  if(altitudeText!==lastAltitude){$('altitude').textContent=altitudeText;lastAltitude=altitudeText}")
patch('main.js',"  $('belt').style.transform='translateX('+(-((view.bearing*180/PI%360+360)%360)*2.8)+'px)'","  if(!compassMedia.matches)$('belt').style.transform='translateX('+(-((view.bearing*180/PI%360+360)%360)*2.8)+'px)'")
# Stop the original idle polling, but keep paused time-of-day previews animated.
patch('main.js',' function frame(now){'," function wake(){if(!loopActive){loopActive=true;last=0;renderer.setAnimationLoop(frame)}}\n function sleep(){if(loopActive){loopActive=false;renderer.setAnimationLoop(null)}}\n function frame(now){")
patch('main.js','  if(runtime.backend.lost||document.hidden||(lobby&&shown))return','  if(runtime.backend.lost||document.hidden||(lobby&&shown)){sleep();return}')
patch('main.js','   if(solar.active){solar.update(now);runtime.preview()}','   if(solar.active){solar.update(now);runtime.preview()}else sleep()')
patch('main.js','  if(lobby){showLobby(false);audio.pause(false);', '  wake();if(lobby){showLobby(false);audio.pause(false);')
patch('main.js',"  }else{$('settings').close();if(!lobby)$('game').focus();last=performance.now()}","  }else{$('settings').close();if(!lobby)$('game').focus();last=performance.now()}\n  wake()")
patch('main.js','  solar.next(performance.now())','  solar.next(performance.now());wake()')
patch('main.js',"  $('resume').textContent='Resume'\n },()=>{","  $('resume').textContent='Resume';wake()\n },()=>{")
patch('main.js',' renderer.setAnimationLoop(frame)\n}'," phone=phoneControls({canvas,keys,input,view,roost,start,manual:()=>{if(auto)setPilot(false)},allowed:()=>!lobby&&!paused&&!runtime.backend.lost,cyclePeriod})\n wake()\n}")
patch('main.js','get report(){return {n,origin:', 'get report(){return {n,loopActive,input:{...input},held:[...keys],origin:')
patch('index.html','<div id="stick"><b></b></div>','<div id="stick" role="group" aria-label="Move joystick"><b></b></div>')
patch('index.html','<div class="row"><span>Distance','''<fieldset id="phoneOptions"><legend>PHONE CONTROLS</legend>
<label for="phoneSize">Control size <output id="phoneSizeValue">100%</output></label>
<input id="phoneSize" type="range" min="80" max="120" step="5" value="100">
<label class="check"><input id="phoneLeft" type="checkbox"> Left-handed layout</label>
<p>Left stick: turn / climb, or walk on foot. Drag the city to orbit in third person; pinch to zoom. On foot in first person, drag to look.</p>
<button id="phoneCenter" type="button">Reset camera</button><button id="phoneTime" type="button">Change time of day</button>
</fieldset>
<div class="row"><span>Distance''')
with (S/'game.css').open('a') as f:f.write('\n'+(R/'tools/phone.css').read_text())
shutil.copyfile(R/'tools/phone.js',S/'phone.js')
print('Applied phone ergonomics, idle-loop and allocation patches; no quality cuts.')
