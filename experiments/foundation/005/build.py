from pathlib import Path
import html,json
P=Path(__file__).resolve().parent
d=json.loads((P/'object.json').read_text(encoding='utf-8'))
sentence='A page can be one expression of an idea, rather than the idea itself.'
assert d['id']=='inquiry-002' and d['summary'].startswith(sentence+' ')
e=lambda v:html.escape(str(v),quote=True)
s={a['id']:a for a in d['sources']}
def link(c):
    a=s.get(c.get('source'))
    return f'<a href="{e(a["url"])}">{e(a["title"])} ↗</a>' if a else ''
def claim(c):
    return f'<div class="claim"><span class="kind">{e(c["kind"])}</span><p>{e(c["text"])}</p>{link(c)}</div>'
v={k.upper():e(d[k]) for k in ('title','summary','question','contribution','rights')}
v.update(SUMMARY_TAIL=e(d['summary'][len(sentence)+1:]),PROOF=''.join(claim(c) for c in d['claims'] if c['kind']=='Evidence'),OPEN_QUESTION=e(next(c['text'] for c in d['claims'] if c['kind']=='Open question')),HYPOTHESIS=''.join(claim(c) for c in d['claims'] if c['kind']=='Hypothesis'),CLAIMS=''.join(claim(c) for c in d['claims']),SOURCES=''.join(f'<li><a href="{e(a["url"])}">{e(a["title"])}</a><br>Retrieved {e(a["retrieved"])}</li>' for a in d['sources']),META=e(d['id']+' · '+d['version']+' · '+d['status']+' · '+d['date']),JSON=json.dumps(d,ensure_ascii=False).replace('<','\\u003c'))
t=(P/'template.html').read_text(encoding='utf-8')
for k,val in v.items():t=t.replace('@@'+k+'@@',val)
assert '@@' not in t
(P/'index.html').write_text(t,encoding='utf-8')
