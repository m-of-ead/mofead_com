from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import threading,json,hashlib
ROOT=Path(__file__).resolve().parents[1]; SITE=ROOT/'docs'; OUT=ROOT/'qa-branching-evidence';OUT.mkdir(exist_ok=True)
d=json.loads((SITE/'beyond-the-prompt/object.json').read_text());md=(SITE/'beyond-the-prompt/object.md').read_text()
for g in d['goals']: assert g['body'] in md
for s in d['sources']: assert s['text'] in md and s['limit'] in md
for name,sha in [('bricolage-variable.woff2','5cfb00e01fa459dd188c694de27028830acc9ce7'),('instrument-serif-italic.woff2','e1f3123a86f0196825de76d34f32fc02b6bb6b12')]:
 b=(SITE/'narrative-002/assets/fonts'/name).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==sha
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}';url=base+'/beyond-the-prompt/'
def ready(p):
 expect(p.locator('#experience')).to_have_attribute('data-ready','true',timeout=18000)
 assert p.title()=='M of EAD — Beyond the Prompt'
 assert p.evaluate("JSON.parse(document.getElementById('knowledge').textContent)")==d
 assert all(f[1]=='loaded' for f in p.evaluate("Array.from(document.fonts,f=>[f.family,f.status])"))
def click(p,key):p.locator(f'[data-choice="{key}"]').click()
def node(p,name):expect(p.locator('#experience')).to_have_attribute('data-node',name)
def fit(p):
 x=p.evaluate("""()=>{const v=visualViewport,h=v?.height||innerHeight,w=v?.width||innerWidth;const a=document.querySelector('header').getBoundingClientRect(),b=document.querySelector('footer').getBoundingClientRect();return {h,w,header:[a.top,a.bottom],footer:[b.top,b.bottom],scroll:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth}}""")
 assert x['header'][0]>=-1 and x['footer'][1]<=x['h']+2 and x['scroll']<=x['h']+2 and x['width']<=x['w']+2,x
def ui_safety(p):
 x=p.evaluate("""()=>{const w=innerWidth,h=visualViewport?.height||innerHeight,rect=n=>n.getBoundingClientRect(),a=rect(document.querySelector('.brand')),b=rect(document.querySelector('.tools')),f=rect(document.querySelector('footer')),r=rect(document.querySelector('#reset')),back=rect(document.querySelector('#back')),scene=rect(document.querySelector('#scene')),visible=[...document.querySelectorAll('header button,header a,footer button:not([hidden])')].filter(n=>n.getClientRects().length);return {w,h,brand:[a.left,a.top,a.right,a.bottom],tools:[b.left,b.top,b.right,b.bottom],footer:[f.top,f.bottom],reset:[r.right,r.bottom],back:back.left,scene:[scene.left,scene.right],controls:visible.map(n=>[n.id||n.className,rect(n).width,rect(n).height])}}""")
 edge=15 if x['w']<761 else min(200,max(28,x['w']*.045))
 assert x['brand'][0]>=edge-1 and x['tools'][2]<=x['w']-edge+1 and x['brand'][2]<=x['tools'][0]+1,x
 assert x['brand'][1]>=(12 if x['h']<=650 else min(52,max(16,x['h']*.027)))-1,x
 assert x['back']>=edge-1 and x['reset'][0]<=x['w']-edge+1 and x['reset'][1]<=x['h']-11,x
 assert x['scene'][0]>=edge-1 and x['scene'][1]<=x['w']-edge+1,x
 for name,w,h in x['controls']:assert h>=43,(name,w,h,x)
