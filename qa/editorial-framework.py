from pathlib import Path
import json,subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
ROOT=Path(__file__).resolve().parents[1]; site=ROOT/'docs'; d=site/'explore'
subprocess.run(['node','knowledge/build.mjs','--check'],cwd=ROOT,check=True)
subprocess.run(['node','knowledge/build-editorial.mjs','--check'],cwd=ROOT,check=True)
obj=json.loads((d/'edition.json').read_text());html=(d/'index.html').read_text();md=(d/'index.md').read_text()
assert obj['publication']=='public-review' and obj['schemaVersion']=='1.1'
assert (d/'editions'/obj['revision']/'edition.json').read_bytes()==(d/'edition.json').read_bytes()
class Page(HTMLParser):
 def __init__(self):super().__init__();self.text=[];self.links=[];self.ids=set();self.scripts=0
 def handle_data(self,d):self.text.append(d)
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:assert a['id'] not in self.ids;self.ids.add(a['id'])
  if t=='script':self.scripts+=1
  if t=='a':self.links.append(a.get('href',''))
p=Page();p.feed(html);assert p.scripts==0
txt=' '.join(p.text)
for o in [obj['featured'],*obj['related']]:
 assert o['question'] in txt and o['question'] in md and o['summary'] in txt and o['summary'] in md
 for k in ['json','read','experience','versionedJson']:
  assert (site/o['representations'][k].split('/mofead_com/')[1]).exists()
 ev=json.loads((site/o['representations']['json'].split('/mofead_com/')[1]).read_text());assert ev['version']==o['version']
for v in [obj['evidence']['text'],*obj['evidence']['limitations'],*obj['experiment']['limitations'],obj['nextQuestion']['text']]:
 assert v in txt and v in md,v
assert obj['direction']['kind']=='vision' and obj['operatingModel']['kind']=='intended-model' and obj['feature']['kind']=='editorial-question'
for v in [obj['direction']['title'],obj['direction']['text'],obj['operatingModel']['title'],obj['operatingModel']['text'],obj['feature']['question'],obj['feature']['summary'],obj['evidence']['title'],obj['evidence']['published']]:assert v in txt and v in md,v
assert obj['evidence']['kind']=='reported-research'
assert 'Working together is not automatically better.' not in html and 'Working together is not automatically better.' not in md
archive=json.loads((d/'editions'/'001'/'edition.json').read_text());assert archive['revision']=='001' and archive['evidence']['claim']=='evidence-synergy'
for src in obj['evidence']['sources']:assert src['url'] in p.links and src['url'] in md
for u in p.links:
 if u.startswith('#'):assert u[1:] in p.ids
 elif not u.startswith('https://'):assert (d/unquote(urlsplit(u).path)).resolve().is_relative_to(site.resolve()) and (d/unquote(urlsplit(u).path)).exists(),u
assert 'noindex,nofollow' in html and 'mofead_core' not in html+md+(d/'edition.json').read_text()
print('PASS public-only edition, source/limit parity, immutable snapshot, local links, no-JS and original knowledge contract',flush=True)
