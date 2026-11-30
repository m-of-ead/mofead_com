from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import hashlib, json, threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'
OUT=ROOT/'qa-evidence'; OUT.mkdir(exist_ok=True)
def blob(p):
    b=p.read_bytes();return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
for p,sha in {
    'assets/fonts/bricolage-variable.woff2':'5cfb00e01fa459dd188c694de27028830acc9ce7',
    'assets/fonts/instrument-serif-italic.woff2':'e1f3123a86f0196825de76d34f32fc02b6bb6b12',
    'object.json':'c618478f9c32db16b965535cb9ab2915db2eade8',
    'object.md':'e86534c7b09a8c4fc61b9b31056d3aabeb238f9f',
}.items():assert blob(SITE/p)==sha,p
d=json.loads((SITE/'object.json').read_text())
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
results={}
def save(key,val):
    results[key]=val; print(key,json.dumps(val),flush=True);(OUT/'results.json').write_text(json.dumps(results,indent=2))
def ready(p):
    try:p.wait_for_function("document.documentElement.dataset.ready==='ready'",timeout=20000)
    except Exception as error:raise AssertionError(p.evaluate("({ready:document.documentElement.dataset.ready,reason:document.documentElement.dataset.readyReason,faces:Array.from(document.fonts,f=>[f.family,f.status])})")) from error
    assert p.locator('#world').is_visible()
    faces=p.evaluate("Array.from(document.fonts,f=>({family:f.family,status:f.status}))")
    assert all(f['status']=='loaded' for f in faces) and len(faces)==2,faces
    return faces
def check_overflow(p):
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+2")
def content(p):
    assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==d
    assert p.locator('#source h1').text_content()==d['title']
try:
    with sync_playwright() as pw:
        for engine in ['chromium','firefox','webkit']:
            browser=getattr(pw,engine).launch()
            try:
                for w,h in [(1440,900),(390,700),(320,640),(844,390)]:
                    mobile=w<=390 and engine!='firefox'
                    c=browser.new_context(viewport={'width':w,'height':h},has_touch=w<=390,is_mobile=mobile,reduced_motion='reduce')
                    p=c.new_page();errors=[];requests={};external=[]
                    p.on('pageerror',lambda e:errors.append(str(e)))
                    p.on('request',lambda r:external.append(r.url) if not r.url.startswith(url) else None)
                    p.on('response',lambda r:requests.update({r.url.split(url,1)[-1]:{'status':r.status,'type':r.headers.get('content-type','')}}))
                    p.goto(url);faces=ready(p);content(p);check_overflow(p)
                    assert p.title()=='M of EAD — Thoughtfield'
                    for path in ['assets/fonts.css','assets/site.css','assets/experience.js','assets/fonts/bricolage-variable.woff2','assets/fonts/instrument-serif-italic.woff2']:
                        assert requests.get(path,{}).get('status')==200,(engine,path,requests)
                    assert 'text/css' in requests['assets/site.css']['type']
                    assert 'javascript' in requests['assets/experience.js']['type']
                    assert all('font/woff2' in requests[path]['type'] for path in ['assets/fonts/bricolage-variable.woff2','assets/fonts/instrument-serif-italic.woff2'])
                    p.screenshot(path=str(OUT/f'{engine}-{w}-live.png'),animations='disabled')
                    for n,claim in enumerate(d['claims'],1):
                        p.locator(f'button[data-index="{n}"]').click()
                        assert p.locator('#focus-title').text_content()==claim['text']
                        check_overflow(p)
                    p.locator('#read').click();assert p.locator('#source').is_visible();content(p)
                    p.locator('#return').click();assert p.locator('#world').is_visible()
                    assert not errors and not external,(errors,external)
                    save(f'{engine}-{w}',{'faces':faces,'same_origin_requests':requests,'interactive_claims':True,'no_overflow':True,'errors':errors})
                    c.close()
                c=browser.new_context(viewport={'width':390,'height':700},java_script_enabled=False);p=c.new_page();p.goto(url);assert p.locator('#compat').is_visible();assert p.locator('#source').is_visible();check_overflow(p);p.locator('.compat-node[data-place=search]').click();assert p.url.endswith('#claim-1');p.screenshot(path=str(OUT/f'{engine}-no-js.png'));c.close()
                c=browser.new_context(viewport={'width':390,'height':700});p=c.new_page();p.route('**/assets/fonts/bricolage-variable.woff2',lambda route:route.abort());p.goto(url,wait_until='domcontentloaded');p.wait_for_function("document.documentElement.dataset.ready==='failed'");assert p.locator('#compat').is_visible();p.unroute('**/assets/fonts/bricolage-variable.woff2');fresh=[];p.on('request',lambda r:fresh.append(r.url) if 'font-retry=' in r.url and '.woff2' in r.url else None);p.locator('#retry').click();ready(p);assert any('bricolage-variable.woff2' in u for u in fresh),fresh;content(p);check_overflow(p);c.close()
                save(engine+'-degraded','static navigation and font-failure recovery passed')
            finally:browser.close()
    save('status','PASS')
finally:server.shutdown()
