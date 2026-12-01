from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading
ROOT=Path(__file__).resolve().parents[1];out=ROOT/'qa-editorial-evidence';out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'docs')));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit']:
   b=getattr(pw,engine).launch()
   for w,h in [(320,568),(390,844),(1440,900),(2560,1440)]:
    c=b.new_context(viewport={'width':w,'height':h},java_script_enabled=False,reduced_motion='reduce');p=c.new_page();errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if not r.url.startswith(base) else None)
    for slug,path in [('collection','/explore/'),('research','/explore/library/software-for-one/'),('lab','/explore/library/form-grammar/')]:
     p.goto(base+path);p.locator('h1').wait_for()
     x=p.evaluate("""()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,links:[...document.querySelectorAll('header a,.links a,.primary')].map(n=>n.getBoundingClientRect().height),brand:document.querySelector('.brand').getBoundingClientRect().toJSON()})""")
     assert x['width']<=x['viewport']+1 and all(h>=43 for h in x['links']) and x['brand']['left']>=16 and x['brand']['top']>=18,x
     if w in [390,1440]:p.screenshot(path=str(out/f'{engine}-{w}-{slug}.png'),full_page=True)
    assert not errors and not external,(errors,external);c.close()
   c=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(base+'/explore/library/form-grammar/');p.locator('.lab[data-ready=true]').wait_for();svg=p.locator('#form-stage svg');assert svg.get_attribute('data-layers')=='12';before=svg.inner_html()
   p.locator('#count').fill('18');assert svg.get_attribute('data-layers')=='18' and svg.get_attribute('data-vertices')=='864' and svg.inner_html()!=before
   prev=svg.inner_html();p.locator('#twist').fill('-22');assert svg.inner_html()!=prev
   prev=svg.inner_html();p.locator('#yaw').fill('180');assert svg.inner_html()!=prev and svg.get_attribute('data-vertices')=='864'
   p.locator('[data-preset="1"]').click();assert svg.get_attribute('data-layers')=='16'
   p.locator('#reset').click();assert svg.get_attribute('data-layers')=='12' and svg.inner_html()==before
   p.locator('#motion').click();assert svg.inner_html()!=before and p.locator('#motion').get_attribute('aria-pressed')=='false'
   assert not errors,errors;c.close()
   c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference');p=c.new_page();p.goto(base+'/explore/library/form-grammar/');p.locator('.lab[data-ready=true]').wait_for();p.locator('#motion').click();p.wait_for_timeout(300);p.locator('#motion').click();v=p.locator('#form-stage svg').inner_html();p.wait_for_timeout(200);assert p.locator('#form-stage svg').inner_html()==v and p.locator('#motion').get_attribute('aria-pressed')=='false';p.screenshot(path=str(out/f'{engine}-interactive.png'));c.close();b.close();print(engine,'PASS all three content views at four widths; parameter geometry, preset, reset, reduced motion and pause',flush=True)
finally:server.shutdown()
