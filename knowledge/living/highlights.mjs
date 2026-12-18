// Covers belong to sections. Story data is supplied by the editorial build.
const sections=[['explore','Exploration','探索'],['ai','AI','人工智能'],['design','Design','设计']];
const kinds={article:['Article','文章']};
const arrow=(diagonal=false)=>`<svg class="pick-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${diagonal?'M5 19 19 5M6 5h13v13':'M3 12h17m-7-7 7 7-7 7'}"/></svg>`;
export function highlights(leads,icons,esc){
 function story(record,lang,i){
  if(!record)return '';
  const image=`<div class="pick-cover"><img alt="" width="600" height="400" src=".${esc(record.path)}cover.svg"></div>`;

  const target='.'+record.path+(i?'?lang=zh':'');
  const title=i&&record.titleZh||record.title;
  const deck=i?(record.summaryZh||''):(record.teaser||record.subtitle||record.summary);
  const type=(kinds[record.primaryType]||['Article','文章'])[i];
  const stamp=record.publishedAt||record.recordDate;
  const tag=i?'最新'+type:'Latest '+type;
  return `<a class="pick-story" href="${esc(target)}">
    ${image}
    <div class="pick-copy">
    <p class="pick-type"><span>${esc(tag)}</span><time datetime="${esc(stamp)}">${esc(stamp)}</time></p>
    <h3><span>${esc(title)}</span>${arrow(true)}</h3>
    ${deck?`<p class="pick-deck">${esc(deck)}</p>`:''}
    </div>
   </a>`;
 }
 const locale=(lang,i)=>`<div data-locale-content="${lang}" lang="${i?'zh-CN':'en'}"><div class="pick-grid">${sections.map(([key,en,zh])=>{
  const icon=icons[key].replace(/class="nav-form" data-form="[^"]+"/,'class="pick-icon"');
  return `<article class="pick" data-pick="${key}">
  <a class="pick-category" href="./${key}/">
   <h2>${icon}${i?zh:en}${arrow()}</h2>
  </a>
  ${story(leads[key],lang,i)}
 </article>`
 }).join('')}</div></div>`;
 return `<section id="living-home" aria-labelledby="mind-title"><p id="mind-title" lang="en">Mind of</p>${locale('en',0)}${locale('zh',1)}</section>`;
}
