"""Check real branded glyphs, expressions, content invariants and preference behavior."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import json,threading,hashlib,subprocess,sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
ART=HERE/'qa-evidence';ART.mkdir(exist_ok=True)
D=json.loads((HERE/'object.json').read_text())
results={}
def record(k,v):
    results[k]=v
    print(k,json.dumps(v),flush=True)
    (ART/'results.json').write_text(json.dumps(results,indent=2))
def blob(path):
    b=path.read_bytes()
    return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def ready(page):
    page.wait_for_function("document.documentElement.dataset.gate==='ready'",timeout=15000)
    assert page.locator('.wrap').is_visible()
    assert page.locator('.gate').is_hidden()
    assert page.evaluate("Array.from(document.fonts).every(f=>f.status==='loaded')")
def check_font(cdp,sel,expected):
    node=cdp.send('DOM.querySelector',{'nodeId':cdp.send('DOM.getDocument')['root']['nodeId'],'selector':sel})['nodeId']
    fonts=cdp.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts']
    actual=[f for f in fonts if f['glyphCount']>0]
    assert actual and all(f['isCustomFont'] and expected in f['familyName'].lower().replace(' ','') for f in actual),(sel,actual)
    return actual
def verify_content(page):
    assert ' '.join(page.locator('h1').inner_text().split())==D['title']
    assert page.locator('.summary').inner_text()==D['summary']
    assert all(c['text'] in page.locator('#inquiry').inner_text() for c in D['claims'])
    assert page.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==D
    for s in D['sources']: assert page.locator('.sources a[href="'+s['url']+'"]').count()==1
def contrast(page):
    return page.evaluate("""() => {
      const s=getComputedStyle(document.documentElement);
      function lum(x){const a=x.trim().replace('#','').match(/../g).map(c=>parseInt(c,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722}
      const pairs={};for(const bg of ['--bg','--surface'])for(const fg of ['--ink','--muted','--action']){const l=[lum(s.getPropertyValue(bg)),lum(s.getPropertyValue(fg))].sort((a,b)=>b-a);pairs[fg+'/'+bg]=(l[0]+.05)/(l[1]+.05)}return pairs
    }""")
def overflow(page):
    return page.evaluate("""() => {
      const a=[];if(document.documentElement.scrollWidth>innerWidth+2)a.push('document');
      for(const e of document.querySelectorAll('h1,h1 span,.summary,.question,.claim,.sources,.mast'))if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)a.push(e.className||e.tagName);
      return a
    }""")
def run(browser,url):
    for w,h in [(1440,1000),(390,844),(320,768)]:
        c=browser.new_context(viewport={'width':w,'height':h},reduced_motion='reduce')
        p=c.new_page();errors=[];outside=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda r:outside.append(r.url) if not r.url.startswith(url.split('/experiments/')[0]) else None)
        p.goto(url+'?view=encounter',wait_until='domcontentloaded');ready(p)
        assert p.title()=='M of EAD — Expressive Grammar 002'
        cdp=c.new_cdp_session(p);cdp.send('DOM.enable');cdp.send('CSS.enable')
        views={}
        for mode in ['encounter','examine','read']:
            p.locator(f'[data-choice="{mode}"]').click()
            assert p.locator('html').get_attribute('data-view')==mode
            assert p.locator('html').get_attribute('data-motion')=='off'
            verify_content(p)
            actual=check_font(cdp,'h1 span:first-child','bricolage')
            if mode=='encounter':check_font(cdp,'h1 .turn','instrument')
            ratios=contrast(p)
            assert min(ratios.values())>=4.5,ratios
            assert not overflow(p),(w,mode,overflow(p))
            p.screenshot(path=str(ART/f'{w}-{mode}.png'),animations='disabled')
            views[mode]={'font':actual,'contrast':ratios}
        p.locator('#new').click();assert p.locator('html').get_attribute('data-view')!='read'
        p.locator('[data-choice="examine"]').click()
        p.locator('#remember').check()
        p.goto(url);ready(p);assert p.locator('html').get_attribute('data-view')=='examine'
        p.locator('#clear').click();assert p.evaluate("localStorage.getItem('mofead-expression-review')") is None
        assert not errors,errors
        assert not outside,outside
        record(str(w),{'views':views,'no_overflow':True,'no_external_requests':True,'preference_reload_and_clear':True,'reduced_motion':True,'content_invariant':True})
        c.close()
    c=browser.new_context(java_script_enabled=False,viewport={'width':390,'height':844});p=c.new_page();p.goto(url);assert p.locator('h1').is_visible()
    verify_content(p);record('no_js','all core text and source links visible');c.close()
    c=browser.new_context();p=c.new_page();p.route('**/bricolage-variable.woff2',lambda r:r.abort());p.goto(url,wait_until='domcontentloaded');p.wait_for_function("document.documentElement.dataset.gate==='failed'");assert p.locator('.wrap').is_hidden();p.unroute('**/bricolage-variable.woff2');p.locator('#retry').click();ready(p);record('font_failure','explicit gate and retry recovery passed');c.close()
    c=browser.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference');p=c.new_page();p.goto(url+'?view=encounter');ready(p)
    def animation(sel):return p.locator(sel).first.evaluate("(e)=>getComputedStyle(e).animationName")
    p.locator('[data-choice="encounter"]').click();assert animation('h1 span')=='unfold-type'
    p.locator('[data-choice="examine"]').click();assert animation('.evidence .claim')=='evidence-arrive'
    p.locator('[data-choice="read"]').click();assert animation('h1 span')=='none'
    p.locator('[data-choice="encounter"]').click();p.locator('#motion').click();assert animation('h1 span')=='none'
    assert not overflow(p);verify_content(p);record('motion_grammar','encounter variable axes, evidence reveal, still reading and pause verified');c.close()
    record('status','PASS')

if __name__=='__main__':
    subprocess.run([sys.executable,str(HERE/'build.py')],check=True)
    assert blob(HERE/'object.json')=='c618478f9c32db16b965535cb9ab2915db2eade8'
    assert blob(HERE/'object.md')=='e86534c7b09a8c4fc61b9b31056d3aabeb238f9f'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            try:run(b,f'http://127.0.0.1:{server.server_port}/experiments/foundation/002/index.html')
            finally:b.close()
    finally:server.shutdown()
