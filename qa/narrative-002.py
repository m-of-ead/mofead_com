from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import threading, hashlib, json, os
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'/'narrative-002'
OUT=ROOT/'qa-narrative-evidence'; OUT.mkdir(exist_ok=True)
if not SITE.exists():SITE=Path(__file__).resolve().parent
for name,sha in {'assets/brand/MofEAD_logo_blk@1x.svg':'7341784651e32e2af6f0418c9577b3207258c6cb','object.json':'c618478f9c32db16b965535cb9ab2915db2eade8','object.md':'e86534c7b09a8c4fc61b9b31056d3aabeb238f9f','assets/fonts/bricolage-variable.woff2':'5cfb00e01fa459dd188c694de27028830acc9ce7','assets/fonts/instrument-serif-italic.woff2':'e1f3123a86f0196825de76d34f32fc02b6bb6b12'}.items():
 b=(SITE/name).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==sha,name
orig=ET.parse(SITE/'assets/brand/MofEAD_logo_blk@1x.svg').getroot()
original_path=next(e.attrib['d'] for e in orig.iter() if e.attrib.get('id')=='形状结合')
left_lower,right_lower,left_upper,right_upper=[s if s.endswith(' Z') else s+' Z' for s in original_path.split(' Z ')]
rear=right_upper[:right_upper.index(' L168.942057,101.882608')]+right_lower[right_lower.index(' L202.82918,169.658359'):right_lower.index(' L125.498521,109.002621')]+right_upper[right_upper.index(' L146.316718,67.3665631'):]
core_path=' '.join([left_lower,rear,left_upper])
for variant,fill in [('positive','#000000'),('negative','#ffffff'),('adaptive','currentColor')]:
 m=ET.parse(SITE/f'assets/brand/mofead-mark-{variant}.svg').getroot()
 assert m.attrib['viewBox']=='16 64 202 112' and m.attrib['fill']==fill
 path=next(e for e in m.iter() if e.tag.endswith('}path'))
 assert path.attrib['d']==core_path and path.attrib['fill-rule']=='evenodd'
 tail=next(e for e in m.iter() if e.attrib.get('data-mark-part')=='tails')
 assert tail.attrib['d']=='M23 121.8 L50 126 M179 104 L210 94.5' and tail.attrib['fill']=='none' and tail.attrib['stroke']==fill and tail.attrib['stroke-width']=='6' and tail.attrib['stroke-linecap']=='round'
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
def viewport_fit(p,label):
 info=p.evaluate("""()=>{const v=window.visualViewport||{height:innerHeight,width:innerWidth,offsetTop:0};
 const r=id=>{const e=document.querySelector(id),b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right}};
 const s=document.getElementById('space');
 return {height:v.height,width:v.width,stage:r('#stage'),head:r('.chrome'),nav:r('#navigation'),space:r('#space'),next:r('#next'),motion:r('#auto'),scroll:s.scrollHeight,client:s.clientHeight,outer:document.documentElement.scrollHeight,fit:document.getElementById('stage').dataset.viewportHeight,alpha:Number(getComputedStyle(document.getElementById('field')).opacity),mark:getComputedStyle(document.querySelector('.brand-mark [data-mark-part=body]')).fill,titleColor:getComputedStyle(document.querySelector('#headline .word:not(.accent)')).color,brandColor:getComputedStyle(document.querySelector('.brand-name')).color,pause:r('#pause'),sourceLink:r('#read'),pauseIcon:r('#pause .playback-icon'),sourceLabel:r('#read .utility-label'),autoIcon:r('#auto .playback-icon'),tailColor:getComputedStyle(document.querySelector('.brand-mark [data-mark-part=tails]')).stroke,act:document.getElementById('stage').dataset.act}}""")
 assert abs(info['stage']['bottom']-info['height'])<=2 and abs(float(info['fit'])-info['height'])<=2,(label,info)
 for key in ['head','nav','next','motion']:
  box=info[key];assert box['top']>=-1 and box['bottom']<=info['height']+1 and box['left']>=-1 and box['right']<=info['width']+1,(label,key,info)
 assert info['space']['top']>=info['head']['bottom']-1 and info['space']['bottom']<=info['nav']['top']+1,(label,info)
 assert info['outer']<=info['height']+2,(label,info)
 assert .25<=info['alpha']<=.40,(label,info)
 assert info['mark']==info['tailColor']==info['titleColor']==info['brandColor'],(label,'foreground color mismatch',info)
 # Optical center alignment with equal 44px utility targets; screen-reader labels are deliberately visually hidden.
 assert abs((info['pauseIcon']['top']+info['pauseIcon']['bottom'])/2-(info['sourceLabel']['top']+info['sourceLabel']['bottom'])/2)<=1,(label,'utility optical alignment',info)
 assert abs((info['autoIcon']['top']+info['autoIcon']['bottom'])/2-(info['motion']['top']+info['motion']['bottom'])/2)<=1,(label,'story icon alignment',info)
 assert abs(info['pause']['top']-info['sourceLink']['top'])<=1 and abs(info['pause']['bottom']-info['sourceLink']['bottom'])<=1 and info['pause']['bottom']-info['pause']['top']>=43,(label,'utility control alignment',info)
 return info
