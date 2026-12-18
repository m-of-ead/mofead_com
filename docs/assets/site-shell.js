(()=>{"use strict";
const root=document.documentElement,script=document.currentScript,base=new URL("../",script.src),home=!!document.getElementById("home-view"),$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const get=(key,fallback)=>{try{return localStorage.getItem(key)||fallback}catch{return fallback}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},readLang=()=>root.lang==="zh-CN"?"zh":"en",tr=(en,zh)=>readLang()==="zh"?zh:en;
const langParam=new URL(location.href).searchParams.get("lang");
let mode=get("mofead-theme-mode","auto");if(!["auto","light","dark"].includes(mode))mode="auto";
const theme=$("#theme-toggle"),menu=$("#menu-toggle"),themePanel=$("#theme-panel"),mobilePanel=$("#mobile-panel");
function updateTheme(){if(home)return;const h=new Date().getHours();root.dataset.theme=mode==="auto"?(h>=6&&h<18?"light":"dark"):mode;const choice=themePanel.querySelector('[data-theme-choice="'+mode+'"]>svg');if(choice)theme.replaceChildren(choice.cloneNode(true));theme.dataset.themeIcon=mode==="dark"?"moon":mode==="light"?"sun":"horizon";theme.title=tr("Color theme: ","主题：")+({auto:tr("Local time","本地时间"),light:tr("Light","浅色"),dark:tr("Dark","深色")})[mode];theme.setAttribute("aria-label",theme.title);all("[data-theme-choice]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.themeChoice===mode)))}
function locale(lang){
 if(home){if(readLang()!==lang)document.querySelector(".lang-toggle")?.click();return}
 root.lang=lang==="zh"?"zh-CN":"en";
 const title=document.querySelector("title[data-title-en][data-title-zh]");if(title)document.title=lang==="zh"?title.dataset.titleZh:title.dataset.titleEn;
 all("[data-en][data-zh]").forEach(el=>{el.textContent=lang==="zh"?el.dataset.zh:el.dataset.en});
 all(".lang-toggle").forEach(b=>{b.title=tr("Switch to Chinese","切换英文");b.setAttribute("aria-label",b.title)});
 all(".lang-label").forEach(b=>b.textContent=tr("中文","English"));
 all(".about-nav").forEach(a=>{a.title=tr("About","关于");a.setAttribute("aria-label",a.title)});
 menu.title=tr("Menu","菜单");menu.setAttribute("aria-label",menu.title);
 $(".site-header .brand").setAttribute("aria-label",tr("M of EAD home","M of EAD 首页"));
 set("mofead-language",lang);updateTheme();
}
function closePanels(){if(home)return;themePanel.hidden=mobilePanel.hidden=true;theme.setAttribute("aria-expanded","false");menu.setAttribute("aria-expanded","false")}
function togglePanel(panel,button){const open=panel.hidden;closePanels();if(open){panel.hidden=false;button.setAttribute("aria-expanded","true");panel.querySelector("a,button")?.focus()}}
if(!home){locale(langParam==="zh"||langParam==="en"?langParam:get("mofead-language","en"));theme.addEventListener("click",()=>togglePanel(themePanel,theme));menu.addEventListener("click",()=>togglePanel(mobilePanel,menu));all(".lang-toggle").forEach(b=>b.addEventListener("click",()=>{const next=readLang()==="en"?"zh":"en";const u=new URL(location.href);u.searchParams.delete("lang");history.replaceState(null,"",u);locale(next);closePanels()}));all("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.themeChoice;set("mofead-theme-mode",mode);updateTheme();closePanels();theme.focus()}));document.addEventListener("click",e=>{if(!e.target.closest("#theme-panel,#mobile-panel,#theme-toggle,#menu-toggle"))closePanels()});document.addEventListener("keydown",e=>{if(e.key==="Escape"){const open=!themePanel.hidden?theme:!mobilePanel.hidden?menu:null;closePanels();open?.focus()}});setInterval(updateTheme,30000);addEventListener("focus",updateTheme)}
else {if(langParam==="en"||langParam==="zh")locale(langParam);all(".lang-toggle").forEach(b=>b.addEventListener("click",()=>{const u=new URL(location.href);if(u.searchParams.has("lang")){u.searchParams.delete("lang");history.replaceState(null,"",u)}}));}
all("[data-switch-en]").forEach(b=>b.addEventListener("click",()=>{const u=new URL(location.href);u.searchParams.delete("lang");history.replaceState(null,"",u);locale("en");window.scrollTo(0,0)}));
const search=$(".site-search");if(!search)return;
const dialog=document.createElement("dialog");dialog.className="site-search-dialog";dialog.setAttribute("aria-labelledby","site-search-title");
dialog.innerHTML='<div class="search-head"><h2 id="site-search-title"></h2><button type="button" class="search-close">×</button></div><label for="site-search-input"></label><input id="site-search-input" type="search" autocomplete="off"><p class="search-status" role="status"></p><div class="search-results"></div>';
document.body.append(dialog);
const input=dialog.querySelector("input"),status=dialog.querySelector(".search-status"),results=dialog.querySelector(".search-results"),close=dialog.querySelector(".search-close");let index=null,loadError=false,opener=null;
const sync=()=>{search.title=tr("Search","搜索");search.setAttribute("aria-label",search.title);dialog.querySelector("h2").textContent=tr("Search","站内搜索");dialog.querySelector("label").textContent=tr("Find research, experiments and ideas","搜索研究、实验与观点");input.placeholder=tr("Search the content library…","搜索内容库…");close.setAttribute("aria-label",tr("Close search","关闭搜索"))};
function render(){results.replaceChildren();if(!index){status.textContent=loadError?tr("Search is unavailable. Open the library instead.","搜索暂不可用，请浏览内容库。"):tr("Loading content…","正在读取内容…");return}const lang=readLang(),q=input.value.trim().toLocaleLowerCase();const matches=index.records.map(r=>lang==="zh"?(r.zh?{...r,...r.zh}:null):r).filter(Boolean).filter(r=>!q||[r.title,r.summary].join(" ").toLocaleLowerCase().includes(q));status.textContent=tr(matches.length+" results · Public review","找到 "+matches.length+" 条结果 · 公开预览");for(const r of matches.slice(0,30)){if(!/^\/(?:explore\/library\/[a-z0-9-]+\/|knowledge\/[a-z0-9-]+\/read\/)$/.test(r.path))continue;const a=document.createElement("a"),url=new URL(r.path.slice(1),base);if(lang==="zh")url.searchParams.set("lang","zh");a.href=url.href;a.textContent=r.title;const s=document.createElement("span");s.textContent=r.summary;a.append(s);results.append(a)}if(!matches.length){const p=document.createElement("p");p.textContent=tr("No matching content.","没有匹配的内容。");results.append(p)}}
search.addEventListener("click",async e=>{if(!dialog.showModal)return;e.preventDefault();opener=search;sync();if(!dialog.open)dialog.showModal();input.focus();render();if(!index){try{const response=await fetch(new URL("assets/preview-search.json",base));if(!response.ok)throw Error("index");const data=await response.json();if(data.publication!=="public-review"||!Array.isArray(data.records))throw Error("invalid index");index=data;loadError=false}catch{loadError=true}render()}});
close.addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});dialog.addEventListener("close",()=>opener?.focus());input.addEventListener("input",render);
new MutationObserver(()=>{sync();if(dialog.open)render()}).observe(root,{attributes:true,attributeFilter:["lang"]});sync();
})();
// A visible section starts one short sequence. Content remains native and readable
// before observation, with JS disabled, when searching, and on history restoration.
;(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(reduced.matches||!window.IntersectionObserver||!Element.prototype.animate||
    performance.getEntriesByType('navigation')[0]?.type==='back_forward')return;
 const nodes=document.querySelectorAll([
  '.record-head','.reading > .question','.reading > section','.reading .data-figures > figure',
  '.claim[data-kind]','.collection-feature','.experiment-row','.library-row','.living-row','.change'
 ].join(','));
 if(!nodes.length)return;
 const active=new Map(),seen=new WeakSet();
 const play=(node,frames,duration,delay,label)=>{
  const a=node.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.22,.62,.25,1)'});
  a.id='read-'+label;
  active.set(a,node);
  a.onfinish=a.oncancel=()=>active.delete(a);
 };
 function reveal(el,delay){
  if(seen.has(el))return;
  seen.add(el);
  if(el.matches(':focus-within,:target')||el.querySelector(':target')||reduced.matches)return;
  const row=el.matches('.living-row,.library-row,.experiment-row,.collection-feature,.change');
  const direct=row?el.querySelector(':scope > div:first-child')||el:el;
  const label=direct.querySelector(':scope > :is(.eyebrow,.kind,.living-meta,time)');
  const title=direct.querySelector(':scope > :is(h1,h2,h3)');
  const text=[...direct.children].filter(n=>n!==label&&n!==title&&n.matches('p,blockquote,ul,ol,nav')&&n.offsetHeight);
  if(label)play(label,[{opacity:.08,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0 0% 0 0)'}],380,delay,'label');
  if(title)play(title,[
   {opacity:.05,maskPosition:'100% 0'},{opacity:1,maskPosition:'0% 0'}
  ].map(k=>({...k,maskImage:'linear-gradient(90deg,#000 0% 45%,transparent 55%)',maskSize:'225% 100%',maskRepeat:'no-repeat'})),
  620,delay+(label?110:0),'headline');
  const paragraphs=label||title?text:[el];
  paragraphs.forEach((p,i)=>play(p,[{opacity:0},{opacity:1}],440,
   delay+(label||title?225:0)+Math.min(i,3)*85,'copy'));
 }
 function stop(){
  observer.disconnect();
  for(const a of active.keys())a.cancel();
  active.clear();
 }
 const observer=new IntersectionObserver(entries=>{
  let order=0;
  for(const {target,isIntersecting,boundingClientRect:r} of entries){
   if(!isIntersecting||!r.height)continue;
   observer.unobserve(target);
   if(r.top<0||location.hash&&target.matches(':target'))continue;
   const lane=document.documentElement.hasAttribute('data-flight')?470:0;
   reveal(target,lane+Math.min(order++,3)*105);
  }
 });
 // Start after the other deferred scripts establish flight state. Unseen
 // content stays available for print, find-in-page and deep links.
 function start(){
  if(reduced.matches)return;
  let i=0;
  const lane=document.documentElement.hasAttribute('data-flight')?470:45;
  for(const el of nodes){
   const r=el.getBoundingClientRect();
   if(r.height&&r.top<innerHeight){
    if(!location.hash&&r.top>=0)reveal(el,lane+Math.min(i++,3)*105);
   }else observer.observe(el);
  }
 }
 if(document.readyState==='complete')start();
 else document.addEventListener('DOMContentLoaded',start,{once:true});
 document.addEventListener('focusin',e=>{
  for(const [a,n] of active)if(n.contains(e.target)||n.closest('section,article')?.contains(e.target))a.cancel();
 });
 for(const event of ['pagehide','beforeprint','hashchange'])addEventListener(event,stop);
 reduced.addEventListener('change',stop);
})();
