from pathlib import Path
import os,runpy
if Path('knowledge/website.json').is_file():
 runpy.run_path('scripts/website-browser.py')
 raise SystemExit(0)
"""Public-only editorial acceptance; optional DX scan uses a trusted local checkout only."""
import argparse,functools,http.server,threading,pathlib,json,hashlib,subprocess
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--root',default='docs');p.add_argument('--out',default='qa-public-editorial');p.add_argument('--chromium');p.add_argument('--dx-root');args=p.parse_args()
root=pathlib.Path(args.root).resolve();out=pathlib.Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
dx=pathlib.Path(args.dx_root).resolve() if args.dx_root else None
revision=hashlib.sha256(b'\0'.join((root/f).read_bytes() for f in ('assets/living.css','assets/site-shell.css','assets/living.js','ai/index.html','design/index.html','search/index.html','explore/index.html','explore/library/index.html'))).hexdigest()
results=[];controls=[];plans={};captures={}
def snap(page,name):return page.screenshot(path=str(out/(name+'.png')),full_page=True,animations='disabled')
def fit(page):assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),page.url
def check_padding(page):
 # Text controls reserve an inset on both sides, even on narrow screens.
 bad=page.evaluate("""()=>[...document.querySelectorAll('main .links a.primary,main button[data-switch-en],.trip-controls :is(button,select),.trip-items button,.presets button,.living-filters :is(button,select)')].filter(b=>{
  if(!b.offsetWidth)return false;
  const s=getComputedStyle(b),r=b.getBoundingClientRect();
  return r.height<43.98 || parseFloat(s.paddingLeft)<12 || parseFloat(s.paddingRight)<12 || b.scrollWidth>b.clientWidth+2 ||
   (b.matches('[data-switch-en]') && b.previousElementSibling && r.top-b.previousElementSibling.getBoundingClientRect().bottom<16);
 }).map(b=>[b.outerHTML.slice(0,85),b.offsetWidth,b.scrollWidth,getComputedStyle(b).padding])""")
 assert not bad,(page.url,bad)
