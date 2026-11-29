from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
import subprocess,sys,threading,json,hashlib,time

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
ART=HERE/'qa-evidence';ART.mkdir(exist_ok=True)
D=json.loads((HERE/'object.json').read_text())
R={}
def record(k,v):
    R[k]=v;print(k,json.dumps(v),flush=True);(ART/'results.json').write_text(json.dumps(R,indent=2))
def blob(p):
    b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def ready(p):p.wait_for_function("document.documentElement.dataset.gate==='ready'",timeout=15000)
def content(p):
    assert p.locator('#source-title').inner_text()==D['title']
    assert all(c['text'] in p.locator('#source').inner_text() for c in D['claims'])
    assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==D
    for s in D['sources']:assert p.locator('#source a[href="'+s['url']+'"]').count()>=1
def contrast(p):
    return p.evaluate("""() => {
      const s=getComputedStyle(document.documentElement);
      const lum=h=>{const a=h.trim().slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};
      const ratio=(a,b)=>{const x=[lum(a),lum(b)].sort((a,b)=>b-a);return (x[0]+.05)/(x[1]+.05)};
      return {world:ratio(s.getPropertyValue('--ink'),s.getPropertyValue('--canvas')),evidenceA:ratio('#221636',s.getPropertyValue('--b')),evidenceB:ratio('#221636',s.getPropertyValue('--c')),paper:ratio(s.getPropertyValue('--paperink'),s.getPropertyValue('--paper'))}
    }""")
def fonts(c,p,sel,expected):
    node=c.send('DOM.querySelector',{'nodeId':c.send('DOM.getDocument')['root']['nodeId'],'selector':sel})['nodeId']
    actual=[f for f in c.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts'] if f['glyphCount']>0]
    assert actual and all(f['isCustomFont'] and expected in f['familyName'].lower().replace(' ','') for f in actual),(sel,actual)
def overflow(p):
    return p.evaluate("""() => {const bad=[];if(document.documentElement.scrollWidth>innerWidth+2)bad.push('document');for(const e of document.querySelectorAll('.title,.abstract,.evidence,.scene-head,.question-copy,.mast,.source'))if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)bad.push(e.className);return bad}""")
def run(b,url):
    for w,h in [(1440,1000),(390,844),(320,768)]:
        c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce');p=c.new_page();errors=[];outside=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda r:outside.append(r.url) if not r.url.startswith(url.split('/experiments/')[0]) else None)
        p.goto(url+'?palette=cobalt&seed=4021');ready(p);assert p.title().startswith('M of EAD')
        cdp=c.new_cdp_session(p);cdp.send('DOM.enable');cdp.send('CSS.enable')
        fonts(cdp,p,'.title span:first-child','bricolage');fonts(cdp,p,'.title em','instrument')
        ratios={}
        for pal in ['cobalt','solar','iris']:
            p.goto(url+'?palette='+pal+'&seed=4021');ready(p);content(p)
            assert p.locator('html').get_attribute('data-palette')==pal
            assert p.locator('html').get_attribute('data-motion')=='off'
            rr=contrast(p);assert min(rr.values())>=4.5,(pal,rr);ratios[pal]=rr
            assert not overflow(p),(w,pal,overflow(p))
            p.screenshot(path=str(ART/f'{w}-{pal}-field.png'),animations='disabled')
        p.goto(url+'?palette=cobalt&seed=4021');ready(p)
        a=p.locator('#ribbons path').first.get_attribute('d');p.locator('#aperture').fill('85')
        assert p.locator('#phase-label').text_content()=='85';assert p.locator('#ribbons path').first.get_attribute('d')!=a
        p.locator('#refract').click();assert p.locator('html').get_attribute('data-palette')!='cobalt'
        for scene in ['trace','open']:
            p.locator('[data-scene="'+scene+'"]').click();assert p.locator('#'+scene).is_visible();assert not overflow(p),(w,scene,overflow(p));content(p);p.screenshot(path=str(ART/f'{w}-{scene}.png'),animations='disabled')
        chosen=p.locator('html').get_attribute('data-palette')
        p.locator('#remember').check();p.goto(url);ready(p);assert p.locator('html').get_attribute('data-palette')==chosen
        p.locator('#clear').click();assert p.evaluate("localStorage.getItem('mofead-chromatic-context')") is None
        assert not errors,errors;assert not outside,outside
        record(str(w),{'contrast':ratios,'font':'actual','content':'unchanged','no_overflow':True,'no_external_requests':True,'aperture_recompose':True,'preference_reload_clear':True,'reduced_motion':True});c.close()
    c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference',record_video_dir=str(ART/'motion'),record_video_size={'width':960,'height':600});p=c.new_page();p.goto(url+'?palette=cobalt&seed=4021');ready(p)
    a=p.locator('#ribbons path').first.get_attribute('d');p.wait_for_timeout(300);assert p.locator('#ribbons path').first.get_attribute('d')!=a
    p.locator('#motion').click();a=p.locator('#ribbons path').first.get_attribute('d');p.wait_for_timeout(300);assert p.locator('#ribbons path').first.get_attribute('d')==a
    p.locator('#refract').click();p.wait_for_timeout(750);p.locator('#motion').click();p.wait_for_timeout(900);p.locator('[data-scene="trace"]').click();p.wait_for_timeout(750);p.locator('[data-scene="open"]').click();p.wait_for_timeout(750);record('motion','live geometry and actual pause passed; screen recording captured');c.close()
    c=b.new_context(java_script_enabled=False,viewport={'width':390,'height':844});p=c.new_page();p.goto(url);assert p.locator('#source-title').is_visible();assert all(cl['text'] in p.locator('#source').inner_text() for cl in D['claims']);record('no_js','source readable');c.close()
    c=b.new_context();p=c.new_page();p.route('**/bricolage-variable.woff2',lambda r:r.abort());p.goto(url,wait_until='domcontentloaded');p.wait_for_function("document.documentElement.dataset.gate==='failed'");assert p.locator('.wrap').is_hidden();assert p.locator('.gate a').is_visible();p.unroute('**/bricolage-variable.woff2');p.locator('#retry').click();ready(p);record('font_failure','retry passed');c.close()
    record('status','PASS')
if __name__=='__main__':
    subprocess.run([sys.executable,str(HERE/'build.py')],check=True)
    assert blob(HERE/'object.json')=='c618478f9c32db16b965535cb9ab2915db2eade8'
    assert blob(HERE/'object.md')=='e86534c7b09a8c4fc61b9b31056d3aabeb238f9f'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            b=p.chromium.launch()
            try:run(b,f'http://127.0.0.1:{server.server_port}/experiments/foundation/003/index.html')
            finally:b.close()
    finally:server.shutdown()
