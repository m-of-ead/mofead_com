"""Actual homepage motion acceptance. Public content only, no third-party requests."""
import argparse,functools,http.server,threading,pathlib,json,hashlib,time,statistics
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--root',default='docs');p.add_argument('--out',default='qa-living-flow');p.add_argument('--chromium');args=p.parse_args()
root=pathlib.Path(args.root).resolve();out=pathlib.Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
revision=hashlib.sha256((root/'index.html').read_bytes()+b'\0'+(root/'assets/living-flow.js').read_bytes()+b'\0'+(root/'assets/site-shell.css').read_bytes()).hexdigest()
results=[]
def wait(page,expr,timeout=8000):page.wait_for_function(expr,timeout=timeout)
def stats(page):return page.evaluate('window.__mofead.flowStats')
def snap(page,name):
 data=page.screenshot(path=str(out/(name+'.png')),animations='disabled')
 return hashlib.sha256(data).hexdigest()
def check_bounds(s):
 b=s['fitBounds'];assert b and b['minx']>=0 and b['maxx']<=b['w'] and b['miny']>=0 and b['maxy']<=b['h'],b
 if s['stage']=='form' and not s['blend'] and not s['activeCount']:
  assert b['miny']>=b['top']-1 and b['maxy']<=b['bottom']+1,b
