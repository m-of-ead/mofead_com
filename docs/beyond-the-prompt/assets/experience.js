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

const glyphs={
 route:'<path d="M6 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 4v5a3 3 0 0 0 3 3h7m-3-3 3 3-3 3"/><path d="M17 4c-2 0-3.5 1.5-3.5 3.3 0 2.2 3.5 5.7 3.5 5.7s3.5-3.5 3.5-5.7C20.5 5.5 19 4 17 4Z"/><circle cx="17" cy="7" r=".8" fill="currentColor" stroke="none"/>',
 offline:'<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M9 11h6m-3-3v6m-2 3h4"/><path d="m3 5 18 14" opacity=".45"/>',
 help:'<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M9 8c0-1 1-2 3-2s3 1 3 2c0 1.7-3 2-3 4m0 2v.2"/>',
 nearby:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M11 8.5 8.5 12h3L10 15.5"/>',
 direct:'<path d="M4 12h16m-5-5 5 5-5 5"/><path d="M4 5h6m-6 14h6" opacity=".5"/>',
 question:'<path d="M4 4h16v13h-8l-5 4v-4H4z"/><path d="M9 8c0-1.5 1.2-2.4 3-2.4s3 1 3 2.4c0 1.8-3 2-3 4m0 2v.2"/>',
 topic:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 intent:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="m12 4 0-2m8 10h2M4 12H2m10 8v2"/>',
 synergy:'<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/><path d="M12 9v6m-3-3h6"/>',
 diversity:'<circle cx="5" cy="6" r="2.5"/><rect x="15" y="3.5" width="5" height="5" rx=".6"/><path d="m9 17 3-5 3 5-3 4z"/><path d="M5 11v6m14-6v6" opacity=".5"/>',
 agency:'<path d="M12 21V5m-5 8h10"/><circle cx="12" cy="3.5" r="1.5" fill="currentColor"/><path d="m5 13 3-5m11 5-3-5M8 21l4-5 4 5"/>',
 compare:'<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/><path d="m5 8 3 0m-3 4h3m8-4h3m-3 4h3"/>',
 evidence:'<path d="M5 3h11l3 3v15H5zM15 3v4h4M8 11h8m-8 4h8m-8 3h5"/>',
 start:'<path d="m7 4 13 8-13 8z"/>',
 remember:'<path d="M6 3h12v18l-6-4-6 4z"/>',
 restart:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
 finish:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 forget:'<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 10v7m4-7v7"/>'
};
function glyphFor(action){
 for(const prefix of ['goal-','payload-','approach-','evidence-'])if(action.startsWith(prefix))return action.slice(prefix.length);
 return ({'explore-lenses':'evidence','other-evidence':'evidence',retry:'restart',resume:'compare'})[action]||action;
}
function glyph(name){const v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('viewBox','0 0 24 24');v.setAttribute('fill','none');v.setAttribute('stroke','currentColor');v.setAttribute('stroke-width','1.65');v.setAttribute('stroke-linecap','round');v.setAttribute('stroke-linejoin','round');v.setAttribute('aria-hidden','true');v.setAttribute('focusable','false');v.classList.add('choice-glyph');v.innerHTML=glyphs[name]||glyphs.direct;return v}
const stageArt={
 city:{caption:'A traveler arrives. The city is the setting; the immediate need is the story.',markup:'<path class="art-wash" d="M33 169 33 79l72-49 59 23 58-33 105 59v90z"/><g class="art-fine"><path d="M33 79h294M105 30v139M164 53v116M222 20v149M33 112h294M33 140h294"/><path d="M52 169v-45h36v45m100 0v-66h20v66m36 0v-73h53v73m-43-58h33m-33 13h33m-33 13h33"/></g><path class="art-strong" d="M17 180h326M17 190h326M65 211h235"/><g class="art-accent"><rect x="44" y="54" width="106" height="53" rx="9"/><path d="M44 84h106" stroke="var(--ground)" stroke-width="2"/><path d="m61 72 18-9 15 9-15 8z" fill="var(--ground)" stroke="none"/><path d="M108 69h28m-28 6h21" stroke="var(--ground)" stroke-width="2"/></g><g class="art-strong"><circle cx="181" cy="94" r="12"/><path d="M181 106v44m-23-22 23-12 23 12m-23 22-14 28m14-28 14 28"/><rect x="210" y="136" width="29" height="39" rx="4"/><path d="M218 136v-10h13v10"/></g><path class="art-dash" d="M181 78Q205 32 290 47"/><circle class="art-accent" cx="290" cy="47" r="9"/>'},
 fork:{caption:'The same design brief can lead to two reasonable interpretations.',markup:'<g class="art-strong"><rect x="132" y="12" width="96" height="67" rx="8"/><path d="M151 32h58m-58 13h47m-47 13h32M180 79v25m0 0Q180 120 83 132m97-28Q180 120 277 132"/><circle cx="180" cy="104" r="5" fill="currentColor"/></g><g class="art-wash"><rect x="30" y="133" width="106" height="70" rx="8"/><rect x="224" y="133" width="106" height="70" rx="8"/></g><g class="art-strong"><rect x="44" y="147" width="32" height="16" rx="2"/><rect x="89" y="147" width="32" height="16" rx="2"/><rect x="44" y="174" width="32" height="16" rx="2"/><rect x="89" y="174" width="32" height="16" rx="2"/><circle cx="277" cy="167" r="25"/><circle cx="277" cy="167" r="9"/><path d="M277 142v-9m0 59v10m25-35h12m-62 0h-12"/></g><circle class="art-accent" cx="277" cy="167" r="4"/>'},
 question:{caption:'A constructive question brings the traveler’s actual problem into focus.',markup:'<g class="art-fine"><circle cx="180" cy="110" r="94"/><circle cx="180" cy="110" r="73"/><path d="M180 7v206M76 110h208"/></g><path class="art-wash" d="M180 28 262 110 180 192 98 110Z"/><g class="art-strong"><path d="M114 54h132a12 12 0 0 1 12 12v62a12 12 0 0 1-12 12h-55l-37 31v-31h-40a12 12 0 0 1-12-12V66a12 12 0 0 1 12-12Z"/><path d="M164 85q0-13 17-13t17 13q0 10-17 17v12m0 13v1"/></g><circle class="art-accent" cx="180" cy="110" r="6"/><path class="art-dash" d="M22 110h56m204 0h56"/>'},
 synergy:{caption:'Different contributions can converge into a new possibility. This is our ambition, not a measured result.',markup:'<g class="art-fine"><circle cx="180" cy="110" r="103"/><path d="M180 7v206M17 110h326"/></g><g class="art-strong"><circle cx="74" cy="62" r="39"/><circle cx="74" cy="52" r="10"/><path d="M57 79c0-10 8-17 17-17s17 7 17 17"/><path d="m286 23 10 28 28 11-28 10-10 29-10-29-28-10 28-11z"/><path d="M74 101q0 43 75 53m137-53q0 43-75 53"/></g><g class="art-fine"><circle cx="180" cy="157" r="48"/><circle cx="180" cy="157" r="35"/></g><g class="art-accent"><path d="M180 112 190 143 223 157 190 171 180 202 169 171 137 157 169 143Z"/><circle cx="180" cy="157" r="11" fill="var(--ground)"/></g><g class="art-strong"><path d="M166 62h28m-14-14v28"/><path d="M180 78v23"/></g>'},
 evidence:{caption:'Research helps us understand when combining strengths adds value, and when a different approach is needed. Conceptual illustration, not a chart.',markup:'<g class="art-fine"><circle cx="180" cy="110" r="96"/><path d="M12 110h336M180 14v192"/></g><g class="art-strong"><circle cx="100" cy="102" r="54"/><path d="M81 125c0-12 8-22 19-22s19 10 19 22"/><circle cx="100" cy="86" r="13"/><path d="m260 53 12 36 36 13-36 12-12 37-12-37-36-12 36-13z"/><path d="M146 102h24m-12-12v24m26-12h24"/></g><path class="art-accent" d="m168 163 24 0 0 24-24 0z" transform="rotate(45 180 175)"/><path class="art-dash" d="M100 156Q100 180 162 175m98-19q0 24-62 19"/>'},
 diversity:{caption:'Higher judged quality and reduced variety can coexist. This is a conceptual illustration, not a measured distribution.',markup:'<g class="art-strong"><circle cx="58" cy="57" r="15"/><path d="m45 116 13-23 13 23z"/><rect x="45" y="150" width="26" height="26" rx="3"/><path d="M82 57Q140 57 180 110M82 104h98M82 163Q140 163 180 110m0 0h54"/></g><g class="art-accent"><circle cx="262" cy="57" r="15"/><circle cx="262" cy="104" r="15"/><circle cx="262" cy="151" r="15"/></g><path class="art-dash" d="M234 110q0-53 13-53m-13 53h13m-13 0q0 41 13 41"/>'},
 agency:{caption:'The person should retain the ability to choose, revise, and reject an AI suggestion.',markup:'<g class="art-fine"><circle cx="180" cy="106" r="92"/><path d="M20 106h320"/></g><g class="art-strong"><circle cx="180" cy="60" r="21"/><path d="M180 81v60m-52-30 52-20 52 20m-52 30-32 55m32-55 32 55"/><path d="M54 66h68v37H91l-17 16v-16H54zM238 66h68v37h-31l-17 16v-16h-20z"/><path d="M70 81h36m-36 10h23m161-10h36m-36 10h23"/></g><circle class="art-accent" cx="180" cy="108" r="9"/>'},
 reflection:{caption:'Return to the original decision with more context, not a score.',markup:'<g class="art-fine"><circle cx="180" cy="110" r="90"/><circle cx="180" cy="110" r="70"/></g><g class="art-strong"><path d="M78 110a102 102 0 1 1 102 102m0 0-18-18m18 18-23 7"/><path d="M180 48v124m-62-62h124"/><circle cx="180" cy="110" r="34"/><path d="m168 110 10 10 19-23"/></g><g class="art-accent"><circle cx="180" cy="48" r="9"/><circle cx="242" cy="110" r="9"/><circle cx="180" cy="172" r="9"/><circle cx="118" cy="110" r="9"/></g>'}
};
function artFor(node){if(node==='start'||node==='goals')return 'city';if(node==='decision')return 'fork';if(node==='challenge')return 'question';if(node==='end')return 'reflection';if(node==='reveal')return 'synergy';if(node==='finding'&&['agency','diversity'].includes(state.evidence))return state.evidence;return 'evidence'}

