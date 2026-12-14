"""Render public fixtures (or a private local preview) with no external network."""
import argparse, contextlib, functools, http.server, json, pathlib, threading
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('--root',default='qa-localized-preview')
parser.add_argument('--slug',default='example-research')
parser.add_argument('--output',default='qa-localized-screens')
parser.add_argument('--chromium',default=None)
args=parser.parse_args()
root=pathlib.Path(args.root).resolve(); out=pathlib.Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
record=json.loads((root/'explore/library'/args.slug/'record.json').read_text())
payload=json.loads((root/'explore/library'/args.slug/'locale-representations.json').read_text())
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
checks=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'] if args.chromium else [])
        for width in (1440,1024,390,320):
            for theme in ('light','dark'):
                ctx=browser.new_context(viewport={'width':width,'height':900},color_scheme=theme)
                ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
                page=ctx.new_page()
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.add_init_script("localStorage.setItem('mofead-theme-mode',"+json.dumps(theme)+")")
                for lang,locale in [('en','en'),('zh','zh-CN')]:
                    page.goto(origin+'/explore/library/'+args.slug+'/?lang='+lang,wait_until='networkidle')
                    page.evaluate('document.fonts.ready')
                    assert page.locator('html').get_attribute('lang')==locale
                    assert page.locator('html').get_attribute('data-theme')==theme
                    visible=page.locator('[data-locale-content="'+lang+'"]')
                    assert visible.is_visible()
                    title=payload['locales'][locale]['metadata']['title']
                    # A known edition suffix is display metadata; the canonical payload stays exact.
                    if args.slug=='example-research':
                        title=title.split(' — ')[0]
                    assert visible.locator('h1').inner_text()==title
                    assert visible.locator('.lr-meta time').count()==1
                    assert visible.locator('.lr-meta time').get_attribute('datetime')==record['date']
                    assert visible.locator('h1 time').count()==0
                    colors=visible.evaluate("""e=>{
                      const luminance=s=>{const a=s.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
                      const bg=luminance(getComputedStyle(document.body).backgroundColor);
                      const vals=['h1','.lr-subtitle','.lr-summary','.lr-meta dt'].map(q=>luminance(getComputedStyle(e.querySelector(q)).color));
                      return {vals,bg,ratios:vals.map(v=>(Math.max(v,bg)+.05)/(Math.min(v,bg)+.05))};
                    }""")
                    vals=colors['vals']
                    assert all(a>b for a,b in zip(colors['ratios'],colors['ratios'][1:])),(theme,locale,colors)
                    assert min(colors['ratios'])>=4.5,(theme,locale,colors)
                    assert visible.locator('.lr-figure').count()==len(record['charts'])
                    assert visible.locator('.lr-observation').count()==len(record['evidenceProvenance']['observations'])
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(width,theme,locale,'horizontal overflow')
                    assert page.evaluate("document.fonts.check('400 16px Inter')"),'Inter not loaded'
                    if locale=='zh-CN': assert page.evaluate("document.fonts.check('400 16px \"MofEAD CJK\"','中文')"),(width,theme,locale,'CJK font not loaded')
                    assert page.locator('.site-header').count()==1
                    assert page.evaluate("new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length"),'duplicate DOM id'
                    for i,c in enumerate(record['charts']):
                        fig=visible.locator('.lr-figure').nth(i)
                        rows=fig.locator('.lr-bar-row')
                        assert rows.count()==len(c['rows'])
                        for j,row in enumerate(c['rows']):
                            v=rows.nth(j).locator('.lr-value')
                            assert float(v.get_attribute('data-original-value'))==row['value']
                            assert v.get_attribute('data-original-unit')==c['unit']
                            assert v.get_attribute('data-qualifier')==row['qualifier']
                            if locale=='zh-CN' and c['unit']=='million':
                                assert any(u in v.inner_text() for u in ('万','亿','人')) and '百万' not in v.inner_text()
                    assert not errors,errors
                    gap=visible.locator('.lr-hero h1').bounding_box()
                    sub=visible.locator('.lr-subtitle').bounding_box()
                    assert sub['y']-(gap['y']+gap['height'])>=16,(width,theme,locale,'title spacing')
                    if width in (1440,390,320):
                        page.screenshot(path=str(out/f'hero-{width}-{theme}-{lang}.png'))
                        first=visible.locator('.lr-figure').first
                        first.scroll_into_view_if_needed();first.screenshot(path=str(out/f'chart-{width}-{theme}-{lang}.png'))
                    # Verify actual shared language control, including mobile menu.
                    if lang=='en':
                        if width<=760:
                            page.locator('#menu-toggle').click()
                            page.locator('#mobile-panel .lang-toggle').click()
                        else:page.locator('.desktop-tools .lang-toggle').click()
                        assert page.locator('html').get_attribute('lang')=='zh-CN'
                    checks.append({'width':width,'theme':theme,'locale':locale,'charts':len(record['charts']),'observations':len(record['evidenceProvenance']['observations']),'status':'pass'})
                ctx.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
(out/'result.json').write_text(json.dumps({'scope':'local rendered geometry and interactions; not aesthetic or editorial approval','checks':checks},indent=2))
print(f'{len(checks)} actual viewport/theme/locale combinations passed')