def choice_alignment(p):
 rows=p.evaluate("""()=>[...document.querySelectorAll('.choices,.entry')].map(g=>[...g.querySelectorAll(':scope > button.choice')].map(b=>{const label=b.querySelector('.choice-label'),icon=b.querySelector('.choice-glyph:not(.arr),.choice-icon-spacer'),arrow=b.querySelector('.arr');return {left:label.getBoundingClientRect().left,icon:!!icon,arrow:!!arrow,dupes:b.querySelectorAll('svg[data-phosphor=arrow-right]').length}}))""")
 for group in rows:
  assert all(r['icon'] and r['arrow'] and r['dupes']==1 for r in group),group
  if len(group)>1:assert max(r['left'] for r in group)-min(r['left'] for r in group)<1,group
def task(p,goal,approach):
 click(p,'payload-'+goal);node(p,'detail')
 expect(p.locator('.device .detail p')).to_have_text(next(g['body'] for g in d['goals'] if g['id']==goal))
 expect(p.locator('.feedback')).to_contain_text('found')
def start(p,goal):
 click(p,'start');node(p,'goals');click(p,'goal-'+goal);node(p,'decision')
try:
 with sync_playwright() as pw:
  for engine in ['chromium','firefox','webkit']:
   b=getattr(pw,engine).launch()
   for w,h in [(1440,900),(390,844),(390,620),(320,568),(844,390)]:
    c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<=390 and engine!='firefox',has_touch=w<=390,reduced_motion='reduce')
    p=c.new_page();errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if not r.url.startswith(base) else None)
    p.goto(url);ready(p);fit(p);ui_safety(p);choice_alignment(p);expect(p.locator('#experience')).to_have_attribute('data-chapter','brief');expect(p.locator('figure[data-art=city] > svg')).to_be_visible();expect(p.locator('.story')).to_contain_text('You are the designer');assert p.evaluate('Object.keys(window.MofeadPhosphor).length')==17;assert p.locator('[data-choice=start] svg[data-phosphor=arrow-right]').count()==1;p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-start.png'))
    click(p,'start');node(p,'goals');expect(p.locator('figure[data-art=city]')).to_be_visible();assert p.locator('.choices button .choice-glyph[data-phosphor]:not(.arr)').count()==4;p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-goals.png'));click(p,'goal-route');node(p,'decision');fit(p);expect(p.locator('#experience')).to_have_attribute('data-chapter','choice');expect(p.locator('figure[data-art=fork]')).to_be_visible();expect(p.locator('.story')).to_contain_text('The original brief');expect(p.locator('[data-choice=direct] .choice-glyph:not(.arr)')).to_have_attribute('data-phosphor','squares-four');choice_alignment(p);ui_safety(p);p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-decision.png'));click(p,'direct');node(p,'trial');fit(p);expect(p.locator('#experience')).to_have_attribute('data-chapter','trial');ui_safety(p);choice_alignment(p);assert p.locator('.device .choice-glyph[data-phosphor]:not(.arr)').count()==4
    p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-topic.png'))
    click(p,'payload-offline');node(p,'detail');ui_safety(p);choice_alignment(p);expect(p.locator('.feedback')).to_contain_text('not the current task');click(p,'retry');task(p,'route','topic');click(p,'compare');node(p,'trial');fit(p)
    expect(p.locator('#experience')).to_have_attribute('data-approach','intent');p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-intent.png'))
    task(p,'route','intent');click(p,'evidence');node(p,'reveal');expect(p.locator('#experience')).to_have_attribute('data-chapter','evidence');expect(p.locator('figure[data-art=synergy]')).to_be_visible();expect(p.locator('.story h1')).to_have_text('How can 1 + 1 > 2?');expect(p.locator('figure[data-art=synergy]')).to_have_attribute('data-fusion-signature','route-intent-direct');assert p.locator('[data-fusion-shape]').count()==1;
    if (w,h)==(390,620):
     expect(p.locator('[data-choice=compose]')).to_be_in_viewport(ratio=0.8)
    expect(p.locator('#trail')).to_contain_text('Review the result');expect(p.locator('.narrative-comparison')).to_contain_text(d['goals'][0]['category']);expect(p.locator('.narrative-comparison')).to_contain_text(d['goals'][0]['intent']);expect(p.locator('.comparison-part[data-selected=true]')).to_have_attribute('data-approach','intent');choice_alignment(p);ui_safety(p);expect(p.locator('.synergy-part')).to_have_count(2);expect(p.locator('.synergy-part').nth(0)).to_contain_text(d['goals'][0]['label']);expect(p.locator('.synergy-part').nth(1)).to_contain_text(d['goals'][0]['question']);p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-reveal.png'));expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['text']);expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['limit']);p.locator('.research-note summary').click();expect(p.locator('.research-note p').first).to_be_visible();click(p,'explore-lenses');click(p,'evidence-synergy');node(p,'finding');expect(p.locator('.story h1')).to_have_text(d['sources'][0]['title']);click(p,'finish');node(p,'end');fit(p);expect(p.locator('#experience')).to_have_attribute('data-chapter','reflection');expect(p.locator('figure[data-art=reflection]')).to_be_visible();expect(p.locator('.shared-brief')).to_contain_text(d['goals'][0]['task']);expect(p.locator('.shared-brief')).to_contain_text('Proposed, not validated');p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-reflection.png'))
    expect(p.locator('.decision')).to_contain_text('City guide: 2 selection(s)');expect(p.locator('.decision')).to_contain_text('Next useful step: 1 selection(s)')
    assert p.evaluate("localStorage.getItem('mofead:inquiry-003:v1')") is None
    click(p,'remember');assert p.evaluate("JSON.parse(localStorage.getItem('mofead:inquiry-003:v1')).goal")=='route'
    p.reload();ready(p);expect(p.locator('[data-choice=resume]')).to_contain_text('different need')
    click(p,'resume');node(p,'decision');expect(p.locator('#experience')).to_have_attribute('data-goal','offline')
    click(p,'question');node(p,'challenge');expect(p.locator('figure[data-art=question]')).to_be_visible();p.screenshot(path=str(OUT/f'{engine}-{w}x{h}-challenge.png'));expect(p.locator('.story')).to_contain_text(next(x['question'] for x in d['goals'] if x['id']=='offline'))
    click(p,'approach-intent');task(p,'offline','intent');click(p,'evidence');node(p,'reveal');expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['text']);expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['limit']);p.locator('.research-note summary').click();expect(p.locator('.research-note p').first).to_be_visible();click(p,'explore-lenses');click(p,'evidence-agency');node(p,'finding');expect(p.locator('.story h1')).to_have_text(d['sources'][2]['title']);click(p,'finish');expect(p.locator('.decision')).to_contain_text('Questioned before choosing')
    p.locator('#reset').click();node(p,'start');click(p,'forget');assert p.evaluate("localStorage.getItem('mofead:inquiry-003:v1')") is None
    p.locator('#source-link').click();assert p.locator('#source').is_visible()
    for s in d['sources']:expect(p.locator('#source')).to_contain_text(s['text'])
    p.locator('#return').click();fit(p)
    assert not errors and not external,(errors,external)
    print(engine,w,h,'PASS two approaches, actual details, evidence, opt-in revisit, clear, source',flush=True);c.close()
   # The primary creative outcome is reachable without a compulsory evidence detour.
   c=b.new_context(viewport={'width':390,'height':620},reduced_motion='reduce');p=c.new_page();p.goto(url);ready(p)
   signatures=[];outlines=[]
   for goal in ['route','offline','help','nearby']:
    p.locator('#reset').click();start(p,goal);click(p,'question');click(p,'approach-intent');task(p,goal,'intent');click(p,'evidence');node(p,'reveal')
    fig=p.locator('figure[data-art=synergy]');expect(fig).to_have_attribute('data-fusion-signature',goal+'-intent-questioned')
    signatures.append(fig.get_attribute('data-fusion-signature'));outlines.append(fig.locator('[data-fusion-shape]').get_attribute('d'))
    click(p,'compose');node(p,'end');expect(p.locator('.shared-brief')).to_contain_text(next(x['situation'] for x in d['goals'] if x['id']==goal));expect(p.locator('.shared-brief')).to_contain_text(next(x['question'] for x in d['goals'] if x['id']==goal));expect(p.locator('.shared-brief')).to_contain_text('Next useful step');expect(p.locator('figure[data-art=reflection]')).to_have_attribute('data-fusion-signature',signatures[-1]);assert p.locator('[data-fusion-shape]').get_attribute('d')==outlines[-1]
    p.screenshot(path=str(OUT/f'{engine}-shared-brief-{goal}.png'))
   assert len(set(signatures))==len(set(outlines))==4
   c.close()
   # No-answer gate regression: every possible choice in either prototype can advance.
   c=b.new_context(viewport={'width':390,'height':620},has_touch=True,is_mobile=engine!='firefox',reduced_motion='reduce');p=c.new_page();p.goto(url);ready(p)
   def tap_visible(locator):
    expect(locator).to_be_in_viewport(ratio=0.9)
    r=locator.bounding_box();assert r and r['height']>=44,r
    p.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
   for goal in ['route','offline','help','nearby']:
    for approach in ['topic','intent']:
     for selected in ['route','offline','help','nearby']:
      p.locator('#reset').click();start(p,goal)
      if approach=='topic':click(p,'direct')
      else:click(p,'question');click(p,'approach-intent')
      node(p,'trial');ui_safety(p);choice_alignment(p);expect(p.locator('#advance')).to_be_in_viewport(ratio=0.9)
      click(p,'payload-'+selected);node(p,'detail');fit(p);ui_safety(p);choice_alignment(p)
      expect(p.locator('.feedback')).to_have_attribute('data-match',str(goal==selected).lower())
      tap_visible(p.locator('#advance'));node(p,'reveal');expect(p.locator('.trial-observation')).to_contain_text('found' if goal==selected else 'rather than the original need')
      click(p,'compose');node(p,'end');expect(p.locator('.shared-brief')).to_contain_text(next(x['situation'] for x in d['goals'] if x['id']==goal))
   p.locator('#reset').click();start(p,'route');click(p,'direct');tap_visible(p.locator('#advance'));node(p,'reveal');expect(p.locator('.trial-observation')).to_contain_text('skipped')
   print(engine,'PASS all 32 goal/approach/selection paths, visible touch continuation, skip without false completion',flush=True)
   c.close()
   # Responsive scale and genuine XYZ orbit: larger art at larger viewports.
   c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');p=c.new_page();p.goto(url);ready(p)
   svg=p.locator('[data-living-atlas]');expect(svg).to_have_attribute('data-model','parametric-xyz-orthographic')
   assert int(p.locator('[data-atlas-city]').get_attribute('data-mesh-vertices'))>200
   small=svg.bounding_box();p.screenshot(path=str(OUT/f'{engine}-015-1440-start.png'))
   p.set_viewport_size({'width':2560,'height':1440});fit(p);ui_safety(p);choice_alignment(p);big=svg.bounding_box();assert big['width']>small['width']*1.55,(small,big)
   assert p.locator('#scene').bounding_box()['width']>2560*.82
   p.screenshot(path=str(OUT/f'{engine}-015-2560-start.png'))
   face=p.locator('[data-mesh-face=island-0]');old=face.get_attribute('points');yaw=svg.get_attribute('data-yaw');p.locator('[data-orbit=right]').click();assert face.get_attribute('points')!=old and svg.get_attribute('data-yaw')!=yaw
   p.locator('[data-orbit=reset]').click();assert face.get_attribute('points')==old
   box=svg.bounding_box();p.mouse.move(box['x']+box['width']*.48,box['y']+box['height']*.52);p.mouse.down();p.mouse.move(box['x']+box['width']*.65,box['y']+box['height']*.60,steps=8);p.mouse.up()
   assert face.get_attribute('points')!=old and svg.get_attribute('data-yaw')!=yaw
   p.screenshot(path=str(OUT/f'{engine}-015-2560-rotated.png'));p.locator('[data-orbit=reset]').click();assert face.get_attribute('points')==old
   click(p,'start');node(p,'goals');click(p,'goal-route');node(p,'decision');p.screenshot(path=str(OUT/f'{engine}-015-2560-decision.png'))
   ui_safety(p);choice_alignment(p);p.set_viewport_size({'width':3840,'height':2160});fit(p);ui_safety(p);choice_alignment(p);p.screenshot(path=str(OUT/f'{engine}-016-4k-decision.png'));print(engine,'PASS XYZ mesh, orbit buttons, pointer drag, reset, responsive wide viewport, 4K safety and choice alignment',flush=True);c.close()
   # Continuous visual state: same SVG and path nodes, not swapped illustrations.
   c=b.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference');p=c.new_page();p.goto(url);ready(p)
   p.evaluate("()=>{window.__atlas=document.querySelector('[data-living-atlas]');window.__human=__atlas.querySelector('[data-atlas-route=human]');window.__city=__atlas.querySelector('[data-atlas-city]')}")
   # Art direction contract: no detached map panel, only established chromatic
   # palette on static city geometry, exact semantic route colours.
   expect(p.locator('[data-living-atlas]')).to_have_attribute('data-art-system','mofead-chromatic-014b')
   assert p.locator('[data-living-atlas] > rect').count()==0
   assert p.evaluate("""()=>{const svg=document.querySelector('[data-living-atlas]'),allowed=new Set(['#2420ce','#201454','#5131e7','#8b72ff','#e5dfff','#f9f8ef','#ff633a','#dcf979','none','currentColor']);return [...svg.querySelectorAll('[fill],[stroke]')].every(n=>['fill','stroke'].every(k=>!n.hasAttribute(k)||allowed.has(n.getAttribute(k))))}""")
   for key,color in [('human','#2420ce'),('ai','#ff633a'),('observed','#201454'),('shared','#dcf979')]:expect(p.locator('[data-atlas-route='+key+']')).to_have_attribute('stroke',color)

   click(p,'start');node(p,'goals');before=p.locator('[data-atlas-route=human]').get_attribute('d');click(p,'goal-route');node(p,'decision')
   assert p.evaluate("document.querySelector('[data-living-atlas]')===__atlas && document.querySelector('[data-atlas-route=human]')===__human && document.querySelector('[data-atlas-city]')===__city")
   p.wait_for_function("x=>document.querySelector('[data-atlas-route=human]').getAttribute('d')!==x && document.querySelector('[data-living-atlas]').dataset.transition==='moving'",arg=before,timeout=3000)
   mid=p.locator('[data-atlas-route=human]').get_attribute('d');p.locator('#motion').click();frozen=p.locator('[data-atlas-route=human]').get_attribute('d');p.wait_for_timeout(350);assert frozen==p.locator('[data-atlas-route=human]').get_attribute('d')
   p.locator('#motion').click();expect(p.locator('[data-living-atlas]')).to_have_attribute('data-transition','settled',timeout=3500);settled=p.locator('[data-atlas-route=human]').get_attribute('d');assert settled!=before and settled!=mid
   click(p,'question');node(p,'challenge');expect(p.locator('figure')).to_have_attribute('data-atlas-asked','true');click(p,'approach-intent');node(p,'trial');assert p.evaluate("document.querySelector('[data-living-atlas]')===__atlas")
   click(p,'payload-offline');node(p,'detail');expect(p.locator('figure')).to_have_attribute('data-atlas-observed','offline');expect(p.locator('figure')).to_have_attribute('data-atlas-goal','route');expect(p.locator('[data-living-atlas]')).to_have_attribute('data-transition','settled',timeout=3500);obs=p.locator('[data-atlas-route=observed]').get_attribute('d');assert obs!=p.locator('[data-atlas-route=human]').get_attribute('d')
   click(p,'evidence');node(p,'reveal');expect(p.locator('[data-living-atlas]')).to_have_attribute('data-transition','settled',timeout=3500);assert p.evaluate("document.querySelector('[data-living-atlas]')===__atlas");assert float(p.locator('[data-atlas-route=shared]').get_attribute('opacity'))==1
   p.screenshot(path=str(OUT/f'{engine}-living-atlas-reveal.png'));click(p,'compose');node(p,'end');p.locator('#back').click();node(p,'reveal');assert p.evaluate("document.querySelector('[data-living-atlas]')===__atlas")
   p.locator('#reset').click();node(p,'start');expect(p.locator('[data-living-atlas]')).to_have_attribute('data-transition','settled',timeout=3500);assert float(p.locator('[data-atlas-route=human]').get_attribute('opacity'))==0
   print(engine,'PASS persistent city/routes, in-flight geometry, pause/resume, observed mismatch, synthesis, interrupted back/reset',flush=True);c.close()
   c=b.new_context(viewport={'width':390,'height':620},reduced_motion='reduce');p=c.new_page();p.goto(url);ready(p);start(p,'help');expect(p.locator('[data-living-atlas]')).to_have_attribute('data-transition','settled');frozen=p.locator('[data-atlas-route=human]').get_attribute('d');p.wait_for_timeout(250);assert frozen==p.locator('[data-atlas-route=human]').get_attribute('d');c.close()
   # Every goal and evidence route; explicit back restores state.
   c=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');p=c.new_page();p.goto(url);ready(p)
   for goal in ['help','nearby']:
    p.locator('#reset').click();start(p,goal);click(p,'question');p.locator('#back').click();node(p,'decision');click(p,'question');click(p,'approach-topic');task(p,goal,'topic');click(p,'evidence');node(p,'reveal');expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['text']);expect(p.locator('.research-note')).to_contain_text(d['sources'][0]['limit']);p.locator('.research-note summary').click();expect(p.locator('.research-note p').first).to_be_visible();click(p,'explore-lenses');click(p,'evidence-diversity');expect(p.locator('.story h1')).to_have_text(d['sources'][1]['title']);click(p,'finish');click(p,'remember');p.reload();ready(p);expect(p.locator('[data-choice=resume]')).to_contain_text('other approach');click(p,'resume');node(p,'trial');expect(p.locator('#experience')).to_have_attribute('data-goal',goal);expect(p.locator('#experience')).to_have_attribute('data-approach','intent');p.locator('#reset').click();click(p,'forget')
   c.close()
   phone=({**pw.devices['iPhone 13'],'reduced_motion':'no-preference'} if engine=='webkit' else {'viewport':{'width':390,'height':844},'has_touch':True,'reduced_motion':'no-preference'});phone.pop('default_browser_type',None)
   c=b.new_context(**phone);p=c.new_page();p.goto(url);ready(p);p.wait_for_timeout(600);old=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_function("x=>document.getElementById('field').toDataURL()!==x",arg=old,polling=200,timeout=6000)
   p.locator('#motion').click();expect(p.locator('#motion')).to_have_accessible_name('Play motion');frozen=p.locator('#field').evaluate('c=>c.toDataURL()');p.wait_for_timeout(300);assert frozen==p.locator('#field').evaluate('c=>c.toDataURL()');p.locator('#motion').click();expect(p.locator('#motion')).to_have_accessible_name('Pause motion')
   p.set_viewport_size({'width':390,'height':610});p.wait_for_function("Math.abs(document.getElementById('experience').getBoundingClientRect().height-visualViewport.height)<=2",polling=100);fit(p);c.close()
   c=b.new_context(java_script_enabled=False,viewport={'width':390,'height':620});p=c.new_page();p.goto(url);assert p.locator('#source').is_visible();expect(p.locator('#source')).to_contain_text(d['limitation']);c.close();b.close();print(engine,'PASS branches, actual motion, resize, no-JS source',flush=True)
finally:server.shutdown()
print('ALL PASS',flush=True)
