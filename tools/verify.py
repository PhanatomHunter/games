import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[1]

async def main():
    errors, warnings, external = [], [], []
    results = {'mode': 'File URL; all HTTP/HTTPS requests blocked; software Chromium WebGL2', 'checks': {}}
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = await browser.new_page(viewport={'width': 900, 'height': 900})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: warnings.append(m.text) if m.type in ('error', 'warning') else None)
        async def block(route):
            external.append(route.request.url)
            await route.abort()
        await page.route('http://**/*', block)
        await page.route('https://**/*', block)
        await page.goto((ROOT/'CHROMABURN.html').as_uri(), wait_until='load')
        await page.evaluate("localStorage.removeItem('chromaburn-standalone-save-v1')")
        await page.reload(wait_until='load')
        await page.locator('[data-act="start"]').wait_for()
        results['checks']['normalStartup'] = await page.locator('#menu').inner_text()
        await page.locator('[data-act="settings"]').click()
        await page.locator('[data-act="set-comfort"]').click()
        await page.wait_for_timeout(1300)
        results['checks']['savedSetting'] = await page.evaluate("JSON.parse(localStorage.getItem('chromaburn-standalone-save-v1')).comfort")
        assert results['checks']['savedSetting'] is True
        await page.reload(wait_until='load')
        await page.locator('[data-act="settings"]').click()
        await page.wait_for_function('document.querySelector(\'[data-act="set-comfort"]\')?.textContent.includes("On")')
        results['checks']['restoredSetting'] = await page.locator('[data-act="set-comfort"]').inner_text()
        assert 'ON' in results['checks']['restoredSetting'].upper()
        print('Normal startup + actual settings save/reload PASS', flush=True)
        # Use original diagnostic hook only in this test, to inspect and freeze rendering.
        await page.add_init_script('window.__phoneTest={test:true,mute:true};')
        await page.reload(wait_until='load')
        await page.wait_for_function('!!window.phone')
        await page.evaluate('phone.manual=true')
        results['checks']['assetBytes'] = await page.evaluate('''async()=>{
            const out={};for(const id of ['cb_start','cb_routes','cb_industry','cb_ice','cb_jungle','cb_wrecks','cb_bay','cb_graffiti']) {
              const a=await lib.getAsset(id), b=await (await fetch(a.url)).arrayBuffer();
              const d=new DataView(b); if(d.getUint32(0,true)!==0x46546c67 || d.getUint32(8,true)!==b.byteLength)throw Error(id);
              out[id]=b.byteLength;
            }return out;
        }''')
        print('8 offline embedded asset packs PASS', flush=True)
        await page.evaluate('phone.launch(0,"trial",{freeze:true})')
        state = await page.evaluate('''()=>({phase:phone.phase,course:phone.race?.course.book.name,steps:phone.bootSteps,glError:phone.pipe?.renderer.getContext().getError(),triangles:phone.pipe?.renderer.info.render.triangles,loaded:[...phone.library.loaded]})''')
        results['checks']['raceRender'] = state
        assert state['phase']=='still' and state['glError']==0 and state['triangles']>1000, state
        print('First course render PASS', state, flush=True)
        await page.screenshot(path=str(ROOT/'verification-race.png'), timeout=90000)
        results['checks']['simulation'] = await page.evaluate('''()=>{
            phone.phase='race'; phone.manual=true; const before=phone.race.player.s;
            for(let i=0;i<180;i++)phone.race.advance(1/60,phone.controls.u);
            return {before,after:phone.race.player.s,time:phone.race.time};
        }''')
        assert results['checks']['simulation']['after'] != results['checks']['simulation']['before']
        await page.evaluate('phone.pause()')
        assert await page.locator('[data-act="resume"]').is_visible()
        await page.locator('[data-act="resume"]').click()
        assert await page.evaluate('phone.phase')=='race'
        results['checks']['pauseResume']=True
        results['checks']['otherCourses'] = []
        for course in (1, 2, 3):
            await page.evaluate('(i)=>phone.launch(i,"trial",{freeze:true})', course)
            check=await page.evaluate('({phase:phone.phase,course:phone.race.course.book.name,glError:phone.pipe.renderer.getContext().getError(),triangles:phone.pipe.renderer.info.render.triangles})')
            assert check['phase']=='still' and check['glError']==0 and check['triangles']>1000, check
            results['checks']['otherCourses'].append(check)
            print('Course render PASS',check,flush=True)
        await page.evaluate('phone.home()')
        await page.evaluate('phone.choose("trial")')
        assert await page.evaluate('phone.phase')=='deck'
        results['checks']['courseMenu']=True
        await page.evaluate('phone.home()')
        await page.evaluate('phone.hangar()')
        state=await page.evaluate('({phase:phone.phase,glError:phone.pipe.renderer.getContext().getError(),loaded:[...phone.library.loaded]})')
        results['checks']['hangar']=state
        assert state['phase']=='shop' and state['glError']==0, state
        print('Hangar + graffiti render PASS',flush=True)
        await page.evaluate('phone.home()')
        await page.set_viewport_size({'width':390,'height':844})
        await page.evaluate('phone.resize()')
        await page.wait_for_timeout(150)
        results['checks']['mobile'] = await page.evaluate('({width:document.documentElement.scrollWidth,viewport:innerWidth})')
        assert results['checks']['mobile']['width']==390
        results.update({'errors':errors,'consoleWarnings':warnings,'externalRequests':external})
        assert not errors, errors
        assert not external, external
        (ROOT/'verification.json').write_text(json.dumps(results,indent=2)+'\n')
        await browser.close()
    print('PASS',json.dumps(results,indent=2),flush=True)

asyncio.run(main())
