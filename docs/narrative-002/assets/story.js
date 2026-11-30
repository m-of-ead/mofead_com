(async()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),root=document.documentElement,stage=$('#stage'),canvas=$('#field'),d=JSON.parse($('#object-data').textContent),mq=matchMedia('(prefers-reduced-motion: reduce)');
const acts=[
{name:'Container',lines:[['One','idea.'],['One','page.']],accent:[1,1],n:'At M of EAD, we explore what humans and AI can think and create together. Start with a question: What if the web no longer needed a page? Publish it, and the idea and its appearance travel together.',next:'Break the frame',seconds:11},
{name:'Conflict',lines:[['The','page'],['became','the'],['boundary.']],accent:[2,0],n:'Imagine a person who wants to explore the idea, and an AI agent that needs the underlying text. If the page is our only expression, changing the experience means rebuilding the container.',next:'Release the idea',seconds:10},
{name:'Release',lines:[['What','if'],['the','idea'],['could','move?']],accent:[2,1],n:'Give the thought its own stable source: words, evidence and attribution. Then let the experience evolve around it.',next:'See two expressions',seconds:7},
{name:'Expression',lines:[['One','source.'],['Many','lives.']],accent:[1,1],n:'Try the same idea in two forms. Its wording stays fixed, even when the medium changes.',next:'Check the evidence',seconds:13},
{name:'Evidence',lines:[['Not','just'],['a','metaphor.']],accent:[1,1],n:'Two documented capabilities suggest that presentation and accessible content need not be the same thing.',next:'Ask what remains',seconds:15},
{name:'Question',lines:[['Change','the'],['experience.'],['Keep','the','meaning.']],accent:[2,2],n:d.claims[3].text,next:'Replay',seconds:10}];
// Provisional palette roles (not fixed universal color meanings): cobalt = inquiry/continuity; coral = tension; citron = release; lilac = reflection/evidence. Related violet/blue hues express the alternate lens.
const colors=[['#2420ce','#6651ff','#ba92ff','#efff57','#f9f8ef'],['#ff633a','#e52d6d','#ffb044','#fff394','#4521cf'],['#dcf979','#99e72e','#4428f0','#20b5d1','#2420ce'],['#3c28ef','#8d43ff','#f45fa5','#e9ff52','#f8f6ed'],['#e5dfff','#ad99ff','#ff835a','#4726ef','#27169c'],['#2420ce','#7f46ff','#ef76cf','#dfff50','#f9f8ef']];
const machine=['#0d174b','#144ddc','#32aeff','#77faff','#c8f3ff'];let ctx,act=0,lens='human',paused=mq.matches,reading=false,auto=false,raf=0,last=0,time=0,entered=0,W=0,H=0,DPR=1,px=.66,py=.5,tx=.66,ty=.5,anims=[],transitionFrom=0,fromAct=0;
const tau=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>t*t*(3-2*t);
function status(s){$('#status').textContent=s}
function faceName(f){return f.family.replace(/["']/g,'')}
async function fonts(){const deadline=performance.now()+12000;let timeout;await Promise.race([new Promise((_,rej)=>timeout=setTimeout(()=>rej(Error('Brand font deadline')),12000)),(async()=>{while(performance.now()<deadline){const fs=Array.from(document.fonts||[]);if(['Bricolage','Instrument'].every(n=>fs.some(f=>faceName(f)===n))){await Promise.all([['Bricolage','590 32px Bricolage'],['Instrument','italic 400 32px Instrument']].map(async([name,spec])=>{const f=fs.find(f=>faceName(f)===name);await f.load();const m=await document.fonts.load(spec,'One idea. One page.');if(f.status!=='loaded'||!m.some(x=>faceName(x)===name&&x.status==='loaded'))throw Error('Font not ready '+name)}));return}await new Promise(r=>setTimeout(r,60))}throw Error('Missing declared typeface')})()]).finally(()=>clearTimeout(timeout))}
function pathLine(fn,n=60){ctx.beginPath();for(let j=0;j<=n;j++){const [x,y]=fn(j/n);j?ctx.lineTo(x,y):ctx.moveTo(x,y)}}
function fit(){const h=$('#headline');h.style.fontSize='';let size=parseFloat(getComputedStyle(h).fontSize),largest=0;$$('#headline .line').forEach(line=>{largest=Math.max(largest,line.scrollWidth)});const avail=h.clientWidth;if(largest>avail+1)h.style.fontSize=Math.max(28,size*avail/largest*.965)+'px'}
// Measure the real visual viewport, not screen.height; don't reflow a pinch-zoomed page.
const viewport=window.visualViewport,space=$('#space');
let resizeFrame=0,viewHeight=0,viewWidth=0;
function measureViewport(){
 const scale=viewport?.scale||1;
 if(Math.abs(scale-1)>.035 && viewHeight)return;
 const h=Math.max(1,Math.floor(viewport?.height||window.innerHeight||document.documentElement.clientHeight));
 const w=Math.max(1,Math.floor(viewport?.width||document.documentElement.clientWidth||window.innerWidth));
 if(h===viewHeight&&w===viewWidth)return;
 viewHeight=h;viewWidth=w;
 stage.style.setProperty('--view-height',h+'px');
 stage.style.setProperty('--headline-limit',Math.max(33,Math.min(w<=760?105:110,h*(w<=760?.095:.135)))+'px');
 stage.dataset.viewportHeight=String(h);stage.dataset.viewportWidth=String(w);
 stage.dataset.short=String(h<710);
}
function resize(){
 measureViewport();if(reading||!ctx)return;
 fit();
 const r=stage.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);
 DPR=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1800000/(W*H)));
 const bw=Math.max(1,Math.round(W*DPR)),bh=Math.max(1,Math.round(H*DPR));
 if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
 ctx.setTransform(DPR,0,0,DPR,0,0);draw();refreshScrollState();
}
function refreshScrollState(){
 const max=Math.max(0,space.scrollHeight-space.clientHeight),top=clamp(space.scrollTop,0,max);
 space.dataset.overflow=String(max>4);
 const hint=$('.swipe-hint');if(hint)hint.textContent=max>4&&top<max-4?'Scroll ↓':'Swipe ↑↓';
}
function scheduleResize(){if(resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})}
// Native scroll is preserved inside a long chapter. Only a deliberate vertical gesture
// starting at the relevant boundary advances the story. No preventDefault or global touch capture.
let gesture=null,lastSwipe=-Infinity;
function touchStart(e){
 gesture=null;
 if(reading||e.touches.length!==1||Math.abs((viewport?.scale||1)-1)>.035||e.target.closest('button,a,input,textarea,select,summary,pre,[contenteditable=true]'))return;
 const t=e.touches[0],max=Math.max(0,space.scrollHeight-space.clientHeight),top=clamp(space.scrollTop,0,max);
 // Keep browser edge gestures available.
 if(t.clientX<15||t.clientX>viewWidth-15)return;
 gesture={id:t.identifier,x:t.clientX,y:t.clientY,top,max,at:performance.now(),act};
}
function touchMove(e){if(e.touches.length!==1)gesture=null}
function touchEnd(e){
 const g=gesture;gesture=null;
 if(!g||reading||g.act!==act||e.touches.length||Math.abs((viewport?.scale||1)-1)>.035)return;
 const t=Array.from(e.changedTouches).find(x=>x.identifier===g.id);
 if(!t)return;
 const dx=t.clientX-g.x,dy=t.clientY-g.y,now=performance.now();
 if(Math.abs(dy)<48||Math.abs(dy)<Math.abs(dx)*1.35||now-g.at>1100||now-lastSwipe<300||window.getSelection()?.toString())return;
 const dir=dy<0?1:-1;
 const max=Math.max(0,space.scrollHeight-space.clientHeight);
 const top=clamp(space.scrollTop,0,max);
 // If the gesture actually scrolled content, it was a reading gesture, not a page turn.
 if(Math.abs(top-g.top)>5)return;
 const edge=dir>0?g.top>=g.max-4&&top>=max-4:g.top<=4&&top<=4;
 if(!edge)return;
 const next=act+dir;
 if(next<0||next>=acts.length)return;
 lastSwipe=now;setAuto(false);go(next);
}
function bindViewportAndSwipe(){
 window.addEventListener('resize',scheduleResize,{passive:true});
 viewport?.addEventListener('resize',scheduleResize,{passive:true});
 viewport?.addEventListener('scroll',scheduleResize,{passive:true});
 space.addEventListener('scroll',refreshScrollState,{passive:true});
 space.addEventListener('touchstart',touchStart,{passive:true});
 space.addEventListener('touchmove',touchMove,{passive:true});
 space.addEventListener('touchend',touchEnd,{passive:true});
 space.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
}

