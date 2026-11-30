from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import hashlib,json,threading,os
from playwright.sync_api import sync_playwright
SITE=Path(__file__).resolve().parents[1]/'docs'/'living-field'
OUT=Path(os.environ.get('QA_OUTPUT',str(Path(__file__).resolve().parents[1]/'qa-living-field-evidence')));OUT.mkdir(parents=True,exist_ok=True)
def blob(p):
 b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
for f,sha in {'object.json':'c618478f9c32db16b965535cb9ab2915db2eade8','object.md':'e86534c7b09a8c4fc61b9b31056d3aabeb238f9f','assets/fonts/bricolage-variable.woff2':'5cfb00e01fa459dd188c694de27028830acc9ce7','assets/fonts/instrument-serif-italic.woff2':'e1f3123a86f0196825de76d34f32fc02b6bb6b12'}.items():assert blob(SITE/f)==sha,f
d=json.loads((SITE/'object.json').read_text());server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/';results={}
def record(k,v):
 results[k]=v;print(k,json.dumps(v),flush=True);(OUT/'results.json').write_text(json.dumps(results,indent=2))
def ready(p):
 try:p.wait_for_function("document.documentElement.dataset.ready==='ready'",polling=100,timeout=16000)
 except Exception:
  print('STARTUP',p.evaluate("({state:document.documentElement.dataset.ready,error:document.documentElement.dataset.error,fonts:Array.from(document.fonts,f=>[f.family,f.status])})"),flush=True);p.screenshot(path=str(OUT/'startup-failure.png'));raise
 assert all(f[1]=='loaded' for f in p.evaluate('Array.from(document.fonts,f=>[f.family,f.status])'))
def viewport(p):
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2');assert p.locator('.stage').is_visible()
try:
 with sync_playwright() as pw:
  for engine in ('chromium','firefox','webkit'):
   b=getattr(pw,engine).launch()
   for w,h in [(1440,900),(390,844),(320,640),(844,390)]:
    c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<=390 and engine!='firefox',has_touch=w<=390,reduced_motion='reduce');p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);ready(p);viewport(p);assert p.title()=='M of EAD — Living Field';assert p.evaluate("JSON.parse(document.querySelector('#object-data').textContent)")==d
    p.screenshot(path=str(OUT/f'{engine}-{w}-entry.png'));before=p.locator('#art').inner_html();p.locator('#variation').click();assert p.locator('#art').inner_html()!=before
    for i in (1,2,3,4):
     p.locator(f'[data-to="{i}"]').click();assert p.locator('#statement').text_content()==d['claims'][i-1]['text'];viewport(p);p.screenshot(path=str(OUT/f'{engine}-{w}-{i}.png'))
    p.locator('#back').click();assert p.locator('#statement').text_content()==d['claims'][2]['text'];p.locator('.tools [data-read]').click();assert p.locator('#source').is_visible();assert all(x['text'] in p.locator('#source').inner_text() for x in d['claims']);p.locator('#return').click();viewport(p);assert not errors,errors;record(f'{engine}-{w}',{'font_faces':p.evaluate('Array.from(document.fonts,f=>[f.family,f.status])'),'all_claims':True,'variation':True,'source':True,'errors':errors});c.close()
   c=b.new_context(viewport={'width':390,'height':844},java_script_enabled=False);p=c.new_page();p.goto(url);assert p.locator('#entry').is_visible() and p.locator('#source').is_visible();p.locator('[data-to="1"]').click();assert p.url.endswith('#claim-1');c.close()
   c=b.new_context(viewport={'width':390,'height':844});p=c.new_page();p.route('**/bricolage-variable.woff2',lambda r:r.abort());p.goto(url);p.wait_for_function("document.documentElement.dataset.ready==='failed'",polling=100,timeout=16000);assert p.locator('#entry').is_visible() and p.locator('#source').is_visible();c.close()
   c=b.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference');p=c.new_page();p.goto(url);ready(p);p.locator('#motion').click();assert p.locator('#motion').get_attribute('aria-pressed')=='true';assert p.locator('#art .rest').evaluate("e=>getComputedStyle(e).animationName")=='none';p.locator('#motion').click();assert p.locator('#art .rest').evaluate("e=>getComputedStyle(e).animationName")=='drift';p.wait_for_timeout(200);a=p.locator('#art .rest').evaluate("e=>getComputedStyle(e).transform");p.wait_for_timeout(500);assert p.locator('#art .rest').evaluate("e=>getComputedStyle(e).transform")!=a;c.close();b.close();record(engine+'-degraded-motion','PASS')
 record('status','PASS')
finally:server.shutdown()
