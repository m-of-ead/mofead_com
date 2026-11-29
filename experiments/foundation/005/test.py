from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
import subprocess,sys,threading,json,hashlib
P=Path(__file__).resolve().parent;ROOT=P.parents[2];ART=P/'qa-evidence';ART.mkdir(exist_ok=True)
D=json.loads((P/'object.json').read_text());S=D['summary'].split('. ',1)[0]+'.'
R={}
def record(k,v):
    R[k]=v;print(k,json.dumps(v),flush=True);(ART/'results.json').write_text(json.dumps(R,indent=2))
def blob(p):
    b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def ready(p):p.wait_for_function("document.documentElement.dataset.gate==='ready'",timeout=15000)
def content(p):
    assert p.locator('#source h2').inner_text()==D['title']
    assert p.locator('.source-summary').inner_text()==D['summary']
    assert all(c['text'] in p.locator('#source').inner_text() for c in D['claims'])
    assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==D
    assert ' '.join(' '.join(p.locator('.sentence > span').all_text_contents()).split())==S
    for s in D['sources']:assert p.locator('#source a[href="'+s['url']+'"]').count()>=1
def actual(c,selector,expected):
    node=c.send('DOM.querySelector',{'nodeId':c.send('DOM.getDocument')['root']['nodeId'],'selector':selector})['nodeId']
    used=[f for f in c.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts'] if f['glyphCount']>0]
    assert used and all(f['isCustomFont'] and expected in f['familyName'].lower().replace(' ','') for f in used),(selector,used)
    return used
def contrast(p):
    return p.evaluate("""() => {const s=getComputedStyle(document.documentElement);
    const lum=h=>{const a=h.trim().slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};
    const ratio=(a,b)=>{const x=[lum(s.getPropertyValue(a)),lum(s.getPropertyValue(b))].sort((a,b)=>b-a);return (x[0]+.05)/(x[1]+.05)};
    return {ink:ratio('--ink','--ground'),quiet:ratio('--quiet','--ground'),source:ratio('--paperink','--paper')}}""")
def overflow(p):
    return p.evaluate("""() => {const a=[];if(document.documentElement.scrollWidth>innerWidth+2)a.push('document');for(const e of document.querySelectorAll('.sentence,.sentence>span,.abstract,.scene,.claim,.mast,.controls,.source'))if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)a.push(e.className);return a}""")
def run(b,url):
    for w,h in [(1440,1000),(390,844),(320,768)]:
        c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce');p=c.new_page();errors=[];outside=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda r:outside.append(r.url) if not r.url.startswith(url.split('/experiments/')[0]) else None)
        p.goto(url+'?atmosphere=ember');ready(p);assert p.title()=='M of EAD — Luminous Depth'
        cdp=c.new_cdp_session(p);cdp.send('DOM.enable');cdp.send('CSS.enable')
        a=actual(cdp,'.sentence .idea','bricolage');actual(cdp,'.sentence .turn','instrument')
        ratios={}
        for pal in ['ember','opal','tide']:
            p.locator('button[data-atmosphere="'+pal+'"]').click()
            assert p.locator('html').get_attribute('data-atmosphere')==pal
            content(p);rr=contrast(p);assert min(rr.values())>=4.5,(pal,rr);ratios[pal]=rr
            assert not overflow(p),(w,pal,overflow(p))
            p.screenshot(path=str(ART/f'{w}-{pal}.png'),animations='disabled')
            for value in ['0','100','45']:
                p.locator('#depth').fill(value);assert p.locator('#depth-value').text_content()==value;assert not overflow(p),(w,pal,value,overflow(p));content(p)
        for scene in ['evidence','question']:
            p.locator('[data-scene="'+scene+'"]').click();assert p.locator('#'+scene).is_visible();assert not overflow(p),(w,scene,overflow(p));content(p);p.screenshot(path=str(ART/f'{w}-{scene}.png'),animations='disabled')
        p.locator('[data-scene="idea"]').click();p.locator('#remember').check();p.goto(url);ready(p);assert p.locator('html').get_attribute('data-atmosphere')=='tide';p.locator('#clear').click();assert p.evaluate("localStorage.getItem('mofead-atmosphere')") is None
        assert not errors,errors;assert not outside,outside;assert p.locator('html').get_attribute('data-motion')=='off'
        record(str(w),{'font':a,'solid_token_contrast':ratios,'content_invariant':True,'no_overflow':True,'preference_reload_clear':True,'reduced_motion':True,'errors':errors,'external':outside});c.close()
    c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference',record_video_dir=str(ART/'motion'),record_video_size={'width':960,'height':600});p=c.new_page();p.goto(url+'?atmosphere=ember');ready(p)
    p.locator('#perform').click();p.wait_for_timeout(1300);assert p.locator('#depth-value').text_content()!='45';p.locator('#perform').click();v=p.locator('#depth-value').text_content();p.wait_for_timeout(300);assert p.locator('#depth-value').text_content()==v
    p.locator('[data-atmosphere="opal"]').last.click();p.wait_for_timeout(650);p.locator('[data-atmosphere="tide"]').last.click();p.wait_for_timeout(650);p.locator('[data-scene="evidence"]').click();p.wait_for_timeout(750);record('motion','depth performance and pause, atmosphere and evidence switch passed');c.close()
    c=b.new_context(java_script_enabled=False,viewport={'width':390,'height':844});p=c.new_page();p.goto(url);assert p.locator('#source h2').is_visible();content(p);record('no_js','source accessible');c.close()
    c=b.new_context();p=c.new_page();p.route('**/bricolage-variable.woff2',lambda r:r.abort());p.goto(url,wait_until='domcontentloaded');p.wait_for_function("document.documentElement.dataset.gate==='failed'");assert p.locator('.wrap').is_hidden() and p.locator('.gate a').is_visible();p.unroute('**/bricolage-variable.woff2');p.locator('#retry').click();ready(p);record('font_failure','failure and retry verified');c.close()
    record('status','PASS')
if __name__=='__main__':
    subprocess.run([sys.executable,str(P/'build.py')],check=True)
    assert blob(P/'object.json')=='c618478f9c32db16b965535cb9ab2915db2eade8' and blob(P/'object.md')=='e86534c7b09a8c4fc61b9b31056d3aabeb238f9f'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            try:run(b,f'http://127.0.0.1:{server.server_port}/experiments/foundation/005/index.html')
            finally:b.close()
    finally:server.shutdown()