def swipe(p,dy,dx=0,scroll_to=None):
 # DOM touch event injection exercises the production listener; actual browser touch transport is tested separately with Chromium CDP.
 p.evaluate("""({dy,dx,scrollTo})=>{const el=document.getElementById('space');
 const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
 function emit(type,touches,changed){const e=new Event(type,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:touches},changedTouches:{value:changed}});el.dispatchEvent(e)}
 const t={identifier:7,clientX:x,clientY:y};emit('touchstart',[t],[t]);
 if(scrollTo!==null)el.scrollTop=scrollTo;
 const end={identifier:7,clientX:x+dx,clientY:y+dy};emit('touchend',[],[end])}""",{'dy':dy,'dx':dx,'scrollTo':scroll_to})
def playback(p,selector,playing,subject):
 b=p.locator(selector);action='pause' if playing else 'play';state='playing' if playing else 'paused';label=action.capitalize()+' '+subject
 expect(b).to_have_accessible_name(label)
 expect(b).to_have_attribute('data-state',state)
 expect(b).to_have_attribute('data-action',action)
 expect(b).to_have_attribute('title',label)
 expect(b.locator('.sr')).to_have_text(label)
 assert b.locator('[data-icon='+action+']').evaluate("e=>getComputedStyle(e).display")!='none'
 other='play' if playing else 'pause'
 assert b.locator('[data-icon='+other+']').evaluate("e=>getComputedStyle(e).display")=='none'
 assert b.evaluate("e=>{const r=e.getBoundingClientRect();return r.width>=43&&r.height>=43}")
 assert b.evaluate("e=>!e.hasAttribute('aria-pressed')")
