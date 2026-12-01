from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import threading
ROOT=Path(__file__).resolve().parents[1]; out=ROOT/'qa-editorial-evidence';out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'docs')));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit']:
   b=getattr(pw,engine).launch()
   for w,h in [(320,568),(390,844),(1440,900),(2560,1440)]:
    p=b.new_page(viewport={'width':w,'height':h},java_script_enabled=False);errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if not r.url.startswith(base) else None)
    p.goto(base+'/explore/');p.locator('h1').wait_for();assert p.locator('h1').count()==1
    x=p.evaluate("""()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,links:[...document.querySelectorAll('header a,.links a,.primary')].map(n=>n.getBoundingClientRect().height),brand:document.querySelector('.brand').getBoundingClientRect().toJSON()})""")
    assert x['width']<=x['viewport']+1 and all(h>=43 for h in x['links']) and x['brand']['left']>=16 and x['brand']['top']>=18,x
    assert not errors and not external,(errors,external)
    p.screenshot(path=str(out/f'{engine}-{w}x{h}.png'),full_page=True);p.close()
   b.close();print(engine,'PASS four viewports, no JS, local resources, responsive edges and links',flush=True)
finally:server.shutdown()
