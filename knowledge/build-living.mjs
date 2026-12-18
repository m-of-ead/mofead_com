// Only the approved Studio export supplies website content. No private runtime requests.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {shellFor,navForms} from './living/site-shell.mjs';
import {highlights} from './living/highlights.mjs';
import {patchHome} from './living/compile.mjs';
const input=fs.readFileSync('knowledge/website.json','utf8'), {articles,schema}=JSON.parse(input);
const digest=createHash('sha256').update(input).digest('hex');
const verify=process.argv.includes('--check');
const pages=new Map(),put=(p,s)=>pages.set('docs/'+p,p.endsWith('.html')?s.replace(/[ \t]+$/gm,''):s);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names={explore:['Exploration','探索'],ai:['AI','人工智能'],design:['Design','设计']};
const base='https://mofead.com',route=r=>'/explore/library/'+r.id+'/';
if(schema!==1||!articles.length||new Set(articles.map(r=>r.id)).size!==articles.length||new Set(articles.map(r=>r.cover)).size!==articles.length)throw Error('Invalid release');
const svg=s=>{
 if(!s?.startsWith('<svg ')||!s.endsWith('</svg>')||/<(?!\/?(?:svg|title|g|path|rect|text|circle|line|polyline|polygon|ellipse|tspan)\b)|\bon\w+\s*=|href\s*=|url\s*\(/i.test(s))throw Error('Unsafe or missing illustration');
 return s;
};
const docs=articles.map(r=>{
 if(!/^[a-z0-9-]+$/.test(r.id)||!Object.hasOwn(names,r.primarySection)||r.secondarySection&&(!Object.hasOwn(names,r.secondarySection)||r.secondarySection===r.primarySection)||!r.zh.title||!r.en.title)throw Error('Invalid website article');
 put(route(r).slice(1)+'cover.svg',svg(r.cover));
 return {id:r.id,path:route(r),title:r.en.title,summary:r.en.summary,zh:{title:r.zh.title,summary:r.zh.summary},primarySection:r.primarySection,secondarySection:r.secondarySection,date:r.date,version:r.version};
});
const leads={};
for(const r of docs)leads[r.primarySection]??={...r,titleZh:r.zh.title,summaryZh:r.zh.summary,recordDate:r.date,primaryType:'article'};
let html=fs.readFileSync('docs/index.html','utf8');
put('index.html',patchHome(html,highlights(leads,navForms,esc)));
const index=JSON.stringify({publication:'website',schemaVersion:1,records:docs},null,2)+'\n';
for(const f of ['catalog.json','content-index.json','assets/preview-search.json','explore/library.json'])put(f,index);
const locales=(fn)=>['en','zh'].map((l,i)=>`<div data-locale-content="${l}" lang="${i?'zh-CN':'en'}">${fn(l,i)}</div>`).join('');
function page(folder,k,titles,body){
 const root='../'.repeat(folder.split('/').length),assets=root+'assets/';
 const title=i=>esc(titles[i])+' — M of EAD';
 put(folder+'/index.html',`<!doctype html><html lang="en" data-site-shell="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="canonical" href="${base}/${folder}/"><title data-title-en="${title(0)}" data-title-zh="${title(1)}">${title(0)}</title><link rel="icon" href="${root}icons/icon.svg">
 <link rel="stylesheet" href="${assets}site-shell.css?v=047d1"><link rel="stylesheet" href="${assets}website.css?v=051"><script defer src="${assets}site-shell.js?v=050"></script>
 ${names[folder]?`<link rel="stylesheet" href="${assets}interface.css?v=051"><script defer data-particles src="${assets}living-flow.js?v=046a1"></script><script defer data-section="${k}" src="${assets}interface.js?v=047d1"></script>`:''}
 <script defer src="${assets}analytics.js"></script></head><body>${shellFor(root,false,k)}<main id="main">${body}</main></body></html>`);
}
const entry=(r,l,i,related=false,root='../')=>`<a class="${related?'related':'entry'}" href="${root+r.path.slice(1)}${i?'?lang=zh':''}">
 ${related?'':`<img loading="lazy" src="${root+r.path.slice(1)}cover.svg" alt="" width="600" height="400">`}
 <div><span class="meta">${names[r.primarySection][i]}　·　${esc(r.date)}</span><h3>${esc(i?r.zh.title:r.title)}</h3>${related?'':'<p>'+esc(i?r.zh.summary:r.summary)+'</p>'}</div><span aria-hidden="true">↗</span></a>`;
for(const [k,titles] of Object.entries(names)){
 const primary=docs.filter(r=>r.primarySection===k),related=docs.filter(r=>r.secondarySection===k);
 page(k,k,titles,locales((l,i)=>`<div class="mast"><h1>${titles[i]}</h1></div><section class="section-articles">${primary.map(r=>entry(r,l,i)).join('')}</section>
 ${related.length?`<section class="more"><h2>${i?'延伸阅读':'Related reading'}</h2>${related.map(r=>entry(r,l,i,true)).join('')}</section>`:''}`));
}
for(const folder of ['search','explore/library']){
 const titles=['All articles','全部文章'];
 page(folder,'',titles,locales((l,i)=>'<div class="mast"><h1>'+titles[i]+'</h1></div>'+docs.map(r=>entry(r,l,i,false,folder==='search'?'../':'../../')).join('')));
}
for(const r of articles){
 const folder=route(r).slice(1,-1);
 page(folder,r.primarySection,[r.en.title,r.zh.title],locales((l,i)=>{
  const t=r[l];
  const content=t.sections.map((s,n)=>'<h2>'+esc(s.heading)+'</h2>'+s.paragraphs.map((p,j)=>{
   const f=s.figures?.find(x=>x.after===j);
   if(!f)return '<p>'+esc(p)+'</p>';
   const file=l+'-'+n+'-'+j+'.svg';put(folder+'/'+file,svg(f.svg.trim()));
   return `<p>${esc(p)}</p><figure><img src="./${file}" alt="${esc(f.alt)}"><figcaption>${esc(f.caption)}</figcaption></figure>`;
  }).join('')).join('');
  return `<article><a class="back" href="../../../${r.primarySection}/">←　${names[r.primarySection][i]}</a>　<time>${esc(r.date)}</time>
  <h1>${esc(t.title)}</h1><p class="intro">${esc(t.highlight)}</p><img class="cover" src="./cover.svg" width="600" height="400" alt="">
  ${content}<aside><h2>${i?'数据与依据':'Data and evidence'}</h2>${t.evidence.map(e=>{
   if(e.url&&new URL(e.url).protocol!=='https:')throw Error('Invalid source');
   return '<p>'+(e.url?'<a href="'+esc(e.url)+'">'+esc(e.source)+' ↗</a>':esc(e.source))+'<br>'+esc(e.text)+'</p>';
  }).join('')}</aside></article>`;
 }));
}
put('llms.txt','# M of EAD\n'+docs.map(r=>'- ['+r.title+']('+base+r.path+')').join('\n'));
put('sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/explore/','/ai/','/design/',...docs.map(r=>r.path)].map(p=>'<url><loc>'+base+p+'</loc></url>').join('')+'</urlset>');
put('feed.xml','<rss version="2.0"><channel><title>M of EAD</title><link>'+base+'/</link><description>Exploration, AI, Design</description>'+docs.map(r=>'<item><title>'+esc(r.title)+'</title><link>'+base+r.path+'</link><description>'+esc(r.summary)+'</description></item>').join('')+'</channel></rss>');
put('sw.js',fs.readFileSync('docs/sw.js','utf8').replace(/CACHE=PREFIX\+'[^']+'/, "CACHE=PREFIX+'053-"+digest.slice(0,12)+"'"));
for(const [file,s] of pages){
 if(verify){if(fs.readFileSync(file,'utf8')!==s)throw Error('Stale '+file)}
 else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,s)}
}
for(const rel of fs.readdirSync('docs/explore',{recursive:true})){
 const file='docs/explore/'+rel;
 if(fs.statSync(file).isFile()&&!pages.has(file))throw Error('Remove obsolete output '+file);
}
console.log(articles.length,'articles ·',pages.size,'outputs ·',digest);
