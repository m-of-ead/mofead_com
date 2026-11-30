document.documentElement.dataset.ready='pending';

(async()=>{
const root=document.documentElement,$=s=>document.querySelector(s),d=JSON.parse($('#object-data').textContent);
root.dataset.init='font-loading';
let deadline;$('#retry').onclick=()=>location.reload();
function fail(stage,error){
  root.dataset.ready='failed';root.dataset.init=stage;
  root.dataset.initError=String(error?.message||error).slice(0,160);
  $('#gate-text').textContent='Static view · '+(stage==='font-failed'?'Brand font unavailable.':'Live initialization unavailable.')+' Topics still work.';
  console.warn('[Thoughtfield]',stage,root.dataset.initError);
}
try{
  // Only wait for the two actual declared faces, not every font/layout task in the document.
  if(!document.fonts)throw Error('FontFaceSet unavailable');
  await Promise.race([
    Promise.all([['Bricolage','420 32px Bricolage'],['Instrument','italic 400 32px Instrument']].map(async([family,spec])=>{
      const face=Array.from(document.fonts).find(f=>f.family.replace(/["']/g,'')===family);
      if(!face)throw Error('Missing declared '+family);
      await face.load();
      if(face.status!=='loaded')throw Error('Face not loaded: '+family);
      const matched=await document.fonts.load(spec,'An idea, rather than the idea itself.');
      if(!matched.some(f=>f===face&&f.status==='loaded'))throw Error('Face does not match: '+family);
    })),
    new Promise((_,reject)=>deadline=setTimeout(()=>reject(Error('Required brand fonts timed out')),8000))
  ]);
  root.dataset.init='fonts-ready';
}catch(e){fail('font-failed',e);return}finally{clearTimeout(deadline)}
const field=$('#field'),canvas=$('#canvas'),ctx=canvas.getContext('2d',{alpha:true}),mq=matchMedia('(prefers-reduced-motion: reduce)');if(!ctx){fail('canvas-failed',Error('Canvas unavailable'));return}root.dataset.init='canvas-ready';const tau=Math.PI*2,step=tau/5;
const label=['The idea','Search','Markdown','Hypothesis','Open question'];const src=new Map(d.sources.map(s=>[s.id,s]));const objects=[{kind:'An open inquiry',html:'A page can be one expression of <em>an idea,</em> rather than the idea itself.',text:d.summary.split('. ',1)[0]+'.',note:d.summary.slice(d.summary.indexOf('. ')+2)},...d.claims.map(c=>({kind:c.kind,text:c.text,ref:src.get(c.source)}))];const buttons=[];let idx=0,angle=0,target=0,from=0,started=0,raf=0,lastPaint=0,paused=mq.matches,phase=0,orientation=.24,drag=null,reading=false,W=0,H=0,DPR=1;
for(let i=0;i<5;i++){const b=document.createElement('button');b.className='node';b.dataset.index=String(i);b.innerHTML='<span class="dot" aria-hidden="true"></span><span></span>';b.lastElementChild.textContent=label[i];b.setAttribute('aria-label','Explore '+label[i]);b.setAttribute('aria-pressed','false');b.onclick=()=>select(i);$('#nodes').append(b);buttons.push(b)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}function mod(i,n){return ((i%n)+n)%n}function rel(i,a){return (i*step-a)}
function layout(){const r=field.getBoundingClientRect();W=r.width;H=r.height;const full=$('#world').getBoundingClientRect();DPR=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(full.width*DPR);canvas.height=Math.round(full.height*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);draw()}
function nodes(){const small=W<721;buttons.forEach((b,i)=>{const a=rel(i,angle),co=Math.cos(a),si=Math.sin(a);const x=small?W*(.5+.335*si):W*(.5+.386*si);const y=small?H*(.5+.36*Math.tanh(co*3.3)):H*(.5+.365*co);const active=i===idx;b.style.setProperty('--x',clamp(x,b.offsetWidth/2+9,W-b.offsetWidth/2-9)+'px');b.style.setProperty('--y',clamp(y,24,H-24)+'px');b.setAttribute('aria-pressed',String(active));b.style.opacity=String(.93+.07*Math.max(0,co));})}
// A continuous parametric ribbon. The same camera angle governs all semantic positions.
const palette=[[224,229,242],[111,136,207],[36,59,152],[196,205,230],[252,250,244]];function mix(a,b,t){return a.map((x,i)=>Math.round(x+(b[i]-x)*clamp(t,0,1)))}function color(p){return 'rgb('+p.join(',')+')'}
function draw(){if(reading||!W||!H)return;nodes();const cw=canvas.width/DPR,ch=canvas.height/DPR,cx=cw*.5,cy=ch*.5;ctx.clearRect(0,0,cw,ch);const small=W<721,rx=cw*(small?.51:.37),ry=ch*(small?.37:.35),width=Math.min(cw,ch)*(small?.068:.14);const steps=small?108:180,bands=small?12:18;const vertices=[];const turn=angle+orientation;const pulse=phase*.16;
function pt(t,v){const a=t+turn,tw=t*2.0+orientation+angle*.45+pulse;const wave=Math.sin(t*3+turn)*.10;const z=Math.sin(t+turn)*width*.42+v*width*Math.sin(tw)*.67;const rX=rx*(1+wave)+v*width*Math.cos(tw),rY=ry*(1+wave*.55)+v*width*Math.cos(tw)*.68;const depth=1+z/1500;return [cx+Math.sin(a)*rX*depth,cy+Math.cos(a)*rY*depth,z]}
for(let j=0;j<steps;j++){let t=j/steps*tau,t2=(j+1)/steps*tau;for(let k=0;k<bands;k++){let v=-.5+k/bands,v2=-.5+(k+1)/bands,p=[pt(t,v),pt(t2,v),pt(t2,v2),pt(t,v2)],z=p.reduce((a,b)=>a+b[2],0)/4;let f=(v+.5),shade=.5+.5*Math.cos(t*2+turn+f*5.4),c=mix(palette[0],palette[1],.24+shade*.63);c=mix(c,palette[2],Math.pow(shade,7)*.57);const highlight=Math.exp(-Math.pow((f-(.72+.14*Math.sin(t*2+turn)))*15,2));c=mix(c,palette[4],highlight*.82);if(f<.07)c=mix(c,palette[3],.55);vertices.push({p,z,c});}}
vertices.sort((a,b)=>a.z-b.z);ctx.save();ctx.globalAlpha=.91;for(const {p,c} of vertices){ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(v=>ctx.lineTo(v[0],v[1]));ctx.closePath();ctx.fillStyle=color(c);ctx.fill();ctx.strokeStyle=color(c);ctx.lineWidth=.65;ctx.stroke()}ctx.restore();
// A few fine traces connect the optical material to the trajectory rather than fill the reading area.
for(const offset of [-.54,.54,.70]){ctx.beginPath();for(let j=0;j<=steps;j++){const p=pt(j/steps*tau,offset);j?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}ctx.strokeStyle=offset===.70?'rgba(79,96,153,.24)':'rgba(255,255,255,.82)';ctx.lineWidth=offset===.70?.75:1.0;ctx.stroke()}}
function showText(){const o=objects[idx],t=$('#focus-title');$('#focus-kind').textContent=o.kind;t.classList.toggle('claim',idx!==0);if(idx===0)t.innerHTML=o.html;else t.textContent=o.text;$('#focus-note').textContent=o.note||'';$('#focus-note').hidden=!o.note;const a=$('#focus-ref');a.hidden=!o.ref;if(o.ref){a.href=o.ref.url;a.textContent=o.ref.title+' ↗'}const f=$('#focus');f.classList.remove('moving');if(!paused){void f.offsetWidth;f.classList.add('moving')}$('#announcement').textContent=label[idx]+'. '+o.text;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)))}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;started=0}
function request(){if(!raf&&!reading&&!document.hidden)raf=requestAnimationFrame(frame)}function frame(now){raf=0;if(reading||document.hidden)return;let moving=false;if(started){let u=clamp((now-started)/850,0,1);angle=from+(target-from)*(1-Math.pow(1-u,3));moving=u<1;if(!moving){started=0;angle=target}}if(now-lastPaint>=40){if(!paused)phase+=.022;draw();lastPaint=now}if((moving||!paused)&&!drag)request()}
function select(i){idx=mod(i,5);const base=idx*step,delta=Math.atan2(Math.sin(base-angle),Math.cos(base-angle));from=angle;target=angle+delta;started=paused?0:performance.now();if(paused)angle=target;showText();draw();if(!paused)request()}
function motion(v){paused=v;root.dataset.motion=v?'off':'on';$('#motion').textContent=v?'Motion off':'Motion on';$('#motion').setAttribute('aria-pressed',String(v));if(v){stop();angle=target;draw()}else request()}
function read(v,update=true){reading=v;root.dataset.reading=String(v);if(update){const h=v?'#source':'#field';if(location.hash!==h){try{history.pushState(null,'',h)}catch{location.hash=h}}}if(v){stop();$('#source h1').setAttribute('tabindex','-1');$('#source h1').focus({preventScroll:true});scrollTo(0,0)}else{scrollTo(0,0);layout();if(!paused)request();buttons[idx].focus({preventScroll:true})}}
function isSourceHash(){return location.hash==='#source'||/^#claim-[1-4]$/.test(location.hash)}function historySync(){const v=isSourceHash();if(v!==reading)read(v,false);if(v&&/^#claim-[1-4]$/.test(location.hash)){document.querySelector(location.hash)?.scrollIntoView({block:'start'})}}window.addEventListener('hashchange',historySync);window.addEventListener('popstate',historySync);
$('#home').onclick=()=>select(0);$('#read').onclick=e=>{e.preventDefault();read(true)};$('.skip').onclick=e=>{e.preventDefault();read(true)};$('#return').onclick=()=>read(false);$('#motion').onclick=()=>motion(!paused);$('#another').onclick=()=>{orientation=(orientation+.71)%tau;draw();$('#announcement').textContent='The field is reoriented. The source remains unchanged.'};mq.addEventListener?.('change',e=>motion(e.matches));window.addEventListener('resize',layout);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(!paused)request()});document.addEventListener('keydown',e=>{if(reading||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.altKey||e.metaKey||e.ctrlKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select(idx+(e.key==='ArrowRight'?1:-1))}});
field.addEventListener('pointerdown',e=>{if(e.target.closest('button,a')||e.button!==0)return;stop();drag={id:e.pointerId,x:e.clientX,a:angle};field.setPointerCapture(e.pointerId);field.classList.add('dragging')});field.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;angle=drag.a+(drag.x-e.clientX)/Math.max(W,1)*3.3;target=angle;draw()});function end(e){if(!drag||e.pointerId!==drag.id)return;drag=null;field.classList.remove('dragging');select(Math.round(angle/step))}field.addEventListener('pointerup',end);field.addEventListener('pointercancel',end);
root.dataset.init='first-frame';root.dataset.ready='ready';motion(paused);layout();select(0);root.dataset.init='interactive';if(isSourceHash()){read(true,false);if(/^#claim-[1-4]$/.test(location.hash))document.querySelector(location.hash)?.scrollIntoView({block:'start'})}
})().catch(error=>{const root=document.documentElement;root.dataset.initError=String(error?.message||error).slice(0,160);root.dataset.init='startup-failed';root.dataset.ready='failed';const n=document.getElementById('gate-text');if(n)n.textContent='Static view · Live initialization unavailable. Topics still work.';console.warn('[Thoughtfield]',root.dataset.init,root.dataset.initError);});