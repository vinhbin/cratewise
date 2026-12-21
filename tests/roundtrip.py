"""An isolated dispatcher and offline driver perform two real file exchanges."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

url='http://127.0.0.1:14311/cratewise/' if '--pages' in sys.argv else 'http://127.0.0.1:4311/'
with TemporaryDirectory(dir='.') as folder,sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':1024})
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url) if not r.url.startswith(url) and r.url.startswith('http') else None)
    page.goto(url,wait_until='networkidle')
    click=page.click
    def download(tab, selector):
        with tab.expect_download() as event:
            tab.click(selector)
        path=Path(folder).resolve()/event.value.suggested_filename
        event.value.save_as(path)
        return path
    def driver(path):
        tab=browser.new_page(viewport={'width':390,'height':915},is_mobile=True,has_touch=True)
        tab.set_default_timeout(4000)
        tab.context.set_offline(True)
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.on('request',lambda r:errors.append(r.url) if not r.url.startswith('file:') else None)
        tab.goto(path.as_uri())
        assert tab.evaluate('document.documentElement.scrollWidth')==390
        tab.click('#pick')
        return tab
    click('#new')
    csv=download(page,'#exampleCsv')
    data=download(page,'#exampleJson')
    page.set_input_files('#runFile',{'name':'bad.csv','mimeType':'text/csv','buffer':b'a,b'})
    page.wait_for_function("document.querySelector('#error').textContent.length>0")
    page.set_input_files('#runFile',csv)
    page.fill('[name=title]','Market round')
    page.fill('[name=name0]','Private depot')
    page.fill('[name=addr2]','Gate 7, blue door')
    click('#editform .sticky button')
    assert 'Private depot' in page.inner_text('#pickup')
    assert 'Market round' in page.inner_text('h1')
    click('#latest')
    page.wait_for_selector('#delayStart')
    click('#x')
    actions=page.evaluate("""async()=>{
      const {registerActions}=await import('./site-actions.js')
      const tools={}
      registerActions({register:d=>tools[d.name]=d})
      return [tools.inspect_shift.execute(),tools.compare_routes.execute({})]
    }""")
    assert 'Private depot' not in str(actions) and 'Gate 7' not in str(actions)
    click('#sheet')
    file1=download(page,'#issue')
    assert 'Import report' in page.inner_text('#sheet')
    page.reload(wait_until='networkidle')
    assert page.is_disabled('#edit')
    phone=driver(file1)
    phone.fill('[data-index="2"]','6')
    phone.click('#record')
    assert 'reason' in phone.inner_text('#notice')
    phone.select_option('#reason','No room')
    phone.click('#language')
    assert 'Cajas aceptadas' in phone.inner_text('body')
    assert phone.input_value('[data-index="2"]')=='6'
    phone.click('#language')
    phone.screenshot(path='evidence/driver-phone.png')
    phone.click('#record')
    phone.reload()
    phone.click('#refuse')
    phone.select_option('#reason','Closed')
    phone.click('#record')
    assert '24' in phone.inner_text('#review')
    receipt=download(phone,'#save')
    phone.close()
    click('#sheet')
    bad=json.loads(receipt.read_text())
    bad['visits'][0]['accepted'][2]=50
    page.set_input_files('#receipt',{'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    page.wait_for_function("document.querySelector('#error').textContent.includes('quantities')")
    page.set_input_files('#receipt',receipt)
    page.wait_for_selector('#acceptReceipt')
    page.screenshot(path='evidence/receipt-review.png')
    click('#acceptReceipt')
    assert '6 delivered' in page.inner_text('#timeline')
    assert 'West End Pantry' in page.inner_text('#pickup')
    assert '24 aboard' in page.inner_text('#timeline')
    page.screenshot(path='evidence/replan.png')
    click('#sheet')
    file2=download(page,'#issue')
    click('#sheet')
    page.set_input_files('#receipt',receipt)
    page.wait_for_function("document.querySelector('#error').textContent.includes('already')")
    phone=driver(file2)
    while phone.locator('#record').count():
        phone.click('#record')
    receipt2=download(phone,'#save')
    phone.close()
    page.set_input_files('#receipt',receipt2)
    click('#acceptReceipt')
    click('#closeRun')
    click('#end')
    page.reload(wait_until='networkidle')
    assert 'closed' in page.inner_text('#stage').lower()
    click('#files')
    log=json.loads(download(page,'#report').read_text())
    assert len(log['history'])==2
    assert log['history'][0]['visits'][1]['outcome']=='Refused'
    assert log['history'][0]['visits'][0]['outcome']=='Partial'
    assert sum(log['delivered'])+sum(log['shift']['supply'])==30
    click('#x')
    click('#new')
    page.set_input_files('#runFile',data)
    click('#addCrop')
    page.fill('[name=crop3]','Greens')
    click('#addSite')
    page.fill('[name=name5]','Annex')
    page.fill('[name=lat5]','47.62')
    page.fill('[name=lon5]','-122.32')
    click('#toggleMatrix')
    click('#editform .sticky button')
    assert 'Estimated drives' in page.inner_text('#pickup')
    assert 'Greens' in page.inner_text('#cargo')
    assert not errors, errors
    browser.close()
    print('PASS CSV and JSON onboarding, private fields, offline phone, partial and refused drops, invalid and duplicate reports, replanning, archive, variable dimensions')
