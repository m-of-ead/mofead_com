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

// Official MIT Phosphor geometry is locally vendored; no icon font or CDN.
const iconNames={route:'map-pin',offline:'wifi-slash',help:'chat-circle-text',nearby:'battery-charging',direct:'arrow-right',question:'question',topic:'squares-four',intent:'crosshair',synergy:'sparkle',diversity:'shapes',agency:'user-circle',compare:'columns',evidence:'file-text',start:'arrow-right',remember:'bookmark-simple',restart:'arrow-counter-clockwise',finish:'check-circle',forget:'trash',compose:'sparkle'};
const glyphs=window.MofeadPhosphor||{};
function glyphFor(action){
 for(const prefix of ['goal-','payload-','approach-','evidence-'])if(action.startsWith(prefix))return action.slice(prefix.length);
 return ({'explore-lenses':'evidence','other-evidence':'evidence',retry:'restart',resume:'compare'})[action]||action;
}
function glyph(name){const v=document.createElementNS('http://www.w3.org/2000/svg','svg'),key=iconNames[name]||'arrow-right';v.setAttribute('viewBox','0 0 256 256');v.setAttribute('fill','currentColor');v.setAttribute('aria-hidden','true');v.setAttribute('focusable','false');v.setAttribute('data-phosphor',key);v.classList.add('choice-glyph');v.innerHTML=glyphs[key]||'';return v}
const stageArt={
 city:{caption:'Meridian, a fictional city. The same traveler and setting carry through the whole story.'},
 fork:{caption:'The highlighted destination is your traveler’s need. Two different design approaches can serve it.'},
 question:{caption:'Keep the same need in view while questioning the design brief.'},
 synergy:{caption:'Human context and an AI perspective inform a shared direction.'},
 evidence:{caption:'The research provides context; the fictional illustration is not a research result.'},
 diversity:{caption:'Consider how creative alternatives affect the design.'},
 agency:{caption:'Consider who keeps ownership of the design decision.'},
 reflection:{caption:'Carry the same traveler’s need into a shared design brief.'}
};
// A consistent editorial atlas, drawn with original layered geometry.
// It depicts a fictional situation, never geographical instructions or measured outcomes.
const atlasGoals={
 route:{x:342,y:62,label:'Accommodation',path:'M205 166 V111 Q205 102 214 102 H329 Q342 102 342 89 V62'},
 offline:{x:80,y:65,label:'Offline essentials',path:'M205 166 V111 Q205 102 196 102 H94 Q80 102 80 89 V65'},
 help:{x:341,y:187,label:'Ask for help',path:'M205 166 H302 Q315 166 315 178 V187 H341'},
 nearby:{x:80,y:198,label:'Charging',path:'M205 166 H116 Q101 166 101 179 V198 H80'}
};
const atlasBlocks=[[19,25,37,27,11],[67,23,38,25,8],[117,20,35,40,16],[163,28,36,32,12],[233,18,34,34,9],[280,25,42,30,14],[363,21,31,33,13],[20,78,36,34,9],[112,77,31,30,12],[156,76,30,20,7],[234,74,29,26,9],[280,72,35,27,8],[365,87,29,37,12],[24,129,34,33,8],[65,127,38,28,14],[119,124,37,27,8],[253,125,31,26,10],[304,127,36,22,10],[366,137,29,28,12],[22,206,33,24,10],[120,204,35,24,10],[169,204,29,23,8],[234,205,42,23,13],[289,210,32,22,7],[362,207,30,25,11]];
function atlasIcon(key,x,y,size,color){return '<svg x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'" viewBox="0 0 256 256" fill="'+color+'">'+(glyphs[iconNames[key]]||'')+'</svg>'}
function atlasArtwork(node,m=null){
 const selected=m?.g.id||state.goal,focus=atlasGoals[selected],fused=!!m;
 const block=(v,i)=>{const [x,y,w,h,z]=v,d=5;const roofs=['#bccbc4','#d4ccbb','#aeb9c6','#c9c6dd'];const roof=roofs[i%roofs.length];return '<path d="M'+(x+3)+' '+(y+z+4)+'h'+(w+8)+'v'+h+'h-'+(w+8)+'Z" fill="#283844" opacity=".12"/><path d="M'+x+' '+(y+h)+'h'+w+'l'+d+' '+z+'h-'+w+'Z" fill="#82958e"/><path d="M'+(x+w)+' '+y+'l'+d+' '+z+'v'+h+'l-'+d+' -'+z+'Z" fill="#93a4a3"/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+roof+'"/><path d="M'+(x+4)+' '+(y+5)+'h'+(w-9)+'" stroke="#f6f3e9" stroke-width="1.4" opacity=".85"/><path d="M'+(x+4)+' '+(y+h-4)+'h'+(w-8)+'" stroke="#536a6b" opacity=".24"/>'};
 const trees=[[17,61],[15,175],[51,187],[98,113],[141,183],[158,113],[245,182],[299,116],[358,116],[396,177],[395,64],[211,41],[211,223]];
 let map='<defs><linearGradient id="atlas-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#faf8f0"/><stop offset="1" stop-color="#dce6df"/></linearGradient><linearGradient id="atlas-station" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#566889"/><stop offset="1" stop-color="#27334f"/></linearGradient><filter id="atlas-shadow" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#263243" flood-opacity=".22"/></filter></defs>';
 map+='<rect x="4" y="4" width="412" height="252" rx="16" fill="url(#atlas-paper)"/><g fill="#f8f7f0"><path d="M3 61H417v14H3zM3 99H417v17H3zM3 158H417v18H3zM3 193H417v10H3zM103 4h15v252h-15zM201 4h16v252h-16zM349 4h13v252h-13z"/></g>';
 map+='<g stroke="#b4c2be" stroke-width=".8" stroke-dasharray="4 5" opacity=".65"><path d="M10 107H410M10 167H410M209 10V246M355 10V246"/></g>';
 map+=atlasBlocks.map(block).join('');
 map+='<g fill="#8ca596">'+trees.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i%3+3)+'"/><circle cx="'+(x+1)+'" cy="'+(y-1)+'" r="2" fill="#c5d4bc"/>').join('')+'</g>';
 map+='<g><rect x="170" y="130" width="73" height="35" rx="3" fill="#22304b" opacity=".18" transform="translate(4 5)"/><path d="M169 151H241l4 14h-73z" fill="#23334c"/><rect x="169" y="119" width="73" height="34" rx="4" fill="url(#atlas-station)"/><path d="M176 125h59M176 131h59M176 137h59M176 143h59" stroke="#a9c2cf" stroke-width="2" opacity=".7"/><path d="M180 153h50v9h-50z" fill="#d8e4da"/><circle cx="205" cy="167" r="7" fill="#faf8f0" stroke="#23334c" stroke-width="2.8"/><circle cx="205" cy="167" r="2.7" fill="#23334c"/></g>';
 if(focus){const d=focus.path;map+='<path d="'+d+'" fill="none" stroke="#fffaf0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>';
 if(fused){const q=m.a.id==='intent'?'M205 167 Q248 157 262 118 Q274 96 '+focus.x+' '+focus.y:'M205 167 Q150 148 163 111 Q180 92 '+focus.x+' '+focus.y;map+='<path class="atlas-alternative" d="'+q+'" fill="none" stroke="#bc644b" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/><path data-fusion-shape="true" d="'+d+(m.a.id==='intent'?' M205 167 Q215 159 224 167':' M205 167 Q195 159 186 167')+'" fill="none" stroke="#304b75" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';}
 else map+='<path d="'+d+'" fill="none" stroke="#304b75" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"'+(node==='challenge'?' stroke-dasharray="6 5"':'')+'/>';
 }
 for(const [id,v] of Object.entries(atlasGoals)){const active=selected===id,muted=selected&&!active;map+='<g opacity="'+(muted?'.48':'1')+'"><circle cx="'+v.x+'" cy="'+v.y+'" r="'+(active?19:15)+'" fill="'+(active?'#243755':'#fffaf0')+'" stroke="'+(active?'#f8f6e8':'#8d9c9c')+'" stroke-width="'+(active?3:1)+'" filter="url(#atlas-shadow)"/>'+atlasIcon(id,v.x-(active?10:8),v.y-(active?10:8),active?20:16,active?'#fffaf0':'#23334c')+'</g>';}
 map+='<g font-family="Bricolage,system-ui,sans-serif" fill="#23334c"><rect x="163" y="175" width="86" height="15" rx="7.5" fill="#f9f7ed"/><text x="206" y="185.8" font-size="8.2" font-weight="700" text-anchor="middle">CENTRAL STATION</text><text x="16" y="245" font-size="9" font-weight="650" letter-spacing="1.1">MERIDIAN · FICTIONAL</text>';
 if(focus){const width=Math.max(70,focus.label.length*5.5+15),x=Math.min(406-width,Math.max(12,focus.x-width/2)),y=focus.y<100?focus.y+23:focus.y-34;map+='<rect x="'+x+'" y="'+y+'" width="'+width+'" height="18" rx="9" fill="#23334c"/><text x="'+(x+width/2)+'" y="'+(y+12)+'" font-size="9.5" font-weight="620" fill="#f9f7ed" text-anchor="middle">'+focus.label+'</text>'}
 map+='</g>';return map;
}
function artFor(node){if(node==='start'||node==='goals')return 'city';if(node==='decision')return 'fork';if(node==='challenge')return 'question';if(node==='end')return 'reflection';if(node==='reveal')return 'synergy';if(node==='finding'&&['agency','diversity'].includes(state.evidence))return state.evidence;return 'evidence'}

