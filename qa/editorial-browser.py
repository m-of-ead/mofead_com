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
    for slug,path in [('collection','/explore/'),('research','/explore/library/software-for-one/'),('lab','/explore/library/form-grammar/'),('library','/explore/library/'),('trip','/explore/library/repeat-trip/')]:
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
   c=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');p=c.new_page();errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if not r.url.startswith(base) else None)
   p.goto(base+'/explore/library/repeat-trip/');p.locator('.trip-lab[data-ready=true]').wait_for()
   assert p.locator('[data-coverage="priorPacked"]').inner_text().replace(' ','')=='2/3'
   assert p.locator('[data-coverage="included"]').inner_text().replace(' ','')=='3/3'
   p.locator('#trip-outdoor').select_option('true');p.locator('#trip-rain').select_option('true');assert p.locator('[data-coverage="included"]').inner_text().replace(' ','')=='5/5'
   p.locator('button[data-toggle="adapter"]').click();assert p.locator('[data-coverage="included"]').inner_text().replace(' ','')=='4/5'
   p.locator('button[data-toggle="shoes"]').click();assert p.locator('button[data-toggle="shoes"]').get_attribute('aria-pressed')=='true'
   p.locator('#trip-reset').click();assert p.locator('[data-coverage="included"]').inner_text().replace(' ','')=='5/5' and p.locator('button[data-toggle="shoes"]').get_attribute('aria-pressed')=='false'
   assert p.locator('button[data-toggle="passport"]').count()==0 and p.locator('button[data-toggle="charger"]').count()==0
   p.locator('#trip-adapter').select_option('false');assert p.locator('[data-coverage="included"]').inner_text().replace(' ','')=='4/4'
   assert not errors and not external,(errors,external);p.screenshot(path=str(out/f'{engine}-trip-interactive.png'),full_page=True);c.close()
   c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference');p=c.new_page();p.goto(base+'/explore/library/form-grammar/');p.locator('.lab[data-ready=true]').wait_for();p.locator('#motion').click();p.wait_for_timeout(300);p.locator('#motion').click();v=p.locator('#form-stage svg').inner_html();p.wait_for_timeout(200);assert p.locator('#form-stage svg').inner_html()==v and p.locator('#motion').get_attribute('aria-pressed')=='false';p.screenshot(path=str(out/f'{engine}-interactive.png'));c.close();b.close();print(engine,'PASS five content views at four widths; form geometry, preset, reset, reduced motion and pause; trip scenarios and override',flush=True)
finally:server.shutdown()
