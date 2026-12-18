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
 if(intro){root.dataset.intro=section;setTimeout(stop,1900)}else stop()
 addEventListener('pagehide',stop);
 addEventListener('hashchange',stop);
 function skipTransition(transition){
  if(!transition)return;
  // Intentionally skipping a pending transition rejects its ready promise.
  transition.ready.catch(error=>{if(error.name!=='AbortError')throw error});
  transition.skipTransition();
 }
 addEventListener('pageswap',e=>{
  stop();
  const panel=$('#mobile-panel');
  if(panel&&!panel.hidden)$('#menu-toggle')?.click();
  if(reduce.matches || e.activation?.navigationType==='traverse' || scrollY>innerHeight*.6)
   skipTransition(e.viewTransition);
 });
 addEventListener('pagereveal',e=>{if(reduce.matches||back)skipTransition(e.viewTransition)});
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
    // Keep matching point IDs throughout the viewport transfer.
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
 // Each glyph keeps its real advance and its own hinge. The accessible source
 // remains a single unmodified text node when the locale or motion mode changes.
 // The hero and signature share one alphabet. Never introduce digits.
 function facePool(ch){
  if(!/\p{L}/u.test(ch))return '';
  return (/\p{Script=Han}/u.test(ch)?'始终好奇探索不止设计未来时代':/[A-Z]/.test(ch)?'AEFHKNPRST':'abcdefghknopqrstuvxyz').replace(ch,'');
 }
 function signature(){
  const line=$('#home-view .description .signature');
  if(!line)return;
  const slot=document.createElement('span');
  slot.className='flap-strip';slot.setAttribute('aria-hidden','true');
  let queued=0;
  function rebuild(){
   queued=0;
   slot.remove();line.classList.remove('flipping');
   if(reduce.matches||!line.offsetWidth||line.firstChild?.nodeType!==3)return;
   const node=line.firstChild,chars=Array.from(node.data),rect=line.getBoundingClientRect();
   const range=document.createRange(),em=parseFloat(getComputedStyle(line).fontSize);let i=0;
   slot.replaceChildren();
   for(const [j,c] of chars.entries()){
    range.setStart(node,i);i+=c.length;range.setEnd(node,i);
    if(!c.trim())continue;
    const box=range.getBoundingClientRect(),tile=document.createElement('i');
    // Keep each intermediate face in the source script and letter case.
    const han=/\p{Script=Han}/u.test(c),upper=/[A-Z]/.test(c);
    const faces=facePool(c);
    tile.dataset.letter=c;
    tile.dataset.alternate=faces?faces[(j*7+3)%faces.length]:'';
    tile.style.setProperty('--fit',Math.min(1,box.width/(em*(han?1:upper ? .79 : .67))));
    tile.style.left=(box.left-rect.left)+'px';tile.style.width=box.width+'px';
    tile.style.setProperty('--delay',Math.round(600*j/Math.max(1,chars.length-1))+'ms');
    slot.append(tile);
   }
   line.append(slot);line.classList.add('flipping');
  }
  function queue(){if(!queued)queued=requestAnimationFrame(rebuild)}
  document.fonts.ready.then(queue);
  new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{if(!slot.isConnected&&!reduce.matches)queue()}).observe(line,{childList:true});
  addEventListener('resize',queue);
  addEventListener('hashchange',queue);
  reduce.addEventListener('change',queue);
 }
 if(home){
  signature();
  travel();
  if(!intro)return;
  // Read the final balanced wrapping, including CJK. Never hardcode a break.
  const h=$('#headline'),start=firstPaint?.startTime??performance.now();
  void h.offsetWidth;
  document.fonts.ready.then(()=>{
   if(!root.dataset.intro||performance.now()-start>650||!h?.offsetWidth||!h.animate)return;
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
   // Measure each real glyph once. The temporary faces have no text nodes,
   // never change line wrapping and are invisible to assistive technology.
   const cells=[];
   for(const [row,f] of frames.entries()){
    const run=f.firstChild,n=run.firstChild,rect=f.getBoundingClientRect();
    const letters=Array.from(n.data);
    let offset=0;
    for(const [index,ch] of letters.entries()){
     range.setStart(n,offset);offset+=ch.length;range.setEnd(n,offset);
     if(!facePool(ch))continue;
     const box=range.getBoundingClientRect();
     cells.push({row,index,f,ch,pool:facePool(ch),left:box.left-rect.left,width:box.width,
      start:row*124+index*22,span:440});
    }
   }
   const size=parseFloat(getComputedStyle(h).fontSize);
   for(const cell of cells){
    const slot=document.createElement('i');
    slot.setAttribute('aria-hidden','true');
    slot.style.left=cell.left+'px';slot.style.width=cell.width+'px';
    slot.style.setProperty('--fit',Math.min(1,cell.width/(size*(cell.ch.charCodeAt(0)>127?1:.77))));
    cell.f.append(slot);cell.slot=slot;
   }
   const started=performance.now();
   let id=0;
   const reset=restore;
   restore=()=>{cancelAnimationFrame(id);reset()};
   function decode(now){
    const elapsed=now-started;
    let pending=false;
    for(const c of cells){
     if(c.done)continue;
     const age=elapsed-c.start;
     if(age<0){pending=true;continue}
     if(age>=c.span){c.done=true;c.slot.remove();continue}
     pending=true;
     // Change the face only when the tile is edge-on. Land on the original glyph.
     const step=age/c.span*3,tick=Math.floor(step);
     if(c.tick!==tick){
      c.tick=tick;
      c.slot.dataset.face=tick===2?c.ch:c.pool[(c.index*7+c.row*5+tick*3)%c.pool.length];
      if(tick===2)c.slot.style.setProperty('--fit',1);
     }
     const angle=tick===2?-90*Math.pow(3-step,3):90*Math.sin(Math.PI*(step-tick-.5));
     c.slot.style.transform='perspective(5em) rotateX('+angle+'deg) scaleX(var(--fit))';
    }
    for(const [row,f] of frames.entries()){
     const next=cells.find(c=>c.row===row&&!c.done);
     f.firstChild.style.clipPath=next?'inset(-.1em calc(100% - '+Math.max(0,next.left)+'px) -.1em 0)':'none';
    }
    if(pending)id=requestAnimationFrame(decode);else restore();
   }
   decode(started);
  });
  return;
 }
 if(!window.MofeadLivingFlow)return;
 const shape={explore:'sphere',ai:'mobius',design:'cube'}[section];
 const canvas=figure=document.createElement('canvas');
 canvas.className='section-trace';canvas.tabIndex=0;canvas.setAttribute('role','button');
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 let mini,small,width,height,raf=0,last=0,first=0,scatter=-Infinity,hold=null,visible=true,enter=false;
 let vx=0,vy=0;
 function render(now){
  if(!mini||canvas.hidden)return;
  const age=(now-scatter)/1000;
  const burst=reduce.matches||age>=1.4?0:age<.36?1-(1-age/.36)**3:1-easeFlight((age-.36)/1.04);
  model=mini.project(width,height,burst);
  ctx.clearRect(0,0,width,height);
  if(enter&&!reduce.matches){
   const k=1-easeFlight(clamp01((now-first)/620));
   ctx.globalAlpha=1;
   for(const d of model)if(d[2])d[2]*=1-k;
   if(!k)enter=false;
  }
  paintDots(ctx,model);
 }
 function schedule(){
  if(!raf&&!reduce.matches&&!document.hidden&&visible&&!canvas.hidden)raf=requestAnimationFrame(loop);
 }
 function loop(now){
  raf=0;
  if(!visible||document.hidden||canvas.hidden||reduce.matches)return;
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(!hold&&!flying){
   mini.advance(dt);
   if(Math.abs(vx)+Math.abs(vy)>.005){mini.drag(vx*dt,vy*dt);vx*=Math.exp(-5*dt);vy*=Math.exp(-5*dt)}
   render(now);
  }
  schedule();
 }
 function release(e){
  if(!hold||hold.id!==e.pointerId)return;
  if(!hold.moved&&e.type==='pointerup'&&!reduce.matches)scatter=performance.now();
  if(e.type!=='pointerup'||performance.now()-hold.time>95)vx=vy=0;
  hold=null;canvas.removeAttribute('data-grab');
 }
 canvas.addEventListener('pointerdown',e=>{
  if(hold||e.button!==0||flying)return;
  enter=false;vx=vy=0;scatter=-Infinity;
  hold={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),moved:false};
  canvas.setPointerCapture(e.pointerId);canvas.dataset.grab='';render(performance.now());
 });
 canvas.addEventListener('pointermove',e=>{
  if(!hold||hold.id!==e.pointerId)return;
  const now=performance.now(),dx=e.clientX-hold.x,dy=e.clientY-hold.y;
  if(!hold.moved&&Math.hypot(dx,dy)<4)return;
  const k=2.8/height,dt=Math.max(.016,(now-hold.time)/1000);
  mini.drag(dx*k,dy*k);vx=Math.max(-3,Math.min(3,dx*k/dt));vy=Math.max(-3,Math.min(3,dy*k/dt));
  Object.assign(hold,{x:e.clientX,y:e.clientY,moved:true,time:now});render(now);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
 canvas.addEventListener('keydown',e=>{
  const step={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,-.23],ArrowDown:[0,.23]}[e.key];
  if(step)mini.drag(...step);
  else if(e.key===' '||e.key==='Enter'){if(!reduce.matches&&!e.repeat)scatter=performance.now()}
  else return;
  e.preventDefault();enter=false;render(performance.now());
 });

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
  height=Math.floor(Math.min(148,Math.max(49,innerWidth*.103),room/ratio,title.height+(innerWidth<760?6:16)));
  canvas.hidden=height<36;canvas.style.display=canvas.hidden?'none':'block';
  if(canvas.hidden)return;
  width=Math.ceil(height*ratio);
  canvas.width=2*width;canvas.height=2*height;ctx.scale(2,2);
  Object.assign(canvas.style,{width:width+'px',height:height+'px',right:style.paddingRight,
   top:(h.offsetTop+(h.offsetHeight-height)/2)+'px'});
  if(!mini||small!==(innerWidth<500)){
   small=innerWidth<500;mini=window.MofeadLivingFlow.miniature(shape,small);
  }
  canvas.setAttribute('aria-label',root.lang==='zh-CN'?'拖动或按方向键旋转，点击散开粒子':shape+' particles. Drag or use arrow keys to rotate. Press to scatter.');
  canvas.dataset.shape=shape;canvas.dataset.points=mini.count;
  render(performance.now());schedule();
 }
 layout();
 enter=!travel()&&intro&&!canvas.hidden;
 first=performance.now();render(first);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(canvas);
 document.addEventListener('visibilitychange',schedule);
 document.fonts.ready.then(layout);
 addEventListener('resize',layout);
 reduce.addEventListener('change',()=>{enter=false;scatter=-Infinity;vx=vy=0;layout()});
 new MutationObserver(layout).observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
})();
