(()=>{'use strict';
const $=s=>document.querySelector(s),root=document.documentElement,exp=$('#experience'),scene=$('#scene'),space=$('#space'),data=JSON.parse($('#knowledge').textContent),mq=matchMedia('(prefers-reduced-motion: reduce)'),key='mofead:inquiry-003:v1';
const graph=JSON.parse($('#narrative-data').textContent),nodes=new Map(graph.nodes.map(n=>[n.id,n]));
const byId=(list,id)=>list.find(x=>x.id===id),goals=data.goals.map(x=>x.id),approaches=['topic','intent'],evidence=data.sources.map(x=>x.id);
let state={node:'start',goal:null,approach:null,asked:false,selected:null,attempts:{topic:[],intent:[]},complete:[],evidence:null,seen:[]},stack=[],paused=mq.matches,raf=0,last=0,time=0,W=0,H=0,dpr=1,ctx,reading=false,remembered=null,anim=null;
const copy=x=>JSON.parse(JSON.stringify(x));
function getMemory(){try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v&&v.version===1&&goals.includes(v.goal)&&Array.isArray(v.complete)&&v.complete.every(a=>approaches.includes(a))&&Array.isArray(v.seen)&&v.seen.every(s=>evidence.includes(s)))return {version:1,goal:v.goal,complete:[...new Set(v.complete)],seen:[...new Set(v.seen)]}}catch{}return null}
remembered=getMemory();
function remember(){const previous=getMemory();const v={version:1,goal:state.goal,complete:[...new Set([...(previous?.goal===state.goal?previous.complete:[]),...state.complete])],seen:[...new Set([...(previous?.seen||[]),...state.seen])]};
try{localStorage.setItem(key,JSON.stringify(v));remembered=v;status('Exploration saved on this browser.');return true}catch{status('Storage unavailable. Nothing saved.');return false}}
function clearMemory(){try{localStorage.removeItem(key);remembered=null;status('Saved exploration cleared.');return true}catch{status('Unable to clear browser storage.');return false}}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function status(text){$('#announce').textContent=text}
function choose(label,action,fn,desc){const b=el('button',undefined,'choice');b.type='button';b.dataset.choice=action;const labelBox=el('span',label);if(desc)labelBox.append(el('small',desc));b.append(labelBox,el('span','↗','arr'));b.lastChild.setAttribute('aria-hidden','true');b.onclick=fn;return b}
function choiceList(items){const n=el('div',undefined,'choices');for(const a of items)n.append(choose(...a));return n}
function story(title,body,context,em){const n=el('div',undefined,'story');if(context)n.append(el('p',context,'context'));const h=el('h1');h.append(document.createTextNode(title));if(em)h.append(document.createTextNode(' '),el('em',em));h.tabIndex=-1;n.append(h);if(body)n.append(el('p',body));return n}
function move(node,patch={}){if(!nodes.get(state.node)?.next.includes(node))throw Error('Invalid narrative edge '+state.node+' → '+node);stack.push(copy(state));state={...state,...patch,node};render(true)}
function restart(goal=null){stack=[];state={node:goal?'decision':'start',goal,approach:null,asked:false,selected:null,attempts:{topic:[],intent:[]},complete:[],evidence:null,seen:[]};render(true)}
function begin(goal){move('decision',{goal,approach:null,selected:null})}
function trial(approach){move('trial',{approach,selected:null})}
function detail(id){const tries=copy(state.attempts);tries[state.approach].push(id);const complete=id===state.goal?[...new Set([...state.complete,state.approach])]:state.complete;move('detail',{selected:id,attempts:tries,complete})}
function render(focus=false){
 if(anim)anim.cancel();scene.replaceChildren();const g=byId(data.goals,state.goal),a=byId(data.approaches,state.approach);
 exp.dataset.node=state.node;exp.dataset.goal=state.goal||'';exp.dataset.approach=state.approach||'';
 let world='start',n,options=[];
 switch(state.node){
 case 'start':
  n=story('What if the brief','A creative decision is waiting. You are designing for someone arriving in a city they have never visited. Choose what matters to them.','Beyond the Prompt','is wrong?');
  if(remembered){
    const old=byId(data.goals,remembered.goal),other=approaches.find(x=>!remembered.complete.includes(x));
    n.append(el('p','Last time you explored: '+old.label+'.','compact'));
    if(other)options.push(['Try the other approach','resume',()=>{restart(old.id);trial(other)},'Return to the same need with a different interface.']);
    else{const next=data.goals.find(x=>x.id!==old.id);options.push(['Explore a different need','resume',()=>restart(next.id),next.label]);}
    options.push(['Choose a new path','start',()=>move('goals')],['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  }else options.push(['Enter the exploration','start',()=>move('goals')]);
  n.append(choiceList(options));break;
 case 'goals':
  world='choice';n=story('You just arrived.','Central Station, Meridian — a fictional city. You have a saved address, low battery and little local knowledge. What matters first?');
  n.append(choiceList(data.goals.map(x=>[x.label,'goal-'+x.id,()=>begin(x.id)])));break;
 case 'decision':
  world='choice';n=story('One brief.','Design a mobile-first experience for someone finding their bearings in an unfamiliar city.','Your situation','Many possibilities.');
  n.append(el('p',g.situation));
  n.append(choiceList([['Build the guide','direct',()=>trial('topic'),'Start from the usual topic-led interpretation.'],['Question the brief','question',()=>move('challenge',{asked:true}),'Examine the underlying need before choosing.']]));break;
 case 'challenge':
  world='challenge';n=story('What are we really solving?',g.question,'A question from the collaborator');
  n.append(choiceList(data.approaches.map(x=>[x.name,'approach-'+x.id,()=>trial(x.id),x.description])));break;
 case 'trial':case 'detail':{
  world=state.approach;n=el('div',undefined,'trial');const left=story('Try your design.',g.task,'A working interface · Fictional sample data');left.append(el('p','Choose where you would look. Both designs have the same four information payloads.','compact'));n.append(left);
  const device=el('section',undefined,'device');device.dataset.approach=state.approach;device.setAttribute('aria-label',a.name+' prototype');device.append(el('p','MERIDIAN / CENTRAL STATION','mini'),el('h2',state.approach==='topic'?'Explore the city.':'What do you need right now?'));
  if(state.node==='trial'){
   const entry=el('div',undefined,'entry');data.goals.forEach(item=>entry.append(choose(item[state.approach==='topic'?'category':'intent'],'payload-'+item.id,()=>detail(item.id))));device.append(entry);
  }else{
   const item=byId(data.goals,state.selected),match=item.id===g.id,detailBox=el('div',undefined,'detail');detailBox.append(el('h3',item.title),el('p',item.body));device.append(detailBox);
   device.append(el('p',match?'You found the requested information.':'This information is available, but it is not the current task. Try another route.','feedback'));
   if(match){const opts=[];if(state.complete.length<2)opts.push(['Try the other interface','compare',()=>trial(approaches.find(x=>x!==state.approach))]);opts.push(['Explore the evidence','evidence',()=>move('reveal')]);device.append(choiceList(opts));}
   else device.append(choose('Back to choices','retry',()=>move('trial',{selected:null})));
  }
  n.append(device);break;}
 case 'reveal':{
  const s=byId(data.sources,graph.reveal.sourceId);n=story(graph.reveal.title,graph.reveal.lead,'An unexpected finding');n.append(el('p',s.text),el('p',s.limit,'compact'));const link=el('a',s.citation+' ↗','text-action');link.href=s.url;n.append(link,choiceList([[graph.reveal.nextLabel,'explore-lenses',()=>move('evidence')]]));break;}
 case 'evidence':
  world='evidence';n=story('What changed?','Your selected approach is not a universal answer. Which question should we examine next?','Choose a research lens');n.append(choiceList(data.sources.map(s=>[s.label,'evidence-'+s.id,()=>move('finding',{evidence:s.id,seen:[...new Set([...state.seen,s.id])]})])));break;
 case 'finding':{
  world='evidence';const s=byId(data.sources,state.evidence);n=story(s.title,s.text,'Research · '+s.citation);n.append(el('p',s.limit,'compact'));const a=el('a','Read the study ↗','text-action');a.href=s.url;n.append(a,choiceList([['Reflect on my choices','finish',()=>move('end')],['Explore another finding','other-evidence',()=>move('evidence')]]));break;}
 case 'end':{
  world='end';n=story('Your next question.',g.reflection,'A decision, not a score');n.className='outcome';const results=el('div',undefined,'decision');
  results.append(el('p','Need: '+g.label),el('p','Brief: '+(state.asked?'Questioned before choosing':'Used directly')));
  for(const id of approaches){if(state.attempts[id].length)results.append(el('p',byId(data.approaches,id).name+': '+state.attempts[id].length+' selection(s) · '+(state.complete.includes(id)?'task found':'not completed')))}
  if(state.evidence)results.append(el('p','Explored: '+byId(data.sources,state.evidence).label));
  n.append(results,el('p','These are your own choices, not a design-quality score. '+data.limitation,'compact'));
  options=[];if(state.complete.length<2)options.push(['Try the alternative','compare',()=>trial(approaches.find(x=>!state.complete.includes(x)))]);
  options.push(['Choose another perspective','other-evidence',()=>move('evidence')],['Remember this exploration','remember',()=>{if(remember()){const b=scene.querySelector('[data-choice=remember]');b.textContent='Saved on this browser';b.disabled=true}}],['Start a new exploration','restart',()=>restart()]);
  if(remembered)options.push(['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  n.append(choiceList(options));const related=el('a','Explore a related inquiry: Beyond the Page ↗','text-action');related.href='../narrative-002/';n.append(related);break;}
 default:restart();return;
 }
 const configured=nodes.get(state.node);exp.dataset.world=configured.world==='approach'?state.approach:configured.world;exp.dataset.role=configured.role;scene.append(n);space.scrollTop=0;$('#back').disabled=!stack.length;const trail=$('#trail');trail.replaceChildren();const count=Math.min(12,stack.length+1);for(let i=0;i<count;i++)trail.append(el('span'));trail.setAttribute('aria-label','Your path: '+[...stack.map(x=>x.node),state.node].join(' → '));status('Exploring '+state.node);
 if(focus){const h=scene.querySelector('h1');h?.focus({preventScroll:true})}
 if(!paused&&!mq.matches&&scene.animate)anim=scene.animate([{opacity:.25,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:480,easing:'cubic-bezier(.22,.68,.32,1)'});
 resize();
}
function measure(){const v=visualViewport;if(v&&Math.abs(v.scale-1)>.035)return;exp.style.setProperty('--view-height',Math.floor(v?.height||innerHeight)+'px')}
function resize(){measure();if(!ctx||reading)return;const r=exp.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1400000/(W*H)));const c=$('#field');const w=Math.round(W*dpr),h=Math.round(H*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h}draw()}
function draw(){if(!ctx||!W||!H||reading)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);const w=exp.dataset.world,accent=['start','end'].includes(w)?'#dcf979':['challenge'].includes(w)?'#2716be':'#5131e7',color=['start','end'].includes(w)?'#b8a2ff':'#ff845b';const seed=(goals.indexOf(state.goal)+2)*.73+(state.approach==='intent'?1.1:0),phase=time*.26+seed,small=W<760;const cx=W*(small?.81:.82),cy=H*.52,s=Math.min(W,H);const bands=small?22:38;
 for(let i=0;i<bands;i++){const v=i/(bands-1)-.5;ctx.beginPath();for(let j=0;j<=80;j++){const u=j/80,t=(u-.5)*3.1,spread=s*(state.approach==='intent'?.37:.25),split=state.node==='challenge'?Math.sign(v)*Math.pow(u,2)*s*.25:0,x=cx+s*.45*Math.sin(t+phase*.2)+spread*v*Math.cos(t*1.8+phase)+split,y=cy+s*.49*t+spread*v*Math.sin(t*2.2-phase*.3);j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.strokeStyle=i%7===0?accent:color;ctx.lineWidth=i%7===0?2:1;ctx.globalAlpha=.24+.54*Math.sin(Math.PI*i/(bands-1));ctx.stroke()}ctx.globalAlpha=1}
function frame(t){raf=0;if(paused||reading||document.hidden)return;if(!last)last=t;if(t-last>=40){time+=Math.min(.1,(t-last)/1000);last=t;draw()}raf=requestAnimationFrame(frame)}
function sync(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!paused&&!reading&&!document.hidden)raf=requestAnimationFrame(frame)}
function motion(v){paused=v;const b=$('#motion'),label=v?'Play motion':'Pause motion';b.dataset.action=v?'play':'pause';b.setAttribute('aria-label',label);b.title=label;$('#motion-label').textContent=label;if(v&&anim){anim.cancel();anim=null}draw();sync()}
function read(v){reading=v;root.classList.toggle('reading',v);if(anim)anim.cancel();if(v){$('#source h2').tabIndex=-1;$('#source h2').focus({preventScroll:true});window.scrollTo(0,0)}else{window.scrollTo(0,0);resize();scene.querySelector('h1')?.focus({preventScroll:true})}sync()}
async function fonts(){const deadline=performance.now()+12000;let timer;try{await Promise.race([(async()=>{let f=[];while(performance.now()<deadline){f=Array.from(document.fonts||[]);if(['Bricolage','Instrument'].every(n=>f.some(x=>x.family.replace(/["']/g,'')===n)))break;await new Promise(r=>setTimeout(r,60))}for(const name of ['Bricolage','Instrument']){const face=f.find(x=>x.family.replace(/["']/g,'')===name);if(!face)throw Error('Missing '+name);await face.load();if(face.status!=='loaded')throw Error('Font failed '+name)}})(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Font deadline')),12000))])}finally{clearTimeout(timer)}}
(async()=>{try{await fonts();ctx=$('#field').getContext('2d');measure();root.classList.add('ready');exp.dataset.ready='true';$('#motion').hidden=!ctx;$('#footer').hidden=false;$('#back').onclick=()=>{if(stack.length){state=stack.pop();render(true)}};$('#reset').onclick=()=>restart();$('.brand').onclick=e=>{e.preventDefault();restart()};$('#motion').onclick=()=>motion(!paused);$('#source-link').onclick=e=>{e.preventDefault();read(true)};$('#return').onclick=e=>{e.preventDefault();read(false)};window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});mq.addEventListener?.('change',e=>motion(e.matches));document.addEventListener('visibilitychange',sync);render();motion(paused);if(location.hash==='#source')read(true)}catch(e){root.classList.remove('ready');exp.dataset.error=String(e.message||e);status('Interactive view unavailable. Full source remains available.');console.warn('[M of EAD]',exp.dataset.error)}})()
})();