// Deterministic visual grammar: the selected goal controls topology, the chosen
// interface controls orientation, and visited questioning controls the input path.
// These are editorial encodings, not scores, predictions or research measurements.
function fusionModel(){
 const g=byId(data.goals,state.goal),a=byId(data.approaches,state.approach);
 const lobes={route:3,offline:4,help:5,nearby:6}[g.id],phase=a.id==='intent'?Math.PI/lobes:0;
 return {g,a,lobes,phase,asked:state.asked,signature:g.id+'-'+a.id+'-'+(state.asked?'questioned':'direct')};
}
function fusionMarkup(m){return atlasArtwork(state.node,m)}
function sharedBrief(g,a){
 const q=el('section',undefined,'shared-brief');q.setAttribute('aria-labelledby','shared-brief-title');
 const h=el('h2','A shared design brief');h.id='shared-brief-title';q.append(h,el('p','Composed from this exploration · Proposed, not validated','brief-status'));
 const dl=el('dl');for(const [label,value] of [
  ['Human insight',g.situation],
  [state.asked?'Question considered':'Question to consider',g.question],
  ['Design direction',a.name+' — '+a.description],
  ['Next test',g.task+' Compare both approaches with the same information; observe task completion and clarity.']
 ]){dl.append(el('dt',label),el('dd',value))}
 q.append(dl,el('p','The brief is assembled from your choices and the authored example. It is not a new AI-generated design or a proven performance result.','brief-status'));
 return q;
}

