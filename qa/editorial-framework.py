from pathlib import Path
import runpy
if Path('knowledge/website.json').is_file():
 runpy.run_path('qa/website-contract.py')
 raise SystemExit(0)
from pathlib import Path
import json,subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
ROOT=Path(__file__).resolve().parents[1];site=ROOT/'docs';d=site/'explore'
subprocess.run(['node','knowledge/build.mjs','--check'],cwd=ROOT,check=True)
subprocess.run(['node','knowledge/build-editorial.mjs','--check'],cwd=ROOT,check=True)
subprocess.run(['node','qa/editorial-models.mjs'],cwd=ROOT,check=True)
e=json.loads((d/'edition.json').read_text());lib=json.loads((d/'library.json').read_text())
assert e['schemaVersion']=='2.0' and e['publication']=='public-review' and all(x in lib['records'] for x in e['records']) and len(lib['records'])>len(e['records'])
assert (d/'editions'/e['revision']/'edition.json').read_bytes()==(d/'edition.json').read_bytes()
assert all((d/'editions'/v/'edition.json').exists() for v in ['001','002','003'])
class Page(HTMLParser):
 def __init__(self):super().__init__();self.text=[];self.links=[];self.ids=set();self.scripts=0;self.interface_scripts=[]
 def handle_data(self,d):self.text.append(d)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:assert a['id'] not in self.ids,a;self.ids.add(a['id'])
  if t=='script' and not urlsplit(a.get('src','')).path.endswith('/site-shell.js'):
   if 'data-particles' in a or a.get('data-section')=='explore':self.interface_scripts.append(a)
   else:self.scripts+=1
  if t=='a':self.links.append(a.get('href',''))
def page(path):
 p=Page();p.feed(path.read_text());text=' '.join(p.text)
 # The shared particle renderer is permitted only on the collection landing page.
 expected=[{'defer':None,'data-particles':None,'src':'../assets/living-flow.js?v=046a1'},{'defer':None,'data-section':'explore','src':'../assets/interface.js?v=047d1'}] if path==d/'index.html' else []
 assert p.interface_scripts==expected,(path,p.interface_scripts)
 if expected:assert (site/'assets/interface.js').is_file()
 for u in p.links:
  if u.startswith('#'):assert u[1:] in p.ids,u
  elif not u.startswith('https://'):
   v=(path.parent/unquote(urlsplit(u).path)).resolve();assert v.is_relative_to(site.resolve()) and v.exists(),u
   if urlsplit(u).fragment:
    target=v/'index.html' if v.is_dir() else v
    if target.suffix=='.html':
     a=Page();a.feed(target.read_text());assert urlsplit(u).fragment in a.ids,u
 return p,text
p,t=page(d/'index.html');assert p.scripts==0 and 'Working together is not automatically better.' not in t
p,l=page(d/'library/index.html');assert p.scripts==0
for item in lib['records']:
 root=d/'library'/item['slug'];obj=json.loads((root/'record.json').read_text());md=(root/'index.md').read_text();p,txt=page(root/'index.html')
 assert obj['id']==item['id'] and obj['version']==item['version']
 assert (root/'versions'/obj['version']/'record.json').read_bytes()==(root/'record.json').read_bytes()
 for s in obj['sections']:
  assert all(v in txt and v in md for v in s['paragraphs']),s
  if s['kind']=='evidence':assert s['sourceIds']
 for v in obj['limitations']:assert v in txt and v in md
 for s in obj['sources']:assert s['url'] in p.links and s['url'] in md
 assert obj['question'] in txt and obj['question'] in md and obj['title'] in l
 assert obj['title'] in (d/'llms.txt').read_text()
 assert 'mofead_core' not in (root/'record.json').read_text()+md
 if obj['type']=='experiment':
  assert p.scripts==1 and (d/obj['experiment']['sourceCode']).exists() and (d/obj['experiment']['runtime']).exists()
 else:assert p.scripts==0
print('PASS independent edition selection and complete library; immutable record snapshots; evidence and format parity; original knowledge contract',flush=True)
