"""Launcher integration checks; requires Playwright for browser smoke test."""
import asyncio
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import threading
import urllib.request
import urllib.error
from unittest import mock

from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('chromaburn_launcher', ROOT/'start_play.py')
launcher=importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)

async def main():
    checks={}
    original=(ROOT/'CHROMABURN.html').read_bytes()
    manifest=json.loads((ROOT/'manifest.json').read_text())
    assert hashlib.sha256(original).hexdigest()==manifest['standaloneSha256']
    checks['gameUnchanged']=True
    server=launcher.http.server.ThreadingHTTPServer(('127.0.0.1',0),launcher.GameHandler)
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    base='http://127.0.0.1:'+str(server.server_port)
    errors=[]
    external=[]
    try:
        for path in ('/', '/CHROMABURN.html', '/CHROMABURN.html?test=1'):
            with urllib.request.urlopen(base+path) as response:
                assert response.read()==original
                assert response.headers['Cache-Control']=='no-store'
        checks['httpGameBytes']=True
        for path in ('/README.txt','/source/original-game.html','/../README.txt','/%2e%2e/README.txt','/assets/cb_start.glb'):
            try:
                urllib.request.urlopen(base+path)
                raise AssertionError('Unexpected exposed file '+path)
            except urllib.error.HTTPError as exc:
                assert exc.code==404
        checks['onlyGameExposed']=True
        with urllib.request.urlopen(urllib.request.Request(base+'/',method='HEAD')) as response:
            assert int(response.headers['Content-Length'])==len(original)
        with urllib.request.urlopen(base+'/favicon.ico') as response:
            assert response.status==204
        checks['headAndFavicon']=True
        # Port conflicts are handled without terminating the existing process.
        busy=subprocess.run([sys.executable,str(ROOT/'start_play.py'),'--port',str(server.server_port),'--no-browser'],capture_output=True,text=True,timeout=10)
        assert busy.returncode==1 and 'Could not start' in busy.stderr
        checks['busyPortHandled']=True
        # Exercise CLI setup + automatic browser callback without opening an
        # actual browser tab or keeping a second server alive.
        with mock.patch.object(launcher.webbrowser,'open',return_value=True) as opened:
            with mock.patch.object(launcher.http.server.ThreadingHTTPServer,'serve_forever',side_effect=lambda **kwargs: threading.Event().wait(.5)):
                assert launcher.main(['--port','0'])==0
            assert opened.call_count==1
            assert opened.call_args[0][0].startswith('http://127.0.0.1:')
        checks['autoBrowserCallback']=True
        async with async_playwright() as p:
            browser=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
            page=await browser.new_page(viewport={'width':1000,'height':850})
            page.on('pageerror',lambda e:errors.append(str(e)))
            async def restrict(route):
                if route.request.url.startswith(base+'/'):
                    await route.continue_()
                else:
                    external.append(route.request.url)
                    await route.abort()
            await page.route('http://**/*',restrict)
            await page.route('https://**/*',restrict)
            await page.add_init_script('window.__phoneTest={test:true,mute:true};')
            await page.goto(base+'/CHROMABURN.html',wait_until='load')
            await page.wait_for_function('!!window.phone')
            await page.evaluate('phone.manual=true')
            await page.locator('[data-act="settings"]').click()
            await page.locator('[data-act="set-comfort"]').click()
            await page.wait_for_timeout(200)
            await page.reload(wait_until='load')
            await page.wait_for_function('window.phone?.settings.comfort===true')
            checks['serverSaveReload']=True
            await page.evaluate('phone.manual=true')
            await page.locator('[data-act="start"]').click()
            await page.wait_for_function('window.phone?.phase==="countdown"',timeout=90000)
            state=await page.evaluate('({phase:phone.phase,course:phone.race.course.book.name,glError:phone.pipe.renderer.getContext().getError(),triangles:phone.pipe.renderer.info.render.triangles})')
            assert state['glError']==0 and state['triangles']>1000,state
            checks['flyButtonRaceRender']=state
            await browser.close()
        assert not errors,errors
        assert not external,external
    finally:
        server.shutdown()
        server.server_close()
        thread.join(3)
    result={'checks':checks,'browserErrors':errors,'externalRequests':external,'limits':'Python launcher verified on Linux with Chromium software WebGL2. Windows batch and macOS entry scripts included but not executed on their native OS. Diagnostic hook pauses simulation for race-render check; not a performance benchmark.'}
    (ROOT/'launcher-verification.json').write_text(json.dumps(result,indent=2)+'\n')
    print('PASS',json.dumps(result,indent=2),flush=True)

asyncio.run(main())