def openpage(c):
 p=c.new_page();errors=[];resources={};p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:resources.update({r.url.replace(url,'').split('?')[0]:[r.status,r.headers.get('content-type')]}));p.goto(url);return p,errors,resources
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit'] if not os.getenv('ONLY_CHROMIUM') else ['chromium']:
   b=getattr(pw,engine).launch(**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if os.getenv('ONLY_CHROMIUM') else {}))
   for w,h in [(1440,900),(390,844),(390,620),(320,568),(844,390)]:
    c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<=390 and engine!='firefox',has_touch=w<=390,reduced_motion='reduce');p,errors,resources=openpage(c);fs=ready(p)
    assert p.title()=='M of EAD — The Idea Is Not the Page';assert p.locator('.brand-name').inner_text()=='M of EAD.';assert p.evaluate("JSON.parse(document.getElementById('object-data').textContent)")==d
    # Preserve exact original left peak and right exterior, close the second slit; verify all exported variants.
    mark=p.locator('.brand-mark')
    assert mark.locator('[data-mark-part=body]').get_attribute('d')==core_path
    assert mark.locator('[data-mark-part=body]').get_attribute('fill-rule')=='evenodd'
    assert mark.get_attribute('viewBox')=='16 64 202 112'
    assert mark.locator('[data-mark-part=body]').evaluate("e=>{const p=(x,y)=>{const s=e.ownerSVGElement.createSVGPoint();s.x=x;s.y=y;return e.isPointInFill(s)};return p(83,100)&&!p(83,128)&&p(150,104)&&p(150,90)}"),(engine,w,'front gap or filled rear peak incorrect')
    tail=mark.locator('[data-mark-part=tails]')
    assert tail.get_attribute('d')=='M23 121.8 L50 126 M179 104 L210 94.5' and tail.get_attribute('fill')=='none'
    assert mark.evaluate("""svg=>{const b=svg.querySelector('[data-mark-part=body]'),t=svg.querySelector('[data-mark-part=tails]');const p=(x,y)=>{const s=svg.createSVGPoint();s.x=x;s.y=y;return s};return t.isPointInStroke(p(36,123.82))&&t.isPointInStroke(p(194.5,99.25))&&!b.isPointInFill(p(36,123.82))&&!b.isPointInFill(p(194.5,99.25))&&!t.isPointInStroke(p(56,126.6))&&!t.isPointInStroke(p(174,105.5))}"""),(engine,w,'orbit tails or clearance incorrect')
    bmark=mark.bounding_box()
    assert bmark and bmark['width']>=35 and abs(bmark['width']/bmark['height']-202/112)<.03,(engine,w,bmark)
    assert p.locator('.brand-symbol').evaluate("e=>getComputedStyle(e).backgroundColor")=='rgba(0, 0, 0, 0)'
    for selector in ['.brand','.utils']:
     box=p.locator(selector).bounding_box()
     assert box and box['x']>=-1 and box['x']+box['width']<=w+1,(engine,w,selector,box)
    brand=p.locator('.brand').bounding_box();utils=p.locator('.utils').bounding_box()
    assert brand['x']+brand['width']<=utils['x']+1,(engine,w,brand,utils)
    for k in ['assets/story.css','assets/story.js','assets/fonts/bricolage-variable.woff2','assets/fonts/instrument-serif-italic.woff2']:assert resources[k][0]==200,(k,resources)
    for i in range(6):
     assert p.locator('#stage').get_attribute('data-act')==str(i);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(engine,w,i)
     layout=viewport_fit(p,(engine,w,h,i))
     expect(p.locator('#pause')).to_have_accessible_name('Play motion')
     expect(p.locator('#auto')).to_have_accessible_name('Play story')
     expect(p.locator('#auto')).to_be_disabled()
     if i in [0,2,4] and w==390 and h==620:p.locator('.chrome').screenshot(path=str(OUT/f'{engine}-header-act-{i}.png'))
     # Explicitly check settled glyph bounding boxes rather than relying on overflow:hidden.
     bounds=p.locator('#headline .word').evaluate_all("es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right]})")
     assert all(a>=-2 and z<=w+2 for a,z in bounds),(engine,w,i,bounds)
     p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-act-{i}.png'),full_page=False)
     if i==3:
      # Compare exact semantic text separately from layout-dependent whitespace.
      exact_visible(p.locator('#expression p'),d['summary'],(engine,w,'human'))
      p.locator('button[data-lens=machine]').click()
      exact_visible(p.locator('#expression pre'),'# '+d['title']+'\n\n'+d['summary'],(engine,w,'machine'))
      viewport_fit(p,(engine,w,h,'machine'))
      p.locator('button[data-lens=human]').click()
      exact_visible(p.locator('#expression p'),d['summary'],(engine,w,'human-return'))
     if i==4:
      for n,claim in enumerate(d['claims'][:2]):exact_visible(p.locator('#evidence section p').nth(n),claim['text'],(engine,w,'evidence',n))
     if i<5:p.locator('#next').click()
    p.locator('#read').click();assert p.locator('#source').is_visible() and not p.locator('#stage').is_visible();assert all(p.locator(f'#claim-{n+1} p').text_content()==c['text'] for n,c in enumerate(d['claims']));p.locator('.backlink').click();assert p.locator('#stage').is_visible();assert not errors,errors;record(f'{engine}-{w}x{h}',{'fonts':fs,'six_acts':True,'source':True,'resources':resources,'errors':errors});c.close()
   phone=({**pw.devices['iPhone 13'],'reduced_motion':'no-preference'} if engine=='webkit' else {'viewport':{'width':390,'height':844},'is_mobile':engine!='firefox','has_touch':True,'reduced_motion':'no-preference'})
   phone.pop('default_browser_type',None)
   c=b.new_context(**phone);p,e,r=openpage(c);ready(p);playback(p,'#pause',True,'motion');playback(p,'#auto',False,'story');p.locator('#auto').focus();p.keyboard.press('Space');playback(p,'#auto',True,'story');p.keyboard.press('Enter');playback(p,'#auto',False,'story');p.wait_for_timeout(1600);before=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_function("v=>document.getElementById('field').toDataURL()!==v",arg=before,polling=150,timeout=6000);p.locator('#pause').click();playback(p,'#pause',False,'motion');before=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_timeout(400);assert before==p.locator('#field').evaluate('c=>c.toDataURL()');p.locator('#pause').focus();p.keyboard.press('Enter');playback(p,'#pause',True,'motion');p.locator('#next').tap();expect(p.locator('#stage')).to_have_attribute('data-act','1');assert p.locator('#headline .line').first.evaluate('e=>e.getAnimations().length>0');assert p.locator('#headline .word').first.evaluate('e=>e.getAnimations().length===0');assert p.locator('#headline .line').first.evaluate("e=>e.getAnimations().every(a=>a.effect.getKeyframes().every(k=>!k.fontVariationSettings && !/rotate|scale/.test(k.transform||'')))");p.wait_for_timeout(1000);assert p.locator('#headline .line').first.evaluate("e=>getComputedStyle(e).transform==='none' && getComputedStyle(e).opacity==='1'");p.locator('#next').tap();p.locator('#prev').tap();expect(p.locator('#stage')).to_have_attribute('data-act','1');p.locator('#pause').click();assert p.locator('#headline .line').first.evaluate("e=>getComputedStyle(e).transform==='none' && getComputedStyle(e).opacity==='1'");assert not e,e;record(engine+'-motion','live pixels change, pause freezes, phrase animation, stable type metrics, interruption recovery, accessible playback icons and keyboard');c.close()
   # Actual browser viewport shrink/expand, rather than only initial screen-size emulation.
   c=b.new_context(viewport={'width':390,'height':844},is_mobile=engine!='firefox',has_touch=True,reduced_motion='reduce')
   p,e,r=openpage(c);ready(p)
   initial=viewport_fit(p,(engine,'initial'))
   assert initial['scroll']<=initial['client']+4,(engine,'initial must fit at normal phone height',initial)
   swipe(p,-110);expect(p.locator('#stage')).to_have_attribute('data-act','1')
   p.wait_for_timeout(330);swipe(p,110);expect(p.locator('#stage')).to_have_attribute('data-act','0')
   p.wait_for_timeout(330);swipe(p,-20,110);expect(p.locator('#stage')).to_have_attribute('data-act','0')
   p.set_viewport_size({'width':390,'height':610});p.wait_for_function("Math.abs(+document.getElementById('stage').dataset.viewportHeight-visualViewport.height)<=2",polling=100)
   viewport_fit(p,(engine,'browser-chrome-simulation'))
   p.locator('#timeline button').nth(4).click();expect(p.locator('#stage')).to_have_attribute('data-act','4')
   info=viewport_fit(p,(engine,'long-evidence'))
   assert info['scroll']>info['client'],info
   # A gesture that reads more content does not navigate. A distinct swipe from the end does.
   p.locator('#space').evaluate('e=>e.scrollTop=0')
   p.wait_for_timeout(330);swipe(p,-110,scroll_to=35);expect(p.locator('#stage')).to_have_attribute('data-act','4')
   p.locator('#space').evaluate('e=>e.scrollTop=e.scrollHeight-e.clientHeight')
   p.wait_for_timeout(330);swipe(p,-110);expect(p.locator('#stage')).to_have_attribute('data-act','5')
   p.wait_for_timeout(330);p.locator('#space').evaluate('e=>e.scrollTop=e.scrollHeight-e.clientHeight');swipe(p,-110);expect(p.locator('#stage')).to_have_attribute('data-act','5')
   p.set_viewport_size({'width':390,'height':844});p.wait_for_function("Math.abs(+document.getElementById('stage').dataset.viewportHeight-visualViewport.height)<=2",polling=100);viewport_fit(p,(engine,'expanded'))
   p.locator('#read').click();assert p.locator('#source').is_visible() and p.evaluate("document.documentElement.scrollHeight>innerHeight")
   p.locator('.backlink').click();viewport_fit(p,(engine,'source-return'))
   assert not e,e
   if engine=='chromium':
    # Browser-level trusted touch input via CDP (not a DOM event mock).
    p.locator('.brand').click();p.wait_for_timeout(350)
    session=c.new_cdp_session(p)
    box=p.locator('#space').bounding_box();x=box['x']+box['width']*.86;y=box['y']+box['height']*.73
    session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for step in range(1,7):
     session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-step*20}]})
     p.wait_for_timeout(30)
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    expect(p.locator('#stage')).to_have_attribute('data-act','1')
    session.detach()
    record('chromium-trusted-touch','CDP touch swipe advanced chapter')
   record(engine+'-viewport-swipe','visible aligned chrome and mark matches title color; resize; swipe next/back; horizontal ignored; long-content scrolling; end boundary; source reading');c.close()
   c=b.new_context(viewport={'width':390,'height':844},java_script_enabled=False);p=c.new_page();p.goto(url);assert p.locator('#stage').is_visible() and p.locator('#source').is_visible();p.locator('#read').click();assert p.url.endswith('#source');c.close();record(engine+'-no-js','visible stage and source links');b.close()
 record('status','PASS')
finally:server.shutdown()
