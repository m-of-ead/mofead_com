from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json,struct,zlib,urllib.request
from playwright.sync_api import sync_playwright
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
html=(SITE/'index.html').read_text()
assert 'nativeImages=networking?{"wechat":"https://networking.mofead.com/wechat?networking=1","feishu":"https://networking.mofead.com/feishu?networking=1"}:{}' in html
assert html.count('rel="manifest"')==1 and 'rel="apple-touch-icon"' in html
assert 'content="027"' in html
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
   assert p.locator('.social:visible').count()==4
   for ch in ['wechat','feishu']:assert not p.locator(f'.social[data-channel={ch}]').is_visible()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   p.goto(url+'#about/wechat');p.wait_for_function('location.hash==="#about"')
   p.goto(url+'?networking=1#about');p.wait_for_function('window.__mofead!==undefined')
   assert p.locator('.social:visible').count()==6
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
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   p.locator('#theme-toggle').click()
   p.locator('[data-theme-choice=dark]').click()
   assert p.locator('html').get_attribute('data-theme')=='dark'
   p.locator('#theme-toggle').click()
   p.locator('[data-theme-choice=light]').click()
   assert p.locator('html').get_attribute('data-theme')=='light'
   if w==390:
    p.goto(url);p.wait_for_function('window.__mofead!==undefined')
    p.wait_for_function('!!navigator.serviceWorker.controller',timeout=15000)
    for path in ['manifest.webmanifest','sw.js','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png']:
     assert p.evaluate("(path)=>fetch(path).then(r=>r.ok)",path),path
    c.set_offline(True);p.goto(url+'?offline-check=1#about');p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('#about-view').is_visible()
    c.set_offline(False)
   assert not errs,errs
   print(w,h,'PASS',flush=True);c.close()
  b.close()
 print('PASS Experience 027 browser and installable shell contract',flush=True)
finally:s.shutdown()
