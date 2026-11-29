from pathlib import Path
import html,json
P=Path(__file__).resolve().parent
d=json.loads((P/'object.json').read_text(encoding='utf-8'))
assert d['id']=='inquiry-002' and d['title']=='What if the web no longer needed a page?'
e=lambda v:html.escape(str(v),quote=True)
s={a['id']:a for a in d['sources']}
def link(c):
    a=s.get(c.get('source'))
    return f'<a href="{e(a["url"])}">{e(a["title"])} ↗</a>' if a else ''
def card(c,i):
    return f'<article class="evidence"><p class="n">{i:02d}</p><span class="kind">{e(c["kind"])}</span><p>{e(c["text"])}</p>{link(c)}</article>'
def claim(c):
    return f'<div class="claim"><span>{e(c["kind"])}</span><p>{e(c["text"])}</p>{link(c)}</div>'
v={k.upper():e(d[k]) for k in ('title','summary','question','contribution','rights')}
v.update(TRACE=''.join(card(c,i) for i,c in enumerate(d['claims'],1) if c['kind']=='Evidence'),OPEN=''.join(f'<article><small>{e(c["kind"])}</small><p>{e(c["text"])}</p></article>' for c in d['claims'] if c['kind']!='Evidence'),CLAIMS=''.join(claim(c) for c in d['claims']),SOURCES=''.join(f'<li><a href="{e(a["url"])}">{e(a["title"])}</a><br>Retrieved {e(a["retrieved"])}</li>' for a in d['sources']),META=e(d['id']+' · '+d['version']+' · '+d['status']+' · '+d['date']),JSON=json.dumps(d,ensure_ascii=False).replace('<','\\u003c'))
t=(P/'template.html').read_text(encoding='utf-8')
for k,value in v.items():t=t.replace('@@'+k+'@@',value)
assert '@@' not in t
(P/'index.html').write_text(t,encoding='utf-8')