function backdrop(p){ctx.fillStyle=p[0];ctx.fillRect(0,0,W,H);let g=ctx.createRadialGradient(W*(.68+.08*Math.sin(time*.19)),H*.55,0,W*.72,H*.5,Math.max(W,H)*.82);g.addColorStop(0,p[1]);g.addColorStop(.57,p[0]);g.addColorStop(1,p[0]);ctx.fillStyle=g;ctx.globalAlpha=.9;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
function draw(){if(!ctx||!W||!H||reading)return;const p=act===3&&lens==='machine'?machine:colors[act];ctx.setTransform(DPR,0,0,DPR,0,0);backdrop(p);const s=Math.min(W,H),small=W<760,cx=W*(small?.86:.78)+(px-.66)*s*.28,cy=H*(.53+(py-.5)*.12),tr=paused?1:smooth(clamp((time-transitionFrom)/1.35,0,1)),a=time*.59;
// The same time-varying material takes a different topology as the story unfolds.
const bands=small?24:48;const geometry=(u,v,which)=>{const mag=which===0?.94:which===1?.85:which===2?1.35:which===3?1.02:which===4?.92:1.12;const spread=s*(small?.30:.42)*mag;let t=(u-.5)*2.65,xx,yy,breathe=.12*Math.sin(a+u*3)+.06*Math.sin(a*1.8-v*4);if(which===0){xx=cx+s*(.24*t+.27*Math.sin(t*1.35+a*.38))+spread*v*(.35+.65*Math.cos(t*1.8+a*.45));yy=cy+s*t*.54+spread*v*Math.sin(t*2.1+a*.44)}else if(which===1){xx=cx+s*.42*t+spread*v*Math.cos(t*2+a*.45);yy=cy+s*.47*Math.sin(t*1.6)+spread*v*Math.sin(t*2.4+a*.45)}else if(which===2){xx=cx+s*.68*Math.sin(t*.93)+spread*v*Math.cos(t*2-a*.5);yy=cy+s*.46*t+spread*v*(.8*Math.sin(t*2.1+a)+.2)}else if(which===3){const side=v<0?-1:1;xx=cx+s*(.42*t+side*Math.pow(Math.abs(u-.08),1.7)*.38)+spread*v*.54;yy=cy+s*(.42*t+side*Math.pow(u,2)*.58)+spread*v*Math.sin(t*2+a)}else if(which===4){const ang=u*tau*.91+a*.15;xx=cx+s*(.52+v*.18)*Math.sin(ang+v*.5);yy=cy+s*(.54+v*.22)*Math.cos(ang)}else{xx=cx+s*.45*t+spread*v*Math.cos(t*2+a*.5);yy=cy+s*.47*Math.sin(t*.9)+spread*v*Math.sin(t*2.2+a*.5)}return [xx+breathe*s*.18,yy+breathe*s*.12]};
const get=(u,v)=>{const q=geometry(u,v,act);if(tr>=1||fromAct===act)return q;const f=geometry(u,v,fromAct);return [f[0]+(q[0]-f[0])*tr,f[1]+(q[1]-f[1])*tr]};

ctx.save();for(let j=0;j<bands;j++){const v=-1+j/bands*2,v2=-1+(j+1)/bands*2,grad=ctx.createLinearGradient(W*.3,H*.12,W,H*.9);const c=j%17===0?p[3]:j%9===0?p[4]:j%4===0?p[2]:p[1];grad.addColorStop(0,p[0]);grad.addColorStop(.24,p[1]);grad.addColorStop(.50,c);grad.addColorStop(.66,j%5===0?p[3]:p[2]);grad.addColorStop(1,p[0]);pathLine(u=>get(u,v));for(let k=60;k>=0;k--){const q=get(k/60,v2);ctx.lineTo(q[0],q[1])}ctx.closePath();ctx.fillStyle=grad;ctx.globalAlpha=(.46+.49*Math.sin(Math.PI*j/bands))*(.65+.35*tr);ctx.fill()}
for(let i=0;i<=bands;i++){pathLine(u=>get(u,-1+2*i/bands));ctx.globalAlpha=(i%9===0?.76:.21)*(.55+.45*tr);ctx.lineWidth=i%9===0?1.7:.65;ctx.strokeStyle=i%9===0?p[3]:p[4];ctx.stroke()}ctx.restore();ctx.save();for(let i=0;i<(small?9:16);i++){let k=i/(small?9:16);pathLine(u=>[W*(u*1.2-.1),H*(.94-k*.48-.29*Math.sin(u*2.7+a*.33+k*1.9))],50);ctx.strokeStyle=p[act===2?4:3];ctx.lineWidth=i%7===0?1.2:.6;ctx.globalAlpha=i%7===0?.35:.1;ctx.stroke()}ctx.restore();
const scrim=ctx.createLinearGradient(0,0,W,0);scrim.addColorStop(0,p[0]);scrim.addColorStop(small?.40:.24,p[0]);scrim.addColorStop(small?.82:.61,p[0]+'b0');scrim.addColorStop(1,p[0]+'00');ctx.fillStyle=scrim;ctx.fillRect(0,0,W,H);// Literal containment turns into four opening edges and then disappears; this is a story device, not a decorative border.
if(act<2||(fromAct<2&&tr<1)){const release=act===0?0:act===1?.22+.48*tr:tr;const alpha=act<2?1:1-tr;const fw=s*(small?.34:.39),fh=s*(small?.46:.54),ang=-.18+.10*Math.sin(a*.5);ctx.save();ctx.translate(cx,cy);ctx.rotate(ang);ctx.strokeStyle=act===1?'#392078':p[3];ctx.lineWidth=small?1.7:2.2;ctx.globalAlpha=.84*alpha;const corners=[[-fw/2,-fh/2],[fw/2,-fh/2],[fw/2,fh/2],[-fw/2,fh/2]];for(let k=0;k<4;k++){const u=corners[k],v=corners[(k+1)%4],off=release*fw*.72;const nx=(u[0]+v[0])/fw,ny=(u[1]+v[1])/fh;ctx.beginPath();ctx.moveTo(u[0]+off*nx,u[1]+off*ny);ctx.quadraticCurveTo((u[0]+v[0])/2+off*nx+(act===0?0:Math.sin(a+k)*off*.35),(u[1]+v[1])/2+off*ny,v[0]+off*nx,v[1]+off*ny);ctx.stroke()}ctx.restore()}
const q=get(.13+(time*.065)%.74,.61);ctx.fillStyle=p[3];ctx.beginPath();ctx.arc(q[0],q[1],small?4:6,0,tau);ctx.fill()}
function frame(now){raf=0;if(paused||reading||document.hidden)return;if(!last)last=now;const dt=Math.min(.09,(now-last)/1000);if(dt>=.032){time+=dt;last=now;px+=(tx-px)*.09;py+=(ty-py)*.09;draw();if(auto&&time-entered>=acts[act].seconds){if(act===5)setAuto(false);else go(act+1)}}if(!raf)raf=requestAnimationFrame(frame)}
function sync(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!paused&&!reading&&!document.hidden)raf=requestAnimationFrame(frame)}
function settle(){anims.forEach(a=>{try{a.cancel()}catch{}});anims=[]}
// A coherent motion grammar: preserve the already typeset phrase; no width, weight, rotation or scale animation.
let firstEntrance=true;
function kinetic(){
 settle();
 const first=firstEntrance;firstEntrance=false;
 if(paused||mq.matches||!Element.prototype.animate)return;
 const lines=$$('#headline .line'), compact=innerWidth<=760;
 const rise=compact?12:20, direction=act<fromAct?-1:1;
 const curve='cubic-bezier(.22,.68,.32,1)';
 // Opening static text is already visible: avoid a flash back to invisible after fonts load.
 // The next phrase arrives in the same direction with overlapping timing.
 lines.forEach((line,i)=>{
   const travel=first?rise*.48:rise;
   const offset=first?0:i*95;
   const a=line.animate([
      {transform:'translateY('+(direction*travel)+'px)',opacity:first?.76:.10},
      {transform:'translateY(0px)',opacity:1}
   ],{duration:first?560:690,delay:offset,easing:curve,fill:'backwards'});
   anims.push(a);
 });
 const textDelay=first?40:Math.min(240,Math.max(90,(lines.length-1)*95+70));
 const targets=[$('#narration'),...['#branch','#expression','#evidence'].map($).filter(x=>!x.hidden)];
 targets.forEach((n,i)=>{
    anims.push(n.animate([{opacity:first?.82:.2,transform:'translateY('+(compact?5:8)+'px)'},{opacity:1,transform:'translateY(0px)'}],{duration:480,delay:textDelay+i*65,easing:curve,fill:'backwards'}));
 });
}
function expression(){stage.dataset.lens=lens;$$('#branch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lens===lens)));const el=$('#expression');el.replaceChildren();if(lens==='human'){const p=document.createElement('p');p.textContent=d.summary;el.append(p)}else{const pre=document.createElement('pre');pre.textContent='# '+d.title+'\n\n'+d.summary;el.append(pre);const a=document.createElement('a');a.href=$('#source .links a').href;a.download='object.md';a.textContent='Read the complete Markdown ↗';el.append(a)}draw();scheduleResize()}
function evidence(){const el=$('#evidence');el.replaceChildren();d.claims.slice(0,2).forEach(c=>{const section=document.createElement('section'),small=document.createElement('small'),p=document.createElement('p'),a=document.createElement('a'),s=d.sources.find(x=>x.id===c.source);small.textContent=c.kind;p.textContent=c.text;a.href=s.url;a.textContent=s.title+' ↗';section.append(small,p,a);el.append(section)})}
function render(){const a=acts[act];stage.dataset.act=String(act);$('#headline').replaceChildren();a.lines.forEach((line,j)=>{const span=document.createElement('span');span.className='line';line.forEach((word,i)=>{if(i)span.append(' ');let s=document.createElement('span');s.className='word'+(a.accent[0]===j&&a.accent[1]===i?' accent':'');s.textContent=word;span.append(s)});$('#headline').append(span)});$('#headline').setAttribute('aria-label',a.lines.flat().join(' '));$('#narration').textContent=a.n;$('#branch').hidden=act!==3;$('#expression').hidden=act!==3;$('#evidence').hidden=act!==4;if(act===3)expression();if(act===4)evidence();$('#count').textContent=String(act+1).padStart(2,'0')+' / 06';$('#next').firstChild.textContent=a.next+' ';$('#prev').disabled=act===0;$$('#timeline button').forEach((b,i)=>{if(i===act)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});fit();resize();kinetic();status(a.name+'. '+a.n);entered=time;}
function go(i,change=true){if(!Number.isInteger(i)||i<0||i>5)return;fromAct=act;act=i;transitionFrom=time;reading=false;root.classList.remove('reading');if(change)try{history.pushState(null,'','#act-'+act)}catch{};scrollTo(0,0);space.scrollTop=0;render();space.scrollTop=0;refreshScrollState();sync()}
function read(){setAuto(false);reading=true;settle();root.classList.add('reading');sync();try{history.pushState(null,'','#source')}catch{};scrollTo(0,0);$('#source h2').setAttribute('tabindex','-1');$('#source h2').focus({preventScroll:true})}
function fromHash(){if(location.hash==='#source'||/^#claim-/.test(location.hash)){reading=true;root.classList.add('reading');sync();if(location.hash!=='#source')document.querySelector(location.hash)?.scrollIntoView();return}const m=location.hash.match(/^#act-([0-5])$/);go(m?+m[1]:0,false)}
// The visual icon and semantic next action come from the same state.
function playbackControl(id,playing,subject){
 const b=$('#'+id),label=(playing?'Pause ':'Play ')+subject;
 b.dataset.state=playing?'playing':'paused';
 b.dataset.action=playing?'pause':'play';
 b.setAttribute('aria-label',label);b.title=label;
 $('#'+id+'-label').textContent=label;
}
function setMotion(v){paused=v;root.classList.toggle('paused',v);playbackControl('pause',!v,'motion');if(v){settle();setAuto(false);draw()}sync()}
function setAuto(v){auto=v&&!paused&&!mq.matches;playbackControl('auto',auto,'story');if(auto){if(act===5)go(0);entered=time;sync()}}
function init(){ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');acts.forEach((a,i)=>{const b=document.createElement('button');b.setAttribute('aria-label',`Chapter ${i+1}: ${a.name}`);b.onclick=()=>{setAuto(false);go(i)};$('#timeline').append(b)});$('#pause').hidden=false;$('#navigation').hidden=false;measureViewport();root.classList.add('ready');root.dataset.ready='ready';root.dataset.init='interactive';$('#next').onclick=()=>{setAuto(false);go((act+1)%6)};$('#prev').onclick=()=>{setAuto(false);go(Math.max(0,act-1))};$('#pause').onclick=()=>setMotion(!paused);$('#auto').onclick=()=>{if(paused&&!mq.matches)setMotion(false);setAuto(!auto)};$('#auto').disabled=mq.matches;$$('#branch button').forEach(b=>b.onclick=()=>{lens=b.dataset.lens;expression();status(lens+' expression of the same source.')});$('#read').onclick=e=>{e.preventDefault();read()};$('.backlink').onclick=e=>{e.preventDefault();go(act)};$('.brand').onclick=e=>{e.preventDefault();setAuto(false);go(0)};window.addEventListener('hashchange',fromHash);window.addEventListener('popstate',fromHash);bindViewportAndSwipe();stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();tx=clamp((e.clientX-r.left)/Math.max(1,W),0,1);ty=clamp((e.clientY-r.top)/Math.max(1,H),0,1)});document.addEventListener('keydown',e=>{if(reading||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setAuto(false);go(clamp(act+(e.key==='ArrowRight'?1:-1),0,5))});mq.addEventListener?.('change',e=>{$('#auto').disabled=e.matches;setMotion(e.matches)});document.addEventListener('visibilitychange',()=>{if(document.hidden)anims.forEach(a=>{if(a.playState==='running')a.pause()});else if(!paused)anims.forEach(a=>{if(a.playState==='paused')a.play()});sync()});setMotion(paused);fromHash();resize()}
$('#retry').onclick=()=>location.reload();
try{
 measureViewport();root.dataset.ready='pending';root.dataset.init='font-loading';
 $('#hint').firstChild.textContent='Preparing live typography and motion… ';
 await fonts();root.dataset.init='fonts-ready';init();
}catch(e){
 root.classList.remove('ready');root.dataset.ready='failed';root.dataset.initError=String(e.message||e);
 $('#hint').firstChild.textContent='Static view · Live startup failed ('+root.dataset.init+'). ';
 $('#retry').hidden=false;console.warn('[M of EAD]',root.dataset.initError);
}
})();
