// Deterministic research representation. Only the explicitly supplied bytes are used.
// This module is generic public code. Never commit private inputs or its private render outputs.
// Byte/shape validation is not editorial approval, independent fact verification or publication.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {shellFor,SHELL_STYLE_REV} from '../living/site-shell.mjs';
const locales=['en','zh-CN'];
// Display only: move an exact matching edition suffix out of the heading.
// Dates that are part of the subject (e.g. "2026 AI use") remain untouched.
export function editorialTitle(title,date){
 if(typeof title!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return title;
 const [year,month,day]=date.split('-'),m=Number(month),d=Number(day),name=['January','February','March','April','May','June','July','August','September','October','November','December'][m-1];
 if(!name||d<1||d>31)return title;
 const match=title.match(/^(.*?)\s+[—–]\s*(.+)$/u);
 if(!match)return title;
 const suffix=match[2].trim().replace(/\s+/g,' '),compact=suffix.replace(/\s/g,'');
 const english=[name+' '+year,name+' '+d+', '+year,d+' '+name+' '+year,date,year+'-'+month];
 const chinese=[year+'年'+m+'月',year+'年'+m+'月'+d+'日'];
 return (english.some(x=>x.toLowerCase()===suffix.toLowerCase())||chinese.includes(compact))&&match[1].trim()?match[1].trim():title;
}
export function recordDate(date,locale){
 const [y,m,d]=date.split('-').map(Number);
 return locale==='zh-CN'?y+' 年 '+m+' 月 '+d+' 日':new Intl.DateTimeFormat('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,d)));
}

const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[a-z0-9-]+$/.test(x);
const str=x=>typeof x==='string'&&x.trim().length>0;
const need=(v,m)=>{if(!v)throw Error(m)};
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&equal(Object.keys(o).sort(),[...k].sort());
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
const sameIds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&equal(a,b);
const nfields=['label','denominator','period','locator','note','method','grain','precision','unit','region','comparisonMode','freshness'];
const nullable=v=>v===null||str(v);
const stable=(prefix,i)=>prefix+'-'+String(i+1).padStart(2,'0');
export function validateLocaleInput(record,input){
 need(input&&hash(input.recordSha256)&&hash(input.payloadSha256),'Exact locale input digests required');
 const recordBytes=Buffer.from(input.recordBytes),payloadBytes=Buffer.from(input.payloadBytes);
 need(recordBytes.length<=2_000_000&&payloadBytes.length<=2_000_000&&sha(recordBytes)===input.recordSha256&&sha(payloadBytes)===input.payloadSha256,'Record or locale payload bytes changed');
 need(equal(JSON.parse(recordBytes),record)&&record.type==='research'&&id(record.id)&&id(record.slug)&&/^\d{3}$/.test(record.version)&&/^\d{4}-\d{2}-\d{2}$/.test(record.date),'Record identity mismatch');
 const p=JSON.parse(payloadBytes);
 need(keys(p,['schemaVersion','id','version','locales'])&&p.schemaVersion===1&&p.id===record.id&&p.version===record.version&&keys(p.locales,locales),'Invalid locale envelope');
 const observations=record.evidenceProvenance?.observations,charts=record.charts;
 need(Array.isArray(observations)&&observations.length>0&&Array.isArray(charts)&&charts.length>0&&Array.isArray(record.sources)&&Array.isArray(record.sections)&&Array.isArray(record.limitations),'Missing research inventory');
 const byObs=new Map(observations.map(o=>[o.id,o])),bySource=new Map(record.sources.map(s=>[s.id,s]));
 need(byObs.size===observations.length&&bySource.size===record.sources.length&&new Set(charts.map(c=>c.id)).size===charts.length,'Duplicate research identities');
 for(const s of record.sources)need(id(s.id)&&str(s.title)&&safeUrl(s.url),'Invalid source');
 for(const o of observations)need(id(o.id)&&Number.isFinite(o.value)&&o.value>=0&&['percent','million-persons','percent-change'].includes(o.unit)&&(o.unit!=='percent'||o.value<=100)&&['eq','gt','lt'].includes(o.qualifier)&&bySource.get(o.sourceId)?.url===o.sourceUrl,'Invalid observation');
 for(const c of charts){
  need(id(c.id)&&['%','million'].includes(c.unit)&&c.sourceIds.every(k=>bySource.has(k))&&c.rows.length>0&&new Set(c.rows.map(r=>r.observationId)).size===c.rows.length,'Invalid chart');
  for(const r of c.rows){
   const o=byObs.get(r.observationId);
   need(o&&o.value===r.value&&({percent:'%','million-persons':'million'})[o.unit]===c.unit&&c.sourceIds.includes(o.sourceId)&&({eq:'exact',gt:'more-than',lt:'less-than'})[o.qualifier]===r.qualifier,'Chart observation mismatch');
  }
 }
 for(const l of locales){
  const a=p.locales[l];
  need(keys(a,['metadata','sections','charts','limitations','evidenceText','sourceDetails'])&&keys(a.metadata,['title','subtitle','summary','question'])&&Object.values(a.metadata).every(str),'Missing localized metadata '+l);
  need(Array.isArray(a.sections)&&a.sections.length===record.sections.length&&a.sections.every((s,i)=>keys(s,['id','title','body','sourceIds','claimRefs'])&&s.id===stable('section',i)&&str(s.title)&&str(s.body)&&sameIds(s.sourceIds,record.sections[i].sourceIds)&&sameIds(s.claimRefs,record.sections[i].claimRefs)&&s.sourceIds.every(k=>bySource.has(k))&&s.claimRefs.every(k=>byObs.has(k)&&s.sourceIds.includes(byObs.get(k).sourceId))),'Localized section inventory mismatch '+l);
  need(keys(a.charts,charts.map(c=>c.id)),'Localized chart inventory mismatch '+l);
  for(const c of charts){
   const x=a.charts[c.id];
   need(keys(x,['title','scope','note','sourceIds','rows'])&&str(x.title)&&str(x.scope)&&typeof x.note==='string'&&sameIds(x.sourceIds,c.sourceIds)&&Array.isArray(x.rows)&&x.rows.length===c.rows.length&&x.rows.every((r,i)=>keys(r,['observationId','label'])&&r.observationId===c.rows[i].observationId&&str(r.label)),'Invalid chart locale '+c.id);
  }
  need(Array.isArray(a.limitations)&&a.limitations.length===record.limitations.length&&a.limitations.every((x,i)=>keys(x,['id','text'])&&x.id===stable('limit',i)&&str(x.text)),'Missing localized limitations');
  need(keys(a.evidenceText,observations.map(o=>o.id))&&Object.values(a.evidenceText).every(x=>keys(x,nfields)&&nfields.every(k=>k==='note'?nullable(x[k]):str(x[k]))),'Missing localized observation details');
  need(keys(a.sourceDetails,record.sources.map(s=>s.id))&&Object.values(a.sourceDetails).every(x=>keys(x,['period','locator','note'])&&nullable(x.period)&&nullable(x.locator)&&nullable(x.note)),'Missing localized source details');
 }
 return {record,recordBytes:recordBytes.toString('utf8'),payloadBytes:payloadBytes.toString('utf8'),payload:p,recordSha256:input.recordSha256,payloadSha256:input.payloadSha256};
}
// Exact decimal shift from the canonical number string: no floating-point rounding
// caused by multiplying/dividing the source's million-person value for presentation.
function decimalShift(v,shift){
 const m=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(v));
 need(m,'Invalid nonnegative decimal');
 const digits=m[1]+(m[2]||''),place=m[1].length+Number(m[3]||0)+shift;
 let s=place<=0?'0.'+'0'.repeat(-place)+digits:place>=digits.length?digits+'0'.repeat(place-digits.length):digits.slice(0,place)+'.'+digits.slice(place);
 s=s.replace(/^0+(?=\d)/,'');if(s.includes('.'))s=s.replace(/0+$/,'').replace(/\.$/,'');
 return s||'0';
}
export function formatResearchValue(value,unit,qualifier,locale){
 need(Number.isFinite(value)&&value>=0&&['%','million'].includes(unit)&&['exact','more-than','less-than'].includes(qualifier)&&locales.includes(locale),'Invalid display value');
 const q=qualifier==='more-than'?'>':qualifier==='less-than'?'<':'';
 if(unit==='%')return q+decimalShift(value,0)+'%';
 if(locale==='en')return q+decimalShift(value,0)+' million';
 return q+(value>=100?decimalShift(value,-2)+' 亿':value>=.01?decimalShift(value,2)+' 万':decimalShift(value,6)+' 人');
}
const ui={
 en:{research:'Research',preview:'Editorial preview · review pending',question:'Research question',figures:'Data atlas',figureNote:'Compare values only within their stated population and period. Follow each figure to its underlying observation.',evidence:'Observation register',source:'Source',sources:'Original sources',limitations:'Limits & scope',distribution:'Channel editions',noLinks:'No verified channel editions yet.',period:'Period',denominator:'Population / denominator',method:'Method',locator:'Evidence locator',freshness:'Freshness',precision:'Precision',unit:'Metric unit',region:'Region',grain:'Observation type',comparison:'Comparison scope',published:'Published',details:'Underlying observations',back:'Back to top',json:'Record JSON',payload:'Locale JSON',markdown:'Markdown',skip:'Skip to content',footer:'Exploration / AI / Design · Editorial preview'},
 'zh-CN':{research:'研究',preview:'编辑预览 · 待审核',question:'研究问题',figures:'数据图集',figureNote:'请在每张图表自身的统计人群与时间范围内比较。点击指标可查看原始观察记录。',evidence:'观察数据与证据',source:'来源',sources:'原始资料',limitations:'研究限制与范围',distribution:'渠道版本',noLinks:'暂无已核验的渠道版本。',period:'观察期',denominator:'统计对象 / 分母',method:'方法',locator:'证据位置',freshness:'时效',precision:'精度',unit:'指标单位',region:'地区',grain:'观察类型',comparison:'比较口径',published:'发布于',details:'查看数据依据',back:'返回顶部',json:'母本数据',payload:'双语数据',markdown:'Markdown',skip:'跳至正文',footer:'探索 / AI / 设计 · 编辑预览'}
};
const valueUnit=o=>['percent','percent-change'].includes(o.unit)?'%':'million';
const valueQualifier=o=>({eq:'exact',gt:'more-than',lt:'less-than'})[o.qualifier];
function renderLanguage(v,l,channelLinks){
 const {record:r,payload:p}=v,a=p.locales[l],t=ui[l],zh=l==='zh-CN',tag=zh?'zh':'en',prefix=tag+'-';
 const sources=new Map(r.sources.map(s=>[s.id,s])),obs=new Map(r.evidenceProvenance.observations.map(o=>[o.id,o]));
 const anchor=(kind,k)=>prefix+kind+'-'+k;
 const internal=(kind,k,label)=>'<a href="#'+esc(anchor(kind,k))+'">'+esc(label)+'</a>';
 const sourceLinks=ids=>ids.map(k=>internal('source',k,sources.get(k).title)).join(' · ');
 const value=o=>(o.unit==='percent-change'&&o.qualifier==='eq'&&o.value>0?'+':'')+formatResearchValue(o.value,valueUnit(o),valueQualifier(o),l);
 const info=(k,v)=>v==null?'':'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>';
 const top='<section class="lr-hero" id="'+prefix+'top"><p class="lr-kicker">'+t.research+'</p><h1>'+esc(editorialTitle(a.metadata.title,r.date))+'</h1><p class="lr-subtitle">'+esc(a.metadata.subtitle)+'</p><p class="lr-summary">'+esc(a.metadata.summary)+'</p><dl class="lr-meta"><div><dt>'+(zh?'研究日期':'Record date')+'</dt><dd><time datetime="'+esc(r.date)+'">'+esc(recordDate(r.date,l))+'</time></dd></div><div><dt>'+(zh?'版本':'Version')+'</dt><dd>v'+esc(r.version)+'</dd></div><div><dt>'+(zh?'状态':'Status')+'</dt><dd>'+t.preview+'</dd></div></dl></section>';
 const sections=a.sections.map(s=>'<section class="lr-section" id="'+esc(anchor('section',s.id))+'"><h2>'+esc(s.title)+'</h2>'+s.body.split(/\n\s*\n/).map(b=>'<p>'+esc(b)+'</p>').join('')+(s.sourceIds.length?'<p class="lr-reference">'+t.source+': '+sourceLinks(s.sourceIds)+'</p>':'')+'</section>').join('');
 const figures=r.charts.map(c=>{
  const x=a.charts[c.id],max=c.unit==='%'?100:Math.max(...c.rows.map(v=>v.value));
  return '<figure class="lr-figure" id="'+esc(anchor('chart',c.id))+'" data-chart-id="'+esc(c.id)+'"><figcaption><h3>'+esc(x.title)+'</h3><p class="lr-muted">'+esc(x.scope)+'</p></figcaption><dl class="lr-bars">'+c.rows.map((row,i)=>{
   const o=obs.get(row.observationId),label=x.rows[i].label,period=a.evidenceText[o.id].period;
   return '<div class="lr-bar-row" data-observation-id="'+esc(o.id)+'"><dt>'+internal('obs',o.id,label)+(period!==label?'<small>'+esc(period)+'</small>':'')+'</dt><dd><span class="lr-track" aria-hidden="true"><i style="width:'+(max?100*row.value/max:0)+'%"></i></span><span class="lr-value" data-original-value="'+row.value+'" data-original-unit="'+esc(c.unit)+'" data-qualifier="'+esc(row.qualifier)+'">'+esc(formatResearchValue(row.value,c.unit,row.qualifier,l))+'</span></dd></div>';
  }).join('')+'</dl>'+(x.note?'<p class="lr-muted">'+esc(x.note)+'</p>':'')+'<p class="lr-reference">'+t.source+': '+sourceLinks(c.sourceIds)+'</p></figure>';
 }).join('');
 const evidence=r.evidenceProvenance.observations.map(o=>{
  const x=a.evidenceText[o.id];
  return '<details class="lr-observation" id="'+esc(anchor('obs',o.id))+'" data-observation-detail="'+esc(o.id)+'"><summary><span>'+esc(x.label)+'<small>'+esc(x.period)+'</small></span><span class="lr-value">'+esc(value(o))+'</span></summary><dl class="lr-facts">'+info(t.period,x.period)+info(t.denominator,x.denominator)+info(t.method,x.method)+info(t.unit,x.unit)+info(t.region,x.region)+info(t.grain,x.grain)+info(t.comparison,x.comparisonMode)+info(t.precision,x.precision)+info(t.freshness,x.freshness)+info(t.locator,x.locator)+'</dl>'+(x.note?'<p>'+esc(x.note)+'</p>':'')+'<p class="lr-reference">'+t.source+': '+internal('source',o.sourceId,sources.get(o.sourceId).title)+'</p></details>';
 }).join('');
 const sourceCards=r.sources.map(s=>{const x=a.sourceDetails[s.id];return '<div class="lr-source" id="'+esc(anchor('source',s.id))+'"><h3><a href="'+esc(s.url)+'">'+esc(s.title)+'</a></h3><dl class="lr-facts">'+info(t.published,s.published)+info(t.period,x.period)+info(t.locator,x.locator)+'</dl>'+(x.note?'<p>'+esc(x.note)+'</p>':'')+'</div>'}).join('');
 const links=channelLinks.filter(x=>x.language===l);
 return top+'<article class="lr-reading"><section class="lr-section lr-question"><p class="lr-kicker">'+t.question+'</p><p>'+esc(a.metadata.question)+'</p></section>'+sections+'<section class="lr-section lr-figures"><h2>'+t.figures+'</h2><p>'+t.figureNote+'</p>'+figures+'</section><section class="lr-section"><h2>'+t.limitations+'</h2><ul class="lr-limits">'+a.limitations.map(x=>'<li id="'+esc(anchor('limit',x.id))+'">'+esc(x.text)+'</li>').join('')+'</ul></section><section class="lr-section"><h2>'+t.evidence+'</h2>'+evidence+'</section><section class="lr-section"><h2>'+t.sources+'</h2>'+sourceCards+'</section><section class="lr-section"><h2>'+t.distribution+'</h2>'+(links.length?links.map(x=>'<p><a href="'+esc(x.url)+'">'+esc(x.channel)+'</a> · '+esc(x.publishedAt.slice(0,10))+'</p>').join(''):'<p>'+t.noLinks+'</p>')+'</section><nav class="lr-links" aria-label="'+t.details+'"><a href="record.json">'+t.json+'</a><a href="locale-representations.json">'+t.payload+'</a><a href="'+(zh?'index.zh-CN.md':'index.md')+'">'+t.markdown+'</a><a href="#'+prefix+'top">'+t.back+'</a></nav></article>';
}
function mdLanguage(v,l){
 const {record:r,payload:p}=v,a=p.locales[l],t=ui[l];
 const clean=x=>String(x??'').replace(/\r?\n/g,' ').replaceAll('|','\\|');
 return '# '+editorialTitle(a.metadata.title,r.date)+'\n\n'+(l==='zh-CN'?'研究日期':'Record date')+': '+recordDate(r.date,l)+' · v'+r.version+'\n\n'+a.metadata.subtitle+'\n\n'+a.metadata.summary+'\n\n'+t.preview+'\n\n## '+t.question+'\n\n'+a.metadata.question+'\n\n'+a.sections.map(s=>'## '+s.title+'\n\n'+s.body+'\n\n'+s.sourceIds.map(k=>{const x=r.sources.find(s=>s.id===k);return '- ['+clean(x.title)+']('+x.url+')'}).join('\n')).join('\n\n')+'\n\n## '+t.figures+'\n\n'+r.charts.map(c=>{const x=a.charts[c.id];return '### '+x.title+'\n\n'+x.scope+'\n\n| '+t.details+' | '+t.period+' | Value |\n|---|---|---:|\n'+c.rows.map((row,i)=>'| '+clean(x.rows[i].label)+' | '+clean(a.evidenceText[row.observationId].period)+' | '+formatResearchValue(row.value,c.unit,row.qualifier,l)+' |').join('\n')+'\n\n'+x.note+'\n\n'+c.sourceIds.map(k=>{const s=r.sources.find(x=>x.id===k);return '['+clean(s.title)+']('+s.url+')'}).join(' · ')}).join('\n\n')+'\n\n## '+t.limitations+'\n\n'+a.limitations.map(x=>'- '+x.text).join('\n')+'\n\n## '+t.sources+'\n\n'+r.sources.map(s=>'- ['+clean(s.title)+']('+s.url+') — '+clean(a.sourceDetails[s.id].period)+'; '+clean(a.sourceDetails[s.id].locator)).join('\n')+'\n\n[Record JSON](record.json) · [Locale JSON](locale-representations.json)\n';
}
// Return files to a caller's *private* preview or authorized release staging area.
// This pure renderer does not write, publish, approve, call providers or disclose private material.
export function compileLocalizedResearch(record,input,{channelLinks=[]}={}){
 const v=validateLocaleInput(record,input),r=v.record,a=v.payload.locales.en.metadata,zh=v.payload.locales['zh-CN'].metadata,root='docs/explore/library/'+r.slug+'/',path='/explore/library/'+r.slug+'/',prefix='../../../';
 need(Array.isArray(channelLinks)&&channelLinks.every(x=>safeUrl(x.url)&&str(x.channel)&&['en','zh-CN','other'].includes(x.language)&&Number.isFinite(Date.parse(x.publishedAt))&&Number.isFinite(Date.parse(x.verifiedAt))&&Date.parse(x.verifiedAt)>=Date.parse(x.publishedAt)),'Invalid supplied channel links');
 const html='<!doctype html>\n<html lang="en" data-site-shell="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="record-sha256" content="'+v.recordSha256+'"><meta name="locale-payload-sha256" content="'+v.payloadSha256+'"><meta name="description" content="'+esc(a.summary)+'"><title data-title-en="'+esc(editorialTitle(a.title,r.date))+' — M of EAD" data-title-zh="'+esc(editorialTitle(zh.title,r.date))+' — M of EAD">'+esc(editorialTitle(a.title,r.date))+' — M of EAD</title><link rel="canonical" href="https://mofead.com'+path+'"><link rel="alternate" hreflang="en" href="https://mofead.com'+path+'?lang=en"><link rel="alternate" hreflang="zh-CN" href="https://mofead.com'+path+'?lang=zh"><link rel="alternate" type="application/json" href="record.json"><link rel="stylesheet" href="'+prefix+'assets/site-shell.css?v='+SHELL_STYLE_REV+'"><link rel="stylesheet" href="'+prefix+'assets/localized-research.css"><script defer src="'+prefix+'assets/site-shell.js"></script></head><body class="localized-research"><a class="lr-skip" href="#main" data-en="Skip to content" data-zh="跳至正文">Skip to content</a>'+shellFor(prefix,false,'explore')+'<main id="main"><div data-locale-content="en" lang="en">'+renderLanguage(v,'en',channelLinks)+'</div><div data-locale-content="zh" lang="zh-CN">'+renderLanguage(v,'zh-CN',channelLinks)+'</div></main><footer class="lr-footer"><span data-en="'+ui.en.footer+'" data-zh="'+ui['zh-CN'].footer+'">'+ui.en.footer+'</span></footer></body></html>\n';
 return {[root+'index.html']:html,[root+'index.md']:mdLanguage(v,'en'),[root+'index.zh-CN.md']:mdLanguage(v,'zh-CN'),[root+'record.json']:v.recordBytes,[root+'versions/'+r.version+'/record.json']:v.recordBytes,[root+'locale-representations.json']:v.payloadBytes,[root+'versions/'+r.version+'/locale-representations.json']:v.payloadBytes};
}
