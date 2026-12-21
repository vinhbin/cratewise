"""Check role controls and mobile layout without external requests."""
from playwright.sync_api import sync_playwright, expect
import sys
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:14311/cratewise/'
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page.goto(base,wait_until='networkidle')
    page.set_default_timeout(4500)
    page.evaluate('document.fonts.ready')
    def check_targets(query):
        for item in page.locator(query).all():
            box=item.bounding_box()
            if box:
                assert min(box['width'],box['height'])>=44,(item.inner_text(),box)
    for width in [320,360,390,430,768,1024,1280,1440]:
        page.set_viewport_size({'width':width,'height':844})
        check_targets('#practice,.skip,#new,#library,.seg button')
        assert page.evaluate('document.documentElement.scrollWidth')==width,width
        if width>680:
            assert page.locator('#scenario h2 span').bounding_box()['x']+page.locator('#scenario h2 span').bounding_box()['width']<=page.locator('.scene').bounding_box()['x']
    page.set_viewport_size({'width':390,'height':844})
    page.tap('[href="./judge.html"]')
    expect(page.locator("table")).to_contain_text("35 min")
    for width in [320,390,768,1440]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth')==width,width
        check_targets('.go, header a, footer a')
    page.set_viewport_size({'width':390,'height':844})
    page.tap('.go')
    page.tap('#practice')
    expect(page.locator('#pantrySelect')).to_be_visible()
    for width in [320,360,390,430]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth')==width,width
        check_targets('[data-role],#leave,#pantrySelect,#links')
        if width==390:
            page.frame_locator('#pantryPreview').locator('#closed').wait_for()
            page.screenshot(path='evidence/role-mobile.png')
    page.tap('[data-role=dispatch]')
    expect(page.locator('#decision')).to_be_visible()
    page.tap('[data-role=driver]')
    expect(page.locator('#driverPreview')).to_be_visible()
    browser.close()
    print('PASS mobile targets, real taps, role switching, headline clear of illustration')
