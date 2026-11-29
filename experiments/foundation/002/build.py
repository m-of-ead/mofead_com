"""Build the review interface from the unmodified inquiry, without model calls."""
from pathlib import Path
import json, html
P=Path(__file__).resolve().parent
d=json.loads((P/'object.json').read_text(encoding='utf-8'))
assert d['id']=='inquiry-002'
e=lambda x:html.escape(str(x),quote=True)
src={s['id']:s for s in d['sources']}
assert d['title']=='What if the web no longer needed a page?'
headline='<span>What if the web</span> <span>no longer needed</span> <span class="turn">a page?</span>'
def claim(c,i):
    link=''
    if c.get('source'):
        s=src[c['source']]
        link=f'<a href="{e(s["url"])}">{e(s["title"])} ↗</a>'
    return f'<div class="claim"><span class="number">{i:02d} / {e(c["kind"])}</span><p>{e(c["text"])}</p>{link}</div>'
values={'HEADLINE':headline,'SUMMARY':e(d['summary']),'QUESTION':e(d['question']),'EVIDENCE':''.join(claim(c,i) for i,c in enumerate(d['claims'],1) if c['kind']=='Evidence'),'OPEN':''.join(claim(c,i) for i,c in enumerate(d['claims'],1) if c['kind']!='Evidence'),'SOURCES':''.join(f'<li><a href="{e(s["url"])}">{e(s["title"])}</a><br>Retrieved {e(s["retrieved"])}</li>' for s in d['sources']),'META':e(d['id']+' · '+d['version']+' · '+d['status']+' · '+d['date']),'CONTRIBUTION':e(d['contribution']),'RIGHTS':e(d['rights']),'JSON':json.dumps(d,ensure_ascii=False).replace('<','\\u003c')}
t=(P/'template.html').read_text(encoding='utf-8')
for k,v in values.items(): t=t.replace('@@'+k+'@@',v)
assert '@@' not in t
(P/'index.html').write_text(t,encoding='utf-8')
