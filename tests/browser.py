"""Run after npm start. Uses the local server only."""
from playwright.sync_api import sync_playwright
import json
import sys
from urllib.parse import urlparse
from pathlib import Path

prefix='/cratewise/' if '--pages' in sys.argv else '/'
url='http://127.0.0.1:'+('14311' if '--pages' in sys.argv else '4311')+prefix
out=Path('evidence')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    errors=[]
    page=browser.new_page(viewport={'width':1440,'height':980})
    page.set_default_timeout(4500)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') and not urlparse(r.url).path.startswith(prefix) else None)
    page.goto(url,wait_until='networkidle')
    assert page.locator('#agent-app .ns-chat').count()==1
    for path in ['agent-manifest.json','cratewise.network.json','runtime/sandbox-worker.js','replay.html','.well-known/nsdeploy.json']:
        response=page.request.get(url+path)
        assert response.ok and response.headers.get('access-control-allow-origin')=='*',path
    page.evaluate('document.fonts.ready')
    for width in (1440,1100,900,768,390,320):
        page.set_viewport_size({'width':width,'height':980})
        assert page.evaluate('document.documentElement.scrollWidth')==width, width
        if width in (1440,390):
            page.screenshot(path=out/f'desk-{width}.png')
    click=page.click
    click('[data-plan="nearest"]')
    assert '22 / 30' in page.inner_text('#cargo')
    assert '8 blueberries' in page.inner_text('.leftover')
    click('#compare')
    assert 'Hilltop Kitchen' in page.inner_text('#contents')
    page.keyboard.press('Escape')
    click('[data-plan="best"]')
    page.locator('[data-site="2"]').focus()
    page.keyboard.press('Enter')
    assert '3:17 PM' in page.inner_text('#contents')
    click('#x')
    click('#edit')
    page.fill('[name=p0]','20')
    click('#editform button')
    assert '36' in page.inner_text('#error')
    page.fill('[name=p0]','12')
    page.fill('[name=delay]','4')
    click('#editform button')
    assert '3:04 PM' in page.inner_text('#pickup')
    assert '22 / 30' in page.inner_text('#cargo')
    click('#reset')
    page.set_viewport_size({'width':1440,'height':980})
    click('#latest')
    page.wait_for_selector('#delayStart')
    assert '3:03 PM' in page.inner_text('#contents')
    click('#delayStart')
    assert '3:03 PM' in page.inner_text('#pickup')
    assert '30 / 30' in page.inner_text('#cargo')
    click('#reset')
    click('#audit')
    page.wait_for_selector('[data-close="2"]')
    click('#contents summary')
    assert 'website_test_closure #4' in page.inner_text('#contents')
    page.screenshot(path=out/'agent-audit.png')
    click('[data-close="2"]')
    assert '22 / 30' in page.inner_text('#cargo')
    click('#sheet')
    with page.expect_download() as download:
        click('#json')
    sheet=json.loads(download.value.path().read_text())
    assert sheet['unplaced']==[0,0,8] and len(sheet['stops'])==3
    page.emulate_media(media='print')
    assert page.locator('dialog').is_visible() and not page.locator('#dispatch').is_visible()
    page.emulate_media(media='screen')
    click('#x')
    click('#edit')
    for i in range(4):
        page.fill(f'[name=c{i}]','0')
    click('#editform button')
    assert page.locator('#sheet').is_disabled()
    click('#audit')
    page.wait_for_selector('#contents summary')
    assert 'No single closure' in page.inner_text('#contents')
    click('#x')
    # The bridge runs in another origin. It must see the public sample even
    # though this caller's local shift has no open sites.
    result=page.evaluate("""async()=>{
      const {ActionBridgeClient}=await import('./runtime/action-transport.js')
      const bridge=new URL('./bridge/action-bridge.html',location.href)
      bridge.hostname='localhost'
      const client=new ActionBridgeClient(bridge.href,'Cratewise')
      await client.connect()
      try{
        const catalog=await client.request('catalog')
        const run=async(name,args={})=>client.request('execute',{name,args,requestId:crypto.randomUUID()})
        const coverage=await run('compare_routes')
        const refused=await run('set_delay',{delay:9}).then(()=>false,()=>true)
        return [catalog.length,coverage.optimal.placed,refused]
      }finally{client.dispose()}
    }""")
    assert result==[3,30,True],result
    click('#reset')
    assert not errors,errors
    browser.close()
    print('PASS Chromium layouts, keyboard, route comparison, edits, closure agents, print, download and cross-origin bridge')
