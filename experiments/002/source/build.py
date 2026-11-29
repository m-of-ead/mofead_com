from pathlib import Path
import json, html, math, xml.etree.ElementTree as ET
P=Path(__file__).parent
out=P.parent/'site';out.mkdir(exist_ok=True)
d=json.loads((P/'object.json').read_text())
esc=lambda s:html.escape(s,quote=True)
sources={s['id']:s for s in d['sources']}
assert len(sources)==len(d['sources']) and all(not c['source'] or c['source'] in sources for c in d['claims'])
assert d['status']=='experimental-draft'
art=[]
for r in (62,99,143,188,233):art.append(f'<circle cx="260" cy="260" r="{r}" class="ring" stroke-dasharray="2 6"/>')
for j in range(48):
    pts=[]
    for i in range(125):
        t=i/124*math.pi*2; a=j/48*math.pi*2
        r=132+42*math.cos(3*t+a)+19*math.sin(5*t-2*a)
        x=260+r*math.cos(t)+39*math.cos(a); y=260+.76*r*math.sin(t)+39*math.sin(a)
        pts.append(f'{x:.1f},{y:.1f}')
    art.append('<polyline class="flow" points="'+' '.join(pts)+'"/>')
for angle,label in [(-math.pi/2,'HUMAN'),(.17,'MEDIA'),(2.44,'AGENT')]:
    x=260+233*math.cos(angle);y=260+233*math.sin(angle)
    art.append(f'<line x1="260" y1="260" x2="{x:.1f}" y2="{y:.1f}" class="spoke"/><circle cx="{x:.1f}" cy="{y:.1f}" r="3" class="dot"/><text x="{x:.1f}" y="{y-11:.1f}" font-size="10" text-anchor="middle" fill="#c8cfbc" font-family="monospace">{label}</text>')
claims=''.join(f'<div class="claim"><span class="kind">{esc(c["kind"])}</span><div><p>{esc(c["text"])}</p>'+ (f'<a href="{esc(sources[c["source"]]["url"])}">{esc(sources[c["source"]]["title"])}</a>' if c['source'] else '')+'</div></div>' for c in d['claims'])
sr=''.join(f'<li><a href="{esc(s["url"])}">{esc(s["title"])}</a> — retrieved {esc(s["retrieved"])}</li>' for s in d['sources'])
pretty=json.dumps(d,ensure_ascii=False,indent=2)
vals={k.upper():esc(d[k]) for k in ('title','summary','question','version','id','contribution','rights','date')};vals.update(SUMMARY_ATTR=esc(d['summary']),CANONICAL=esc(d['proposedCanonical']),ART=''.join(art),CLAIMS=claims,SOURCES=sr,JSON_DISPLAY=esc(pretty),JSON_SCRIPT=pretty.replace('<','\\u003c'))
t=(P/'template.html').read_text()
for k,v in vals.items():t=t.replace('@@'+k+'@@',v)
assert '@@' not in t
(out/'index.html').write_text(t)
(out/'object.json').write_text(pretty+'\n')
md=f'# {d["title"]}\n\n{d["summary"]}\n\n## Question\n\n{d["question"]}\n\n## Claims and uncertainties\n\n'+''.join(f'- **{c["kind"]}:** {c["text"]}'+(f' ([source]({sources[c["source"]]["url"]}))' if c['source'] else '')+'\n' for c in d['claims'])+'\n## Sources\n\n'+''.join(f'- [{s["title"]}]({s["url"]}) — retrieved {s["retrieved"]}\n' for s in d['sources'])+f'\nID: {d["id"]} · Version: {d["version"]} · Status: {d["status"]}\n\n{d["contribution"]}\n\n{d["rights"]}\n\nProposed canonical URL (not live): {d["proposedCanonical"]}\n'
(out/'object.md').write_text(md)
(out/'voice.txt').write_text(f'{d["title"]}\n\n{d["summary"]}\n\n{d["question"]}\n\n'+ '\n\n'.join(c['kind']+'. '+c['text'] for c in d['claims'])+'\n\n'+d['contribution']+'\n\nSources:\n'+'\n'.join(s['title']+' — '+s['url'] for s in d['sources'])+'\n')
(out/'social.txt').write_text(f'{d["title"]}\n\n{d["summary"]}\n\nOpen inquiry, not a conclusion. Source ID {d["id"]}, v{d["version"]}. Draft for review; do not publish before source URL is live and content approved.\n')
ns='http://www.w3.org/2005/Atom';ET.register_namespace('',ns)
feed=ET.Element('{'+ns+'}feed')
def el(parent,key,text,**attrib):e=ET.SubElement(parent,'{'+ns+'}'+key,attrib);e.text=text;return e
el(feed,'id','urn:mofead:exploration-preview');el(feed,'title','M of EAD · Review prototype');el(feed,'updated',d['date']+'T00:00:00Z');a=el(feed,'author',None);el(a,'name',d['publisher']);entry=el(feed,'entry',None);el(entry,'id','urn:mofead:'+d['id']);el(entry,'title',d['title']);el(entry,'updated',d['date']+'T00:00:00Z');el(entry,'summary',d['summary']);el(entry,'link',None,href='index.html',rel='alternate');ET.ElementTree(feed).write(out/'feed.xml',encoding='utf-8',xml_declaration=True)
print('Built',', '.join(p.name for p in sorted(out.iterdir())))
