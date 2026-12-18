// Covers belong to sections. Story data is supplied by the editorial build.
const sections=[
 ['explore','Exploration','探索',contours],
 ['ai','AI','人工智能',signals],
 ['design','Design','设计',plates]
];
const kinds={research:['Research','研究'],experiment:['Experiment','实验'],perspective:['Perspective','观点'],method:['Method','方法'],practice:['Practice','实践']};
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const round=x=>Math.round(x*10)/10;
const arrow=(diagonal=false)=>`<svg class="pick-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${diagonal?'M5 19 19 5M6 5h13v13':'M3 12h17m-7-7 7 7-7 7'}"/></svg>`;
// One point at the centre of an asymmetric contour field.
function contours(){
 return '<rect width="480" height="320" fill="#ff633a"/><g fill="none" stroke="#221914" stroke-width="1.55" transform="translate(238 155) rotate(-28)">'+repeat(43,i=>{
  const w=12+i*6.3,h=16+i*8.4,k=Math.sin(i*.16)*w*.56;
  return `<ellipse cx="${round(k*.52)}" cy="${round(9*Math.sin(i*.19))}" rx="${round(w)}" ry="${round(h)}" transform="rotate(${round(18*Math.sin(i*.135))})"/>`
 })+'<circle r="5" fill="#161616" stroke="none"/></g>'
}
// A field of sampled signals. This is an illustration, not a quantitative plot.
function signals(){
 return '<rect width="480" height="320" fill="#101010"/><g fill="none" stroke-linecap="round">'+repeat(45,i=>{
  const t=i/44,hot=i===19||i===20;
  return `<path d="M-8 ${round(96+155*t)} C90 ${round(260-300*t)} 128 ${round(-156+690*t)} 245 ${round(144+34*t)} S395 ${round(-45+520*t)} 490 ${round(242-172*t)}" stroke="${hot?'#ff633a':'#fafafa'}" stroke-width="${hot?2.9:round(1.1+1.25*t)}" stroke-dasharray=".1 6" opacity="${hot?1:round(.28+.68*Math.sin(Math.PI*t))}"/>`
 })+'</g>'
}
// The experiment opens with twelve plates at fourteen degrees per layer.
function plates(lang){
 const id='metal-'+lang;
 return `<defs><linearGradient id="${id}" x2="1" y2=".65"><stop stop-color="#fefefe"/><stop offset=".62" stop-color="#9d9e9e"/><stop offset="1" stop-color="#515254"/></linearGradient></defs><rect width="480" height="320" fill="#dededc"/><g transform="translate(240 240)">`+repeat(12,i=>{
  const a=42+i*14,hot=i===6;
  const tile=`<rect x="-92" y="-92" width="184" height="184" rx="9" transform="scale(1 .48) rotate(${a})"`;
  return `<g transform="translate(0 ${-i*14})"><g transform="translate(0 5)">${tile} fill="${hot?'#942d14':'#252525'}"/></g>${tile} fill="${hot?'#ff633a':'url(#'+id+')'}" stroke="${hot?'#ff8866':'#f8f8f8'}" stroke-width="1.3"/></g>`
 })+'</g>'
}

export function highlights(leads,icons,esc){
 function story(record,lang,i,cover){
  const image=`<div class="pick-cover"><svg aria-hidden="true" viewBox="0 0 480 320" focusable="false">${cover(lang)}</svg></div>`;
  if(!record)return image;
  const target='.'+record.path+(i?(record.hasChinesePreview?'?lang=zh':'?lang=en'):'');
  const title=i&&record.titleZh||record.title;
  const deck=i?(record.summaryZh||''):(record.teaser||record.subtitle||record.summary);
  const type=(kinds[record.primaryType]||['Article','文章'])[i];
  const stamp=record.publishedAt||record.recordDate;
  const tag=i?'最新'+type+' · '+(record.hasChinesePreview?'中文摘要':'英文原文'):'Latest '+type;
  return `<a class="pick-story" href="${esc(target)}">
    ${image}
    <div class="pick-copy">
    <p class="pick-type"><span>${esc(tag)}</span><time datetime="${esc(stamp)}">${esc(stamp)}</time></p>
    <h3><span>${esc(title)}</span>${arrow(true)}</h3>
    ${deck?`<p class="pick-deck">${esc(deck)}</p>`:''}
    </div>
   </a>`;
 }
 const locale=(lang,i)=>`<div data-locale-content="${lang}" lang="${i?'zh-CN':'en'}"><div class="pick-grid">${sections.map(([key,en,zh,cover])=>{
  const icon=icons[key].replace(/class="nav-form" data-form="[^"]+"/,'class="pick-icon"');
  return `<article class="pick" data-pick="${key}">
  <a class="pick-category" href="./${key}/">
   <h2>${icon}${i?zh:en}${arrow()}</h2>
  </a>
  ${story(leads[key],lang,i,cover)}
 </article>`
 }).join('')}</div></div>`;
 return `<section id="living-home" aria-labelledby="mind-title"><p id="mind-title" lang="en">Mind of</p>${locale('en',0)}${locale('zh',1)}</section>`;
}
