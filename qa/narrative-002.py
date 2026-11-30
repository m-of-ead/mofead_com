from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import threading, hashlib, json, os
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'/'narrative-002'
OUT=ROOT/'qa-narrative-evidence'; OUT.mkdir(exist_ok=True)
if not SITE.exists():SITE=Path(__file__).resolve().parent
for name,sha in {'assets/brand/MofEAD_logo_blk@1x.svg':'7341784651e32e2af6f0418c9577b3207258c6cb','object.json':'c618478f9c32db16b965535cb9ab2915db2eade8','object.md':'e86534c7b09a8c4fc61b9b31056d3aabeb238f9f','assets/fonts/bricolage-variable.woff2':'5cfb00e01fa459dd188c694de27028830acc9ce7','assets/fonts/instrument-serif-italic.woff2':'e1f3123a86f0196825de76d34f32fc02b6bb6b12'}.items():
 b=(SITE/name).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==sha,name
d=json.loads((SITE/'object.json').read_text());server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/';results={}
def record(k,v):
 results[k]=v;print(k,json.dumps(v),flush=True);(OUT/'results.json').write_text(json.dumps(results,indent=2))
def ready(p):
 try:p.wait_for_function("document.documentElement.dataset.ready==='ready'",polling=100,timeout=16000)
 except Exception:
  record('startup-failure',p.evaluate("()=>({ready:document.documentElement.dataset.ready,stage:document.documentElement.dataset.init,error:document.documentElement.dataset.initError,fonts:Array.from(document.fonts,f=>[f.family,f.status])})"));p.screenshot(path=str(OUT/'startup-failure.png'));raise
 fs=p.evaluate("Array.from(document.fonts,f=>[f.family,f.status])");assert len(fs)==2 and all(x[1]=='loaded' for x in fs),fs;return fs
def exact_visible(locator, expected, label):
 expect(locator).to_be_visible(timeout=5000)
 expect(locator).to_have_text(expected,timeout=5000)
 actual=locator.text_content()
 assert actual==expected,(label,repr(actual),repr(expected))
 assert " ".join(locator.inner_text().split())==" ".join(expected.split()),(label,repr(locator.inner_text()),repr(expected))
