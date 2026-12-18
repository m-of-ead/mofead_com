from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json
import re

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
out=ROOT/'qa-site-shell-evidence';out.mkdir(exist_ok=True)
paths=['','explore/','ai/','design/','search/','explore/library/','explore/library/how-we-really-use-ai-2026-12/','knowledge/','knowledge/beyond-the-page/read/','networking/']
try:
 with sync_playwright() as pw:
  for engine in [pw.chromium,pw.webkit]:
   b=engine.launch()
   for w,h in [(1440,900),(390,844),(320,700)]:
    c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce',locale='en-US')
    p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    first=None
    for path in paths:
     p.goto(base+path);p.wait_for_selector('header.site-header')
     p.wait_for_function("!!document.querySelector('.site-search-dialog')")
     header=p.locator('header.site-header')
     assert header.locator('.desktop-nav a').all_text_contents()==['Exploration','AI','Design'],path
     assert header.locator('.site-search').count()==1
     assert header.locator('.about-nav circle[r="9"]').count()==1
     assert header.locator('.brand svg').count()==2
     assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+2"),(engine.name,w,path,p.evaluate('document.documentElement.scrollWidth'))
     g=header.bounding_box()
     if first is None:first=g
     else:assert abs(g['height']-first['height'])<1,(first,g,path)
     if w<=760:
      p.locator('#menu-toggle').click()
      assert p.locator('#mobile-panel').is_visible()
      assert p.locator('#mobile-panel .living-mobile-nav a').all_text_contents()==['Exploration','AI','Design']
      p.keyboard.press('Escape')
      assert not p.locator('#mobile-panel').is_visible()
     if path in ['', 'ai/', 'explore/library/how-we-really-use-ai-2026-12/'] and w in [390,1440]:
      p.screenshot(path=str(out/f'{engine.name}-{w}-{path.replace("/","-") or "home"}.png'))
    p.goto(base+'design/');p.wait_for_function("!!document.querySelector('.site-search-dialog')")
    before=p.url
    p.locator('.site-search').click();dialog=p.locator('.site-search-dialog')
    assert dialog.is_visible() and p.url==before
    assert p.evaluate("document.activeElement.id==='site-search-input'")
    p.locator('#site-search-input').fill('How We Really Use AI')
    p.locator('.search-results a').first.wait_for(state='visible')
    assert p.locator('.search-results a').count()==1
    assert 'How We Really Use AI' in p.locator('.search-results a').first.inner_text()
    if w in [390,1440]:p.screenshot(path=str(out/f'{engine.name}-{w}-search.png'))
    p.keyboard.press('Escape')
    assert not dialog.is_visible() and p.evaluate("document.activeElement.classList.contains('site-search')")
    p.goto(base+'explore/library/how-we-really-use-ai-2026-12/?lang=en')
    p.wait_for_function("document.documentElement.lang==='en'&&!!document.querySelector('.site-search-dialog')")
    assert not re.search(r'[\u3400-\u9fff]',p.locator('main [data-locale-content="en"]').inner_text())
    assert p.locator('main [data-locale-content="en"]').is_visible()
    assert not p.locator('main [data-locale-content="zh"]').is_visible()
    p.evaluate("document.querySelector('.lang-toggle').click()")
    assert p.locator('html').get_attribute('lang')=='zh-CN'
    assert not p.locator('main [data-locale-content="en"]').is_visible()
    assert p.locator('main [data-locale-content="zh"]').is_visible()
    source=json.loads((SITE/'explore/library/how-we-really-use-ai-2026-12/record.json').read_text())
    actual=p.locator('main [data-locale-content="zh"] [data-original-value]').evaluate_all("(els)=>els.map(e=>Number(e.dataset.originalValue))")
    assert actual==[r['value'] for ch in source['charts'] for r in ch['rows']]
    if w in [390,1440]:p.screenshot(path=str(out/f'{engine.name}-{w}-research-zh.png'))
    p.locator('.site-search').click()
    p.locator('#site-search-input').fill('人工智能')
    p.locator('.search-results a').first.wait_for()
    assert '全球人工智能使用现状' in p.locator('.search-results a').first.inner_text()
    p.keyboard.press('Escape')
    p.goto(base+'ai/')
    p.wait_for_function("document.documentElement.lang==='zh-CN'&&!!document.querySelector('.site-search-dialog')")
    assert p.locator('main [data-locale-content="zh"]').is_visible()
    p.locator('#theme-toggle').click();p.locator('[data-theme-choice=dark]').click()
    assert p.locator('html').get_attribute('data-theme')=='dark'
    p.goto(base+'explore/')
    p.wait_for_function("document.documentElement.lang==='zh-CN'&&document.documentElement.dataset.theme==='dark'")
    assert p.locator('main [data-locale-content="zh"]').is_visible()
    p.locator('main [data-switch-en]').click()
    assert p.locator('html').get_attribute('lang')=='en'
    assert p.locator('main [data-locale-content="en"]').is_visible()
    assert not errors,errors
    print('PASS 042B',engine.name,w,'shared shell, responsive width, search, locale, source values, persisted theme',flush=True)
    c.close()
   b.close()
finally:server.shutdown()
