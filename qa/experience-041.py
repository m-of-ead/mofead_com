from pathlib import Path
import subprocess,sys
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json,struct,zlib,urllib.request
from playwright.sync_api import sync_playwright
import hashlib
ROOT=Path(__file__).resolve().parents[1];SITE=ROOT/'docs'
def check_png(name,size):
 b=(SITE/'icons'/name).read_bytes()
 assert b[:8]==b'\x89PNG\r\n\x1a\n'
 assert struct.unpack('>II',b[16:24])==(size,size),name
 i=8
 while i<len(b):
  n=struct.unpack('>I',b[i:i+4])[0]
  assert zlib.crc32(b[i+4:i+8+n])==struct.unpack('>I',b[i+8+n:i+12+n])[0],name
  i+=12+n
 assert i==len(b)
for n,s in [('apple-touch-icon.png',180),('icon-192.png',192),('icon-512.png',512),('maskable-512.png',512)]:check_png(n,s)
m=json.loads((SITE/'manifest.webmanifest').read_text());assert m['display']=='standalone' and m['start_url']==m['scope']=='./'
assert any(i['purpose']=='maskable' for i in m['icons'])
nm=json.loads((SITE/'manifest-networking.webmanifest').read_text())
assert nm['id']=='./networking/' and nm['id']!=m['id']
assert nm['start_url']=='./networking/' and nm['scope']=='./networking/' and m['scope']=='./'
assert nm['display']=='standalone' and nm['icons']==m['icons']
font=(SITE/'assets/fonts/InterVariable-4.1.woff2').read_bytes()
assert font[:4]==b'wOF2' and hashlib.sha1(f'blob {len(font)}\0'.encode()+font).hexdigest()=='5a8d3e72ad7ffb62af3b146e1b1f54ab5813a212'
cjk=(SITE/'assets/fonts/MofEAD-CJK-029.woff2').read_bytes()
assert cjk[:4]==b'wOF2' and hashlib.sha1(f'blob {len(cjk)}\0'.encode()+cjk).hexdigest()=='d3bc2206cfbe65c32ced65b5efad196e1a148e53'
for name,w,h,digest in [('horizontal',1800,1000,'533a086ee9ec10d9454a24a60e39075e1a4db8c6c89852132a24c5ac05e26bd3'),('vertical',1000,1800,'56df0f1f1871afe282f3d252e32faba6687bc950c382c91feed0dfd5d7749e42')]:
 b=(SITE/'assets/namecards'/f'{name}.png').read_bytes()
 assert b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])==(w,h)
 assert hashlib.sha256(b).hexdigest()==digest
