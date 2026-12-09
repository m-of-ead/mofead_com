from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes
ROOT=Path(__file__).resolve().parents[1]/'docs'
ID='57854d9d-2b17-4b46-b437-3cbbe1763953'
MOCK="""window.analyticsCalls=[];window.umami={track:(name,data)=>{window.analyticsCalls.push({name,data});return Promise.resolve({ok:true})}};"""
def check(edition,standalone=False,optout=False,preview=False):
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  c=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',service_workers='block',locale='en-US')
  if standalone:c.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
  if optout:c.add_init_script("Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})")
  requests=[]
  def serve(route):
   u=urlparse(route.request.url)
   if u.hostname=='cloud.umami.is':
    requests.append(route.request.url)
    route.fulfill(status=200,content_type='text/javascript',body=MOCK)
   elif u.hostname in ('mofead.com','m-of-ead.github.io'):
    path=u.path.removeprefix('/mofead_com/').lstrip('/')
    if not path or path.endswith('/'):path+='index.html'
    f=ROOT/path
    if f.is_file():route.fulfill(status=200,content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream',body=f.read_bytes())
    else:route.fulfill(status=404,body='')
   else:route.abort()
  c.route('**/*',serve)
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  base='https://m-of-ead.github.io/mofead_com/' if preview else 'https://mofead.com/'
  p.clock.install()
  p.goto(base+('networking/' if edition=='networking' else '')+'?utm_source=linkedin&private=discard#about')
  p.wait_for_function('window.__mofead!==undefined')
  if optout or preview:
   p.wait_for_function("document.readyState==='complete'")
   assert not requests and not p.locator('script[data-website-id]').count()
   c.close();b.close();return
  p.wait_for_function("Array.isArray(window.analyticsCalls)&&window.analyticsCalls.length>0")
  assert p.locator('script[data-website-id]').count()==1
  assert p.locator('script[data-website-id]').get_attribute('data-website-id')==ID
  expected='networking_view' if edition=='networking' else 'about_view'
  assert p.evaluate("(e)=>analyticsCalls.filter(x=>x.name===e).length===1",expected)
  if standalone:assert p.evaluate("analyticsCalls.some(x=>x.name==='pwa_launch'&&x.data.mode==='pwa')")
  sanitized=p.evaluate("""()=>mofeadAnalyticsBeforeSend('event',{url:'/networking/?utm_source=linkedin&secret=private#about',referrer:'https://example.com/path?secret=x',id:'private'})""")
  assert sanitized=={'url':'/networking/?utm_source=linkedin#about','referrer':'https://example.com/'},sanitized
  assert p.evaluate("mofeadAnalyticsBeforeSend('identify',{id:'x'})") is False
  p.locator('.social[data-channel=linkedin]').click()
  p.locator('#qr-overlay').wait_for(state='visible')
  p.wait_for_function("analyticsCalls.some(x=>x.name==='social_qr_view'&&x.data.channel==='linkedin')")
  p.evaluate("document.getElementById('open-profile').addEventListener('click',e=>e.preventDefault(),{once:true})")
  p.locator('#open-profile').click()
  p.wait_for_function("analyticsCalls.some(x=>x.name==='social_link_open'&&x.data.channel==='linkedin')")
  p.locator('#qr-close').click()
  p.locator('#qr-overlay').wait_for(state='hidden')
  assert p.evaluate("(e)=>analyticsCalls.filter(x=>x.name===e).length===1",expected)
  p.evaluate("document.querySelector('.project-link').addEventListener('click',e=>e.preventDefault(),{once:true})")
  p.locator('.project-link').first.click()
  p.wait_for_function("analyticsCalls.some(x=>x.name==='project_link_click'&&x.data.project==='simplygood')")
  if edition=='networking':
   p.locator('.namecard-action').first.click()
   p.wait_for_function("analyticsCalls.some(x=>x.name==='namecard_view'&&x.data.orientation==='horizontal')")
   p.wait_for_function("!document.getElementById('namecard-save').disabled")
   assert p.evaluate("!analyticsCalls.some(x=>x.name==='namecard_download')")
   with p.expect_download() as dl:p.locator('#namecard-save').click()
   assert Path(dl.value.path()).read_bytes()==(ROOT/'assets/namecards/horizontal.png').read_bytes()
   p.wait_for_function("analyticsCalls.some(x=>x.name==='namecard_download'&&x.data.orientation==='horizontal')")
   p.locator('#namecard-close').click()
  p.clock.run_for(2500)
  p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
  assert p.evaluate("analyticsCalls.some(x=>x.name==='engagement_time'&&x.data.seconds>=2)")
  before=p.evaluate("analyticsCalls.filter(x=>x.name==='engagement_time').length")
  p.clock.run_for(3000)
  p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
  assert p.evaluate("analyticsCalls.filter(x=>x.name==='engagement_time').length")==before
  assert not errors,errors
  assert len(requests)==1
  print('PASS mocked official tracker',edition,'pwa' if standalone else 'browser',flush=True)
  c.close();b.close()
check('website')
check('networking',standalone=True)
check('networking',optout=True)
check('networking',preview=True)
print('PASS production-only analytics, event properties, privacy and engagement contracts',flush=True)
