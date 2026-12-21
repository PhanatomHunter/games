import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[1]

async def main():
    errors=[];result={'checks':{}}
    async with async_playwright() as p:
        browser=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
        page=await browser.new_page(viewport={'width':1000,'height':900})
        page.on('pageerror',lambda e:errors.append(str(e)))
        await page.add_init_script('window.__phoneTest={test:true,mute:true};')
        await page.goto('http://127.0.0.1:8510/',wait_until='load')
        await page.wait_for_function('!!window.phone')
        await page.evaluate('phone.manual=true')
        assert await page.locator('#menu').get_by_text('All content unlocked',exact=True).is_visible()
        owned=await page.evaluate('Object.fromEntries(["paint","tag"].map(kind=>[kind,Array.from({length:12},(_,i)=>phone.book.owned(kind,i))]))')
        assert all(all(v) for v in owned.values())
        result['checks']['all24CosmeticsOwned']=owned
        # Verify no fake medals, times, titles or completed season were created.
        stats=await page.evaluate('({medals:phone.settings.medals,records:phone.settings.records,rounds:phone.settings.rounds,titles:phone.settings.titles})')
        assert all(v==0 for v in stats['medals'].values()) and not stats['rounds'] and stats['titles']==0
        assert all(not any(v['times']) and not any(v['distances']) for v in stats['records'].values())
        result['checks']['noFakeAchievements']=True
        result['checks']['modes']={}
        for mode in ('trial','endless','season'):
            await page.evaluate('phone.home()')
            await page.locator('[data-act="'+mode+'"]').click()
            await page.wait_for_function('phone.phase==="deck"')
            assert await page.locator('[data-act^="choose-"]').count()==4
            for course in range(4):
                button=page.locator('[data-act="choose-'+str(course)+'"]')
                assert await button.is_enabled()
                await button.click()
                assert await page.evaluate('phone.choice')==course
            await page.locator('[data-act="launch"]').click()
            await page.wait_for_function('phone.phase==="countdown"',timeout=90000)
            state=await page.evaluate('({phase:phone.phase,mode:phone.race.mode,course:phone.race.course.id,round:phone.race.round,glError:phone.pipe.renderer.getContext().getError()})')
            assert state['mode']==mode and state['course']=='ribfield' and state['glError']==0,state
            if mode=='season':assert state['round']==3,state
            result['checks']['modes'][mode]=state
            print('Mode and four selectable courses PASS:',mode,flush=True)
        # All paints and graffiti are exposed in the real hangar UI.
        await page.evaluate('phone.home()')
        await page.locator('[data-act="hangar"]').click()
        await page.wait_for_function('phone.phase==="shop"',timeout=90000)
        for kind in ('paint','tag'):
            await page.locator('[data-act="tab-'+kind+'"]').click()
            assert await page.locator('[data-act^="pick-"]').count()==12
            for index in range(12):
                await page.locator('[data-act="pick-'+str(index)+'"]').click()
                assert await page.locator('[data-act="apply"]').is_visible()
            await page.locator('[data-act="apply"]').click()
            await page.wait_for_function('phone.phase==="title"')
            await page.locator('[data-act="hangar"]').click()
            await page.wait_for_function('phone.phase==="shop"',timeout=90000)
        await page.evaluate('phone.view.render(1/60,true)')
        await page.screenshot(path=str(ROOT/'unlocked-hangar.png'))
        await page.reload(wait_until='load')
        await page.wait_for_function('window.phone?.settings.paint===11 && phone.settings.tag===11')
        result['checks']['lastPaintAndGraffitiSurviveReload']=True
        # Even an existing completed season save may freely choose all rounds.
        await page.evaluate('phone.manual=true;phone.settings.rounds=Array.from({length:4},()=>({}));phone.home()')
        await page.locator('[data-act="season"]').click()
        await page.wait_for_function('phone.phase==="deck"')
        await page.locator('[data-act="choose-0"]').click()
        assert await page.locator('[data-act="launch"]').is_visible()
        result['checks']['completedSeasonStillReplayable']=True
        await page.evaluate('phone.settings.rounds=[];phone.home()')
        await page.screenshot(path=str(ROOT/'unlocked-menu.png'))
        assert not errors,errors
        result['browserErrors']=errors
        result['limits']='Software Chromium, original diagnostic hook pauses frames. All 24 cosmetic selections, all 4 choices per mode, actual race start for 3 modes, save reload. Not a full campaign/performance test.'
        (ROOT/'unlock-verification.json').write_text(json.dumps(result,indent=2)+'\n')
        await browser.close()
    print('PASS',json.dumps(result,indent=2),flush=True)

asyncio.run(main())
