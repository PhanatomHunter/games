"""Recreate the phone edition from retained upstream sources; no gameplay edits."""
from pathlib import Path
import shutil
R=Path(__file__).resolve().parents[1]
for p in (R/'original/src').iterdir():
    if p.is_file(): shutil.copy2(p,R/'source'/p.name)
def patch(name,old,new):
    p=R/'source'/name;s=p.read_text();assert s.count(old)==1,(name,old[:80],s.count(old));p.write_text(s.replace(old,new))
patch('display.js',"  const basic=/swiftshader|llvmpipe|basic render/i.test(device);","  const basic=/swiftshader|llvmpipe|basic render/i.test(device);\n  // Query once only on the original hardware path that uses MSAA.\n  const maxSamples=basic?0:gl.getParameter(gl.MAX_SAMPLES);")
patch('display.js','gl.getParameter(gl.MAX_SAMPLES));','maxSamples);')
# Freeze only scenery owned by buildWorld, never cameras, lights or actors.
patch('world.js','export function buildWorld(T, scene) {','export function buildWorld(T, scene) {\n  const existingRoots=new Set(scene.children);')
patch('world.js','  return {\n    fires,','''  // These local transforms never change after construction. Keep world-matrix
  // propagation enabled so animated parent groups still move their children.
  let frozenTransforms=0;
  for(const root of scene.children)if(!existingRoots.has(root))root.traverse(obj=>{
    if(obj===farBank||obj===skyline||!obj.matrixAutoUpdate)return;
    obj.updateMatrix();obj.matrixAutoUpdate=false;frozenTransforms++;
  });
  return {
    frozenTransforms,
    fires,''')
# Keep the mission counter below the larger touch toolbar, including notches.
patch('hud.js'," const photos=new Map();", " const photos=new Map();\n let touchToolbarBottom=60;\n const measureToolbar=()=>{touchToolbarBottom=document.getElementById('controls').getBoundingClientRect().bottom+8;};\n window.addEventListener('resize',measureToolbar,{passive:true});measureToolbar();")
patch('hud.js',' function draw(b,u){',' let measuredTouch=false;\n function draw(b,u){\n   if(v.touch&&!measuredTouch){measureToolbar();measuredTouch=true;}')
patch('hud.js','Math.max(86,(innerHeight*.027+38)/s)','Math.max(86,(v.touch?touchToolbarBottom:innerHeight*.027+38)/s)')
patch('main.js',"import {drawBadge} from './badge.js';","import {drawBadge} from './badge.js';\nimport {phoneSupport} from './phone.js';")
patch('main.js','const actors=new Map();','const actors=new Map(),liveActors=new Set(),unitById=new Map();\ndisplay.stats.frozenSceneryTransforms=world.frozenTransforms;')
patch('main.js','  const live=new Set();\n  for(const u of b.units){','  const live=liveActors;live.clear();unitById.clear();\n  for(const u of b.units)unitById.set(u.id,u);\n  for(const u of b.units){')
patch('main.js',"const actor=e.id?b.units.find(u=>u.id===e.id):null;","const actor=e.id?unitById.get(e.id):null;")
patch('main.js','const pad=touchControls();','''const pad=touchControls();
phoneSupport({canvas,clearInputs,pause:()=>setPaused(true),isTouch:()=>view.touch,rtsAction,isPlaying:()=>!view.paused&&!view.title&&view.mode===8});''')
patch('main.js','  lastTime=performance.now();\n  audio.pause(false);audio.unlock();audio.switchMode();','  lastTime=performance.now();requestFrame();\n  audio.pause(false);audio.unlock();audio.switchMode();')
patch('main.js','  audio.unlock();setPaused(false);lastTime=performance.now();','  audio.unlock();setPaused(false);lastTime=performance.now();requestFrame();')
patch('main.js','function render(now){','''let framePending=false;
function requestFrame(){
  if(!framePending&&!document.hidden){framePending=true;requestAnimationFrame(render);}
}
function render(now){
  framePending=false;''')
patch('main.js','  requestAnimationFrame(render);\n}',"  // CSS title animation remains intact; no idle JavaScript frame polling.\n  if(!view.title&&!view.paused)requestFrame();\n}")
patch('main.js',"  ...display.stats,title:view.title,","  ...display.stats,framePending,title:view.title,")
patch('game.html','initial-scale=1,maximum-scale=1,user-scalable=no','initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover')
patch('game.html','/*TITLE_STYLE*/','/*TITLE_STYLE*/\n/*PHONE_STYLE*/')
patch('game.html','</div><button id="resume">','''</div>
<fieldset id="phoneSettings"><legend>PHONE CONTROLS</legend>
<label for="controlSize">Button size <output id="controlSizeValue">100%</output></label>
<input id="controlSize" type="range" min="80" max="120" step="5" value="100">
<label class="phoneCheck"><input id="leftHanded" type="checkbox"> Left-handed layout</label>
<p>All 8 views and both graphics styles stay available. Swipe the bottom view bar if needed.</p>
<p id="phoneStatus" role="status"></p></fieldset>
<button id="resume">''')
print('Phone patches applied: simulation, models, shaders, textures and audio untouched.')