function illustrate(n,node){
 const entry=stageArt[artFor(node)],figure=el('figure',undefined,'narrative-art');figure.dataset.art=artFor(node);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 420 260');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');const fused=node==='reveal'||node==='end';let caption=entry.caption;
 if(fused){const m=fusionModel();svg.innerHTML=fusionMarkup(m);figure.dataset.fusionSignature=m.signature;figure.classList.add('fusion-art');caption='Same traveler, same need. Two perspectives inform the proposed direction. The map is fictional, not a navigation result.';}else svg.innerHTML=atlasArtwork(node);figure.classList.add('atlas-art');
 figure.append(svg,el('figcaption',caption));
 const children=Array.from(n.children),i=node==='end'?Math.min(3,children.length):children.findIndex(c=>c.classList.contains('choices'));
 const copy=el('div',undefined,'scene-copy'),actions=el('div',undefined,'scene-actions');
 children.forEach((c,j)=>(i<0||j<i?copy:actions).append(c));
 n.classList.add('visual-story');n.append(copy,figure,actions);
}
function updateCue(){const cue=$('#scroll-cue');if(cue)cue.hidden=space.scrollHeight-space.clientHeight-space.scrollTop<=8}
function updateChapter(configured){
 const chapter=graph.chapters.findIndex(c=>c.id===configured.chapter),trail=$('#trail');
 trail.replaceChildren();const label=el('div',undefined,'chapter-label');label.append(el('strong',String(chapter+1).padStart(2,'0')+' / '+String(graph.chapters.length).padStart(2,'0')),el('span',graph.chapters[chapter].label));trail.append(label);
 const ticks=el('div',undefined,'chapter-ticks');ticks.setAttribute('aria-hidden','true');graph.chapters.forEach((c,i)=>{const t=el('i');t.dataset.chapterState=i===chapter?'current':i<chapter?'earlier':'later';ticks.append(t)});trail.append(ticks,el('span','More below ↓','scroll-cue'));trail.lastChild.id='scroll-cue';trail.lastChild.hidden=true;
 trail.setAttribute('aria-label','Chapter '+(chapter+1)+' of '+graph.chapters.length+': '+graph.chapters[chapter].label);
 exp.dataset.chapter=configured.chapter;requestAnimationFrame(updateCue)
}

