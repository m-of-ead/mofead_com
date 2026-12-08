from pathlib import Path
import hashlib,json,time,urllib.request,urllib.error,ssl
ROOT=Path(__file__).resolve().parents[1]/'docs'
def fetch(url):
 try:
  req=urllib.request.Request(url,headers={'User-Agent':'MofEAD-Release-Check/027','Cache-Control':'no-cache'})
  with urllib.request.urlopen(req,timeout=12,context=ssl.create_default_context()) as r:
   return r.status,r.headers,r.read()
 except urllib.error.HTTPError as e:
  return e.code,e.headers,b''
def check(base):
 for path in ['','manifest.webmanifest','sw.js','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png']:
  status,h,body=fetch(base+path);assert status==200,(path,status)
  local=(ROOT/(path or 'index.html')).read_bytes()
  if not path:
   assert b'content="027"' in body and b'mofead-release' in body
   if body!=local:
    # Cloudflare's zone inserts Web Analytics at the end of the body.
    # Accept ONLY a single trailing Cloudflare Insights script plus newline.
    import re
    assert base=='https://mofead.com/','preview home bytes differ'
    pattern=rb'<script type="module" src="https://static\.cloudflareinsights\.com/beacon\.min\.js/[^"<>]+" integrity="sha512-[A-Za-z0-9+/=]+" data-cf-beacon=\'[^\'<>]+\' crossorigin="anonymous"></script>\n(?=</body></html>$)'
    normalized,n=re.subn(pattern,b'',body)
    assert n==1 and normalized==local,'unexpected HTML transformation'
    print('PASS exact application HTML after excluding one verified Cloudflare Web Analytics injection',flush=True)
  else:
   assert hashlib.sha256(body).digest()==hashlib.sha256(local).digest(),path
 for path in ['thoughtfield.html','explore/','knowledge/','narrative-002/','beyond-the-prompt/']:
  status,h,_=fetch(base+path);assert status==200,(path,status)
 print('PASS HTTPS, release marker/PWA assets, archive routes:',base,flush=True)
for base in ['https://m-of-ead.github.io/mofead_com/','https://mofead.com/']:
 for attempt in range(5):
  try:
   check(base);break
  except Exception as e:
   if attempt==4:raise
   print('Retry hosted verification:',base,type(e).__name__,flush=True);time.sleep(5)
for ch in ['wechat','feishu']:
 base='https://networking.mofead.com/'+ch
 status,_,_=fetch(base);assert status==404,(ch,status)
 status,h,body=fetch(base+'?networking=1');assert status==200 and h.get_content_type().startswith('image/') and len(body)>100,(ch,status)
 assert 'no-store' in h.get('Cache-Control','')
 print('PASS networking gate and image HTTP status:',ch,flush=True)
print('PASS hosted production smoke checks',flush=True)