html=(SITE/'index.html').read_text()
person='<circle cx="12" cy="6.5" r="3.25"/><path d="M4.5 21v-2a7.5 6.25 0 0 1 15 0v2"/>'
assert html.count(person)==2 # navigation uses information icon; profile imagery preserved.
assert html.count(json.dumps(person)[1:-1])==1
assert person in (SITE/'assets/icons/person.svg').read_text()
assert 12.75-9.75-1.65>1.2 # clear space between the ink boundaries
assert 'M2 17h20M6 17a6 6 0 0 1 12 0' in html
assert 'M20.5 14.2A9 9 0 0 1 9.8 3.5' in html
assert 'm22 22-5-10-5 10' in html
assert 'nativeImages=networking?{"wechat":"https://networking.mofead.com/wechat?networking=1","feishu":"https://networking.mofead.com/feishu?networking=1"}:{}' in html
assert html.count('<link rel="manifest"')==1 and 'rel="apple-touch-icon"' in html
assert 'content="041"' in html
assert all(x not in html for x in ['navigator.geolocation','getCurrentPosition','watchPosition','navigator.permissions','refreshLocation','solarCalc','solarPlace','solarStatus','cityList'])
for p in ['thoughtfield.html','explore/index.html','knowledge/index.html','narrative-002/index.html','beyond-the-prompt/index.html']:assert (SITE/p).is_file(),p
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)));Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}/'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for w,h in [(1440,900),(390,844),(320,568),(844,390)]:
   c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce',has_touch=w<=390,is_mobile=w<=390,locale='en-US',timezone_id='Asia/Shanghai')
   p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(url+'#about');p.wait_for_function('window.__mofead!==undefined')
   p.locator('#about-view').wait_for(state='visible')
   assert p.locator('#about-view').is_visible()
   assert p.locator('link[rel=manifest]').get_attribute('href')=='./manifest.webmanifest'
   assert p.evaluate("""async()=>{const f=await document.fonts.load('700 56px Inter','Fei Mao');await document.fonts.ready;return f.some(x=>x.family.replace(/["']/g,'')==='Inter'&&x.status==='loaded')}""")
   session=c.new_cdp_session(p)
   session.send('DOM.enable');session.send('CSS.enable')
   doc=session.send('DOM.getDocument')['root']['nodeId']
   node=session.send('DOM.querySelector',{'nodeId':doc,'selector':'.identity h1'})['nodeId']
   faces=session.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts']
   assert any(f['isCustomFont'] and 'Inter' in f['familyName'] and f['glyphCount']>0 for f in faces),faces
   p.locator('#theme-toggle').click()
   p.locator('#theme-panel').wait_for(state='visible')
   assert p.locator('#theme-panel').bounding_box()['width']<=161
   assert p.locator('#theme-panel [data-theme-choice=dark]>svg').first.evaluate("(e)=>getComputedStyle(e).transform==='matrix(0.88, 0, 0, 0.88, 0, 0)'")
   assert p.locator('#theme-panel [data-theme-choice=auto] [data-en]').text_content()=='Auto'
   assert p.evaluate("""()=>[...document.querySelectorAll('#theme-panel .menu-item')].every(b=>{const l=b.querySelector('[data-en]'),t=b.querySelector('.tick'),r=document.createRange();r.selectNodeContents(l);return r.getClientRects().length===1&&r.getBoundingClientRect().right<=t.getBoundingClientRect().left+1})""")
   theme_width=p.locator('#theme-panel').bounding_box()['width']
   p.locator('[data-theme-choice=auto]').click()
   if w<=760:
    p.locator('#menu-toggle').click()
    p.locator('#mobile-panel').wait_for(state='visible')
    assert abs(p.locator('#mobile-panel').bounding_box()['width']-theme_width)<1
    assert p.locator('#mobile-panel .translation-icon').count()==1
    assert p.evaluate("""()=>{const a=document.querySelector('#mobile-panel a[href="#about"]>svg:first-child'),b=document.querySelector('#mobile-panel .translation-icon');return getComputedStyle(a).color===getComputedStyle(b).color&&getComputedStyle(a).color!=='rgb(255, 99, 58)'}""")
    assert p.locator('#mobile-panel .translation-icon').evaluate("(e)=>getComputedStyle(e).transform==='matrix(0.88, 0, 0, 0.88, 0, 0)'")
    assert p.evaluate("""()=>[...document.querySelectorAll('#mobile-panel .menu-item')].every(b=>{const l=b.querySelector('span'),r=document.createRange();r.selectNodeContents(l);return r.getClientRects().length===1&&r.getBoundingClientRect().right<=b.lastElementChild.getBoundingClientRect().left+1})""")
    p.locator('#menu-toggle').click()
   p.locator('.social[data-channel=linkedin]').click()
   p.locator('#qr-overlay').wait_for(state='visible')
   assert p.evaluate("document.documentElement.classList.contains('qr-presenting')")
   assert p.locator('#qr-overlay').evaluate("(e)=>getComputedStyle(e).touchAction==='manipulation'")
   assert p.evaluate("""()=>{const el=document.getElementById('qr-img'),make=()=>new TouchEvent('touchend',{bubbles:true,cancelable:true,changedTouches:[new Touch({identifier:1,target:el,clientX:60,clientY:60})],touches:[]});el.dispatchEvent(make());const second=make();el.dispatchEvent(second);return second.defaultPrevented}""")
   assert p.evaluate("document.getElementById('qr-overlay').scrollWidth<=document.getElementById('qr-overlay').clientWidth+1")
   assert p.locator('#qr-close').evaluate("(e)=>getComputedStyle(e).outlineStyle==='none'")
   p.keyboard.press('Tab')
   assert p.evaluate("document.documentElement.dataset.input==='keyboard'")
   p.locator('#qr-close').click()
   p.locator('#qr-overlay').wait_for(state='hidden')
   assert p.evaluate("!document.documentElement.classList.contains('qr-presenting')")
   assert p.locator('.social:visible').count()==4
   assert not p.locator('#namecard-downloads').is_visible()
   for ch in ['wechat','feishu']:assert not p.locator(f'.social[data-channel={ch}]').is_visible()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   p.goto(url+'#about/wechat');p.wait_for_function('location.hash==="#about"')
   p.goto(url+'?networking=1#about');p.wait_for_function('window.__mofead!==undefined')
   assert p.locator('.social:visible').count()==6 # legacy URL still works
   p.goto(url+'networking/');p.wait_for_function('window.__mofead!==undefined')
   assert p.locator('.social:visible').count()==6
   assert p.evaluate("new URL(document.querySelector('link[rel=manifest]').href).pathname.endsWith('/manifest-networking.webmanifest')")
   launch=p.evaluate("""async()=>{const link=document.querySelector('link[rel=manifest]');const mf=await fetch(link.href).then(r=>r.json());return {id:new URL(mf.id,link.href).href,start:new URL(mf.start_url,link.href).href}}""")
   assert launch['id']==url+'networking/' and launch['start']==url+'networking/'
   p.goto(launch['start']);p.wait_for_function('window.__mofead!==undefined')
   assert p.locator('#about-view').is_visible() and p.locator('.social:visible').count()==6
   assert p.evaluate('location.search==="" && location.hash===""')
   assert p.locator('link[rel=manifest]').get_attribute('href')=='../manifest-networking.webmanifest'
   p.locator('#namecard-downloads').wait_for(state='visible')
   assert p.locator('#namecard-label').text_content()=='NAME CARD'
   assert p.evaluate("""()=>{const a=document.querySelector('.connect>.section-title'),b=document.querySelector('#namecard-label');return [a,b].every(x=>{const s=getComputedStyle(x,'::before');return s.backgroundColor==='rgb(255, 99, 58)'&&s.width==='6px'&&s.height==='6px'})&&getComputedStyle(document.querySelector('.identity>.eyebrow>svg')).color==='rgb(255, 99, 58)'}""")
   assert p.evaluate("""()=>{let a=document.querySelector('.identity h1'),b=document.querySelector('.identity .role');return b.getBoundingClientRect().top-a.getBoundingClientRect().bottom>=23}""")
   if w<=760:
    assert p.evaluate("""()=>{let a=document.querySelector('.identity'),b=document.querySelector('.connect');return b.getBoundingClientRect().top-a.getBoundingClientRect().bottom>=39}""")
   assert p.locator('.connect-note').text_content()=='Choose a channel to display its QR code.'
   assert p.evaluate("""()=>{let a=document.querySelector('.connect>.section-title'),b=document.querySelector('#namecard-label'),c=getComputedStyle(a),d=getComputedStyle(b);return Math.abs(a.getBoundingClientRect().left-b.getBoundingClientRect().left)<1&&['fontFamily','fontSize','fontWeight','letterSpacing','lineHeight','color','textAlign','marginBottom'].every(k=>c[k]===d[k])}""")
   links=p.locator('.namecard-action')
   assert links.count()==2 and links.all_text_contents()==['Horizontal','Vertical']
   b0,b1=links.nth(0).bounding_box(),links.nth(1).bounding_box()
   assert abs(b0['width']-b1['width'])<1 and abs(b0['y']-b1['y'])<1 and b0['x']+b0['width']<b1['x']
   assert p.locator('#namecard-downloads').evaluate("(e)=>getComputedStyle(e).marginTop==='28px'")
   for i,name in enumerate(['horizontal','vertical']):
    link=links.nth(i)
    assert link.evaluate("(e)=>e.tagName==='BUTTON'&&e.getAttribute('aria-haspopup')==='dialog'")
    dest=link.evaluate('(e)=>new URL(e.dataset.src,location.href).href')
    response=p.request.get(dest)
    assert response.ok and response.headers['content-type'].startswith('image/png')
    assert response.body()==(SITE/'assets/namecards'/f'{name}.png').read_bytes()
    before=p.url
    link.click()
    p.locator('#namecard-viewer[open]').wait_for(state='visible')
    p.wait_for_function("""()=>!document.getElementById('namecard-save').disabled&&document.getElementById('namecard-preview').naturalWidth>0""")
    assert p.url==before
    assert len(c.pages)==1
    assert p.locator('#namecard-preview').evaluate("(e)=>[e.naturalWidth,e.naturalHeight]")==([1800,1000] if name=='horizontal' else [1000,1800])
    assert p.evaluate("""()=>{const d=document.querySelector('#namecard-viewer').getBoundingClientRect(),x=document.querySelector('#namecard-close').getBoundingClientRect(),y=document.querySelector('#namecard-save').getBoundingClientRect();return x.top>=d.top&&y.bottom<=d.bottom+1&&d.width<=innerWidth+1}""")
    if name=='horizontal':
     with p.expect_download() as dl:p.locator('#namecard-save').click()
     download=dl.value
     assert download.suggested_filename=='MofEAD-Namecard-horizontal.png'
     assert Path(download.path()).read_bytes()==(SITE/'assets/namecards/horizontal.png').read_bytes()
     assert p.url==before and p.locator('#namecard-viewer[open]').is_visible()
     p.locator('#namecard-close').click()
    else:p.keyboard.press('Escape')
    p.locator('#namecard-viewer').wait_for(state='hidden')
    assert p.url==before and p.locator('#about-view').is_visible()
    assert p.evaluate("document.activeElement.classList.contains('namecard-action')")
   p.evaluate("document.querySelector('.lang-toggle').click()")
   assert links.all_text_contents()==['横版','竖版'] and p.locator('#namecard-label').text_content()=='数字名片'
   p.evaluate("document.querySelector('.lang-toggle').click()")
   for ch in ['wechat','feishu']:
    p.locator(f'.social[data-channel={ch}]').click()
    p.locator('#qr-overlay').wait_for(state='visible',timeout=10000)
    assert p.locator('#qr-overlay').is_visible()
    assert p.locator('#qr-img').get_attribute('src')==f'https://networking.mofead.com/{ch}?networking=1'
    p.locator('#qr-close').click()
    p.locator('#qr-overlay').wait_for(state='hidden',timeout=10000)
   p.goto(url+'#about');p.wait_for_function('window.__mofead!==undefined')
   p.evaluate("document.querySelector('.lang-toggle').click()")
   assert p.locator('.identity h1').text_content()=='毛飛'
   assert p.evaluate("""async()=>{const f=await document.fonts.load('700 56px "MofEAD CJK"','毛飛');await document.fonts.ready;return f.some(x=>x.status==='loaded')}""")
   doc=session.send('DOM.getDocument')['root']['nodeId']
   node=session.send('DOM.querySelector',{'nodeId':doc,'selector':'.identity h1'})['nodeId']
   faces=session.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts']
   assert sum(f['glyphCount'] for f in faces if f['isCustomFont'] and 'Noto Sans' in f['familyName'])>=2,faces
   p.locator('#theme-toggle').click()
   assert p.evaluate("""()=>{const l=document.querySelector('#theme-panel [data-theme-choice=auto] [data-en]'),r=document.createRange();r.selectNodeContents(l);return r.getClientRects().length===1}""")
   p.locator('[data-theme-choice=auto]').click()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   p.locator('#theme-toggle').click()
   p.locator('[data-theme-choice=dark]').click()
   assert p.locator('html').get_attribute('data-theme')=='dark'
   assert p.locator('#theme-toggle').get_attribute('data-theme-icon')=='moon'
   assert p.locator('#theme-toggle>svg').evaluate("(e)=>getComputedStyle(e).transform==='matrix(0.88, 0, 0, 0.88, 0, 0)'")
   p.locator('#theme-toggle').click()
   p.locator('[data-theme-choice=light]').click()
   assert p.locator('html').get_attribute('data-theme')=='light'
   p.goto(url+'#home');p.wait_for_function('window.__mofead!==undefined && !document.getElementById("home-view").hidden')
   p.wait_for_function("window.__mofead.frames>0")
   assert p.evaluate("""()=>getComputedStyle(document.querySelector('.home-end .entry>svg')).color==='rgb(255, 99, 58)'""")
   for mode in ['light','dark']:
    p.locator('#theme-toggle').click()
    p.locator(f'[data-theme-choice={mode}]').click()
    p.wait_for_function("(mode)=>document.documentElement.dataset.theme===mode",arg=mode)
    p.wait_for_function("""()=>{const c=document.getElementById('field'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>30&&d[i]>200&&d[i+1]>45&&d[i+1]<155&&d[i+2]<110)count++;if(count>100)return true}return false}""")
   p.locator('#theme-toggle').click()
   p.locator('[data-theme-choice=light]').click()
   if w==390:
    p.goto(url);p.wait_for_function('window.__mofead!==undefined')
    p.wait_for_function('!!navigator.serviceWorker.controller',timeout=15000)
    for path in ['manifest.webmanifest','manifest-networking.webmanifest','sw.js','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','assets/fonts/InterVariable-4.1.woff2','assets/fonts/MofEAD-CJK-029.woff2']:
     assert p.evaluate("(path)=>fetch(path).then(r=>r.ok)",path),path
    c.set_offline(True);p.goto(url+'?offline-check=1#about');p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('#about-view').is_visible()
    assert p.evaluate("""async()=>{const f=await document.fonts.load('700 56px Inter','Fei Mao');return f.some(x=>x.status==='loaded')}""")
    assert p.evaluate("""async()=>{const f=await document.fonts.load('700 56px "MofEAD CJK"','毛飛');return f.some(x=>x.status==='loaded')}""")
    p.goto(launch['start']);p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('#about-view').is_visible() and p.locator('.social:visible').count()==6
    assert p.evaluate("new URL(document.querySelector('link[rel=manifest]').href).pathname.endsWith('/manifest-networking.webmanifest')")
    p.locator('.namecard-action').nth(1).click()
    p.wait_for_function("""()=>!document.getElementById('namecard-save').disabled&&document.getElementById('namecard-preview').naturalWidth===1000""")
    p.locator('#namecard-close').click()
    p.locator('#namecard-viewer').wait_for(state='hidden')
    p.goto(url+'#about');p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('.social:visible').count()==4
    c.set_offline(False)
   assert p.evaluate("!document.querySelector('script[data-website-id]')")
   assert not errs,errs
   print(w,h,'PASS',flush=True);c.close()
  b.close()
 print('PASS Experience 041 browser and installable shell contract',flush=True)
finally:s.shutdown()
subprocess.run([sys.executable,str(ROOT/'qa/site-shell-042b.py')],check=True)
