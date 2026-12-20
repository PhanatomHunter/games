import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {once} from 'node:events'
import sharp from 'sharp'
import {createGameServer} from './serve.mjs'

const out='.work/browser'
mkdirSync(out,{recursive:true})
const server=createGameServer()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const http='http://127.0.0.1:'+server.address().port+'/?inspect'
const offline=pathToFileURL('ANI-DRIVE.html').href+'?inspect'
let browser
const issues=[]
const args=['--enable-gpu','--enable-unsafe-swiftshader']
async function launch(extras=[]){
  for(const channel of ['chrome','msedge',undefined]){
    try{return await chromium.launch({channel,headless:true,args:[...args,...extras]})}
    catch(e){if(!channel)throw e}
  }
}
async function app(url,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,acceptDownloads:true})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>issues.push(e.stack))
  page.on('console',m=>{
    if(m.type()==='error'||/INVALID_OPERATION|CONTEXT_LOST|WebGL: INVALID/.test(m.text()))issues.push(m.text().slice(0,620))
  })
  if(url===offline)await page.route(/^https?:/,route=>{
    issues.push('Offline network request '+route.request().url())
    return route.abort()
  })
  await page.goto(url,{timeout:60000})
  await ready(page)
  return page
}
async function ready(page){
  await page.waitForFunction(()=>!!window.stage||!document.getElementById('retry').hidden,null,{timeout:60000})
  assert.ok(await page.evaluate(()=>!!window.stage),issues.join('\n')||'Stage not ready')
  await page.waitForTimeout(500)
}
const drive=page=>page.waitForFunction(()=>stage.state==='drive'&&!document.body.classList.contains('transition'))
async function check(page,name){
  await page.waitForTimeout(340)
  const err=await page.evaluate(()=>stage.renderer.gl.getError())
  assert.equal(err,0,name+' GL error')
  assert.deepEqual(issues,[])
  const pic=await page.screenshot({path:out+'/'+name+'.png'})
  const {channels}=await sharp(pic).resize(160).removeAlpha().stats()
  assert.ok(channels[0].stdev>21&&channels[1].stdev>18&&channels[2].max>160,'empty '+name)
  console.log('OK',name)
}
const music=async(page,n)=>{
  await page.waitForFunction(i=>{
    const m=stage.mixer,t=m.score.tracks[i],a=t.layers[t.index].audio
    return m.ctx?.state==='running'&&!a.paused&&a.currentTime>t.start+.2&&t.level>.05
  },n)
}
async function controls(page,selectors){
  for(const selector of selectors){
    const ok=await page.locator(selector).first().evaluate(el=>{
      const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return r.width>0&&r.height>0&&r.x>=-2&&r.y>=-2&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2&&el.contains(hit)
    })
    assert.ok(ok,'clipped or obstructed control '+selector)
  }
}
// Park beside the shaded mesa and step the same crosswind through its
// shadow. Measure blocks, not individual moving grains or leaf tips.
async function dustContinuity(page){
  const metrics=await page.evaluate(()=>{
    const {core:{e,s},renderer:r,camera}=stage
    e.beginRun(0)
    e.spawnAt(168,263.4,-147.1*Math.PI/180)
    camera.mode=0
    camera.reset()
    const cam=camera.get(r.aspect,0,0,false,false)
    r.land.update(s,r.quality,true)
    r.world=r.land.visible
    r.flora.origin=r.shadowCentre=r.rangeCentre=r.wideCentre=null
    const {gl,canvas:{width,height}}=r
    const pixels=new Uint8Array(width*height*4)
    function frame(tick){
      r.render(cam,tick/30,false)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const blocks=new Float32Array(32*18)
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=4*((height-1-y)*width+x)
        blocks[Math.floor(y*18/height)*32+Math.floor(x*32/width)]+=pixels[i+1]
      }
      return blocks.map(v=>v*blocks.length/(width*height))
    }
    function peak(a,b,x0,x1,y0,y1){
      let d=0
      for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
        d=Math.max(d,Math.abs(a[j*32+i]-b[j*32+i]))
      }
      return d
    }
    const shade=peak(frame(421),frame(422),3,12,6,11)
    const plain=peak(frame(441),frame(442),20,31,6,10)
    const cameraEdge=peak(frame(479),frame(480),20,26,14,17)
    // The check must also fail if the wind effect is simply disabled.
    const windy=frame(431)
    const air=r.trails.drawAir
    let clear
    try{r.trails.drawAir=()=>{};clear=frame(431)}
    finally{r.trails.drawAir=air}
    return {shade,plain,cameraEdge,wind:peak(windy,clear,0,13,6,15),error:gl.getError()}
  })
  assert.equal(metrics.error,0)
  assert.ok(metrics.wind>15,'Expected visible blowing sand')
  assert.ok(metrics.shade<20&&metrics.plain<20&&metrics.cameraEdge<10,
    'Abrupt change in reflected light '+JSON.stringify(metrics))
  console.log('OK moving sand and shadow continuity')
}
async function desktop(){
  const page=await app(http,1440,810)
  const key=k=>page.keyboard.press(k),click=s=>page.locator(s).click()
  await check(page,'lobby')
  const locked=await page.evaluate(()=>stage.mixer.locked)
  if(locked)await click('#home [data-action="audio"]')
  await music(page,0)
  await page.evaluate(()=>{
    const m=stage.mixer,real=m.cue.bind(m)
    window.cueLog=[]
    m.cue=(name,rate)=>{window.cueLog.push(name);real(name,rate)}
  })
  assert.equal(await page.locator('[data-skin="0"] strong').textContent(),'SUPER HERO')
  await click('[data-skin="1"]')
  assert.equal(await page.evaluate(()=>stage.renderer.appearance),1)
  await page.waitForFunction(()=>window.cueLog.includes('paint'))
  await check(page,'rally38')
  await key('ArrowLeft')
  assert.equal(await page.evaluate(()=>stage.renderer.appearance),0)
  for(const i of [1,2,3,0]){
    await click('#location')
    await click('[data-site="'+i+'"]')
    await page.waitForFunction(k=>stage.camera.site===k,i)
    await check(page,'site-'+i)
  }
  await click('#home [data-action="options"]')
  const initialQuality=await page.evaluate(()=>stage.renderer.maxSide<3072?1:2)
  assert.equal(await page.locator('#quality').inputValue(),String(initialQuality))
  assert.ok(await page.locator('#pref-autoQuality').isChecked())
  await page.selectOption('#quality','0')
  assert.equal(await page.evaluate(()=>stage.renderer.quality),0)
  assert.equal(await page.locator('#pref-autoQuality').isChecked(),false)
  await click('#pref-autoQuality')
  assert.equal(await page.evaluate(()=>stage.renderer.quality),initialQuality)
  assert.equal(await page.locator('#quality').inputValue(),String(initialQuality))
  await page.locator('#music').focus()
  await key('ArrowLeft')
  assert.ok(await page.evaluate(()=>Math.abs(stage.mixer.music-.65)<.001))
  await key('Escape')
  await click('#home [data-action="help"]')
  assert.equal(await page.locator('#dialogTitle').textContent(),'조작 방법')
  await key('Escape')
  await key('m');assert.equal(await page.evaluate(()=>stage.mixer.enabled),false)
  await key('m');await music(page,0)
  await click('#start');await drive(page);await music(page,1)
  await check(page,'start')
  const flagStyle=()=>page.locator('#goal').evaluate(goal=>{
    const icon=goal.querySelector('i'),caption=goal.querySelector('b')
    const a=getComputedStyle(icon),b=getComputedStyle(caption)
    return [goal.dataset.type,icon.innerHTML,a.background,a.width,a.transform,b.font,b.padding,b.background]
  })
  const localFlag=await flagStyle()
  assert.equal(localFlag[0],'flag')
  await key('l');assert.equal(await page.evaluate(()=>stage.core.s[20]),1)
  await key('l')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>stage.core.s[32]>1.0)
  await page.keyboard.up('w')
  await key('Tab')
  await page.waitForFunction(()=>stage.state==='survey'&&!stage.survey.dirty)
  const frozen=await page.evaluate(()=>stage.core.s[29])
  await check(page,'map')
  assert.equal(await page.evaluate(()=>stage.core.s[29]),frozen)
  await click('.map-flag:visible >> nth=1')
  assert.equal(await page.evaluate(()=>stage.survey.destination.cp),1)
  await click('#mapClear')
  await page.mouse.click(588,285)
  assert.equal(await page.evaluate(()=>stage.survey.destination.id),-1)
  await click('#mapClear')
  await click('#wider')
  await click('.landmark:visible >> nth=0')
  assert.ok(await page.evaluate(()=>stage.survey.destination.id>=0))
  await click('#mapClear')
  await key('Tab');await drive(page)
  await key('Escape')
  assert.equal(await page.locator('#dialogTitle').textContent(),'일시 정지')
  await click('#dialog [data-action="resume"]')
  await key('c');await check(page,'cockpit')
  await page.keyboard.down('v');await page.waitForFunction(()=>!stage.view.cabin)
  await page.keyboard.up('v');await page.waitForFunction(()=>!!stage.view.cabin)
  for(let i=2;i<=5;i++){
    await key('c');await page.waitForFunction(k=>stage.camera.mode===k,i%5)
    assert.equal(await page.evaluate(()=>stage.renderer.gl.getError()),0)
  }
  await key('h');assert.ok(await page.evaluate(()=>document.body.classList.contains('clean')))
  await key('h')
  await key('p')
  const file=page.waitForEvent('download')
  await click('[data-action="capture"]')
  const img=await file
  const meta=await sharp(await img.path()).metadata()
  assert.ok(meta.format==='png'&&meta.width>=1000)
  await key('Escape')
  await page.evaluate(()=>{
    const {core:{e},survey,camera}=stage
    e.beginRun(0);survey.reset()
    for(let i=0;i<410;i++)e.advance(1/60,1,0,0,0)
    camera.reset()
  })
  await page.keyboard.down('w');await page.waitForFunction(()=>stage.survey.mask===1)
  await page.keyboard.up('w')
  await check(page,'first-discovery')
  assert.ok(await page.evaluate(()=>window.cueLog.includes('checkpoint')))
  await page.evaluate(()=>{
    const {core:{e},survey,camera}=stage
    e.beginRun(0);e.setVisitMask(7);survey.mask=7;survey.reset()
    e.spawnAt(-86,33,0);e.advance(.03,.5,0,0,0);camera.reset()
  })
  await page.waitForFunction(()=>stage.survey.mask===15)
  await check(page,'region-complete')
  assert.ok(await page.evaluate(()=>stage.survey.transfer?.site===1&&window.cueLog.includes('region')))
  await page.waitForFunction(()=>document.querySelector('#discovery').hidden)
  // Aim at the far flag, pan the chase camera and finally look behind.
  // The marker should stay over its station and leave the frame with it.
  assert.equal(await page.locator('#goal.distant').count(),0)
  await page.evaluate(()=>{
    const {core:{e,s},survey,camera}=stage,p=survey.transfer
    e.spawnAt(s[0],s[2],Math.atan2(p.x-s[0],p.z-s[2]))
    camera.reset()
  })
  const projected=async name=>{
    await check(page,name)
    const flag=page.locator('#goal')
    assert.ok(await flag.isVisible())
    assert.deepEqual(await flagStyle(),localFlag)
    const {x,expected,distance}=await flag.evaluate(el=>{
      const {renderer:{vp:v},survey}=stage
      const p=survey.transfer
      const d=survey.distance(p)
      const h=p.y+6.8+Math.min(8,d*.029)
      const w=v[3]*p.x+v[7]*h+v[11]*p.z+v[15]
      const u=innerWidth*(.5+.5*(v[0]*p.x+v[4]*h+v[8]*p.z+v[12])/w)
      const r=el.getBoundingClientRect()
      return {x:r.x+r.width*.5,expected:u,distance:d}
    })
    assert.ok(distance>600&&Math.abs(x-expected)<1)
    assert.equal(await flag.locator('b').textContent(),Math.round(distance)+' m')
    return x
  }
  const centre=await projected('transfer')
  await page.evaluate(()=>{stage.camera.orbit=.36;stage.camera.still=5})
  assert.ok((await projected('transfer-side'))-centre>160)
  await page.keyboard.down('v')
  await page.locator('#goal').waitFor({state:'hidden'})
  assert.ok(await page.locator('#bearingLine').isVisible())
  await page.keyboard.up('v')
  await page.evaluate(()=>{
    const {core:{e},camera}=stage
    e.spawnAt(134,264,Math.atan2(.901,.434)-Math.PI/2);e.changeRange()
    for(let k=0;k<400;k++)e.advance(1/60,1,0,0,0)
    camera.reset()
  })
  await page.locator('#overturned').waitFor()
  assert.equal(await page.evaluate(()=>stage.core.e.recoveryReason()),2)
  await check(page,'rescue')
  await key('r')
  await page.waitForFunction(()=>stage.core.s[31]===1&&document.querySelector('#overturned').hidden)
  await key('Escape');await click('#dialog [data-action="home"]')
  await page.waitForFunction(()=>stage.state==='home'&&!document.body.classList.contains('transition'))
  await music(page,0)
  await page.reload();await ready(page)
  assert.equal(await page.evaluate(()=>stage.survey.mask),15)
  await key('Enter');await drive(page)
  assert.equal(await page.evaluate(()=>stage.survey.transfer?.site),1)
  await dustContinuity(page)
  await page.close()
}
async function touchOffline(){
  const page=await app(offline,390,844,true)
  await check(page,'phone-lobby')
  await music(page,0)
  await controls(page,['#home [data-action="help"]','#location','#start','[data-skin="1"]'])
  await page.locator('#location').tap()
  await page.locator('[data-site="3"]').tap()
  await page.locator('#start').tap();await drive(page);await music(page,1)
  await check(page,'phone-drive')
  for(const [width,height] of [[390,844],[812,375]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(530)
    await controls(page,['#nav','[data-hold="left"]','[data-hold="gas"]','#range','#driving [data-action="rescue"]'])
    await page.locator('#nav').tap()
    await page.waitForFunction(()=>stage.state==='survey'&&!stage.survey.dirty)
    await check(page,'touch-map-'+width)
    assert.equal(await page.locator('.map-flag:visible').count(),4)
    await page.locator('.map-flag:visible').first().tap()
    assert.equal(await page.evaluate(()=>stage.survey.destination.cp),12)
    await page.locator('.map-back').tap()
    await drive(page)
  }
  assert.equal(await page.evaluate(()=>stage.core.s[20]),1)
  await page.locator('#range').tap()
  assert.equal(await page.evaluate(()=>stage.core.s[20]),0)
  await page.locator('#range').tap()
  const pad=await page.locator('[data-hold="gas"]').boundingBox()
  await page.mouse.move(pad.x+pad.width/2,pad.y+pad.height/2)
  await page.mouse.down()
  await page.waitForFunction(()=>stage.core.s[32]>1)
  await page.mouse.up()
  await check(page,'touch-drive')
  const loop=await page.evaluate(()=>{
    const t=stage.mixer.score.tracks[1]
    t.layers[t.index].audio.currentTime=t.end-.71
    return t.index
  })
  await page.waitForFunction(old=>stage.mixer.score.tracks[1].index!==old,loop)
  await music(page,1)
  await page.close()
}
try{
  if(!process.argv.includes('--touch')){
    browser=await launch()
    await desktop()
    await browser.close()
  }
  if(!process.argv.includes('--desktop')){
    // Exercise both the normal autoplay policy above and a permitted site.
    browser=await launch(['--autoplay-policy=no-user-gesture-required'])
    await touchOffline()
  }
  assert.deepEqual(issues,[])
  console.log('Browser checks passed. Local screenshots in '+out)
}finally{
  if(issues.length)console.error(issues.slice(0,3))
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
