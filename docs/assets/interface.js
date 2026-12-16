// Motion is an enhancement. Links, language, history and scroll stay native.
(() => {
 'use strict';
 const section=document.currentScript.dataset.section, root=document.documentElement;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const home=section==='home', back=performance.getEntriesByType('navigation')[0]?.type==='back_forward';
 const firstPaint=performance.getEntriesByName('first-contentful-paint')[0];
 const late=firstPaint && performance.now()-firstPaint.startTime>230;
 const intro=!late && !back && !reduce.matches && !location.hash && !root.dataset.edition;
 const $=selector=>document.querySelector(selector);
 let restore=()=>{};
 const stop=()=>{delete root.dataset.intro;restore()};
 if(intro){root.dataset.intro=section;setTimeout(stop,1500)}else stop()
 addEventListener('pagehide',stop);
 addEventListener('hashchange',stop);
 addEventListener('pageswap',e=>{
  stop();
  const panel=$('#mobile-panel');
  if(panel&&!panel.hidden)$('#menu-toggle')?.click();
  if(reduce.matches || e.activation?.navigationType==='traverse' || scrollY>innerHeight*.6)
   e.viewTransition?.skipTransition();
 });
 addEventListener('pagereveal',e=>{if(reduce.matches||back)e.viewTransition?.skipTransition()});
 reduce.addEventListener('change',stop);
 const locale=new MutationObserver(stop);
 locale.observe(root,{attributes:true,attributeFilter:['lang']});
 // Carry a single frame, in viewport coordinates, across a same-tab route change.
 // This is numeric geometry only. Never intercept clicks or delay navigation.
 const key='mofead:particle-flight:1';
 let figure=null,model=[],flying=null,frame=0;
 function snapshot(){
  if(flying)return flying;
  const node=home?$('#art'):figure;
  if(!node?.offsetWidth)return null;
  const r=node.getBoundingClientRect(),source=home?window.__mofead?.sampleField():model;
  if(!source?.length||!source[0])return null;
  return source.map(([x,y,a,d])=>[x+r.left,y+r.top,a,d]);
 }
 let dest='';
 function save(){
  if(!dest||reduce.matches||scrollY>innerHeight*.45)return;
  const dots=snapshot();
  if(!dots)return;
  try{sessionStorage.setItem(key,JSON.stringify({path:dest,time:Date.now(),w:innerWidth,h:innerHeight,dots},
   (_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v))}catch{}
 }
 document.addEventListener('click',e=>{
  const a=e.target.closest('.site-header a,.living-mobile-nav a');
  if(!a||a.target||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
  const u=new URL(a.href);
  if(u.origin!==location.origin||u.pathname===location.pathname||u.hash||!a.matches('.brand')&&!a.querySelector('.nav-form'))return;
  dest=u.pathname;save();
 },true);
 addEventListener('pageswap',save);
 function incoming(){
  try{
   const raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);
   if(!raw||back||reduce.matches||location.hash)return null;
   const d=JSON.parse(raw);
   if(d.path===location.pathname&&Date.now()-d.time<7000&&d.w===innerWidth&&Math.abs(d.h-innerHeight)<180&&
      Array.isArray(d.dots)&&d.dots.length<=2000&&d.dots.every(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[3]>=0&&p[3]<10))return d.dots;
  }catch{}
  return null;
 }
 const source=incoming();
 const easeFlight=t=>t*t*(3-2*t);
 const clamp01=t=>Math.min(1,Math.max(0,t));
 function paintDots(ctx,dots){
  ctx.fillStyle=getComputedStyle(root).getPropertyValue('--shell-accent').trim();
  for(const [x,y,a,d] of dots){
   if(a<.015)continue;
   ctx.globalAlpha=clamp01(a);ctx.beginPath();ctx.arc(x,y,d,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
 }
 function travel(){
  const to=snapshot();
  if(!source||!to||source.length!==to.length||reduce.matches)return false;
  const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
  if(!ctx)return false;
  const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio||1);
  layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr);
  layer.className='particle-flight';layer.setAttribute('aria-hidden','true');
  ctx.scale(dpr,dpr);
  document.body.append(layer);root.dataset.flight='true';
  if(!home && intro) root.style.setProperty('--lane-delay',w<760?'490ms':'600ms');
  const duration=w<760?680:830;
  let start;
  function finish(){
   cancelAnimationFrame(frame);flying=null;layer.remove();delete root.dataset.flight;
   for(const event of ['resize','pagehide','scroll','hashchange'])removeEventListener(event,finish);
   reduce.removeEventListener('change',finish);
  }
  function tick(now){
   if(start==null)start=now;
   const t=clamp01((now-start)/duration);
   if(t>=1){finish();return}
   const end=home?window.__mofead?.sampleField():model;
   const r=(home?$('#art'):figure).getBoundingClientRect();
   const f=easeFlight(t),s=f*(1-f);
   ctx.clearRect(0,0,w,h);
   flying=source.map(([x,y,a,d],i)=>{
    let [X,Y,A,D]=end?.[i]||to[i];
    if(end){X+=r.left;Y+=r.top}
    const stagger=(i*73%101)/100;
    // Thin the rear and overlapping dots before the footprint gets small.
    const fade=A===0?easeFlight(clamp01((t-.035-stagger*.29)/.39)):
     a===0?easeFlight(clamp01((t-.14-stagger*.31)/.5)):f;
    return [x+(X-x)*f,y+(Y-y)*f-s*Math.min(90,h*.11),a+(A-a)*fade,d+(D-d)*f];
   });
   paintDots(ctx,flying);frame=requestAnimationFrame(tick);
  }
  for(const event of ['resize','pagehide','scroll','hashchange'])addEventListener(event,finish,{once:true});
  reduce.addEventListener('change',finish);
  tick(performance.now());
  return true;
 }
 addEventListener('pageshow',e=>{if(e.persisted)dest=''});
 if(home){
  travel();
  if(!intro)return;
  // Read the final balanced wrapping, including CJK. Never hardcode a break.
  const h=$('#headline'),start=firstPaint?.startTime??performance.now();
  void h.offsetWidth;
  document.fonts.ready.then(()=>{
   if(!root.dataset.intro||performance.now()-start>240||!h?.offsetWidth||!h.animate)return;
   const node=h.firstChild, text=h.textContent;
   if(node?.nodeType!==3||node.length!==text.length)return;
   const range=document.createRange(), lines=[];
   let y=-Infinity,prev=0;
   for(let i=0;i<text.length;i++){
    if(/\s/.test(text[i]))continue;
    range.setStart(node,i);range.setEnd(node,i+1);
    const rect=range.getBoundingClientRect();
    if(rect.top-y>h.offsetHeight*.02+10){
     if(i)lines.push(text.slice(prev,i));
     prev=i;y=rect.top;
    }
   }
   lines.push(text.slice(prev));
   const height=h.offsetHeight,fragment=document.createDocumentFragment();
   for(const line of lines){
    const frame=document.createElement('span'),inside=document.createElement('span');
    frame.className='reveal-line';inside.textContent=line;frame.append(inside);fragment.append(frame);
   }
   h.classList.add('measured');h.replaceChildren(fragment);
   const frames=[...h.children];
   restore=()=>{
    if(h.firstChild===frames[0])h.textContent=text;
    removeEventListener('resize',stop);
    restore=()=>{};
   };
   if(Math.abs(h.offsetHeight-height)>2){restore();return}
   addEventListener('resize',stop,{once:true});
   const narrow=innerWidth<=760;
   const animations=frames.map((f,i)=>f.firstChild.animate([
    {transform:'translateY(104%)',opacity:0,filter:'blur(3px)'},
    {transform:'translateY(0)',opacity:1,filter:'blur(0px)'}
   ],{duration:narrow?470:610,delay:Math.max(0,175-(performance.now()-start))+i*(narrow?63:92),
    easing:'cubic-bezier(.18,.78,.22,1)',fill:'backwards'}));
   Promise.all(animations.map(a=>a.finished)).then(restore,restore);
  });
  return;
 }
 if(!window.MofeadLivingFlow)return;
 const shape={explore:'sphere',ai:'mobius',design:'cube'}[section];
 const canvas=figure=document.createElement('canvas');
 canvas.className='section-trace';canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 let arrival=0;
 function layout(){
  const h=$('main [data-locale-content="'+(root.lang==='zh-CN'?'zh':'en')+'"] h1');
  if(!h)return;
  const box=h.parentElement;box.style.position='relative';
  if(canvas.parentElement!==box)box.append(canvas);
  const range=document.createRange();range.selectNodeContents(h);
  const bounds=box.getBoundingClientRect(),title=h.getBoundingClientRect(),style=getComputedStyle(box);
  const right=bounds.right-parseFloat(style.paddingRight);
  const room=right-range.getBoundingClientRect().right-18;
  const ratio=section==='ai'?1.82:1.04;
  const height=Math.floor(Math.min(148,Math.max(49,innerWidth*.103),room/ratio,title.height+(innerWidth<760?6:16)));
  canvas.hidden=height<36;canvas.style.display=canvas.hidden?'none':'block';
  if(canvas.hidden)return;
  const width=Math.ceil(height*ratio);
  canvas.width=2*width;canvas.height=2*height;ctx.scale(2,2);
  Object.assign(canvas.style,{width:width+'px',height:height+'px',right:style.paddingRight,
   top:(h.offsetTop+(h.offsetHeight-height)/2)+'px'});
  model=window.MofeadLivingFlow.miniature(shape,width,height,innerWidth<500);
  canvas.dataset.shape=shape;canvas.dataset.points=model.filter(p=>p[2]).length;
  if(!arrival)paintDots(ctx,model);
 }
 layout();
 if(!travel()&&intro&&!canvas.hidden){
  const start=performance.now();
  function settle(now){
   const t=clamp01((now-start)/720);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   const k=1-easeFlight(t);
   paintDots(ctx,model.map(([x,y,a,d],i)=>[x+k*10*Math.sin(i*43),y+k*10*Math.cos(i*17),a*(1-k),d]));
   arrival=t<1?requestAnimationFrame(settle):0;
  }
  settle(start);
 }
 document.fonts.ready.then(layout);
 addEventListener('resize',layout);
 reduce.addEventListener('change',()=>{cancelAnimationFrame(arrival);arrival=0;layout()});
 new MutationObserver(layout).observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
})();