// Deterministic visual grammar: the selected goal controls topology, the chosen
// interface controls orientation, and visited questioning controls the input path.
// These are editorial encodings, not scores, predictions or research measurements.
function fusionModel(){
 const g=byId(data.goals,state.goal),a=byId(data.approaches,state.approach);
 const lobes={route:3,offline:4,help:5,nearby:6}[g.id],phase=a.id==='intent'?Math.PI/lobes:0;
 return {g,a,lobes,phase,asked:state.asked,signature:g.id+'-'+a.id+'-'+(state.asked?'questioned':'direct')};
}
function fusionMarkup(m){
 const point=(x,y)=>x.toFixed(1)+' '+y.toFixed(1);
 const contour=(scale,twist=0)=>{
  let d='';
  for(let i=0;i<=144;i++){
   const t=i/144*Math.PI*2,theta=t+m.phase+twist,r=39+11*Math.cos(m.lobes*t)+5*Math.sin(2*t+.4);
   d+=(i?'L':'M')+point(180+scale*r*Math.cos(theta),111+scale*r*Math.sin(theta))+' ';
  }return d+'Z';
 };
 const lines=(side)=>{
  let r='';const left=side==='human';
  for(let i=0;i<7;i++){
   const off=(i-3)*8,y=left?67+off:155+off,xx=left?26:334,near=left?119:241;
   const first=left?75:285,second=left?101:259,targetY=111+off*.66;
   r+='<path class="fusion-input '+side+'" d="M'+point(xx,y)+' C'+point(first,y)+' '+point(second,targetY)+' '+point(near,targetY)+'" opacity="'+(i===3?'.92':'.44')+'"/>';
  }return r;
 };
 let rings='';for(let i=1;i<6;i++)rings+='<path class="fusion-ring" d="'+contour(1-i*.126,i*.027)+'" opacity="'+(.21+i*.075).toFixed(2)+'"/>';
 return '<defs><linearGradient id="fusion-color" x1="0" y1="1" x2="1" y2="0" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="var(--fusion-human)"/><stop offset=".48" stop-color="var(--fusion-light)"/><stop offset="1" stop-color="var(--fusion-ai)"/></linearGradient></defs>'+
 '<g class="art-fine fusion-guides"><circle cx="180" cy="111" r="72"/><circle cx="180" cy="111" r="82" stroke-dasharray="1 7"/><path d="M180 18v186M92 111h176"/></g>'+
 '<g class="fusion-streams">'+lines('human')+lines('ai')+'</g>'+
 '<g class="fusion-core"><path data-fusion-shape="true" d="'+contour(1.17)+'" fill="url(#fusion-color)" stroke="currentColor" stroke-width="1.4"/>'+rings+'<circle cx="180" cy="111" r="3.5" fill="currentColor"/></g>'+
 '<g class="fusion-origins"><circle cx="26" cy="67" r="5" fill="var(--fusion-human)"/><rect x="329" y="150" width="10" height="10" rx="1" transform="rotate(45 334 155)" fill="var(--fusion-ai)"/></g>'+
 '<g class="fusion-svg-labels" font-family="Bricolage,system-ui,sans-serif" font-size="10" font-weight="600" fill="currentColor"><text x="17" y="29">HUMAN</text><text x="343" y="198" text-anchor="end">AI</text></g>'+
 '<path class="art-dash" d="M'+(m.asked?'334 131 Q276 84 250 111':'334 131 Q284 115 250 111')+'"/>';
}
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
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 360 220');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');const fused=node==='reveal'||node==='end';let caption=entry.caption;
 if(fused){const m=fusionModel();svg.innerHTML=fusionMarkup(m);figure.dataset.fusionSignature=m.signature;figure.classList.add('fusion-art');caption='A visual synthesis of '+m.g.label.toLowerCase()+' and '+m.a.name.toLowerCase()+'. Proposed, not measured.';}else svg.innerHTML=entry.markup;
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