def capture_motion(page):
 return page.evaluate("""()=>{const c=document.querySelector('#field'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let hash=2166136261,n=0;for(let i=3;i<d.length;i+=4){if(d[i]>0)n++;hash=Math.imul(hash^d[i],16777619)}return {hash,n}}""")
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'] if args.chromium else [])
  # Never stack readable outgoing and incoming title snapshots.
  import re
  motion=(root/'assets/interface.css').read_text()
  old_end=int(re.search(r'::view-transition-old\(root\)\{animation:exit044 (\d+)ms',motion)[1])
  new_start=int(re.search(r'::view-transition-new\(root\)\{animation:arrive044 \d+ms (\d+)ms',motion)[1])
  assert old_end<=new_start
  # Browser evidence for line masks, shared navigation, and static preference.
  for width,theme in [(1440,'light'),(390,'dark')]:
   c=browser.new_context(viewport={'width':width,'height':844},service_workers='block',reduced_motion='no-preference')
   c.add_init_script("localStorage.setItem('mofead-language','en');localStorage.setItem('mofead-theme-mode',"+json.dumps(theme)+")")
   page=c.new_page();page.goto(origin+'/',wait_until='domcontentloaded')
   page.wait_for_selector('#headline .reveal-line',state='attached',timeout=4000)
   title=page.locator('#headline');original=title.text_content()
   assert title.locator('.reveal-line').count()>=2
   assert title.evaluate('e=>e.textContent===e.dataset.en && e.scrollWidth<=e.clientWidth+16')
   page.wait_for_timeout(300)
   assert title.locator('[data-face]').count()>0
   assert title.locator('[data-digit]').count()==0
   assert page.evaluate("['interface.js','living.css','site-shell.css'].every(f=>[...document.querySelectorAll('script[src],link[rel=stylesheet]')].some(e=>(e.src||e.href).endsWith('/'+f+'?v=047d1')))")
   assert page.locator('link[href*="interface.css?v=051"]').count()==1
   assert title.evaluate("e=>[...e.querySelectorAll('[data-face]')].every(i=>i.getAttribute('aria-hidden')==='true' && /^[A-Za-z]$/.test(i.dataset.face)) && e.textContent===e.dataset.en")
   page.screenshot(path=str(out/f'{width}-reveal.png'))
   wait(page,"!document.querySelector('.reveal-line')")
   assert title.text_content()==original
   assert page.locator('#home-view .description p').evaluate("p=>p.dataset.en==='A personal exploration of design, AI and creative technology.' && p.dataset.zh==='对设计、人工智能与创意技术的个人探索。'")
   sig=page.locator('#home-view .description .signature')
   assert sig.evaluate("""s=>{
    const all=s.getAnimations({subtree:true}),a=all.find(v=>v.animationName==='letterFlip');
    if(!a||a.effect.getTiming().iterations!==Infinity||!all.some(v=>v.animationName==='alternateFlip'))return false;
    const glyph=s.querySelector('i');
    if(![...s.querySelectorAll('i')].every(i=>/[a-z]/i.test(i.dataset.letter)
      ? /^[a-z]$/i.test(i.dataset.alternate)&&i.dataset.letter!==i.dataset.alternate
      : i.dataset.alternate===''))return false;
    const measure=t=>{for(const v of all)v.currentTime=t;return [s.offsetHeight,getComputedStyle(glyph,'::after').transform,getComputedStyle(s).opacity]};
    const x=measure(2500),y=measure(7100),z=measure(9500);
    return x[0]===y[0]&&y[0]===z[0]&&x[1]!==y[1]&&x[1]===z[1]&&y[2]==='1'&&s.textContent===s.dataset.en
   }""")
   # Inspect narrow glyphs and both sides of the flip without disabling animations.
   for phase,at in [('flip',1080),('exit',6810),('rest',2650)]:
    sig.evaluate("(s,t)=>{for(const a of s.getAnimations({subtree:true})){a.pause();a.currentTime=t}}",at)
    page.screenshot(path=str(out/f'{width}-signature-{phase}.png'))
   page.evaluate("document.documentElement.dataset.theme="+json.dumps('light' if theme=='dark' else 'dark'))
   page.wait_for_timeout(500)
   page.screenshot(path=str(out/f'{width}-signature-alt.png'))
   page.evaluate("document.documentElement.dataset.theme="+json.dumps(theme))
   pair=page.evaluate("['.site-header','#art'].map(s=>getComputedStyle(document.querySelector(s)).viewTransitionName)")
   assert pair==['mofead-header','mofead-form'],pair
   if width<761:page.locator('#menu-toggle').click()
   page.locator(('.desktop-nav' if width>760 else '.living-mobile-nav')+' a[href$="ai/"]').click()
   page.wait_for_url(origin+'/ai/')
   page.wait_for_selector('.section-trace')
   assert page.locator('.particle-flight').count()==1
   assert page.evaluate("['.site-header','.particle-flight'].map(s=>getComputedStyle(document.querySelector(s)).viewTransitionName)")==pair
   page.wait_for_timeout(180)
   page.screenshot(path=str(out/f'{width}-transfer.png'))
   page.wait_for_timeout(220)
   page.screenshot(path=str(out/f'{width}-shrink.png'))
   wait(page,"!document.querySelector('.particle-flight')")
   assert page.evaluate("['.site-header','.section-trace'].map(s=>getComputedStyle(document.querySelector(s)).viewTransitionName)")==pair
   assert page.locator('.section-trace').evaluate("e=>+e.dataset.points===(innerWidth<500?866:1946)")
   page.emulate_media(reduced_motion='reduce');page.goto(origin+'/')
   assert page.locator('#home-view .description .signature').evaluate("s=>s.getAnimations().length===0 && getComputedStyle(s).opacity==='1'")
   assert page.locator('.reveal-line').count()==0 and page.evaluate("!document.documentElement.dataset.intro")
   # Five shared QR destinations return to the footer, not the hero.
   buttons=page.locator('footer#home-social button')
   assert buttons.evaluate_all("""bs=>bs.map(b=>b.dataset.channel).join(',')==='linkedin,x,github,instagram,redbook' && bs.every((b,i)=>{
    const r=b.getBoundingClientRect(),v=b.querySelector('svg').getBoundingClientRect();
    return b.getAttribute('aria-label') && r.width>=44 && r.height>=44 && v.left-r.left>=9 && v.top-r.top>=9 && (!i||r.left-bs[i-1].getBoundingClientRect().right>=10)
   })""")
   for mode in ('light','dark'):
    page.evaluate("mode=>document.documentElement.dataset.theme=mode",mode)
    page.locator('#home-social').screenshot(path=str(out/f'connect-{width}-{mode}.png'))
   for b in buttons.all():
    b.click(timeout=4000)
    page.wait_for_url('**/#connect/'+b.get_attribute('data-channel'),timeout=3000)
    page.locator('#qr-overlay').wait_for(state='visible',timeout=3000)
    if b.get_attribute('data-channel')=='instagram':
     assert page.locator('#open-profile').get_attribute('href')=='https://www.instagram.com/mofead/'
     page.wait_for_function("document.querySelector('#qr-img').naturalWidth>100",timeout=3500)
     page.screenshot(path=str(out/f'instagram-{width}.png'))
    page.locator('#qr-close').click(timeout=3000)
    page.wait_for_url('**/#home',timeout=3000)
    assert page.locator('#home-view').is_visible()
    page.wait_for_function("document.querySelector('#home-social').getBoundingClientRect().top<innerHeight",timeout=2500)
   # Verify title and arrow use the same accent as the tested pill.
   row=page.locator('#living-home [data-pick=ai]:visible')
   assert row.locator('h3').inner_text().strip()
   for mode in ('light','dark'):
    page.evaluate("mode=>document.documentElement.dataset.theme=mode",mode)
    row.locator('.pick-story').hover(timeout=6000)
    page.wait_for_timeout(380)
    assert row.evaluate("""r=>{
     const ctx=document.createElement('canvas').getContext('2d');
     const norm=v=>(ctx.fillStyle=v.trim(),ctx.fillStyle);
     const accent=norm(getComputedStyle(r).getPropertyValue('--shell-accent'));
     return ['h3 span','h3 .pick-arrow'].every(q=>norm(getComputedStyle(r.querySelector(q)).color)===accent)
    }"""),(width,mode)
    row.screenshot(path=str(out/f'{width}-{mode}-highlight.png'))
   c.close()
  print("PASS responsive line masks, title restoration, native transfer and motion preference",flush=True)
  # One unique editorial destination and one independent section link per card.
  for width in (1440,1024,761,390,320):
   for lang in ('en','zh'):
    c=browser.new_context(viewport={'width':width,'height':844},service_workers='block')
    c.add_init_script("localStorage.setItem('mofead-language',"+json.dumps(lang)+")")
    page=c.new_page();page.goto(origin+'/');page.evaluate('document.fonts.ready')
    picks=page.locator('#living-home .pick:visible')
    assert picks.count()==3 and 'Keep exploring.' not in page.locator('#living-home').inner_text()
    assert page.evaluate('''()=>{const title=document.querySelector('#mind-title'),bar=document.querySelector('#home-social').getBoundingClientRect();
     const range=document.createRange();range.selectNodeContents(title);
     const text=range.getBoundingClientRect(),style=getComputedStyle(title);
     return title.innerText==='Mind of' && style.fontStyle==='italic' && style.fontFamily.startsWith('Instrument') &&
       document.fonts.check('italic 60px Instrument') && Math.abs(text.left+text.width/2-innerWidth/2)<1 &&
       Math.abs(bar.bottom-innerHeight)<2 && document.querySelector('#living-home').getBoundingClientRect().top>=innerHeight-1 &&
       document.querySelector('#home-social small').innerText==='© Mind of Exploration, AI, Design' &&
       (innerWidth<=600
        ? ['.connect-links','small'].every(selector=>{
           const rect=document.querySelector('#home-social '+selector).getBoundingClientRect();
           return Math.abs(rect.left+rect.width/2-innerWidth/2)<1;
          })
        : Math.abs(document.querySelector('#home-social small').getBoundingClientRect().right-bar.right)<2 &&
          Math.abs(document.querySelector('.connect-icon svg').getBoundingClientRect().left-bar.left)<4) &&
       [...document.querySelectorAll('#home-social button')].every(b=>getComputedStyle(b).borderTopWidth==='0px')
    }''')
    assert picks.evaluate_all("""cards=>{
     const rows=cards.map(c=>c.getBoundingClientRect());
     return cards.every((c,i)=>{
      const key=['explore','ai','design'][i];
      const link=c.querySelector('.pick-story'),nav=c.querySelector('.pick-category'),box=c.querySelector('.pick-cover').getBoundingClientRect();
      const arrow=nav.querySelector('.pick-arrow').getBoundingClientRect(),icon=nav.querySelector('.pick-icon').getBoundingClientRect();
      return link.contains(c.querySelector('.pick-cover')) && Math.abs(icon.left-rows[i].left)<1 && Math.abs(arrow.right-rows[i].right)<1 &&
       new URL(nav.href).pathname==='/'+key+'/' && new URL(link.href).pathname.startsWith('/explore/library/') && new Set(cards.map(card=>card.querySelector('.pick-story').href)).size===3 &&
       nav.offsetHeight>=44 && box.top-nav.querySelector('h2').getBoundingClientRect().bottom>=9 && box.width>210 &&
       (!i||(innerWidth>900?rows[i].left-rows[i-1].right>=18:rows[i].top-rows[i-1].bottom>=32))
     }) && document.documentElement.scrollWidth<=innerWidth+1
    }"""),(width,lang)
    if lang=='zh' and width in (1440,390):
     wait(page,'!document.documentElement.dataset.intro')
     page.screenshot(path=str(out/f'hero-{width}.png'))
    page.evaluate("scrollTo({top:100,behavior:'instant'})")
    page.wait_for_function("document.querySelector('#home-social').getBoundingClientRect().top>=innerHeight-1",timeout=2000)
    assert not page.locator('.pick.arriving').count()
    page.locator('#living-home').evaluate("e=>e.scrollIntoView({behavior:'instant'})")
    page.wait_for_selector('.pick.arriving',state='attached',timeout=2500)
    page.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
    page.wait_for_function("Math.abs(document.querySelector('#home-social').getBoundingClientRect().bottom-innerHeight)<2",timeout=2000)
    if lang=='zh' and width in (1440,390):
     page.wait_for_selector('.pick.arriving',state='detached')
     page.screenshot(path=str(out/f'end-{width}.png'))
     page.locator('#home-social button').first.click()
     page.locator('#qr-close').click()
     page.wait_for_url('**/#home')
     assert page.evaluate("scrollY>0 && Math.abs(document.querySelector('#home-social').getBoundingClientRect().bottom-innerHeight)<2")
    page.emulate_media(reduced_motion='reduce')
    for mode in ('light','dark'):
     page.evaluate("mode=>document.documentElement.dataset.theme=mode",mode)
     page.mouse.move(1,1)
     page.locator('#living-home').screenshot(path=str(out/f'picks-{width}-{lang}-{mode}.png'),animations='disabled')
     if lang=='en' and width in (1440,390,320):page.screenshot(full_page=True,path=str(out/f'complete-{width}-{mode}.png'),animations='disabled')
    c.close()
  # Narrow desktop, including longer translated labels and keyboard-only selection.
  c=browser.new_context(viewport={'width':761,'height':820},service_workers='block',reduced_motion='no-preference')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  c.add_init_script("localStorage.setItem('mofead-language','zh');localStorage.setItem('mofead-theme-mode','dark')")
  page=c.new_page();narrow_errors=[];page.on('pageerror',lambda e:narrow_errors.append(str(e)));page.goto(origin+'/');page.evaluate('document.fonts.ready')
  assert page.locator('html').get_attribute('lang')=='zh-CN'
  assert page.locator('html').get_attribute('data-theme')=='dark'
  assert page.locator('.desktop-nav a').first.evaluate("e=>getComputedStyle(e).fontWeight")=='400'
  assert page.evaluate("""()=>{const brand=document.querySelector('.site-header .brand').getBoundingClientRect(),nav=document.querySelector('.desktop-nav').getBoundingClientRect();return nav.width>0&&nav.left-brand.right>=10&&document.querySelector('.desktop-tools').getBoundingClientRect().right<=innerWidth}""")
  assert page.evaluate("""()=>[...document.querySelectorAll('.desktop-nav .living-nav-link')].every(a=>{const i=a.querySelector('.nav-form').getBoundingClientRect(),t=a.querySelector('span').getBoundingClientRect();return i.width===18&&t.left-i.right>=9&&a.getBoundingClientRect().height>=44})""")
  page.locator('.desktop-nav a').first.focus();page.keyboard.press('Tab')
  wait(page,"__mofead.flowStats.pinned==='mobius'&&__mofead.flowStats.blend===0")
  page.wait_for_selector('#home-view .flap-strip i',state='attached')
  page.locator('#home-view .signature').evaluate("s=>{for(const a of s.getAnimations({subtree:true})){a.pause();a.currentTime=2600}}")
  assert page.locator('#home-view .flap-strip i').evaluate_all("tiles=>tiles.every(t=>/^[一-鿿]?$/.test(t.dataset.alternate))")
  page.screenshot(path=str(out/'zh-loop.png'))
  snap(page,'nav-761-zh')
  page.keyboard.press('Tab');wait(page,"__mofead.flowStats.pinned==='cube'")
  page.emulate_media(reduced_motion='reduce')
  try:
   wait(page, "matchMedia('(prefers-reduced-motion: reduce)').matches && __mofead.flowStats.pinned===null && __mofead.flowStats.blend===0")
  except Exception:
   print("Reduced motion diagnostics:",page.evaluate("""()=>({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,pinned:__mofead.flowStats.pinned,blend:__mofead.flowStats.blend,frames:__mofead.frames,visibility:document.visibilityState})"""),narrow_errors,flush=True);raise
  page.wait_for_timeout(200)
  frozen_frames=page.evaluate('__mofead.frames');frozen_pixels=capture_motion(page)
  page.locator('.desktop-nav a').first.hover();page.wait_for_timeout(300)
  assert stats(page)['pinned'] is None and stats(page)['blend']==0
  assert page.evaluate('__mofead.frames')==frozen_frames and capture_motion(page)==frozen_pixels
  assert not narrow_errors,narrow_errors
  c.close()
  print("PASS narrow Chinese navigation and live reduced motion",flush=True)
  # A real mobile tap must navigate on the first activation, not become a hover-only gate.
  c=browser.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  page=c.new_page();page.goto(origin+'/');page.locator('#menu-toggle').tap()
  page.locator('.living-mobile-nav [data-form="mobius"]').tap()
  page.wait_for_url(origin+'/ai/');assert page.locator('h1:visible').count()==1 and page.locator('h1:visible').inner_text() in ('AI','人工智能')
  c.close()
  # Section headings and arrows open lists. Covers and story titles open records.
  c=browser.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce',service_workers='block')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  page=c.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  for key in ('explore','ai','design'):
   for selector in ('.pick-category h2','.pick-category .pick-arrow','.pick-cover','h3'):
    page.goto(origin+'/')
    link=page.locator(f'[data-pick="{key}"]:visible {selector}')
    target=link.evaluate("e=>e.closest('a').href")
    link.tap()
    page.wait_for_url(target,timeout=4000)
    assert page.locator('h1:visible').first.inner_text().strip(),target
  assert not errors,errors
  c.close()
  print('PASS twelve mobile heading, arrow, cover and title taps',flush=True)
  # Static fallback must be visible without JS; dot geometry is preserved.
  c=browser.new_context(viewport={'width':390,'height':844},java_script_enabled=False,service_workers='block')
  page=c.new_page();page.goto(origin+'/');assert page.locator('#art .fallback').is_visible()
  assert page.locator('#art .fallback svg circle').count()>500
  assert page.locator('.pick-story:visible').count()==3
  snap(page,'fallback');c.close();
  print("PASS first-tap navigation and no-JS fallback",flush=True)
  for width,height in [(1440,900),(1024,768),(390,844),(320,740)]:
   for theme in ('light','dark'):
    mobile=width<=500;name=f'{width}-{theme}'
    context=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,has_touch=mobile,device_scale_factor=(3 if width==390 else 2 if width==1440 else 1),service_workers='block')
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    context.add_init_script("localStorage.setItem('mofead-theme-mode',"+json.dumps(theme)+");localStorage.setItem('mofead-language','en')")
    # Keep real input and rendering. Drive the animation clock only between screenshots.
    context.add_init_script("""{
      const raf=window.requestAnimationFrame.bind(window);
      let tick=1, callback, paused=false, generation=0;
      window.requestAnimationFrame=fn=>{
       if(fn.name!=='loop')return raf(fn);
       callback=fn;
       if(paused)return -1;
       const id=generation;
       return raf(()=>{if(!paused&&id===generation) fn(tick+=1000/60)});
      };
      window.stepTo=(shape,extra=0)=>{
       paused=true;generation++;
       for(let i=0;i<650&&__mofead.flowStats.shape!==shape;i++)callback(tick+=50);
       for(let i=0;i<extra;i++)callback(tick+=50);
       if(__mofead.flowStats.shape!==shape) throw Error('Missing stage '+shape);
      };
      window.resumeMotion=()=>{paused=false;callback(tick+=16)};
    }""")
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/',wait_until='domcontentloaded');page.evaluate('document.fonts.ready')
    wait(page,'window.__mofead?.flowStats?.dashCount>500&&window.__mofead.frames>3')
    assert page.locator('html').get_attribute('data-theme')==theme
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not page.locator('.fallback').is_visible()
    baseline=stats(page);check_bounds(baseline);assert baseline['particleCount']==0 and baseline['markShape']=='circle' and baseline['pointCount']==baseline['dashCount'] and baseline['shape']=='cube' and 7<=baseline['holdSeconds']<=11 and 6.39<=baseline['transitionSeconds']<=10.71
    image0=capture_motion(page);page.wait_for_timeout(350);image1=capture_motion(page)
    assert image0['n']>500 and image1['n']>500 and image0['hash']!=image1['hash'],'animated pixels must change'
    images={'cube':snap(page,name+'-cube')}
    assert page.evaluate("Math.abs(field.width-field.clientWidth*devicePixelRatio)<=2 && Math.abs(field.height-field.clientHeight*devicePixelRatio)<=2")
    assert page.evaluate("""()=>{const icons=[...document.querySelectorAll('.about-nav>svg,#mobile-panel a[href="#about"]>svg:first-child,.identity>.eyebrow>svg')];return icons.length===3 && icons.every(i=>i.querySelector('rect') && !i.querySelector('path[d="M12 1.5v4"]') && i.innerHTML===icons[0].innerHTML)}""")
    assert page.evaluate("""()=>{const c=document.createElement('canvas').getContext('2d'),root=getComputedStyle(document.documentElement);const norm=v=>(c.fillStyle=v,c.fillStyle);const accent=norm(root.getPropertyValue('--shell-accent').trim());return accent===norm(root.getPropertyValue('--accent').trim()) && accent===__mofead.flowStats.fillColor && accent===norm(getComputedStyle(document.querySelector('.accent-rule')).backgroundColor) && accent===norm(getComputedStyle(document.querySelector('.home-copy .dot')).backgroundColor)}""")
    assert page.locator('link[href*="site-shell.css?v=047d1"]').count()==1 and page.locator('script[src*="living-flow.js?v=046a1"]').count()==1
    tones=page.evaluate(r'''()=>['#headline','#home-view .description p','#home-view .description .signature'].map(s=>Number(getComputedStyle(document.querySelector(s)).color.match(/\d+/)[0]))''')
    assert abs(tones[0]-tones[1])>=84 and abs(tones[1]-tones[2])>=22,tones
    b=baseline['fitBounds']
    assert abs((b['miny']+b['maxy'])/2-baseline['centerY'])<2 and baseline['centerY']<(b['top']+b['bottom'])/2
    box=page.locator('#orbit').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    if mobile:
     session=context.new_cdp_session(page)
     def touch(kind,dx=0,dy=0):
      session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x+dx,'y':y+dy}]})
     touch('touchStart');touch('touchMove',45,0)
    else:
     page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+45,y,steps=4)
    wait(page,"window.__mofead.flowStats.dragging")
    horizontal=stats(page)['orientation']
    if mobile:touch('touchMove',45,-52)
    else:page.mouse.move(x+45,y-52,steps=4)
    wait(page,"JSON.stringify(window.__mofead.flowStats.orientation)!=="+json.dumps(json.dumps(horizontal,separators=(',',':'))))
    vertical=stats(page)['orientation']
    assert max(abs(a-b) for a,b in zip(horizontal,vertical))>.02
    if mobile:touch('touchEnd')
    else:page.mouse.up()
    wait(page,"!window.__mofead.flowStats.dragging")
    assert stats(page)['activeCount']==0 and page.evaluate("scrollY===0")
    def advance(stage,extra):
     page.evaluate("([stage,extra])=>stepTo(stage,extra)",[stage,extra])
     st=stats(page);check_bounds(st);assert st['pointCount']==baseline['pointCount']
     images[stage]=snap(page,name+'-'+stage)
     return st
    advance('release',21)
    dust=advance('drift',5);db=dust['fitBounds']
    assert db['maxx']-db['minx']>width*.85 and db['maxy']-db['miny']>db['h']*.82 and db['miny']<db['top']*.6 and db['maxy']>db['bottom'],db
    advance('gather',38)
    band=advance('mobius',1)
    assert band['nextShape']=='sphere' and not band['activeCount']
    before=capture_motion(page)
    page.evaluate("stepTo('mobius',45)")
    assert capture_motion(page)['hash']!=before['hash']
    check_bounds(stats(page));images['twist']=snap(page,name+'-twist')
    advance('sphere',1)
    page.evaluate("resumeMotion()")
    sphere=stats(page);check_bounds(sphere);assert sphere['pointCount']==baseline['pointCount'] and sphere['rotation']!=baseline['rotation']
    images['sphere']=snap(page,name+'-sphere')
    # Hit a real visible dot in the inner 50% of the artwork, not a guessed coordinate.
    def tap():
     sample=stats(page)['trackSample'];box=page.locator('#art').bounding_box();x=box['x']+sample['x'];y=box['y']+sample['y']
     assert 0<x<width and 0<y<height,(name,x,y)
     if mobile:page.touchscreen.tap(x,y)
     else:page.mouse.click(x,y)
    tap();wait(page,'window.__mofead.flowStats.activeCount>10')
    wait(page,'window.__mofead.flowStats.particleCount>10&&window.__mofead.flowStats.maxDisplacement>15')
    dispersed=stats(page);check_bounds(dispersed)
    assert dispersed['dashCount']>baseline['dashCount']*.45,'unaffected dots continue'
    assert dispersed['particleCount']<=700 and dispersed['markShape']=='circle'
    images['scatter']=snap(page,name+'-scatter')
    page.wait_for_timeout(700);images['regroup']=snap(page,name+'-regroup')
    upcoming=sphere['nextShape']
    assert upcoming in ('cube','mobius')
    page.evaluate("s=>{stepTo('drift');stepTo(s);resumeMotion()}",upcoming)
    settled=stats(page);check_bounds(settled);assert settled['holdSeconds']!=baseline['holdSeconds'] and settled['pointCount']==baseline['pointCount'] and settled['shape']==upcoming
    images['restored']=snap(page,name+'-restored')
    # Repeated taps do not restart the field or let the particle budget grow unbounded.
    tap();page.wait_for_timeout(180);tap();page.wait_for_timeout(350)
    repeated=stats(page);assert 0<repeated['activeCount']<=700 and repeated['particleCount']<=700,repeated;check_bounds(repeated)
    def nav_check():
     target='.living-mobile-nav a' if mobile else '.desktop-nav .living-nav-link'
     assert page.locator(target).evaluate_all("""links=>links.length===3 && links.every((a,i)=>{
      const icon=a.querySelector('svg.nav-form'),label=a.querySelector('span'),box=a.getBoundingClientRect();
      const x=icon.getBoundingClientRect(),y=label.getBoundingClientRect();
      return icon.dataset.form===['sphere','mobius','cube'][i] && icon.getAttribute('aria-hidden')==='true' &&
       a.pathname===['/explore/','/ai/','/design/'][i] && box.height>=44 && x.width===18 && x.height===18 && y.left-x.right>=9 && y.left-x.right<=14 &&
       getComputedStyle(icon).color!==getComputedStyle(label).color && parseFloat(getComputedStyle(icon).strokeWidth)===1.45 &&
       Math.abs(x.top+x.height/2-y.top-y.height/2)<1.5 && box.right<=innerWidth && box.left>0;
     })""")
    if mobile:
     page.locator('#menu-toggle').tap()
     nav_check()
     assert page.evaluate("""()=>{const a=[...document.querySelectorAll('#mobile-panel .living-mobile-nav a span,#mobile-panel .menu-item>span')].filter(e=>e.getClientRects().length);return a.length>=5 && a.every(x=>Math.abs(x.getBoundingClientRect().left-a[0].getBoundingClientRect().left)<.5)}""")
     images['menu']=snap(page,name+'-menu')
     page.locator('#menu-toggle').tap()
    else:
     nav_check()
     for shape in ('sphere','mobius','cube'):
      page.locator('.desktop-nav [data-form="'+shape+'"]').hover()
      wait(page,"__mofead.flowStats.pinned==='"+shape+"'&&__mofead.flowStats.blend===0")
      assert stats(page)['shape']==shape
      check_bounds(stats(page))
      assert page.evaluate("""()=>{const el=document.querySelector('.desktop-nav .living-nav-link:hover .nav-form'),c=document.createElement('canvas').getContext('2d');if(!el)return false;c.fillStyle=getComputedStyle(el).color;return c.fillStyle===__mofead.flowStats.fillColor && getComputedStyle(el).color===getComputedStyle(el.nextElementSibling).color}""")
      if shape=='mobius':images['hover']=snap(page,name+'-hover')
     page.mouse.move(10,150)
     wait(page,"!__mofead.flowStats.pinned")
    page.goto(origin+'/#about');assert page.locator('#about-view').is_visible()
    f=page.evaluate('window.__mofead.frames');page.wait_for_timeout(200);assert page.evaluate('window.__mofead.frames')==f
    page.goto(origin+'/#home');wait(page,'window.__mofead.flowStats.dashCount>500')
    page.emulate_media(reduced_motion='reduce');page.wait_for_timeout(180)
    f=page.evaluate('window.__mofead.frames');page.wait_for_timeout(250);assert page.evaluate('window.__mofead.frames')==f
    assert stats(page)['particleCount']==0;check_bounds(stats(page))
    images['reduced']=snap(page,name+'-reduced')
    page.emulate_media(reduced_motion='no-preference');wait(page,f'window.__mofead.frames>{f}')
    assert not errors,errors
    results.append({'case':name,'width':width,'height':height,'theme':theme,'input':'touch' if mobile else 'mouse','baselineDashes':baseline['dashCount'],'scatteredParticles':dispersed['particleCount'],'maxDisplacement':dispersed['maxDisplacement'],'settledParticles':settled['particleCount'],'repeatedActive':repeated['activeCount'],'screenshotDigests':images})
    context.close()
    print("PASS",name,flush=True)
  browser.close()
finally:server.shutdown()
(out/'result.json').write_text(json.dumps({'revision':revision,'cases':results},indent=2))
print('Living Flow:',len(results),'real desktop/mobile theme states; HiDPI sizing, About icons, multi-axis drag, cube/Möbius/sphere, randomized dust cycle, circle-only particles, mouse/touch scatter, return, repeat, route pause, reduced motion and fallback passed.')
