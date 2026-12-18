// A record can have several lenses. Choose a distinct lead for each desk.
const picks = [
 {key:'explore', id:'research-software-for-one', label:['Exploration','探索'],
  title:'为一个人设计的软件', kind:['Research','研究 · 英文原文'],
  deck:['What changes when you can build software around your own daily routines?', '如果可以按自己的生活习惯定制软件，日常会有哪些变化？']},
 {key:'ai', id:'research-ai-usage-2026-12', label:['AI','人工智能'],
  title:'全球人工智能使用现状', kind:['Research','研究 · 中文摘要'],
  deck:['Where is AI catching on, and which tasks are people actually handing over to it?', '哪些地方的人开始使用 AI？他们把哪些工作交给了它？']},
 {key:'design', id:'experiment-form-grammar', label:['Design','设计'],
  title:'一个规则，多种形态', kind:['Interactive experiment','互动实验 · 英文原文'],
  deck:['Change the spacing and twist between layers to turn a stack of plates into a sculpture.', '调整每一层的间距和旋转角度，让一叠平板变成一座雕塑。']}
];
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
export function highlights(records,icons,esc){
 const used=new Set();
 const leads=picks.map(p=>{
  const record=records.find(r=>r.id===p.id);
  if(!record||used.has(p.id)||(p.key==='explore'?record.kind!=='editorial':!record.fields.includes(p.key)))throw Error('Check homepage selection '+p.id);
  used.add(p.id);
  return {...p,record};
 });
 const locale=(lang,i)=>`<div data-locale-content="${lang}" lang="${i?'zh-CN':'en'}"><div class="pick-grid">${leads.map(({key,record,label,title,kind,deck},pos)=>{
  const icon=icons[key].replace(/class="nav-form" data-form="[^"]+"/,'class="pick-icon"');
  const href='.'+record.path+(i?(key==='ai'?'?lang=zh':'?lang=en'):'');
  return `<article class="pick" data-pick="${key}">
  <h2><a class="pick-category" href="./${key}/">${icon}${label[i]}${arrow()}</a></h2>
  <a class="pick-story" href="${esc(href)}" aria-labelledby="lead-${key}-${lang}">
   <div class="pick-cover"><svg aria-hidden="true" viewBox="0 0 480 320" focusable="false">${[contours,signals,plates][pos](lang)}</svg></div>
   <p class="pick-type">${kind[i]}</p>
   <h3><span id="lead-${key}-${lang}">${esc(i?title:record.title)}</span>${arrow(true)}</h3>
   <p class="pick-deck">${deck[i]}</p>
  </a>
 </article>`
 }).join('')}</div></div>`;
 return `<section id="living-home" aria-label="Exploration · AI · Design">${locale('en',0)}${locale('zh',1)}</section>`;
}