def check_section_ink(page):
 labels=page.locator('.reading p.eyebrow:visible,article[data-object-id] .claim[data-kind]>p.kind:visible')
 assert labels.count()>0,page.url
 assert labels.evaluate_all("""labels=>labels.every(label=>{
  const ctx=document.createElement('canvas').getContext('2d');
  const rgb=value=>{ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data.slice(0,3)};
  const lum=rgb=>Array.from(rgb,(c)=>c/255).reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),.05);
  let bg=label;while(bg&&getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)')bg=bg.parentElement;
  const ink=rgb(getComputedStyle(label).color),a=lum(ink),b=lum(rgb(getComputedStyle(bg).backgroundColor));
  return ink[0]>ink[1]*2 && ink[1]>ink[2] && Math.max(a,b)/Math.min(a,b)>=4.5;
 })"""),page.url
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'] if args.chromium else [])
  for width,height in [(1440,1000),(1024,900),(390,844),(320,740)]:
   for theme in ('light','dark'):
    ctx=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    ctx.add_init_script("localStorage.setItem('mofead-theme-mode',"+json.dumps(theme)+")")
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    for route in ('ai','design','search','explore','explore/library'):
     page.goto(origin+'/'+route+'/?lang=en',wait_until='domcontentloaded');page.evaluate('document.fonts.ready')
     assert page.locator('html').get_attribute('data-theme')==theme
     assert page.locator('html').get_attribute('lang')=='en';fit(page)
     name=route.replace('/','-')+f'-{width}-{theme}'
     if route in ('ai','design','explore'):
      page.wait_for_function("""()=>{const c=document.querySelector('.section-trace');return c && (!c.offsetWidth || c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3 && v>0))}""")
      assert page.evaluate("""()=>{const c=document.querySelector('.section-trace'),r=c.getBoundingClientRect(),h=document.querySelector('main [lang=en] h1'),t=document.createRange();t.selectNodeContents(h);return c.getAttribute('role')==='button' && c.tabIndex===0 && (r.width ? r.left-t.getBoundingClientRect().right>=15 && r.right<=innerWidth+1 : innerWidth<=390 && h.textContent==='Explorations.')}"""),name
      page.wait_for_function("()=>!document.documentElement.dataset.intro")
      check_padding(page)
      x=page.locator('main [lang=en] h1').first.bounding_box()['x']
      assert abs(x-(max(18,width*.05) if width<=760 else max(20,width*.055)))<1,(name,x)
      if route in ('ai','design'):
       assert page.locator('.living-list').evaluate("e=>Math.abs(e.getBoundingClientRect().width-document.documentElement.clientWidth)<1"),name
      # The small view must use every hero point. Check coverage with fractional alpha.
      assert page.locator('.section-trace').evaluate("""c=>{
       if(!c.offsetWidth)return true;
       const count=Number(c.dataset.points),w=c.width,h=c.height;
       const data=c.getContext('2d').getImageData(0,0,w,h).data;
       let min=h,max=0,n=0;for(let i=3;i<data.length;i+=4)if(data[i]>0){
        const y=Math.floor(i/(4*w));min=Math.min(min,y);max=Math.max(max,y);n+=data[i]/255;
       }
       return count===(innerWidth<500?866:1946)&&max-min>h*.54&&n<w*h*.40&&n>w*h*.012
      }"""),name
      trace=page.locator('.section-trace')
      if width in (390,1440) and trace.is_visible():
       expected={'explore':'sphere','ai':'mobius','design':'cube'}[route]
       box=trace.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
       pixels=lambda:trace.evaluate('c=>c.toDataURL()')
       trace.screenshot(path=str(out/(name+'-rest.png')))
       still=pixels();page.wait_for_timeout(180);assert pixels()!=still,name
       page.mouse.move(x,y);page.mouse.down();before=pixels()
       page.mouse.move(x+box['width']*.26,y-6,steps=4)
       assert pixels()!=before,name
       page.mouse.up();page.mouse.click(x,y);page.wait_for_timeout(315)
       trace.screenshot(path=str(out/(name+'-scatter.png')))
       page.wait_for_timeout(1180)
       assert trace.get_attribute('data-shape')==expected
       trace.screenshot(path=str(out/(name+'-return.png')))
      if route=='explore' and width in (390,1440):
       cta=page.locator('.collection-feature a.primary').first
       normal=cta.evaluate('e=>[getComputedStyle(e).backgroundColor,e.offsetWidth,e.offsetHeight]')
       cta.hover();page.wait_for_timeout(260)
       assert cta.evaluate('e=>[getComputedStyle(e).backgroundColor,e.offsetWidth,e.offsetHeight]')==[cta.evaluate('e=>getComputedStyle(e).backgroundColor'),*normal[1:]]
       assert cta.evaluate('e=>getComputedStyle(e).backgroundColor')!=normal[0]
       ink='rgb(0, 0, 0)' if theme=='dark' else 'rgb(255, 255, 255)'
       assert cta.evaluate("""a=>{const s=getComputedStyle(a),c=document.createElement('canvas').getContext('2d');
        c.fillStyle=s.backgroundColor;const bg=c.fillStyle;c.fillStyle=s.getPropertyValue('--shell-accent').trim();
        return [bg===c.fillStyle,s.color,s.textShadow,getComputedStyle(a.querySelector('span')).color]}""")==[True,ink,'none',ink],name
       page.screenshot(path=str(out/(name+'-pill.png')))
       page.mouse.down();page.wait_for_timeout(225)
       assert cta.evaluate('e=>Math.round(e.getBoundingClientRect().height*1000)>=44000 && getComputedStyle(e).scale==="none"')
       page.mouse.move(1,1);page.mouse.up();page.evaluate('window.scrollTo(0,0)')
       trip=page.locator('.trip-preview').first
       assert trip.evaluate("e=>e.lastElementChild.getBoundingClientRect().top+parseFloat(getComputedStyle(e.lastElementChild).paddingTop)-e.lastElementChild.previousElementSibling.getBoundingClientRect().bottom>=15")
       trip.screenshot(path=str(out/(name+'-trip.png')))
       more=page.locator('.library-entry a').first
       more.hover();page.wait_for_timeout(280)
       assert more.evaluate("a=>getComputedStyle(a).boxShadow==='none' && getComputedStyle(a.lastElementChild).transform!=='none' && parseFloat(getComputedStyle(a).gap)>=8"),name
       page.locator('.library-entry').first.screenshot(path=str(out/(name+'-more.png')))
       page.mouse.move(1,1);page.evaluate('window.scrollTo(0,0)')
      page.screenshot(path=str(out/(name+'-arrival.png')))
     # All pages share the same measured nav glyph dimensions, text gap, hierarchy and active hue.
     if route=='ai':
      if width<=760:page.locator('#menu-toggle').click()
      nav=page.locator('#mobile-panel .living-mobile-nav a' if width<=760 else '.desktop-nav .living-nav-link')
      assert nav.evaluate_all("""links=>links.length===3 && links.every(a=>{const i=a.querySelector('svg.nav-form'),t=a.querySelector('span'),r=i.getBoundingClientRect(),z=t.getBoundingClientRect(),c=document.createElement('canvas').getContext('2d'),root=getComputedStyle(document.documentElement);const norm=v=>(c.fillStyle=v,c.fillStyle);const expected=a.getAttribute('aria-current')==='page'?'--shell-accent':'--shell-icon';return r.width===18 && z.left-r.right>=9 && z.left-r.right<=14 && a.getBoundingClientRect().height>=44 && norm(getComputedStyle(i).color)===norm(root.getPropertyValue(expected).trim()) && norm(getComputedStyle(t).color)!==norm(getComputedStyle(i).color)})""")
      if width<=760:
       snap(page,f'ai-nav-{width}-{theme}');page.locator('#menu-toggle').click()

     if route in ('ai','design','search'):
      form=page.locator('.living-filters');assert form.is_visible()
      rows=page.locator('.living-list .living-row');count=rows.count();assert count
      for row in rows.all():
       assert row.locator('.living-meta .living-type').count()==1
       if row.locator('.living-date').count():assert row.locator('.living-date').get_attribute('datetime')==row.locator('.living-date').inner_text()
       assert row.locator('h2 time').count()==0 and row.locator('.living-row-arrow').count()==1
      colors=rows.first.evaluate("""e=>{
       const lum=s=>{const a=s.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
       const bg=lum(getComputedStyle(document.body).backgroundColor);
       return ['h2','.living-summary','.living-type','.living-state'].map(q=>{const v=lum(getComputedStyle(e.querySelector(q)).color);return (Math.max(v,bg)+.05)/(Math.min(v,bg)+.05)});
      }""")
      assert all(a>b for a,b in zip(colors,colors[1:])) and min(colors)>=4.5,(name,colors)
      marker=page.locator('.living-main .living-kicker').first.evaluate("e=>{const s=getComputedStyle(e,'::before');return [s.width,s.height,s.borderTopLeftRadius]}")
      assert marker[0]==marker[1] and marker[2]=='50%',marker
      for select in form.locator('select').all():
       key=select.get_attribute('name')
       # A translated 44px DOMRect can report 43.999969px. Normalize only floating-point noise.
       def geo():return select.evaluate("""e=>{
        const r=e.getBoundingClientRect(),a=e.closest('.living-select-shell').querySelector('svg').getBoundingClientRect(),s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d');c.font=s.font;const text=c.measureText(e.selectedOptions[0].textContent).width;
        return {width:r.width,text,height:Math.round(r.height*1000)/1000,inset:r.right-a.right,top:a.top-r.top,bottom:r.bottom-a.bottom,gap:a.left-r.left-parseFloat(s.borderLeftWidth)-parseFloat(s.paddingLeft)-text,center:Math.abs((r.top+r.bottom-a.top-a.bottom)/2),pad:parseFloat(s.paddingLeft),appearance:s.appearance,round:parseFloat(s.borderTopRightRadius),pointer:getComputedStyle(e.closest('.living-select-shell').querySelector('svg')).pointerEvents};
       }""")
       select.hover();page.wait_for_timeout(120);assert geo()['center']<=1,(name,key,geo())
       for opt in select.locator('option').evaluate_all('ns=>ns.map(n=>n.value)'):
        select.select_option(opt);m=geo()
        assert m['height']>=44 and m['appearance']=='none' and m['round']>=m['height']/2 and m['inset']>=13.5 and min(m['top'],m['bottom'])>=12 and m['gap']>=8 and m['pad']>=14 and m['center']<=1 and m['width']<=m['text']+74 and m['pointer']=='none',(name,key,opt,m)
        controls.append({'case':name,'field':key,'option':opt,**m});fit(page)
       select.select_option('')
       if route=='ai':
        bad=page.add_style_tag(content='.living-select-caret{inset-inline-end:0!important}')
        assert geo()['inset']<12;bad.evaluate('e=>e.remove()');assert geo()['inset']>=13.5
       select.focus();select.press('ArrowDown');assert select.input_value()!='';select.select_option('')
      form.locator('input[name=q]').fill('mofead-no-matching-record-zz');assert page.locator('.living-row:visible').count()==0
      assert page.locator('[data-living-count]').inner_text().startswith('0 of ')
      form.get_by_role('button',name='Reset').click();page.wait_for_function("n=>[...document.querySelectorAll('.living-row')].filter(r=>r.getClientRects().length).length===n",arg=count,timeout=2000);assert page.locator('.living-row:visible').count()==count
      assert form.locator('.living-reset').evaluate("e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return Math.round(r.height*1000)>=44000&&parseFloat(s.borderTopLeftRadius)>=r.height/2&&parseFloat(s.paddingTop)>=8}")
      fit(page);snap(page,name)
      if dx:
       page.add_script_tag(path=str(dx/'scripts/frontend-quality-browser.js'))
       specs=[{'id':'overflow','rule':'UI-005'},
       {'id':'heading-body','rule':'UI-010','target':'.living-row:first-child h2','related':'.living-row:first-child .living-summary'},
       {'id':'body-type','rule':'UI-010','target':'.living-row:first-child .living-summary','related':'.living-row:first-child .living-type'},
       {'id':'type-meta','rule':'UI-010','target':'.living-row:first-child .living-type','related':'.living-row:first-child .living-state'},
       {'id':'kicker','rule':'UI-012','target':'.living-main .living-kicker::before'},
       {'id':'reset','rule':'UI-014','target':'.living-filters','related':'.living-reset'}]
       if rows.first.locator('time').count():specs.append({'id':'date','rule':'UI-011','target':'.living-row:first-child h2','related':'.living-row:first-child time'})
       for key in form.locator('select').evaluate_all('ns=>ns.map(n=>n.name)'):
        selector='.living-select-shell:has(select[name="'+key+'"])'
        specs.extend([{'id':'edge-'+key,'rule':'UI-003','target':selector,'related':selector+' .living-select-caret'},{'id':'target-'+key,'rule':'UI-006','target':selector+' select'}])
       case={'id':name,'viewport':{'width':width,'height':height},'theme':theme,'locale':'en','state':route,'checks':specs}
       obs=page.evaluate('(x)=>DXFrontendQualityCapture(x.case,x.revision)',{'case':case,'revision':revision})
       obs['screenshot_sha256']=hashlib.sha256(snap(page,'dx-'+name)).hexdigest()
       plans.setdefault(route,[]).append(case);captures.setdefault(route,[]).append(obs)
      results.append({'page':route,'width':width,'theme':theme,'locale':'en','records':count,'contrast':colors})
      page.goto(origin+'/'+route+'/?lang=zh',wait_until='domcontentloaded');page.evaluate('document.fonts.ready')
      assert page.locator('html').get_attribute('lang')=='zh-CN' and page.locator('.locale-empty').is_visible();fit(page)
      if theme=='dark':assert page.locator('.locale-empty h1').evaluate('e=>getComputedStyle(e).fontWeight')=='400'
      check_padding(page)
      snap(page,name+'-zh');results.append({'page':route,'width':width,'theme':theme,'locale':'zh-CN'})
     else:
      assert page.locator('.collection-intro h1').count()==1
      snap(page,name);results.append({'page':route,'width':width,'theme':theme,'locale':'en'})
    for slug in ('form-grammar','repeat-trip','how-we-really-use-ai-2026-12','software-for-one'):
     page.goto(origin+'/explore/library/'+slug+'/?lang=en')
     page.evaluate('document.fonts.ready')
     check_padding(page)
     if slug=='repeat-trip':
      group=page.locator('.trip-controls')
      assert group.locator('select').evaluate_all("""ns=>ns.length===3 && ns.every(e=>{
       const s=getComputedStyle(e);
       return s.appearance==='none' && s.backgroundPosition.includes('16px') && parseFloat(s.paddingRight)>=44 && parseFloat(s.borderRadius)>=22
      })""")
      group.screenshot(path=str(out/f'controls-{width}-{theme}.png'))
      fit(page)
     head=page.locator('.record-head:visible').first
     contrast=head.evaluate(r"""e=>{
      const L=s=>{const a=s.match(/[\d.]+/g).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
       return .2126*a[0]+.7152*a[1]+.0722*a[2]};
      return [...e.querySelectorAll('h1,p')].filter(n=>n.offsetHeight).map(n=>{
       let b=n;while(b&&getComputedStyle(b).backgroundColor==='rgba(0, 0, 0, 0)')b=b.parentElement;
       const x=L(getComputedStyle(n).color),y=L(getComputedStyle(b).backgroundColor);
       return [n.tagName,(Math.max(x,y)+.05)/(Math.min(x,y)+.05)]})}""")
     assert any(n=='H1' and v>=7 for n,v in contrast) and all(v>=4.5 for _,v in contrast),(slug,theme,contrast)
     check_section_ink(page)
     page.wait_for_function("()=> !document.querySelector('.record-head').getAnimations({subtree:true}).some(a=>a.id.startsWith('read-'))")
     head.screenshot(path=str(out/f'{slug}-{width}-{theme}-header.png'))
     if slug=='software-for-one':
      levels=page.evaluate(r'''()=>['.record-head h1','.record-head .intro-copy','.reading #section-1 h2+p','.record-head .status'].map(sel=>{
       const s=getComputedStyle(document.querySelector(sel));return [Number(s.color.match(/\d+/)[0]),parseFloat(s.fontSize)]
      })''')
      assert all((a[0]>b[0] if theme=='dark' else a[0]<b[0]) and a[1]>b[1] for a,b in zip(levels,levels[1:])),levels
      # An ordered scale can still look flat. Measure the actual rendered separation.
      assert all(abs(a[0]-b[0])>=gap for a,b,gap in zip(levels,levels[1:],[40,36,22])),levels
      page.locator('.reading #section-1').first.scroll_into_view_if_needed()
      page.evaluate("scrollTo(0,document.querySelector('.reading').getBoundingClientRect().top+scrollY-72)")
      page.wait_for_timeout(1100)
      page.screenshot(path=str(out/f'body-{width}-{theme}.png'))
      if width in (390,1440):
       target=page.locator('.reading #section-4')
       assert target.evaluate("s=>s.getBoundingClientRect().top>innerHeight && s.getAnimations({subtree:true}).length===0")
       target.evaluate("s=>s.scrollIntoView({block:'center',behavior:'instant'})")
       page.wait_for_function("()=>document.querySelector('#section-4').getAnimations({subtree:true}).some(a=>a.id==='read-headline')",timeout=2500)
       page.wait_for_timeout(225)
       page.screenshot(path=str(out/f'scan-{width}-{theme}.png'))
       page.wait_for_timeout(1000)
       assert target.evaluate("s=>s.getAnimations({subtree:true}).length===0")
       page.evaluate("scrollTo(0,0)");page.wait_for_timeout(100)
       target.evaluate("s=>s.scrollIntoView({block:'center',behavior:'instant'})");page.wait_for_timeout(160)
       assert target.evaluate("s=>s.getAnimations({subtree:true}).length===0")
       page.screenshot(path=str(out/f'settled-{width}-{theme}.png'))
    page.evaluate('document.fonts.ready')
    link=page.locator('.reading #connected a').first
    page.mouse.move(1,1)
    before=link.evaluate('a=>getComputedStyle(a).color')
    link.hover();page.wait_for_timeout(260)
    assert link.evaluate('a=>getComputedStyle(a).color')!=before
    page.locator('.reading #connected').screenshot(path=str(out/f'connected-{width}-{theme}.png'))
    for lang in ('en','zh'):
     page.goto(origin+'/explore/library/how-we-really-use-ai-2026-12/?lang='+lang)
     page.evaluate('document.fonts.ready')
     check_section_ink(page)
     if lang=='zh':
      check_padding(page)
      switch=page.locator('.record-head [data-switch-en]:visible')
      assert switch.evaluate('e=>e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom>=20 && parseFloat(getComputedStyle(e).borderRadius)>=22')
      page.locator('.record-head:visible').first.screenshot(path=str(out/f'zh-switch-{width}-{theme}.png'),animations='disabled')
      fit(page)
     bars=page.locator('.data-track:visible')
     assert bars.count()==75 and bars.evaluate_all("""ts=>ts.every(t=>{
      const bar=t.firstElementChild,r=t.getBoundingClientRect(),b=bar.getBoundingClientRect();
      return parseFloat(getComputedStyle(t).borderRadius)>=r.height/2 &&
       parseFloat(getComputedStyle(bar).borderRadius)>=r.height/2 &&
       Math.abs(b.width-r.width*parseFloat(bar.style.width)/100)<.1 &&
       t.nextElementSibling.getBoundingClientRect().left-r.right>=10
     })""")
     page.locator('.data-bars:visible').first.screenshot(path=str(out/f'chart-{width}-{theme}-{lang}.png'))
    for legacy in ('beyond-the-page','beyond-the-prompt'):
     page.goto(origin+'/knowledge/'+legacy+'/read/?lang=en')
     check_section_ink(page)
    for path in ('knowledge','knowledge/beyond-the-page/read','knowledge/beyond-the-prompt/read','explore','explore/library','explore/library/form-grammar','explore/library/repeat-trip','explore/library/software-for-one'):
     page.goto(origin+'/'+path+'/?lang=zh')
     page.evaluate('document.fonts.ready')
     check_padding(page)
     fit(page)
    assert not errors,errors
    if width in (390,1440):
     for story in ('narrative-002','beyond-the-prompt'):
      page.goto(origin+'/'+story+'/')
      page.evaluate('document.fonts.ready')
      action=page.locator('button:enabled:visible:not([aria-disabled=true])').first
      action.hover(timeout=6000);page.wait_for_timeout(280)
      assert action.evaluate("b=>getComputedStyle(b).translate.includes('-2px')"),story
      page.screenshot(path=str(out/f'{story}-{width}-{theme}-action.png'))
    ctx.close()
  browser.close()
finally:
 server.shutdown()
if dx:
 for route in plans:
  packet={'artifact_revision':revision,'coverage':'responsive-both-themes','plan':plans[route],'observations':captures[route]}
  path=out/('dx-input-'+route+'.json');path.write_text(json.dumps(packet,ensure_ascii=False))
  run=subprocess.run(['node',str(dx/'scripts/frontend-quality.mjs'),str(path)],capture_output=True,text=True)
  result=json.loads(run.stdout);(out/('dx-result-'+route+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2))
  assert run.returncode==0 and not result['findings'] and not result['pending'],result
(out/'result.json').write_text(json.dumps({'revision':revision,'states':results,'selects':controls,'dx_invoked':bool(dx)},indent=2))
print('Public editorial UI:',len(results),'page/viewport/theme/locale states;',len(controls),'native filter option measurements; min caret inset',min(x['inset'] for x in controls),'px; min gap',min(x['gap'] for x in controls),'px; no overflow.')
