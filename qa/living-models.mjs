import assert from 'node:assert/strict';import fs from 'node:fs';import {living} from '../knowledge/living/compile.mjs';const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));const lib=read('docs/explore/library.json'),cat=read('docs/catalog.json'),e=read('docs/explore/edition.json'),p=read('knowledge/living/projection.json');const result=living(lib,cat,e,p,'brand');assert.equal(result.records.length,lib.records.length+cat.objects.length);assert.deepEqual(result,living(lib,cat,e,p,'brand'));assert.equal(JSON.parse(result.out['docs/content-index.json']).records.length,0);assert(!result.out['docs/sitemap.xml'].includes('github.io'));assert(result.out['docs/ai/index.html'].includes('How We Really Use AI'));assert(result.out['docs/design/index.html'].includes('One rule, many forms.'));const r=result.records[0],m={version:r.version,canonicalPath:r.path,primaryType:'research',fields:['ai'],topics:[],seriesIds:['fixture'],release:{state:'released',publishedAt:'2026-12-01',verifiedAt:'2026-12-02'}};const fixture={...p,records:{[r.id]:m},series:{fixture:{en:'Synthetic test only'}}};const verified=living(lib,cat,e,fixture,'brand');assert.equal(JSON.parse(verified.out['docs/content-index.json']).records.length,1);assert(verified.out['docs/series/fixture/index.html']);assert.throws(()=>living(lib,cat,e,{...fixture,records:{[r.id]:{...m,version:'stale'}}},'brand'));assert.throws(()=>living(lib,cat,e,{...fixture,records:{[r.id]:{...m,canonicalPath:'/bad/'}}},'brand'));assert.throws(()=>living(lib,cat,e,{...fixture,records:{[r.id]:{...m,release:{...m.release,state:'public-review'}}}},'brand'));console.log('PASS deterministic projection, review exclusion, exact-version release, series and negative guards');


// 042B static locale and search projection checks. Browser interaction tests are separate.
const siteShell=(await import('../knowledge/living/site-shell.mjs'));
const fileName='docs/explore/library/how-we-really-use-ai-2026-12/index.html';
const pilotPage=fs.readFileSync(new URL('../'+fileName,import.meta.url),'utf8');
const pilotRecord=JSON.parse(fs.readFileSync(new URL('../docs/explore/library/how-we-really-use-ai-2026-12/record.json',import.meta.url),'utf8'));
const english=pilotPage.split('<div data-locale-content="en" lang="en">')[1].split('<div data-locale-content="zh" lang="zh-CN">')[0];
assert(!/[\u3400-\u9fff]/.test(english),'English report has mixed-language text');
assert.deepEqual([...pilotPage.matchAll(/data-original-value="([^"]+)"/g)].map(m=>Number(m[1])),pilotRecord.charts.flatMap(c=>c.rows.map(r=>r.value)));
const glyph=siteShell.shellFor('./',true).match(/class="icon-button about-nav"[^>]*>(<svg.*?<\/svg>)/)[1];
const badge=glyph.match(/<rect [^>]*width="([.\d]+)" height="([.\d]+)"/);
assert(badge && Number(badge[2])>Number(badge[1]) && glyph.includes('<circle cx="12"') && !glyph.includes('M12 1.5v4'),'About must use the portrait badge');
assert.equal(siteShell.SHELL_STYLE_REV,'047d1');
const worker=fs.readFileSync(new URL('../docs/sw.js',import.meta.url),'utf8');
for(const p of ['index.html','networking/index.html',...lib.records.map(r=>'explore/library/'+r.slug+'/index.html'),'ai/index.html','design/index.html','explore/index.html','search/index.html','explore/library/index.html','knowledge/index.html']){
 const page=fs.readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
 // Search fields in page content keep their visible labels. The navigation uses an icon.
 for(const [,url] of page.matchAll(/(assets\/(?:living\.css|site-shell\.(?:js|css)|interface\.(?:js|css))\?v=[a-z0-9]+)/g)){
  assert(url.endsWith('?v='+siteShell.SHELL_STYLE_REV)&&worker.includes(url),'Stale asset version in '+p+' '+url);
 }
 const header=page.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
 assert(page.includes('assets/site-shell.css?v='+siteShell.SHELL_STYLE_REV),'Versioned shell is required to bypass stale installed CSS: '+p);
 assert(header?.includes('class="icon-button site-search"')&&!header.includes('>Search</span>'),p);
 const formIcons=[...page.matchAll(/<svg class="nav-form" data-form="(sphere|mobius|cube)"/g)];
 assert.equal(formIcons.map(m=>m[1]).join(','),'sphere,mobius,cube,sphere,mobius,cube',p);
 const entries=[...page.matchAll(/<a [^>]*href="[^"]*#about"[^>]*>(?:<span class="entry">)?(<svg.*?<\/svg>)/g)];
 assert(entries.length>=2 && entries.every(m=>m[1]===glyph),'Inconsistent About entry in '+p);
}
console.log('PASS shared navigation and exact locale chart value parity');

// The next item should replace only its own primary section on the next build.
const {placement,latestBySection}=await import('../knowledge/editorial/sections.mjs');
const leads=latestBySection(result.records);
assert.equal(new Set(Object.values(leads).map(r=>r.id)).size,3);
for(const [section,lead] of Object.entries(leads)){
 const eligible=result.records.filter(r=>r.primarySection===section);
 assert(eligible.every(r=>(r.publishedAt||r.recordDate)<=(lead.publishedAt||lead.recordDate)));
 assert(result.home.includes('href=".'+lead.path+'"'));
 const newer={...lead,id:'fixture-newer',recordDate:'2099-01-01',publishedAt:null,secondarySection:'ai'};
 const changed=latestBySection([newer,...result.records]);
 assert.equal(changed[section].id,newer.id);
 for(const key of Object.keys(leads))if(key!==section)assert.equal(changed[key].id,leads[key].id);
}
assert.throws(()=>placement({id:'ambiguous',lenses:['AI','Exploration','Design']}));
assert.throws(()=>placement({primarySection:'ai',secondarySection:'ai'}));
assert.deepEqual(latestBySection([...result.records].reverse()),leads);
console.log('PASS unique primary-section leads, automatic replacement, stable ties and ambiguous section rejection');
