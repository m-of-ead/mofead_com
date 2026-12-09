from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
ROOT=Path(__file__).resolve().parents[1]/'docs'
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/'
trap="""window.locationAccesses=[];Object.defineProperty(navigator,'geolocation',{get(){locationAccesses.push('geolocation');throw Error('Geolocation must not be accessed')}});Object.defineProperty(navigator,'permissions',{get(){locationAccesses.push('permissions');throw Error('Permissions must not be accessed')}});"""
try:
 with sync_playwright() as pw:
  for engine in [pw.chromium,pw.webkit]:
   b=engine.launch()
   for path,zone in [('', 'Asia/Shanghai'),('networking/','America/Los_Angeles'),('networking/','Pacific/Auckland')]:
    c=b.new_context(viewport={'width':390,'height':844},locale='en-US',timezone_id=zone,reduced_motion='reduce',color_scheme='dark')
    c.add_init_script(trap)
    p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.clock.install()
    def fixed(hour,minute=0,day=9):
     return datetime(2026,12,day,hour,minute,tzinfo=ZoneInfo(zone))
    for hour,minute,expected in [(5,59,'dark'),(6,0,'light'),(12,0,'light'),(17,59,'light'),(18,0,'dark'),(23,0,'dark'),(0,0,'dark')]:
     p.clock.set_fixed_time(fixed(hour,minute))
     p.goto(url+path);p.wait_for_function('window.__mofead!==undefined')
     assert p.evaluate('new Date().getHours()')==hour,(engine.name,zone,hour,p.evaluate('new Date().toString()'))
     assert p.locator('html').get_attribute('data-theme')==expected,(engine.name,zone,hour,minute)
     assert p.evaluate("window.__mofead.themeMode==='auto'&&locationAccesses.length===0")
     assert p.locator('meta[name=theme-color]').get_attribute('content')==('#101010' if expected=='dark' else '#f5f5f5')
    p.locator('#theme-toggle').click()
    p.locator('[data-theme-choice=light]').click()
    p.reload();p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('html').get_attribute('data-theme')=='light'
    assert p.evaluate("window.__mofead.themeMode==='light'")
    p.locator('#theme-toggle').click()
    p.locator('[data-theme-choice=dark]').click()
    p.clock.set_fixed_time(fixed(12))
    p.reload();p.wait_for_function('window.__mofead!==undefined')
    assert p.locator('html').get_attribute('data-theme')=='dark'
    p.locator('#theme-toggle').click()
    p.locator('[data-theme-choice=auto]').click()
    assert p.locator('html').get_attribute('data-theme')=='light'
    p.clock.set_fixed_time(fixed(18))
    p.clock.run_for(31000)
    assert p.locator('html').get_attribute('data-theme')=='dark'
    p.clock.set_fixed_time(fixed(7,day=10))
    p.evaluate("window.dispatchEvent(new Event('focus'))")
    assert p.locator('html').get_attribute('data-theme')=='light'
    assert p.evaluate("locationAccesses.length===0")
    assert not errors,errors
    print('PASS',engine.name,zone,path or '/', 'local clock, boundaries, manual persistence, resume, no permission access',flush=True)
    c.close()
   b.close()
finally:s.shutdown()
