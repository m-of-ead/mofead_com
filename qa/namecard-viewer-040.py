from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
ROOT=Path(__file__).resolve().parents[1]/'docs'
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/networking/'
mock="""Object.defineProperty(navigator,'standalone',{get:()=>true});Object.defineProperty(navigator,'canShare',{value:({files})=>files?.length===1&&files[0].type==='image/png'});Object.defineProperty(navigator,'share',{value:({files})=>{window.shareCalls=(window.shareCalls||[]);window.shareCalls.push({name:files[0].name,size:files[0].size,type:files[0].type,active:navigator.userActivation.isActive});return window.shareFailure?Promise.reject(new DOMException('cancelled',window.shareFailure)):Promise.resolve();}})"""
try:
 with sync_playwright() as pw:
  for engine in [pw.chromium,pw.webkit]:
   b=engine.launch()
   c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce',locale='en-US')
   c.add_init_script(mock)
   p=c.new_page();p.goto(url);p.wait_for_function('window.__mofead!==undefined')
   for i,name in enumerate(['horizontal','vertical']):
    p.locator('.namecard-action').nth(i).click()
    p.locator('#namecard-share').wait_for(state='visible')
    p.locator('#namecard-share').click()
    p.wait_for_function("(n)=>window.shareCalls?.length===n",arg=i+1)
    receipt=p.evaluate("shareCalls.at(-1)")
    assert receipt['name']==f'MofEAD-Namecard-{name}.png' and receipt['size']==(ROOT/'assets/namecards'/f'{name}.png').stat().st_size and receipt['type']=='image/png' and receipt['active']
    assert p.url==url and len(c.pages)==1
    p.locator('#namecard-close').click()
    p.locator('#namecard-viewer').wait_for(state='hidden')
   p.locator('.namecard-action').first.click()
   p.locator('#namecard-share').wait_for(state='visible')
   p.evaluate("window.shareFailure='AbortError'")
   p.locator('#namecard-share').click()
   p.wait_for_function("shareCalls.length===3 && !document.getElementById('namecard-share').disabled")
   assert p.locator('#namecard-viewer[open]').is_visible()
   assert p.locator('#namecard-status').text_content()==''
   p.evaluate("window.shareFailure='NotAllowedError'")
   p.locator('#namecard-share').click()
   p.wait_for_function("document.getElementById('namecard-status').textContent.includes('Sharing unavailable')")
   assert p.locator('#namecard-save').is_enabled()
   p.locator('#namecard-close').click()
   p.locator('#namecard-viewer').wait_for(state='hidden')
   print('PASS',engine.name,'in-app viewer, original File, user activation, cancel and fallback',flush=True)
   c.close();b.close()
finally:s.shutdown()
