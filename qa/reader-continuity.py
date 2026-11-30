from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import json, threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; SITE=ROOT/'docs'; OUT=ROOT/'qa-reader-evidence'; OUT.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
catalog=json.loads((SITE/'catalog.json').read_text())
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit']:
   browser=getattr(pw,engine).launch()
   try:
    for w,h in [(1440,900),(390,844),(320,568),(844,390)]:
     context=browser.new_context(viewport={'width':w,'height':h},java_script_enabled=False,reduced_motion='reduce')
     for item in catalog['objects']:
      path=item['representations']['read'].split('/mofead_com/',1)[1]
      slug=path.split('/')[1]
      obj=json.loads((SITE/'knowledge'/slug/'object.json').read_text())
      page=context.new_page();page.goto(base+path)
      assert page.locator('main article h1').is_visible()
      assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(engine,w,slug)
      page.keyboard.press('Tab');assert page.locator('.reader-skip').evaluate('(a)=>a===document.activeElement')
      page.keyboard.press('Enter');assert page.url.endswith('#reader-main')
      nav=page.get_by_role('navigation',name='On this page')
      assert nav.locator('ol li').count()==len(obj['claims'])
      for claim in obj['claims']:
       cid=claim['id'];nav.locator(f'a[href="#{cid}"]').click()
       assert page.url.endswith('#'+cid)
       assert page.locator(f'section[id="{cid}"]:target').count()==1
       for sid in claim['sourceIds']:
        page.locator(f'section[id="{cid}"] a[href="#source-{sid}"]').click()
        assert page.url.endswith('#source-'+sid)
        page.locator(f'li[id="source-{sid}"] a[href="#{cid}"]').click()
        assert page.url.endswith('#'+cid)
      page.goto(base+path+'#sources')
      assert page.locator('#sources:target').count()==1
      page.goto(base+path);nav.scroll_into_view_if_needed()
      page.screenshot(path=str(OUT/f'{engine}-{w}-{h}-{slug}.png'))
      print(engine,w,h,slug,'PASS no-script navigation, source round trips, deep links, keyboard skip, width',flush=True)
      page.close()
     context.close()
   finally:browser.close()
finally:server.shutdown()