def openpage(c):
 p=c.new_page();errors=[];resources={};p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:resources.update({r.url.replace(url,'').split('?')[0]:[r.status,r.headers.get('content-type')]}));p.goto(url);return p,errors,resources
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit'] if not os.getenv('ONLY_CHROMIUM') else ['chromium']:
   b=getattr(pw,engine).launch(**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if os.getenv('ONLY_CHROMIUM') else {}))
   for w,h in [(1440,900),(390,844),(320,640),(844,390)]:
    c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<=390 and engine!='firefox',has_touch=w<=390,reduced_motion='reduce');p,errors,resources=openpage(c);fs=ready(p)
    assert p.title()=='M of EAD — The Idea Is Not the Page';assert p.locator('.brand-name').inner_text()=='M of EAD.';assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==d
    # Original asset byte equality is verified above. Wait for actual SVG decoding, then verify its aspect ratio and rendered size.
    p.wait_for_function("()=>{const i=document.querySelector('.brand-symbol img');return i.complete&&i.naturalWidth>0&&i.naturalHeight>0}",polling=100,timeout=10000)
    mark=p.locator('.brand-symbol img').evaluate("e=>({natural:[e.naturalWidth,e.naturalHeight],rect:[e.getBoundingClientRect().width,e.getBoundingClientRect().height]})")
    assert abs(mark['natural'][0]/mark['natural'][1]-1)<.01 and abs(mark['rect'][0]-mark['rect'][1])<1 and mark['rect'][0]>=38,(engine,w,mark)
    for selector in ['.brand','.utils']:
     box=p.locator(selector).bounding_box()
     assert box and box['x']>=-1 and box['x']+box['width']<=w+1,(engine,w,selector,box)
    brand=p.locator('.brand').bounding_box();utils=p.locator('.utils').bounding_box()
    assert brand['x']+brand['width']<=utils['x']+1,(engine,w,brand,utils)
    for k in ['assets/story.css','assets/story.js','assets/fonts/bricolage-variable.woff2','assets/fonts/instrument-serif-italic.woff2','assets/brand/MofEAD_logo_blk@1x.svg']:assert resources[k][0]==200,(k,resources)
    for i in range(6):
     assert p.locator('#stage').get_attribute('data-act')==str(i);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(engine,w,i)
     # Explicitly check settled glyph bounding boxes rather than relying on overflow:hidden.
     bounds=p.locator('#headline .word').evaluate_all("es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right]})")
     assert all(a>=-2 and z<=w+2 for a,z in bounds),(engine,w,i,bounds)
     p.screenshot(path=str(OUT/f'{engine}-{w}-act-{i}.png'),full_page=True)
     if i==3:
      # Compare exact semantic text separately from layout-dependent whitespace.
      exact_visible(p.locator('#expression p'),d['summary'],(engine,w,'human'))
      p.locator('button[data-lens=machine]').click()
      exact_visible(p.locator('#expression pre'),'# '+d['title']+'\n\n'+d['summary'],(engine,w,'machine'))
      p.locator('button[data-lens=human]').click()
      exact_visible(p.locator('#expression p'),d['summary'],(engine,w,'human-return'))
     if i==4:
      for n,claim in enumerate(d['claims'][:2]):exact_visible(p.locator('#evidence section p').nth(n),claim['text'],(engine,w,'evidence',n))
     if i<5:p.locator('#next').click()
    p.locator('#read').click();assert p.locator('#source').is_visible() and not p.locator('#stage').is_visible();assert all(p.locator(f'#claim-{n+1} p').text_content()==c['text'] for n,c in enumerate(d['claims']));p.locator('.backlink').click();assert p.locator('#stage').is_visible();assert not errors,errors;record(f'{engine}-{w}',{'fonts':fs,'six_acts':True,'source':True,'resources':resources,'errors':errors});c.close()
   phone=({**pw.devices['iPhone 13'],'reduced_motion':'no-preference'} if engine=='webkit' else {'viewport':{'width':390,'height':844},'is_mobile':engine!='firefox','has_touch':True,'reduced_motion':'no-preference'})
   phone.pop('default_browser_type',None)
   c=b.new_context(**phone);p,e,r=openpage(c);ready(p);p.wait_for_timeout(1600);before=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_function("v=>document.getElementById('field').toDataURL()!==v",arg=before,polling=150,timeout=6000);p.locator('#pause').click();before=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_timeout(400);assert before==p.locator('#field').evaluate('c=>c.toDataURL()');p.locator('#pause').click();p.locator('#next').tap();expect(p.locator('#stage')).to_have_attribute('data-act','1');assert p.locator('#headline .line').first.evaluate('e=>e.getAnimations().length>0');assert p.locator('#headline .word').first.evaluate('e=>e.getAnimations().length===0');assert p.locator('#headline .line').first.evaluate("e=>e.getAnimations().every(a=>a.effect.getKeyframes().every(k=>!k.fontVariationSettings && !/rotate|scale/.test(k.transform||'')))");p.wait_for_timeout(1000);assert p.locator('#headline .line').first.evaluate("e=>getComputedStyle(e).transform==='none' && getComputedStyle(e).opacity==='1'");p.locator('#next').tap();p.locator('#prev').tap();expect(p.locator('#stage')).to_have_attribute('data-act','1');p.locator('#pause').click();assert p.locator('#headline .line').first.evaluate("e=>getComputedStyle(e).transform==='none' && getComputedStyle(e).opacity==='1'");assert not e,e;record(engine+'-motion','live pixels change, pause freezes, phrase animation, stable type metrics, interruption recovery');c.close()
   c=b.new_context(viewport={'width':390,'height':844},java_script_enabled=False);p=c.new_page();p.goto(url);assert p.locator('#stage').is_visible() and p.locator('#source').is_visible();p.locator('#read').click();assert p.url.endswith('#source');c.close();record(engine+'-no-js','visible stage and source links');b.close()
 record('status','PASS')
finally:server.shutdown()
