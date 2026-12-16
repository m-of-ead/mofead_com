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
 if(home){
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
 // Project a small family of contours from each of the three surfaces.
 const canvas=document.createElement('canvas');
 canvas.className='section-trace';canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const pi=Math.PI, sin=Math.sin,cos=Math.cos;
 const curves=[];
 function curve(fn,weight=1,steps=90){
  curves.push({weight,points:Array.from({length:steps+1},(_,i)=>fn(i/steps))});
 }
 if(section==='explore'){
  const rotate=(x,y)=>[.86*x-.51*y,.51*x+.86*y];
  for(let i=0;i<=4;i++)curve(t=>rotate(.88*cos(t*2*pi)*sin(i*pi/8),.88*sin(t*2*pi)),i===4?1:.46);
  for(let i=-3;i<=3;i++)curve(t=>rotate(.88*cos(i*pi/8)*cos(t*2*pi),.88*sin(i*pi/8)+.14*cos(i*pi/8)*sin(t*2*pi)),.52);
 }else if(section==='ai'){
  for(let j=-6;j<=6;j++)curve(t=>{
   const a=t*2*pi,v=j*.038;
   return [1.5*cos(a)+v*cos(a/2)*sin(a),.595*sin(2*a)-.14*cos(a)+v*sin(a/2)];
  },Math.abs(j)===6?1:.52,156);
 }else{
  const project=(x,y,z)=>[.79*(x-z),.425*(x+z-1)-.95*(y-.5)];
  for(let k=0;k<=6;k++){
   const v=k/6,w=k===0||k===6?1:.45;
   for(const fn of [t=>project(v,1,t),t=>project(t,1,v),t=>project(1,v,t),t=>project(1,t,v),t=>project(t,v,1),t=>project(v,t,1)])curve(fn,w,12);
  }
 }
 let raf=0,began=0,ink,accent;
 function paint(time){
  const t=began?Math.min(1,Math.max(0,(time-began)/1000)):1;
  const size=canvas.height/2;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.translate(canvas.width/2,size);ctx.scale(size,size);
  ctx.lineCap='round';ctx.lineJoin='round';
  const stroke=(points,n=points.length)=>{
   ctx.beginPath();for(let i=0;i<n;i++)ctx.lineTo(...points[i]);ctx.stroke();
  };
  curves.forEach(({points,weight},i)=>{
   const p=1-Math.pow(1-Math.min(1,Math.max(0,(t-i/curves.length*.23)/.77)),3);
   ctx.strokeStyle=ink;ctx.lineWidth=1.5/size;ctx.globalAlpha=.52*weight;
   stroke(points,Math.floor(p*points.length));
  });
  const path=curves[section==='design'?0:section==='explore'?4:curves.length-1].points;
  const index=Math.floor((path.length-1)*(1-(1-t)**2));
  ctx.globalAlpha=1;ctx.fillStyle=ctx.strokeStyle=accent;ctx.lineWidth=2.6/size;
  stroke(path.slice(Math.max(0,index-Math.ceil(path.length*.145)),index+1));
  ctx.beginPath();ctx.arc(...path[index],Math.max(.031,4.6/size),0,2*pi);ctx.fill();
  if(t<1)raf=requestAnimationFrame(paint);
 }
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
  const height=Math.floor(Math.min(148,Math.max(46,innerWidth*.103),room/ratio,title.height+(innerWidth<760?6:16)));
  canvas.hidden=height<36;canvas.style.display=canvas.hidden?'none':'block';
  if(canvas.hidden)return;
  const width=Math.ceil(height*ratio);
  canvas.width=2*width;canvas.height=2*height;
  Object.assign(canvas.style,{width:width+'px',height:height+'px',right:style.paddingRight,
   top:(h.offsetTop+(h.offsetHeight-height)/2)+'px'});
  const css=getComputedStyle(root);
  ink=css.getPropertyValue('--shell-fg').trim();accent=css.getPropertyValue('--shell-accent').trim();
  cancelAnimationFrame(raf);paint(performance.now());
 }
 function draw(animate){
  began=animate&&!reduce.matches?performance.now():0;
  layout();
 }
 draw(intro);
 document.fonts.ready.then(layout);
 addEventListener('resize',layout);
 addEventListener('pageshow',e=>{if(e.persisted)draw(false)});
 reduce.addEventListener('change',()=>draw(false));
 new MutationObserver(()=>draw(false)).observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
})();
