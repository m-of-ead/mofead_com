from pathlib import Path
import json, hashlib, subprocess, threading, urllib.request, urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parents[1];SITE=ROOT/'docs'
subprocess.run(['node','knowledge/build.mjs','--check'],cwd=ROOT,check=True)
catalog=json.loads((SITE/'catalog.json').read_text());manifest=json.loads((ROOT/'knowledge/manifest.json').read_text())
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(SITE)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
def local(url):return base+url.split('/mofead_com/',1)[1]
def get(url):
 with urllib.request.urlopen(url) as r:
  assert r.status==200
  return r.read().decode('utf-8'),r.headers.get_content_type()
class Page(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.ids=set();self.links=[];self.text=[];self.scripts=0;self.article=None;self.alts=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:assert a['id'] not in self.ids,a['id'];self.ids.add(a['id'])
  if tag=='a':self.links.append(a.get('href',''))
  if tag=='link' and a.get('rel')=='alternate':self.alts.append(a)
  if tag=='script':self.scripts+=1
  if tag=='article':self.article=a
 def handle_data(self,d):self.text.append(d)
try:
 assert len(catalog['objects'])==2
 for item in catalog['objects']:
  refs=item['representations'];obj,typ=get(local(refs['json']));o=json.loads(obj);assert typ=='application/json'
  md,_=get(local(refs['markdown']));html,typ=get(local(refs['read']));assert typ=='text/html';page=Page();page.feed(html)
  assert page.scripts==0 and page.article['data-object-id']==o['id'] and page.article['data-version']==o['version']
  assert o['id']==item['id'] and o['version']==item['version'] and o['publication']=='public-review'
  t=' '.join(page.text);assert o['summary'] in t and o['question'] in t
  for c in o['claims']:
   assert c['id'] in page.ids and c['text'] in md and c['text'] in t,c['id']
   for lim in c['limitations']:assert lim in md and lim in t
   for sid in c['sourceIds']:assert any(s['id']==sid for s in o['sources'])
  for lim in o['limitations']:assert lim in t and lim in md
  for block in o['context']:assert all(v in t and v in md for v in block['text'])
  for s in o['sources']:assert s['url'] in page.links and s['url'] in md
  assert len(page.alts)==2
  assert {'reader-main','claims','limitations','sources','related-inquiries'} <= page.ids
  assert all(a[1:] in page.ids for a in page.links if a.startswith('#')),page.links
  for c in o['claims']:
   assert page.links.count('#'+c['id']) >= 2+len(c['sourceIds']),c['id']
   for sid in c['sourceIds']:assert '#source-'+sid in page.links
  assert 'aria-label="On this page"' in html and 'class="reader-skip"' in html
  ver,_=get(local(refs['versionedJson']));assert ver==obj
  raw=(ROOT/o['provenance']['authoringPath']).read_bytes()
  assert hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()==o['provenance']['sourceGitBlob']
  legacy=next(m['route'] for m in manifest['objects'] if m['id']==o['id'])
  assert raw==(SITE/legacy/'object.json').read_bytes()
  experience,_=get(local(refs['experience']));assert 'rel="alternate" type="text/markdown"' in experience
  g,_=get(local(refs['narrative']));graph=json.loads(g);assert graph['objectId']==o['id'] and graph['reading']=='always-available'
  assert all(c in [x['id'] for x in o['claims']] for n in graph['nodes'] for c in n['claims'])
  for a in page.links:
   if a.startswith(manifest['baseUrl']):get(local(a))
   elif not a.startswith(('https://','http://','#')):get(urllib.parse.urljoin(local(refs['read']),a))
  print(o['id'],'PASS HTTP formats, claims, limits, citations, links, exact source, versioned JSON',flush=True)
 idx,_=get(base+'knowledge/');llms,_=get(base+'llms.txt');assert 'Public review prototypes' in llms
 for i in catalog['objects']:assert i['representations']['markdown'] in llms and i['label'] in idx
 print('PASS catalog and llms.txt discovery; no JavaScript required',flush=True)
finally:server.shutdown()
