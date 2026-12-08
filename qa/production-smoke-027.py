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
    import re
    start=next((i for i,(x,y) in enumerate(zip(body,local)) if x!=y),min(len(body),len(local)))
    end=next((i for i,(x,y) in enumerate(zip(body[::-1],local[::-1])) if x!=y),min(len(body),len(local)))
    redact=lambda b:re.sub(rb'data:image/[^;]+;base64,[A-Za-z0-9+/=]+',b'[IMAGE]',b)
    print('HTML mismatch lengths, first/last match:',len(local),len(body),start,end,flush=True)
    print('Observed change:',redact(body[max(0,start-35):min(len(body),start+650)]).decode('utf-8','replace'),flush=True)
    print('Expected change:',redact(local[max(0,start-35):min(len(local),start+250)]).decode('utf-8','replace'),flush=True)
    # A full byte comparison remains required; only report other checks before failing.
    globals()['home_diff']=True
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
assert not globals().get('home_diff',False),'home bytes differ (see diagnostics)'
print('PASS hosted production smoke checks',flush=True)