function choose(label,action,fn,desc){const b=el('button',undefined,'choice');b.type='button';b.dataset.choice=action;const labelBox=el('span',label,'choice-label');if(desc)labelBox.append(el('small',desc));b.append(glyph(glyphFor(action)),labelBox,el('span','↗','arr'));b.lastChild.setAttribute('aria-hidden','true');b.onclick=fn;return b}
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
  n=story('What if the brief','You are the designer. AI can follow your brief — or help you rethink it. Step into a traveler’s shoes, choose an approach and test it.','Beyond the Prompt','is wrong?');
  if(remembered){
    const old=byId(data.goals,remembered.goal),other=approaches.find(x=>!remembered.complete.includes(x));
    n.append(el('p','Last time you explored: '+old.label+'.','compact'));
    if(other)options.push(['Try the other approach','resume',()=>{restart(old.id);trial(other)},'Return to the same need with a different interface.']);
    else{const next=data.goals.find(x=>x.id!==old.id);options.push(['Explore a different need','resume',()=>restart(next.id),next.label]);}
    options.push(['Choose a new path','start',()=>move('goals')],['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  }else options.push(['Meet the traveler','start',()=>move('goals')]);
  n.append(choiceList(options));break;
 case 'goals':
  world='choice';n=story('You just arrived.','Imagine you are the traveler at Central Station in Meridian, a fictional city. What would you need first?','Step into the traveler’s shoes');
  n.append(choiceList(data.goals.map(x=>[x.label,'goal-'+x.id,()=>begin(x.id)])));break;
 case 'decision':
  world='choice';n=story('Build it. Or question it?',g.situation,'The traveler’s need: '+g.label);
  n.append(el('p','The original brief: design a mobile city guide.','compact'));
  n.append(choiceList([['Build the guide','direct',()=>trial('topic'),'Organize by topic.'],['Question the brief','question',()=>move('challenge',{asked:true}),'Start with the underlying need.']]));const brief=el('details',undefined,'research-note');brief.append(el('summary','Read the full brief'),el('p',data.brief));n.append(brief);break;
 case 'challenge':
  world='challenge';n=story('What are we really solving?',g.question,'The AI challenges one assumption');
  n.append(el('p','Both designs are possible. Choose how you want the information organized.','compact'));
  n.append(choiceList(data.approaches.map(x=>[x.name,'approach-'+x.id,()=>trial(x.id),x.description])));break;
 case 'trial':case 'detail':{
  world=state.approach;n=el('div',undefined,'trial');const left=story(state.node==='detail'?'See the consequence.':'Try your design.',g.task,'Now test as the traveler · '+a.name);left.append(el('p','Choose where you would look. Both designs have the same four information payloads.','compact'));const route=el('div',undefined,'trial-legend');route.append(glyph(state.approach),el('span',a.name),el('span',state.approach==='topic'?'Organized by topic':'Organized by immediate need','trial-note'));left.append(route);n.append(left);
  const device=el('section',undefined,'device');device.dataset.approach=state.approach;device.setAttribute('aria-label',a.name+' prototype');device.append(el('p','MERIDIAN / CENTRAL STATION','mini'),el('h2',state.approach==='topic'?'Explore the city.':'What do you need right now?'));
  if(state.node==='trial'){
   const entry=el('div',undefined,'entry');data.goals.forEach(item=>entry.append(choose(item[state.approach==='topic'?'category':'intent'],'payload-'+item.id,()=>detail(item.id))));device.append(entry);
  }else{
   const item=byId(data.goals,state.selected),match=item.id===g.id,detailBox=el('div',undefined,'detail');detailBox.append(el('h3',item.title),el('p',item.body));device.append(detailBox);
   device.append(el('p',match?'You found the requested information.':'This information is available, but it is not the current task. Try another route.','feedback'));
   if(match){const opts=[];if(state.complete.length<2)opts.push(['Try the other interface','compare',()=>trial(approaches.find(x=>x!==state.approach))]);opts.push(['Discover the potential of collaboration','evidence',()=>move('reveal')]);device.append(choiceList(opts));}
   else device.append(choose('Back to choices','retry',()=>move('trial',{selected:null})));
  }
  n.append(device);break;}
 case 'reveal':{
  const s=byId(data.sources,graph.reveal.sourceId);n=story(graph.reveal.title,graph.reveal.lead,'The possibility of synergy');
  n.append(el('p',a.name+' · '+g.label,'fusion-direction'));
  n.append(choiceList([[graph.reveal.composeLabel,'compose',()=>move('end')],[graph.reveal.nextLabel,'explore-lenses',()=>move('evidence')]]));
  const pair=el('div',undefined,'synergy-pair');pair.setAttribute('aria-label','Complementary contributions');
  const human=el('section',undefined,'synergy-part');human.append(el('h2','Human · lived context'),el('p','You identified a need: '+g.label+'.','compact'));
  const ai=el('section',undefined,'synergy-part');ai.append(el('h2','AI · alternative perspectives'),el('p',(state.asked?'The question you considered: ':'A question you could explore: ')+g.question,'compact'));
  pair.append(human,ai);n.append(pair);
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
 const configured=nodes.get(state.node);exp.dataset.world=configured.world==='approach'?state.approach:configured.world;exp.dataset.role=configured.role;if(!['trial','detail'].includes(state.node))illustrate(n,state.node);scene.append(n);space.scrollTop=0;$('#back').disabled=!stack.length;updateChapter(configured);status('Exploring '+state.node);
 if(focus){const h=scene.querySelector('h1');h?.focus({preventScroll:true})}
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
(async()=>{try{await fonts();ctx=$('#field').getContext('2d');measure();root.classList.add('ready');exp.dataset.ready='true';$('#motion').hidden=!ctx;$('#footer').hidden=false;$('#back').onclick=()=>{if(stack.length){state=stack.pop();render(true)}};$('#reset').onclick=()=>restart();$('.brand').onclick=e=>{e.preventDefault();restart()};$('#motion').onclick=()=>motion(!paused);$('#source-link').onclick=e=>{e.preventDefault();read(true)};$('#return').onclick=e=>{e.preventDefault();read(false)};space.addEventListener('scroll',updateCue,{passive:true});window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});mq.addEventListener?.('change',e=>motion(e.matches));document.addEventListener('visibilitychange',sync);render();motion(paused);if(location.hash==='#source')read(true)}catch(e){root.classList.remove('ready');exp.dataset.error=String(e.message||e);status('Interactive view unavailable. Full source remains available.');console.warn('[M of EAD]',exp.dataset.error)}})()
})();