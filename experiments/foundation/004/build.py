from pathlib import Path
import html,json,base64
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
    return f'<div class="claim"><span>{e(c["kind"])}</span><p>{e(c["text"])}</p>{link(c)}</div>'
def proof(c,i):
    return f'<section class="proof-band"><div class="proof-num" aria-hidden="true">{i:02d}</div><div class="proof-content"><h2>Evidence / {i:02d}</h2><p>{e(c["text"])}</p>{link(c)}</div></section>'
oq=next(c['text'] for c in d['claims'] if c['kind']=='Open question')
assert oq=='Will adaptive representations improve comprehension and discovery enough to justify their complexity? This requires user and retrieval testing.'
hyp=next(c['text'] for c in d['claims'] if c['kind']=='Hypothesis')
v={k.upper():e(d[k]) for k in ('title','summary','question','contribution','rights')}
v.update(SUMMARY_TAIL=e(d['summary'][len(sentence)+1:]),PROOF=''.join(proof(c,i) for i,c in enumerate(d['claims'],1) if c['kind']=='Evidence'),OPEN_QUESTION='Will adaptive representations improve comprehension and discovery <em>enough to justify their complexity?</em>',TEST_REQUIREMENT='This requires user and retrieval testing.',HYPOTHESIS=e(hyp),CLAIMS=''.join(claim(c) for c in d['claims']),SOURCES=''.join(f'<li><a href="{e(a["url"])}">{e(a["title"])}</a><br>Retrieved {e(a["retrieved"])}</li>' for a in d['sources']),META=e(d['id']+' · '+d['version']+' · '+d['status']+' · '+d['date']),JSON=json.dumps(d,ensure_ascii=False).replace('<','\\u003c'))
t=(P/'template.html').read_text(encoding='utf-8')
for k,val in v.items():t=t.replace('@@'+k+'@@',val)
assert '@@' not in t
(P/'index.html').write_text(t,encoding='utf-8')
# Standalone review HTML embeds the licensed web resources as part of the app.
# No standalone font files are distributed in the review artifact.
out=P/'qa-evidence';out.mkdir(exist_ok=True)
for name in ('bricolage-variable.woff2','instrument-serif-italic.woff2'):
    font=P.parent.parent/'typography'/'003'/'fonts'/name
    data='data:font/woff2;base64,'+base64.b64encode(font.read_bytes()).decode()
    t=t.replace('../../typography/003/fonts/'+name,data)
for name,mime in [('object.md','text/markdown'),('object.json','application/json')]:
    data='data:'+mime+';base64,'+base64.b64encode((P/name).read_bytes()).decode()
    t=t.replace('href="'+name+'"','href="'+data+'"')
# Preserve licensing information in the standalone app itself.
license_dir=P.parent.parent/'typography'/'003'/'fonts'
notices='\n\n'.join((license_dir/name).read_text() for name in ('Bricolage-OFL.txt','Instrument-Serif-OFL.txt'))
t=t.replace('</body>','<details style="padding:16px;font-size:12px"><summary>Embedded typeface licenses</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+e(notices)+'</pre></details></body>')
(out/'living-sentence.html').write_text(t,encoding='utf-8')