function choose(label,action,fn,desc){const b=el('button',undefined,'choice');b.type='button';b.dataset.choice=action;const labelBox=el('span',label,'choice-label');if(desc)labelBox.append(el('small',desc));const arrow=glyph('direct');arrow.classList.add('arr');b.append(glyph(glyphFor(action)),labelBox,arrow);b.onclick=fn;return b}
function choiceList(items){const n=el('div',undefined,'choices');for(const a of items)n.append(choose(...a));return n}
function story(title,body,context,em){const n=el('div',undefined,'story');if(context)n.append(el('p',context,'context'));const h=el('h1');h.append(document.createTextNode(title));if(em)h.append(document.createTextNode(' '),el('em',em));h.tabIndex=-1;n.append(h);if(body)n.append(el('p',body));return n}
function move(node,patch={}){if(!nodes.get(state.node)?.next.includes(node))throw Error('Invalid narrative edge '+state.node+' → '+node);stack.push(copy(state));state={...state,...patch,node};render(true)}
function restart(goal=null){stack=[];state={node:goal?'decision':'start',goal,approach:null,asked:false,selected:null,attempts:{topic:[],intent:[]},complete:[],evidence:null,seen:[]};render(true)}
function begin(goal){move('decision',{goal,approach:null,selected:null})}
function trial(approach){move('trial',{approach,selected:null})}
function detail(id){const tries=copy(state.attempts);tries[state.approach].push(id);const complete=id===state.goal?[...new Set([...state.complete,state.approach])]:state.complete;move('detail',{selected:id,attempts:tries,complete})}
function updateAdvance(){const btn=$('#advance'),inTrial=['trial','detail'].includes(state.node);btn.hidden=!inTrial;if(!inTrial){delete btn.dataset.choice;return}const tried=state.node==='detail';btn.dataset.choice=tried?'evidence':'skip-trial';btn.setAttribute('aria-label',tried?'Continue to chapter four':'Skip interface test and continue to chapter four');btn.replaceChildren(el('span',tried?'Continue':'Skip test'),glyph('direct'));btn.onclick=()=>move('reveal');}
function render(focus=false){
 if(anim)anim.cancel();scene.replaceChildren();const g=byId(data.goals,state.goal),a=byId(data.approaches,state.approach);
 exp.dataset.node=state.node;exp.dataset.goal=state.goal||'';exp.dataset.approach=state.approach||'';
 let world='start',n,options=[];
 switch(state.node){
 case 'start':
  n=story('What if the brief','One traveler arrives in an unfamiliar city. You are the designer. Work with AI to turn that traveler’s need into a useful design.','Beyond the Prompt','is wrong?');
  if(remembered){
    const old=byId(data.goals,remembered.goal),other=approaches.find(x=>!remembered.complete.includes(x));
    n.append(el('p','Last time you explored: '+old.label+'.','compact'));
    if(other)options.push(['Try the other approach','resume',()=>{restart(old.id);trial(other)},'Return to the same need with a different interface.']);
    else{const next=data.goals.find(x=>x.id!==old.id);options.push(['Explore a different need','resume',()=>restart(next.id),next.label]);}
    options.push(['Choose a new path','start',()=>move('goals')],['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  }else options.push(['Meet the traveler','start',()=>move('goals')]);
  n.append(choiceList(options));break;
 case 'goals':
  world='choice';n=story('You just arrived.','Our traveler has arrived at Central Station in Meridian. Choose what they need most urgently. The same need will guide every step.','01 · Meet the traveler');
  n.append(choiceList(data.goals.map(x=>[x.label,'goal-'+x.id,()=>begin(x.id)])));break;
 case 'decision':
  world='choice';n=story('Design for this traveler.',g.situation,'The traveler’s need: '+g.label);
  n.append(el('p','The original brief asks for a city guide. Should AI follow it or help you rethink it?','compact'));
  n.append(choiceList([['Build the guide','direct',()=>trial('topic'),'Organize by topic.'],['Question the brief','question',()=>move('challenge',{asked:true}),'Start with the underlying need.']]));const brief=el('details',undefined,'research-note');brief.append(el('summary','Read the full brief'),el('p',data.brief));n.append(brief);break;
 case 'challenge':
  world='challenge';n=story('What are we really solving?',g.question,'Same traveler · '+g.label);
  n.append(el('p','AI has offered a different way to frame the same need. Choose a design to try.','compact'));
  n.append(choiceList(data.approaches.map(x=>[x.name,'approach-'+x.id,()=>trial(x.id),x.description])));break;
 case 'trial':case 'detail':{
  world=state.approach;n=el('div',undefined,'trial');const isDetail=state.node==='detail';
  const left=story(isDetail?'What did you find?':'Try the guide.',g.task,'Same traveler · '+g.label);
  left.append(el('p',isDetail?'Notice how the design presents information. You can always continue.':'Tap any item. There is no pass or fail.','compact'));n.append(left);
  const device=el('section',undefined,'device');device.dataset.approach=state.approach;device.setAttribute('aria-label',a.name+' prototype');
  device.append(el('p','MERIDIAN / CENTRAL STATION · '+a.name,'mini'),el('h2',state.approach==='topic'?'Explore the city.':'What do you need?'));
  if(!isDetail){
   const entry=el('div',undefined,'entry');data.goals.forEach(item=>entry.append(choose(item[state.approach==='topic'?'category':'intent'],'payload-'+item.id,()=>detail(item.id))));device.append(entry);
  }else{
   const item=byId(data.goals,state.selected),match=item.id===g.id,detailBox=el('div',undefined,'detail');detailBox.append(el('h3',item.title),el('p',item.body));device.append(detailBox);
   const feedback=el('div',undefined,'feedback');feedback.dataset.match=String(match);feedback.setAttribute('role','status');feedback.append(glyph(match?'finish':'intent'),el('span',match?'You found the requested information.':'Useful information, but not the current task. You can continue or try another item.'));device.append(feedback);
   const opts=[['Try another item','retry',()=>move('trial',{selected:null})]];
   if(state.complete.length<2)opts.push(['Compare the other guide','compare',()=>trial(approaches.find(x=>x!==state.approach))]);
   device.append(choiceList(opts));
  }
  n.append(device);break;}
 case 'reveal':{
  const s=byId(data.sources,graph.reveal.sourceId);n=story(graph.reveal.title,graph.reveal.lead,'The possibility of synergy');
  n.append(el('p',a.name+' · '+g.label,'fusion-direction'));
  n.append(choiceList([[graph.reveal.composeLabel,'compose',()=>move('end')],[graph.reveal.nextLabel,'explore-lenses',()=>move('evidence')]]));
  const pair=el('div',undefined,'synergy-pair');pair.setAttribute('aria-label','Complementary contributions');
  const human=el('section',undefined,'synergy-part');human.append(el('h2','Human · lived context'),el('p','You identified a need: '+g.label+'.','compact'));
  const ai=el('section',undefined,'synergy-part');ai.append(el('h2','AI · alternative perspectives'),el('p',(state.asked?'The question you considered: ':'A question you could explore: ')+g.question,'compact'));
  pair.append(human,ai);n.append(pair);const tried=state.attempts[state.approach];const observation=state.complete.includes(state.approach)?'You found the requested information in this guide.':tried.length?'You explored '+byId(data.goals,tried[tried.length-1]).title.toLowerCase()+', rather than the original need. That is a design observation, not a failure.':'You skipped the interface test. The design still needs to be tested.';n.append(el('p',observation,'trial-observation compact'));
  const proof=el('details',undefined,'research-note');proof.append(el('summary','Evidence and limits'),el('p',s.text),el('p',s.limit,'compact'));const link=el('a',s.citation+' ↗','text-action');link.href=s.url;proof.append(link);n.append(proof,el('p','This is a possible collaborative process, not proof that this design outperforms either contributor alone.','compact'));break;}
 case 'evidence':
  world='evidence';n=story('What makes us better together?','The ambition is synergy. Explore what research can teach us about performance, creative diversity and human agency.','Three lenses on collaboration');n.append(choiceList(data.sources.map(s=>[s.label,'evidence-'+s.id,()=>move('finding',{evidence:s.id,seen:[...new Set([...state.seen,s.id])]})])));break;
 case 'finding':{
  world='evidence';const s=byId(data.sources,state.evidence);n=story(s.title,s.text,'Research · '+s.citation);n.append(el('p',s.limit,'compact'));const a=el('a','Read the study ↗','text-action');a.href=s.url;n.append(a,choiceList([['Reflect on my choices','finish',()=>move('end')],['Explore another finding','other-evidence',()=>move('evidence')]]));break;}
 case 'end':{
  world='end';n=story('Create together.','One direction to take forward, one question to test.','From possibility to a shared brief');n.className='outcome';const results=el('div',undefined,'decision');
  results.append(el('p','Need: '+g.label),el('p','Brief: '+(state.asked?'Questioned before choosing':'Used directly')));
  for(const id of approaches){if(state.attempts[id].length)results.append(el('p',byId(data.approaches,id).name+': '+state.attempts[id].length+' selection(s) · '+(state.complete.includes(id)?'task found':'not completed')))}
  if(state.evidence)results.append(el('p','Explored: '+byId(data.sources,state.evidence).label));
  n.append(sharedBrief(g,a),el('p',g.reflection,'compact'),results,el('p','The goal is to bring different strengths together, choose thoughtfully, and test what we create.','synergy-result'),el('p','These are your own choices, not a design-quality score. '+data.limitation,'compact'));
  options=[];if(state.complete.length<2)options.push(['Try the alternative','compare',()=>trial(approaches.find(x=>!state.complete.includes(x)))]);
  options.push(['Choose another perspective','other-evidence',()=>move('evidence')],['Remember this exploration','remember',()=>{if(remember()){const b=scene.querySelector('[data-choice=remember]');b.textContent='Saved on this browser';b.disabled=true}}],['Start a new exploration','restart',()=>restart()]);
  if(remembered)options.push(['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  n.append(choiceList(options));const related=el('a','Explore a related inquiry: Beyond the Page ↗','text-action');related.href='../narrative-002/';n.append(related);break;}
 default:restart();return;
 }
 const configured=nodes.get(state.node);exp.dataset.world=configured.world==='approach'?state.approach:configured.world;exp.dataset.role=configured.role;if(!['trial','detail'].includes(state.node))illustrate(n,state.node);scene.append(n);space.scrollTop=0;$('#back').disabled=!stack.length;updateChapter(configured);updateAdvance();status('Exploring '+state.node);
 if(focus){const h=scene.querySelector('h1');h?.focus({preventScroll:true});space.scrollTop=0}
 if(!paused&&!mq.matches&&scene.animate)anim=scene.animate([{opacity:.25,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:480,easing:'cubic-bezier(.22,.68,.32,1)'});
 resize();
}
function measure(){const v=visualViewport;if(v&&Math.abs(v.scale-1)>.035)return;exp.style.setProperty('--view-height',Math.floor(v?.height||innerHeight)+'px')}
function resize(){measure();requestAnimationFrame(updateCue);if(!ctx||reading)return;const r=exp.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1400000/(W*H)));const c=$('#field');const w=Math.round(W*dpr),h=Math.round(H*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h}draw()}
function draw(){if(!ctx||!W||!H||reading)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);const w=exp.dataset.world,accent=['start','end'].includes(w)?'#dcf979':['challenge'].includes(w)?'#2716be':'#5131e7',color=['start','end'].includes(w)?'#b8a2ff':'#ff845b';const seed=(goals.indexOf(state.goal)+2)*.73+(state.approach==='intent'?1.1:0),phase=time*.26+seed,small=W<760;const cx=W*(small?.81:.82),cy=H*.52,s=Math.min(W,H);const bands=small?22:38;
 for(let i=0;i<bands;i++){const v=i/(bands-1)-.5;ctx.beginPath();for(let j=0;j<=80;j++){const u=j/80,t=(u-.5)*3.1,spread=s*(state.approach==='intent'?.37:.25),split=state.node==='challenge'?Math.sign(v)*Math.pow(u,2)*s*.25:0,x=cx+s*.45*Math.sin(t+phase*.2)+spread*v*Math.cos(t*1.8+phase)+split,y=cy+s*.49*t+spread*v*Math.sin(t*2.2-phase*.3);j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.strokeStyle=i%7===0?accent:color;ctx.lineWidth=i%7===0?2:1;ctx.globalAlpha=.24+.54*Math.sin(Math.PI*i/(bands-1));ctx.stroke()}ctx.globalAlpha=1}
function frame(t){raf=0;if(paused||reading||document.hidden)return;if(!last)last=t;if(t-last>=40){time+=Math.min(.1,(t-last)/1000);last=t;draw()}raf=requestAnimationFrame(frame)}
function sync(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!paused&&!reading&&!document.hidden)raf=requestAnimationFrame(frame)}
function motion(v){paused=v;exp.dataset.motion=v?'paused':'playing';const b=$('#motion'),label=v?'Play motion':'Pause motion';b.dataset.action=v?'play':'pause';b.setAttribute('aria-label',label);b.title=label;$('#motion-label').textContent=label;if(v&&anim){anim.cancel();anim=null}draw();sync()}
function read(v){reading=v;root.classList.toggle('reading',v);if(anim)anim.cancel();if(v){$('#source h2').tabIndex=-1;$('#source h2').focus({preventScroll:true});window.scrollTo(0,0)}else{window.scrollTo(0,0);resize();scene.querySelector('h1')?.focus({preventScroll:true})}sync()}
async function fonts(){const deadline=performance.now()+12000;let timer;try{await Promise.race([(async()=>{let f=[];while(performance.now()<deadline){f=Array.from(document.fonts||[]);if(['Bricolage','Instrument'].every(n=>f.some(x=>x.family.replace(/["']/g,'')===n)))break;await new Promise(r=>setTimeout(r,60))}for(const name of ['Bricolage','Instrument']){const face=f.find(x=>x.family.replace(/["']/g,'')===name);if(!face)throw Error('Missing '+name);await face.load();if(face.status!=='loaded')throw Error('Font failed '+name)}})(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Font deadline')),12000))])}finally{clearTimeout(timer)}}
(async()=>{try{await fonts();ctx=$('#field').getContext('2d');measure();root.classList.add('ready');exp.dataset.ready='true';$('#motion').hidden=!ctx;$('#footer').hidden=false;$('#back').onclick=()=>{if(stack.length){state=stack.pop();render(true)}};$('#reset').onclick=()=>restart();const backIcon=glyph('direct');backIcon.classList.add('back-icon');$('#back').replaceChildren(backIcon);$('#reset').replaceChildren(glyph('restart'));$('.brand').onclick=e=>{e.preventDefault();restart()};$('#motion').onclick=()=>motion(!paused);$('#source-link').onclick=e=>{e.preventDefault();read(true)};$('#return').onclick=e=>{e.preventDefault();read(false)};space.addEventListener('scroll',updateCue,{passive:true});window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});mq.addEventListener?.('change',e=>motion(e.matches));document.addEventListener('visibilitychange',sync);render();motion(paused);if(location.hash==='#source')read(true)}catch(e){root.classList.remove('ready');exp.dataset.error=String(e.message||e);status('Interactive view unavailable. Full source remains available.');console.warn('[M of EAD]',exp.dataset.error)}})()
})();