from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
import subprocess,sys,threading,json,hashlib

P=Path(__file__).resolve().parent; ROOT=P.parents[2]; ART=P/'qa-evidence'
D=json.loads((P/'object.json').read_text()); S=D['summary'].split('. ',1)[0]+'.'
R={}
def record(k,v):
    R[k]=v;print(k,json.dumps(v),flush=True);(ART/'results.json').write_text(json.dumps(R,indent=2))
def blob(p):
    b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def ready(p):p.wait_for_function("document.documentElement.dataset.gate==='ready'",timeout=15000)
def content(p):
    assert p.locator('#source-title').inner_text()==D['title']
    assert p.locator('#source .summary').inner_text()==D['summary']
    assert all(c['text'] in p.locator('#source').inner_text() for c in D['claims'])
    assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==D
    for s in D['sources']:assert p.locator('#source a[href="'+s['url']+'"]').count()>=1
    parts=p.locator('#score .type').all_text_contents()
    assert ' '.join(' '.join(parts).split())==S,(parts,S)
def colors(p):
    return p.evaluate("""() => {const s=getComputedStyle(document.documentElement);
    const lum=x=>{const a=x.trim().slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};
    return Object.fromEntries(['form','idea','relation','turn'].map(k=>{let a=[lum(s.getPropertyValue('--'+k)),lum(s.getPropertyValue('--'+k+'-ink'))].sort((x,y)=>y-x);return [k,(a[0]+.05)/(a[1]+.05)]}))}""")
def overflow(p):
    return p.evaluate("""() => {const bad=[];if(document.documentElement.scrollWidth>innerWidth+2)bad.push('document');for(const e of document.querySelectorAll('.plane,.plane .type,.proof-content,.question-field,.hypothesis,.mast,.source'))if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)bad.push(e.className);return bad}""")
def actual(cdp,selector,expected):
    node=cdp.send('DOM.querySelector',{'nodeId':cdp.send('DOM.getDocument')['root']['nodeId'],'selector':selector})['nodeId']
    used=[f for f in cdp.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts'] if f['glyphCount']>0]
    assert used and all(f['isCustomFont'] and expected in f['familyName'].lower().replace(' ','') for f in used),(selector,used)
    return used
def run(b,url):
    for w,h in [(1440,1000),(390,844),(320,768)]:
        c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce');p=c.new_page();errors=[];outside=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda r:outside.append(r.url) if not r.url.startswith(url.split('/experiments/')[0]) else None)
        p.goto(url+'?seed=23&layout=split');ready(p);assert p.title()=='M of EAD — The Living Sentence'
        cdp=c.new_cdp_session(p);cdp.send('DOM.enable');cdp.send('CSS.enable')
        a=actual(cdp,'.form .type span:first-child','bricolage')
        actual(cdp,'.turn .type','instrument')
        minimum=99
        for seed,layout in [(23,'split'),(284,'fold'),(158,'split')]:
            p.goto(url+f'?seed={seed}&layout={layout}');ready(p)
            assert p.locator('html').get_attribute('data-layout')==layout
            assert p.locator('.nav').evaluate("e=>getComputedStyle(e).display")=='flex'
            assert p.locator('html').get_attribute('data-motion')=='off'
            content(p);minimum=min(minimum,min(colors(p).values()));assert minimum>=5.5
            assert not overflow(p),(w,seed,layout,overflow(p))
            p.screenshot(path=str(ART/f'{w}-{seed}-{layout}.png'),animations='disabled')
            for value in ['0','100','44']:
                p.locator('#form-range').fill(value);assert p.locator('#balance').text_content()==value
                assert not overflow(p),(w,layout,value,overflow(p));content(p)
        p.locator('#recompose').click();assert p.locator('html').get_attribute('data-layout')=='fold'
        for scene in ['proof','uncertainty']:
            p.locator('[data-scene="'+scene+'"]').click();assert p.locator('#'+scene).is_visible();assert not overflow(p),(w,scene,overflow(p));content(p);p.screenshot(path=str(ART/f'{w}-{scene}.png'),animations='disabled')
        p.locator('[data-scene="premise"]').click();p.locator('#remember').check();selected=p.locator('html').get_attribute('data-seed');p.goto(url);ready(p);assert p.locator('html').get_attribute('data-seed')==selected
        p.locator('#clear').click();assert p.evaluate("localStorage.getItem('mofead-living-sentence')") is None
        assert not errors,errors;assert not outside,outside
        record(str(w),{'font':a,'min_tested_contrast':minimum,'content_invariant':True,'balance_extremes_no_overflow':True,'preference_reload_clear':True,'reduced_motion':True,'errors':errors,'external':outside});c.close()
    c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference',record_video_dir=str(ART/'motion'),record_video_size={'width':960,'height':600});p=c.new_page();p.goto(url+'?seed=23&layout=split');ready(p)
    p.wait_for_timeout(850);p.locator('#play').click();p.wait_for_timeout(1300)
    assert p.locator('#balance').text_content()!='44'
    p.locator('#play').click();v=p.locator('#balance').text_content();p.wait_for_timeout(300);assert p.locator('#balance').text_content()==v
    p.locator('#recompose').click();p.wait_for_timeout(900);p.locator('[data-scene="proof"]').click();p.wait_for_timeout(750);p.locator('[data-scene="uncertainty"]').click();p.wait_for_timeout(750)
    record('performance','animated axis and layout balance, pause, recomposition and perspectives verified');c.close()
    c=b.new_context(java_script_enabled=False,viewport={'width':390,'height':844});p=c.new_page();p.goto(url);assert p.locator('#source-title').is_visible();assert all(cl['text'] in p.locator('#source').inner_text() for cl in D['claims']);record('no_js','source readable');c.close()
    c=b.new_context();p=c.new_page();p.route('**/bricolage-variable.woff2',lambda r:r.abort());p.goto(url,wait_until='domcontentloaded');p.wait_for_function("document.documentElement.dataset.gate==='failed'");assert p.locator('.wrap').is_hidden();assert p.locator('.gate a').is_visible();p.unroute('**/bricolage-variable.woff2');p.locator('#retry').click();ready(p);record('font_failure','explicit failure and recovery');c.close()
    c=b.new_context(offline=True,viewport={'width':390,'height':844},reduced_motion='reduce');p=c.new_page();p.goto((ART/'living-sentence.html').as_uri());ready(p);content(p);p.locator('#form-range').fill('80');assert p.locator('#balance').text_content()=='80';assert not overflow(p);record('standalone','offline HTML real font gate, text and slider verified');c.close()
    record('status','PASS')
if __name__=='__main__':
    subprocess.run([sys.executable,str(P/'build.py')],check=True)
    assert blob(P/'object.json')=='c618478f9c32db16b965535cb9ab2915db2eade8'
    assert blob(P/'object.md')=='e86534c7b09a8c4fc61b9b31056d3aabeb238f9f'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            try:run(b,f'http://127.0.0.1:{server.server_port}/experiments/foundation/004/index.html')
            finally:b.close()
    finally:server.shutdown()
