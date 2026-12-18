"""Publication boundary checks for a Studio website snapshot."""
import json,subprocess,pathlib,re
from urllib.parse import urljoin,urlsplit
from html.parser import HTMLParser
root=pathlib.Path('docs')
for script in ('knowledge/build-living.mjs','tools/build-networking.mjs'):
 subprocess.run(['node',script,'--check'],check=True)
raw=pathlib.Path('knowledge/website.json').read_text()
assert not re.search('subjectSha256|publicationAllowed|recordedAt|mofead_core|studio.mofead|WEBSITE-DRAFT|previousEvent',raw)
articles=json.loads(raw)['articles']
records=json.loads((root/'catalog.json').read_text())['records']
assert [a['id'] for a in articles]==[a['id'] for a in records]
assert len(set(a['cover'] for a in articles))==len(articles)
home=(root/'index.html').read_text()
for key in ['explore','ai','design']:
 primary=[a for a in articles if a['primarySection']==key]
 if not primary:continue
 lead=sorted(primary,key=lambda a:(a['order'],a['id']))
 lead=sorted(lead,key=lambda a:a['date'],reverse=True)[0]
 for card in home.split('data-pick="'+key+'"')[1:]:
  card=card.split('</article>')[0]
  assert '/'+lead['id']+'/cover.svg' in card and 'href="./'+key+'/"' in card
  assert 'href="./explore/library/'+lead['id']+'/' in card
for a in articles:
 for lang in ['en','zh']:
  t=a[lang]
  assert t['title'] and t['summary'] and t['sections'] and t['evidence']
  assert all(x['url'].startswith('https://') for x in t['evidence'] if x.get('url'))
  assert all(s['paragraphs'] for s in t['sections'])
 assert a['primarySection']!=a.get('secondarySection')
 assert (root/'explore/library'/a['id']/'cover.svg').read_text()==a['cover']
class Links(HTMLParser):
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if k not in ('href','src') or not v or v.startswith(('#','data:','mailto:','tel:')):continue
   url=urlsplit(urljoin('/'+str(page.relative_to(root)),v))
   if url.netloc:continue
   dest=root/url.path.lstrip('/')
   if dest.is_dir():dest=dest/'index.html'
   assert dest.exists(),(page,v,dest)
for page in root.rglob('*.html'):
 Links().feed(page.read_text())
print('Website public contract passed',len(articles))
