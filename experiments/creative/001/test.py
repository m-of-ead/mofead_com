from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,base64,re,json,sys,time
import subprocess
P=Path(__file__).resolve().parent
subprocess.run([sys.executable,str(P/'build.py')],check=True)
p=P/'index.html'; s=p.read_text();out=P/'qa-evidence';out.mkdir(exist_ok=True);d=json.loads((P/'object.json').read_bytes());results={}
def assert_source(page):
 assert page.locator('#source-title').inner_text()==d['title']
 assert page.locator('.summary').inner_text()==d['summary']
 assert all(c['text'] in page.locator('#source').inner_text() for c in d['claims'])
 assert page.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==d
 assert ' '.join(page.locator('#cylinder .word').all_text_contents())==d['summary'].split('. ',1)[0]+'.'
def overflow(page):return page.evaluate('''() => ({doc:document.documentElement.scrollWidth,view:innerWidth,bad:[...document.querySelectorAll('.mast,.nav,.controls,.legend,.reading,.refs')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className)})''')
def check_overflow(p):
 a=overflow(p);assert a['doc']<=a['view']+2 and not a['bad'],a
def font(cdp,selector,expected):
 n=cdp.send('DOM.querySelector',{'nodeId':cdp.send('DOM.getDocument')['root']['nodeId'],'selector':selector})['nodeId'];r=[f for f in cdp.send('CSS.getPlatformFontsForNode',{'nodeId':n})['fonts'] if f['glyphCount']>0];assert r and all(f['isCustomFont'] and expected in f['familyName'].lower().replace(' ','') for f in r),(selector,r);return r
def pixels(p):return p.evaluate('''() => {const c=document.querySelector(document.documentElement.dataset.renderer==='webgl'?'#gl':'#cpu');return c.toDataURL().slice(-30000)}''')
def record(name,val):results[name]=val;print(name,json.dumps(val),flush=True);(out/'results.json').write_text(json.dumps(results,indent=2))
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for w,h in [(1440,1000),(390,844),(320,768)]:
  c=b.new_context(viewport={'width':w,'height':h},offline=True,reduced_motion='reduce');page=c.new_page();err=[];external=[];page.on('pageerror',lambda e:err.append(str(e)));page.on('request',lambda r:external.append(r.url) if r.url.startswith(('http:','https:')) else None)
  start=time.monotonic();page.goto(p.as_uri(),wait_until='domcontentloaded');page.wait_for_function("document.documentElement.dataset.ready==='ready'",timeout=15000)
  assert page.title()=='M of EAD — Creative Coding Lab 001';assert_source(page);check_overflow(page);assert page.locator('html').get_attribute('data-motion')=='off';cdp=c.new_cdp_session(page);cdp.send('DOM.enable');cdp.send('CSS.enable');actual=font(cdp,'#study-name','bricolage')
  renderer=page.locator('html').get_attribute('data-renderer');a=pixels(page);page.locator('#fold').fill('92');assert pixels(page)!=a;assert page.locator('#fold-out').text_content()=='92';a=pixels(page);page.locator('#grain').fill('91');assert pixels(page)!=a;page.locator('#reset-material').click();assert page.locator('#fold-out').text_content()=='58';check_overflow(page)
  page.screenshot(path=str(out/f'{w}-material.png'),animations='disabled')
  for pal in ['carbon','oxide']:
   a=pixels(page);page.locator('button[data-palette='+pal+']').click();assert pixels(page)!=a;check_overflow(page)
   if w==1440:page.screenshot(path=str(out/f'{w}-{pal}.png'),animations='disabled')
  page.locator('button[data-mode=language]').click();check_overflow(page);assert_source(page);serif=font(cdp,'.word.em','instrumentserif');page.locator('#reset-language').click();page.screenshot(path=str(out/f'{w}-language.png'),animations='disabled');a=page.locator('#cylinder').get_attribute('style');page.locator('#angle').fill('-102');assert page.locator('#angle-out').text_content()=='-102°' and page.locator('#cylinder').get_attribute('style')!=a;assert_source(page);check_overflow(page);page.locator('#angle').fill('68');check_overflow(page);page.locator('#reset-language').click()
  page.locator('button[data-mode=form]').click();check_overflow(page);assert_source(page);page.screenshot(path=str(out/f'{w}-form.png'),animations='disabled');a=page.locator('#form-paths path').first.get_attribute('d');page.locator('#twist').fill('92');assert page.locator('#form-paths path').first.get_attribute('d')!=a;page.locator('#density').fill('72');assert page.locator('#form-paths path').count()==72;page.locator('#reseed').click();assert page.locator('#seed-label').text_content()=='SEED 48';page.locator('#reset-form').click();assert page.locator('#form-paths path').first.get_attribute('d')==a;check_overflow(page)
  assert not err,err;assert not external,external;record(str(w),{'actual_bricolage':actual,'actual_serif':serif,'renderer':renderer,'all_controls':'pass','no_overflow':True,'source_invariant':True,'reduced_motion':True,'no_external_requests':True,'page_errors':err});c.close()
 c=b.new_context(viewport={'width':1000,'height':760},offline=True,reduced_motion='no-preference');page=c.new_page();page.goto(p.as_uri(),wait_until='domcontentloaded');page.wait_for_function("document.documentElement.dataset.ready==='ready'");a=pixels(page);page.wait_for_timeout(450);assert pixels(page)!=a;page.locator('#motion').click();a=pixels(page);page.wait_for_timeout(350);assert pixels(page)==a;page.locator('[data-mode=language]').click();page.locator('#motion').click();page.locator('#turn').click();page.wait_for_timeout(800);assert page.locator('#angle-out').text_content()!='0°';page.locator('#turn').click();v=page.locator('#angle-out').text_content();page.wait_for_timeout(400);assert page.locator('#angle-out').text_content()==v;page.locator('#scroll-link').check();page.evaluate('window.scrollTo(0,220)');page.wait_for_timeout(300);assert page.locator('#angle-out').text_content()!=v;record('motion','live material changed / paused, CSS 3D performance / paused, optional normal scrolling verified');c.close()
 c=b.new_context(java_script_enabled=False,viewport={'width':390,'height':844},offline=True);page=c.new_page();page.goto(p.as_uri(),wait_until='domcontentloaded');assert page.locator('#source-title').is_visible();assert all(x['text'] in page.locator('#source').inner_text() for x in d['claims']);record('no_js','full inquiry and source links readable');c.close();b.close()
record('status','PASS')
