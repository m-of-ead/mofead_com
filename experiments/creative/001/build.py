import base64, re, html, json, hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
font_dir=p.parent.parent/'typography'/'003'/'fonts'
font_names=['bricolage-variable.woff2','instrument-serif-italic.woff2']
raw=[(font_dir/n).read_bytes() for n in font_names]
def blob(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
assert [blob(x) for x in raw]==['5cfb00e01fa459dd188c694de27028830acc9ce7','e1f3123a86f0196825de76d34f32fc02b6bb6b12']
fonts=[base64.b64encode(x).decode() for x in raw]
ob=(p/'object.json').read_bytes(); md=(p/'object.md').read_bytes()
assert blob(ob)=='c618478f9c32db16b965535cb9ab2915db2eade8' and blob(md)=='e86534c7b09a8c4fc61b9b31056d3aabeb238f9f'
d=json.loads(ob); esc=lambda s:html.escape(str(s),quote=True);src={s['id']:s for s in d['sources']}
def claim(c):
 a=src.get(c.get('source'));link=f'<a href="{esc(a["url"])}">{esc(a["title"])} ↗</a>' if a else ''
 return f'<div class="claim"><span class="kind">{esc(c["kind"])}</span><p>{esc(c["text"])}</p>{link}</div>'
v={k.upper():esc(d[k]) for k in ('title','summary','question','contribution','rights')}
notices='\n\n'.join((font_dir/n).read_text() for n in ('Bricolage-OFL.txt','Instrument-Serif-OFL.txt'))
license='<details style="padding:16px;font-size:12px"><summary>Embedded typeface licenses</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(notices)+'</pre></details>'
v.update(BRICOLAGE='data:font/woff2;base64,'+fonts[0],SERIF='data:font/woff2;base64,'+fonts[1],MD_URL='data:text/markdown;base64,'+base64.b64encode(md).decode(),JSON_URL='data:application/json;base64,'+base64.b64encode(ob).decode(),CLAIMS=''.join(claim(c) for c in d['claims']),SOURCES=''.join(f'<li><a href="{esc(s["url"])}">{esc(s["title"])}</a></li>' for s in d['sources']),META=esc(d['id']+' · '+d['version']+' · '+d['status']+' · '+d['date']),OBJECT=json.dumps(d,ensure_ascii=False).replace('<','\\u003c'),LICENSE=license)
s=(p/'template.html').read_text();
for k,x in v.items():s=s.replace('@@'+k+'@@',x)
assert '@@' not in s
(p/'index.html').write_text(s,encoding='utf-8')
out=p/'qa-evidence';out.mkdir(exist_ok=True);(out/'creative-coding-lab.html').write_text(s,encoding='utf-8')
print('built',len(s),'bytes')
