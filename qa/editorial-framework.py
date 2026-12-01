from pathlib import Path
import json,subprocess,re
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
ROOT=Path(__file__).resolve().parents[1];site=ROOT/'docs';d=site/'explore'
subprocess.run(['node','knowledge/build.mjs','--check'],cwd=ROOT,check=True)
subprocess.run(['node','knowledge/build-editorial.mjs','--check'],cwd=ROOT,check=True)
e=json.loads((d/'edition.json').read_text());lib=json.loads((d/'library.json').read_text())
assert e['schemaVersion']=='2.0' and e['publication']=='public-review' and e['records']==lib['records']
assert (d/'editions'/e['revision']/'edition.json').read_bytes()==(d/'edition.json').read_bytes()
assert all((d/'editions'/v/'edition.json').exists() for v in ['001','002'])
class Page(HTMLParser):
 def __init__(self):super().__init__();self.text=[];self.links=[];self.ids=set();self.scripts=0
 def handle_data(self,d):self.text.append(d)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:assert a['id'] not in self.ids,a;self.ids.add(a['id'])
  if t=='script':self.scripts+=1
  if t=='a':self.links.append(a.get('href',''))
def page(path):
 p=Page();p.feed(path.read_text());text=' '.join(p.text)
 for u in p.links:
  if u.startswith('#'):assert u[1:] in p.ids,u
  elif not u.startswith('https://'):
   v=(path.parent/unquote(urlsplit(u).path)).resolve();assert v.is_relative_to(site.resolve()) and v.exists(),u
 return p,text
p,t=page(d/'index.html');assert p.scripts==0 and 'Working together is not automatically better.' not in t
for item in lib['records']:
 root=d/'library'/item['slug'];obj=json.loads((root/'record.json').read_text());md=(root/'index.md').read_text();p,txt=page(root/'index.html')
 assert obj['id']==item['id'] and obj['version']==item['version']
 assert (root/'versions'/obj['version']/'record.json').read_bytes()==(root/'record.json').read_bytes()
 for s in obj['sections']:
  assert all(v in txt and v in md for v in s['paragraphs']),s
  if s['kind']=='evidence':assert s['sourceIds']
 for v in obj['limitations']:assert v in txt and v in md
 for s in obj['sources']:assert s['url'] in p.links and s['url'] in md
 assert obj['question'] in txt and obj['question'] in md and obj['title'] in t
 assert 'mofead_core' not in (root/'record.json').read_text()+md
 if obj['type']=='experiment':assert p.scripts==1 and 'data-vertices' in (root/'index.html').read_text()
 else:assert p.scripts==0
print('PASS immutable edition and record snapshots, public links, evidence/limits/Markdown parity, original knowledge contract, collection discovery',flush=True)
