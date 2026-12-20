from pathlib import Path
base=Path('source/web')
def patch(name,a,b):
 p=base/name;s=p.read_text();assert a in s,(name,a[:70]);p.write_text(s.replace(a,b))
patch('main.js',"import {engine} from './assets.js'","import {engine} from './assets.js'\nimport {Expansion} from './career.js'")
patch('main.js','let worldTime=0,previous=0,view=null,gameCam=0,drawScene=true','let expansion=null\n  let worldTime=0,previous=0,view=null,gameCam=0,drawScene=true')
patch('main.js',"case 'start':await change(prefs.site);break", "case 'start':if(expansion)await expansion.start(expansion.region);else await change(prefs.site);break")
patch('main.js',"case 'home':await change(-1);break", "case 'home':if(expansion)await expansion.command('return');else await change(-1);break")
patch('main.js',"if(page==='drive'&&!panel&&!busy){", "if(page==='drive'&&!panel&&!busy&&(!expansion||expansion.canDrive)){")
patch('main.js','step(dt)\n        if(page',"step(dt)\n        expansion?.update(dt,page==='drive'&&!panel&&!busy&&!muted)\n        if(page")
patch('main.js',"if(!panel||drawScene){", "if((!panel&&!expansion?.blocking)||drawScene){")
patch('main.js',"previous=performance.now()\n  requestAnimationFrame(frame)","""expansion=new Expansion({renderer,core,camera,prefs,change,action,getState:()=>page,isPaused:()=>!!panel||busy,redraw:()=>{drawScene=true}})
  window.aniDrive=expansion
  previous=performance.now()
  requestAnimationFrame(frame)""")
patch('main.js',"'DustRidge-'+Date.now()", "'AniDrive-'+Date.now()")
patch('main.js',"'사막을 불러오는 중':v<.65?'지형을 생성하는 중':v<.94?'차량을 준비하는 중':'시동을 거는 중'", "'Opening the frontier':v<.65?'Building the desert':v<.94?'Preparing your garage':'Starting ANI DRIVE'")
patch('render.js',"this.bind(0,maps[this.appearance*2]);this.bind(1,maps[this.appearance*2+1])", "this.bind(0,this.customMaps?.[0]||maps[this.appearance*2]);this.bind(1,this.customMaps?.[1]||maps[this.appearance*2+1])")
patch('render.js','this.markers(p,365,cam.eye)\n    this.flora.draw', 'this.markers(p,365,cam.eye)\n    this.expansion?.drawWorld(p,cam,time,garage)\n    this.flora.draw')
# Replace the visible old wordmark, retaining all original credits elsewhere.
p=base/'graphics.js';s=p.read_text();a=s.index('function wordmark(id){');b=s.index('export function initGraphics',a)
s=s[:a]+'''function wordmark(id){
 return `<svg viewBox="0 0 646 378" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ANI DRIVE"><g transform="translate(50 20) rotate(-4 300 180)"><text x="50" y="150" font-family="Race,Impact,sans-serif" font-size="185" font-style="italic" font-weight="900" fill="#fff1d3" stroke="#1b1b1d" stroke-width="9" paint-order="stroke">ANI</text><text x="10" y="303" font-family="Race,Impact,sans-serif" font-size="175" font-style="italic" font-weight="900" fill="#ff6c28" stroke="#1b1b1d" stroke-width="10" paint-order="stroke">DRIVE</text><path d="M40 325H540" stroke="#191b1d" stroke-width="40"/><text x="290" y="334" text-anchor="middle" font-family="Gauge,sans-serif" font-size="23" letter-spacing="7" fill="#ffba4c">FRONTIER EXPANSION</text></g></svg>`
}
''' +s[b:];p.write_text(s)
p=base/'index.html';s=p.read_text().replace('DUST RIDGE','ANI DRIVE').replace('Dust Ridge','ANI Drive');s=s.replace('lang="ko"','lang="en"');s=s.replace('길은 내가 만든다. 사륜구동 탐사차로 사막의 네 지역을 누비며 체크포인트 16개를 찾으세요.','An expanded desert driving adventure: four vehicles, eight expedition destinations, checkpoint races, missions and a saved coin-based garage.');p.write_text(s)
p=Path('tools/build.mjs');s=p.read_text().replace("'DUST-RIDGE.html'","'ANI-DRIVE.html'").replace('DUST-RIDGE.html built','ANI-DRIVE.html built');p.write_text(s)
print('ANI DRIVE integrated')
