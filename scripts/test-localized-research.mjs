import {mkdir,writeFile,cp,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import path from 'node:path';
import {compileLocalizedResearch,validateLocaleInput,formatResearchValue,editorialTitle,recordDate} from '../knowledge/editorial/localized-research.mjs';
import {compile} from '../knowledge/editorial/compile.mjs';
const json=x=>JSON.stringify(x,null,2)+'\n',hash=x=>createHash('sha256').update(x).digest('hex');
const source={id:'example-source',title:'Example source (synthetic fixture)',url:'https://example.com/research',kind:'example',published:'2026-01',period:'2026 Q1',locator:'Example table',note:null};
const makeObs=(i,label,zh,value,unit,qualifier)=>({id:'obs-'+i,label:{en:label,'zh-CN':zh},value,unit,qualifier,sourceId:source.id,sourceUrl:source.url,period:'2026 Q1',denominator:'Synthetic sample',locator:'Example table',method:'Example',grain:'sample',precision:'as-reported',region:'Example',comparisonMode:'same',freshness:'fixture',note:null});
const obs=[makeObs(1,'Example audience','示例用户规模',419,'million-persons','eq'),makeObs(2,'Example lower bound','示例规模下限',700,'million-persons','gt'),makeObs(3,'Example share','示例比例',18.8,'percent','eq'),makeObs(4,'Example relative growth','示例相对增长',75.2,'percent-change','eq')];
const row=o=>({label:o.label.en,labelZh:o.label['zh-CN'],observationId:o.id,value:o.value,qualifier:o.qualifier==='gt'?'more-than':'exact'});
const record={primarySection:'ai',schemaVersion:'1.0',id:'example-research',slug:'example-research',type:'research',version:'002',date:'2026-01-01',title:'Example research — January 2026',subtitle:'Synthetic example / 合成示例',summary:'Synthetic example for testing localized rendering.',question:'How do we verify a single data source?',status:'public-review',lenses:[],contributors:[],series:[],relations:[],sources:[source],sections:[{title:'Example section',kind:'evidence',paragraphs:['Synthetic example, not a research result.','仅用于界面测试，不是真实研究结果。'],sourceIds:[source.id],claimRefs:obs.map(x=>x.id)}],charts:[{id:'audience',title:'Example audience',titleZh:'示例用户规模',scope:'Synthetic sample',note:'Example only',sourceIds:[source.id],unit:'million',rows:obs.slice(0,2).map(row)},{id:'share',title:'Example percentage',titleZh:'示例比例',scope:'Synthetic sample',note:'Example only',sourceIds:[source.id],unit:'%',rows:obs.slice(2,3).map(row)}],limitations:['All values are synthetic fixtures.'],evidenceProvenance:{observations:obs}};
const locale=l=>{const zh=l==='zh-CN';return {metadata:{title:zh?'双语研究页面：合成数据渲染测试 — 2026 年 1 月':record.title,subtitle:zh?'仅用于测试的合成示例，不代表任何真实调查。':'A synthetic example',summary:zh?'此页面只检验两个语言版本是否使用同一组数据，并测试手机和桌面上的阅读体验。':record.summary,question:zh?'如何核对两个语言版本使用同一份数据？':record.question},sections:[{id:'section-01',title:zh?'01 / 示例正文':record.sections[0].title,body:zh?'这是一段用于界面测试的中文说明，所有示例数据都是人工构造的数值，不应作为真实的研究结果。':record.sections[0].paragraphs[0],sourceIds:[source.id],claimRefs:obs.map(x=>x.id)}],charts:Object.fromEntries(record.charts.map(c=>[c.id,{title:zh?c.titleZh:c.title,scope:zh?'合成样本；2026 年第一季度。':c.scope,note:zh?'示例数据不代表实际情况。':c.note,sourceIds:c.sourceIds,rows:c.rows.map(r=>({observationId:r.observationId,label:zh?r.labelZh:r.label}))}])),limitations:[{id:'limit-01',text:zh?'所有数值均为合成测试数据。':record.limitations[0]}],evidenceText:Object.fromEntries(obs.map(o=>[o.id,{label:o.label[l],denominator:zh?'合成样本':o.denominator,period:zh?'2026 年第一季度':o.period,locator:zh?'示例表格':o.locator,note:null,method:zh?'示例方法':o.method,grain:zh?'样本':o.grain,precision:zh?'按示例数值':o.precision,unit:zh?'示例单位':o.unit,region:zh?'示例地区':o.region,comparisonMode:zh?'同一示例':o.comparisonMode,freshness:zh?'合成测试':o.freshness}])),sourceDetails:{[source.id]:{period:zh?'2026 年第一季度':source.period,locator:zh?'示例表格':source.locator,note:null}}}};
const p={schemaVersion:1,id:record.id,version:record.version,locales:{en:locale('en'),'zh-CN':locale('zh-CN')}},input={recordBytes:json(record),payloadBytes:json(p),recordSha256:hash(json(record)),payloadSha256:hash(json(p))};
const files=compileLocalizedResearch(record,input),root='docs/explore/library/example-research/';
assert.equal(files[root+'record.json'],input.recordBytes);
assert.equal(files[root+'versions/002/record.json'],input.recordBytes);
assert.equal(files[root+'locale-representations.json'],input.payloadBytes);
assert.equal(files[root+'versions/002/locale-representations.json'],input.payloadBytes);
assert(files[root+'index.html'].includes('4.19 亿')&&files[root+'index.html'].includes('&gt;7 亿')&&files[root+'index.html'].includes('419 million'));
assert(files[root+'index.html'].includes('+75.2%'));
assert.equal(formatResearchValue(26,'million','exact','zh-CN'),'2600 万');
assert.equal(formatResearchValue(40.6,'million','exact','zh-CN'),'4060 万');
assert.equal(formatResearchValue(.001,'million','exact','zh-CN'),'1000 人');
assert.equal(formatResearchValue(193,'million','exact','zh-CN'),'1.93 亿');
assert.equal(formatResearchValue(18.8,'%','exact','zh-CN'),'18.8%');
assert.throws(()=>validateLocaleInput(record,{...input,recordSha256:'0'.repeat(64)}));
const mutate=(fn)=>{const x=structuredClone(p);fn(x);return {...input,payloadBytes:json(x),payloadSha256:hash(json(x))}};
for(const f of [x=>x.version='001',x=>delete x.locales['zh-CN'],x=>x.locales.en.charts.audience.rows[0].observationId='wrong',x=>x.locales.en.charts.audience.rows[0].value=100,x=>delete x.locales['zh-CN'].evidenceText['obs-1'],x=>x.locales.en.sections[0].claimRefs=[]])assert.throws(()=>validateLocaleInput(record,mutate(f)));
const changed=structuredClone(record);changed.charts[0].rows[0].value=420;const bad={...input,recordBytes:json(changed),recordSha256:hash(json(changed))};assert.throws(()=>validateLocaleInput(changed,bad));
const escaped=compileLocalizedResearch(record,mutate(x=>x.locales.en.metadata.title='<script>alert(1)</script>'));
assert(!escaped[root+'index.html'].includes('<script>alert(1)</script>'));
// Actual editorial compiler integration, using only the public synthetic fixture.
const edition={schemaVersion:'2.0',publication:'public-review',revision:'001',updated:'2026-01-01',title:'Examples',intro:'Synthetic examples',about:'Test only',order:[record.id],featured:record.id,archive:[],changes:[]};
const integrated=compile(edition,[record],{objects:[]},{},{schemaVersion:1,records:{}},{[record.id]:input});
assert.equal(integrated[root+'record.json'],input.recordBytes);
assert.equal(integrated[root+'index.html'],files[root+'index.html']);
assert.equal(integrated[root+'locale-representations.json'],input.payloadBytes);
assert.throws(()=>compile(edition,[record],{objects:[]},{},{schemaVersion:1,records:{}},{unknown:input}));
if(process.argv.includes('--preview')){
 const preview='qa-localized-preview';
 for(const [rel,content] of Object.entries(files)){const dest=path.join(preview,rel.replace(/^docs\//,''));await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,content)}
 await mkdir(path.join(preview,'assets'),{recursive:true});
 for(const f of ['site-shell.css','site-shell.js','localized-research.css','preview-search.json']){try{await cp('docs/assets/'+f,path.join(preview,'assets',f))}catch(e){if(f!=='preview-search.json')throw e}}
 await mkdir(path.join(preview,'assets/fonts'),{recursive:true});
 for(const f of ['InterVariable-4.1.woff2','MofEAD-CJK-029.woff2'])await cp('docs/assets/fonts/'+f,path.join(preview,'assets/fonts',f));
}
console.log('Exact bytes, source/observation bindings, two locale renders, decimal scale and integrated compiler tests passed (synthetic data only).');

assert.equal(editorialTitle('Example research — January 2026','2026-01-01'),'Example research');
assert.equal(editorialTitle('双语研究 — 2026 年 1 月','2026-01-01'),'双语研究');
assert.equal(editorialTitle('2026 AI adoption','2026-01-01'),'2026 AI adoption');
assert.equal(editorialTitle('History — December 2025','2026-01-01'),'History — December 2025');
assert.equal(editorialTitle('Research — methodology','2026-01-01'),'Research — methodology');
assert.equal(recordDate('2026-01-01','zh-CN'),'2026 年 1 月 1 日');
assert(files[root+'index.html'].includes('<h1>Example research</h1>'));
assert(files[root+'index.html'].includes('<time datetime="2026-01-01">January 1, 2026</time>'));
assert(!files[root+'index.html'].includes('<h1>Example research — January 2026</h1>'));
