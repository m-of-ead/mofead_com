"""Check the exact public website export in static hosting or on a supplied origin."""
import json,os,threading,functools,http.server,pathlib,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path('docs')
out=pathlib.Path(os.getenv('QA_OUT','qa-public-editorial'))
out.mkdir(exist_ok=True)
records=json.loads((root/'catalog.json').read_text())['records']
class Server(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
origin=os.getenv('SITE_ORIGIN')
if not origin:
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory='docs'))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
 for engine in os.getenv('BROWSERS','chromium').split(','):
  browser=getattr(pw,engine).launch(executable_path=os.getenv('QA_BROWSER'))
  for w,l,mode in [(1440,'en','light'),(1024,'zh','dark'),(390,'zh','light'),(320,'en','dark')]:
   c=browser.new_context(viewport={'width':w,'height':880},service_workers='block',reduced_motion='reduce')
   c.add_init_script("localStorage.setItem('mofead-theme-mode','"+mode+"');localStorage.setItem('mofead-language','"+l+"')")
   page=c.new_page();errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
   def visit(path):
    response=page.goto(origin+path,timeout=60000)
    assert response.ok,path
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(path,w)
    assert page.locator('html').get_attribute('lang')==('en' if l=='en' else 'zh-CN')
    assert page.locator('html').get_attribute('data-theme')==mode
    assert page.evaluate("async()=>{const imgs=[...document.querySelectorAll('main img')].filter(x=>x.offsetWidth);await Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()}));return imgs.every(i=>i.naturalWidth>0)}")
   visit('/')
   if w>=1024:
    for key in ('explore','ai','design'):
     title=page.locator(f'[data-pick="{key}"]:visible .pick-category')
     title.hover()
     icon=title.locator('.pick-icon')
     assert icon.evaluate('e=>getComputedStyle(e).transform')=='none'
     page.mouse.move(1,1)
     page.emulate_media(reduced_motion='no-preference')
     def transform(link,selector):
      link.hover()
      return link.locator(selector).evaluate('''async e=>{
       getComputedStyle(e).transform;
       await Promise.all(e.getAnimations().map(a=>a.finished));
       return getComputedStyle(e).transform
      }''')
     menu=page.locator(f'.desktop-nav a[href="./{key}/"]')
     expected=transform(menu,'.nav-form')
     assert expected!='none' and transform(title,'.pick-icon')==expected,(key,expected)
     page.mouse.move(1,1)
     page.emulate_media(reduced_motion='reduce')
   page.locator('.site-search:visible').first.click()
   page.wait_for_function("n=>document.querySelectorAll('.search-results a').length===n",arg=len(records),timeout=6000)
   page.keyboard.press('Escape')
   for k in ('explore','ai','design'):
    visit('/'+k+'/')
    for sel,field in [('.section-articles .entry','primarySection'),('.more .related','secondarySection')]:
     found=page.locator(sel+':visible').evaluate_all('ls=>ls.map(x=>new URL(x.href).pathname)')
     expected=[r['path'] for r in records if r.get(field)==k]
     assert len(found)==len(expected) and all(a.endswith(b) for a,b in zip(found,expected)),(k,found)
    if w>=1024:
     group=page.locator('.section-articles:visible')
     for row in group.locator('.entry').all():
      row.hover()
      page.wait_for_timeout(300)
      assert group.evaluate('''e=>{
       const style=getComputedStyle(e),rgb=getComputedStyle(e.querySelector('.entry:hover h3')).color;
       return style.backgroundColor==='rgba(0, 0, 0, 0)' && style.translate==='none' &&
        [...e.querySelectorAll('.entry:not(:hover) h3')].every(h=>getComputedStyle(h).color!==rgb)
      }'''),(k,w)
     if k=='ai':group.screenshot(path=out/f'{engine}-{w}-hover.png')
    if k=='ai':page.screenshot(path=out/f'{engine}-{w}-section.png',full_page=True)
   for r in records:
    visit(r['path'])
    assert page.locator('article:visible h1').inner_text()==(r if l=='en' else r['zh'])['title']
    assert page.locator('article:visible aside a').count()>0
    assert page.locator('article:visible .cover').count()==1
    body=page.locator('article:visible > h2 + p').first
    assert body.evaluate('e=>getComputedStyle(e).fontWeight')=='350'
    assert page.locator('article:visible h1').evaluate('e=>Number(getComputedStyle(e).fontWeight)>=500')
    if r==records[0]:
     page.screenshot(path=out/f'{engine}-{w}-article.png')
     body.evaluate("e=>window.scrollTo(0,scrollY+e.getBoundingClientRect().top-180)")
     page.screenshot(path=out/f'{engine}-{w}-body.png')
   assert not errors,errors
   print('PASS',engine,w,l,mode,len(records),'articles, source links, covers, figures, search and placement',flush=True)
   c.close()
  browser.close()
