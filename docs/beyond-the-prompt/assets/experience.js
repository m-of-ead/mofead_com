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
 return ({direct:'topic',start:'agency','explore-lenses':'evidence','other-evidence':'evidence',retry:'restart',resume:'compare'})[action]||action;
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
// 014 — Living Atlas. One persistent SVG, a deterministic city, and continuous
// geometry driven only by the authored narrative state. Not a geographic map.
const atlasGoals={
 route:{x:342,y:62,label:'Accommodation'},offline:{x:80,y:65,label:'Offline essentials'},
 help:{x:341,y:187,label:'Ask for help'},nearby:{x:80,y:198,label:'Charging'}
};
const atlasBlocks=[[19,25,37,27,11],[67,23,38,25,8],[117,20,35,40,16],[163,28,36,32,12],[233,18,34,34,9],[280,25,42,30,14],[363,21,31,33,13],[20,78,36,34,9],[112,77,31,30,12],[156,76,30,20,7],[234,74,29,26,9],[280,72,35,27,8],[365,87,29,37,12],[24,129,34,33,8],[65,127,38,28,14],[119,124,37,27,8],[253,125,31,26,10],[304,127,36,22,10],[366,137,29,28,12],[22,206,33,24,10],[120,204,35,24,10],[169,204,29,23,8],[234,205,42,23,13],[289,210,32,22,7],[362,207,30,25,11]];
const Mesh=window.MofeadAtlas3D,orbit={...Mesh.DEFAULT};let projection=Mesh.camera(orbit.yaw,orbit.tilt);
const atlasProject=(x,y,z=0)=>projection.point([x,y,z]).slice(0,2);
const atlasPoint=([x,y])=>x.toFixed(2)+','+y.toFixed(2);
const atlasPoly=(pts,fill,extra='')=>'<polygon points="'+pts.map(atlasPoint).join(' ')+'" fill="'+fill+'" '+extra+'/>';
const atlasLine=(a,b,extra)=>'<path d="M'+atlasPoint(a)+' L'+atlasPoint(b)+'" '+extra+'/>';
const atlasNS='http://www.w3.org/2000/svg';
const atlasStation=[205,166];
function atlasRoute(id,bend=0){
 const [x,y]=atlasStation,end=atlasGoals[id]?[atlasGoals[id].x,atlasGoals[id].y]:atlasStation,dx=end[0]-x,dy=end[1]-y;
 return [x,y,x+dx*.27-dy*bend,y+dy*.27+dx*bend,x+dx*.73-dy*bend,y+dy*.73+dx*bend,end[0],end[1]];
}
function atlasPath(p){const q=[];for(let i=0;i<p.length;i+=2)q.push(...atlasProject(p[i],p[i+1],.6));return 'M'+q[0].toFixed(2)+' '+q[1].toFixed(2)+' C'+q.slice(2).map(v=>v.toFixed(2)).join(' ')}
function atlasIcon(key,size,color){return '<svg x="'+(-size/2)+'" y="'+(-size/2)+'" width="'+size+'" height="'+size+'" viewBox="0 0 256 256" fill="'+color+'">'+(glyphs[iconNames[key]]||'')+'</svg>'}
// 015: the same chromatic material system, now true XYZ meshes.
const atlasPalette=Mesh.P;
let living=null,lastLiving=0;
function createLiving(){
 const figure=el('figure',undefined,'narrative-art living-atlas'),svg=document.createElementNS(atlasNS,'svg');
 svg.setAttribute('viewBox','0 0 460 300');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('data-living-atlas','true');
 const P=atlasPalette;
 const markers=Object.entries(atlasGoals).map(([id,g])=>{const [x,y]=atlasProject(g.x,g.y);return '<g data-atlas-marker="'+id+'" transform="translate('+x+' '+y+')"><circle class="atlas-halo" r="20" fill="'+P.lime+'" opacity="0"/><circle class="atlas-pin" r="11" fill="'+P.ivory+'" stroke="'+P.cobalt+'" stroke-width="1.4"/>'+atlasIcon(id,13,P.cobalt)+'</g>'}).join('');
 const network=Object.keys(atlasGoals).map(id=>'<path data-atlas-network="'+id+'" d="'+atlasPath(atlasRoute(id))+'" stroke="'+P.cobalt+'" stroke-width="1.05" stroke-dasharray="2.2 5" fill="none" opacity=".36"/>').join('');
 const stroke=(id,color,w,halo,hw,dash='')=>'<path data-atlas-underlay="'+id+'" stroke="'+halo+'" stroke-width="'+hw+'" pathLength="1" '+dash+'/><path data-atlas-route="'+id+'" stroke="'+color+'" stroke-width="'+w+'" pathLength="1" '+dash+'/>';
 svg.dataset.artSystem='mofead-chromatic-014b';
 svg.innerHTML='<g fill="none" stroke="currentColor" opacity=".22"><ellipse cx="231" cy="151" rx="207" ry="91" transform="rotate(-16 231 151)" stroke-width=".85" stroke-dasharray="2 7"/><path d="M22 177 Q105 30 437 111" stroke-width=".7"/></g><g data-atlas-camera="true"><g data-atlas-city="true"></g>'+network+
 '<g fill="none" stroke-linecap="round" stroke-linejoin="round">'+stroke('human',P.cobalt,4.1,P.ivory,7.2)+stroke('ai',P.coral,4.3,P.ink,6.5)+stroke('shared',P.lime,7,P.cobalt,10.2)+stroke('observed',P.ink,2.8,P.ivory,5.2,'stroke-dasharray=".075 .06"')+'</g>'+markers+
 '<g data-atlas-traveler="true" transform="translate('+atlasProject(...atlasStation).join(' ')+')"><circle r="8.5" fill="'+P.cobalt+'" stroke="'+P.ivory+'" stroke-width="2.2"/><circle r="3.3" fill="'+P.lime+'"/></g></g>'+
 '<g fill="currentColor" font-family="Bricolage,system-ui,sans-serif"><text x="15" y="19" font-size="10.5" letter-spacing="2.1" font-weight="650">M E R I D I A N</text><text x="15" y="32" font-size="8.5" opacity=".72" letter-spacing="1">FICTIONAL CITY</text><text x="445" y="20" text-anchor="end" font-size="9" letter-spacing=".7">LIVING ATLAS</text><text data-atlas-stage="true" x="15" y="286" font-size="10.5" font-weight="600"></text><text data-atlas-need="true" x="445" y="286" text-anchor="end" font-size="10.5" font-weight="550"></text></g>';
 const caption=el('figcaption'),legend=el('div',undefined,'atlas-legend');legend.setAttribute('aria-hidden','true');
 for(const [key,label] of [['human','Human context'],['ai','AI perspective'],['observed','Observed choice'],['shared','Shared direction']]){const v=el('span',label,'atlas-key');v.dataset.key=key;legend.append(v)}
 const controls=el('div',undefined,'atlas-orbit');controls.setAttribute('role','group');controls.setAttribute('aria-label','Rotate the 3D city');
 const hint=el('span','Drag to rotate','orbit-hint');controls.append(hint);
 const control=(label,action,fn,icon)=>{const b=el('button',undefined,'orbit-button');b.type='button';b.dataset.orbit=action;b.setAttribute('aria-label',label);b.title=label;b.append(glyph(icon));b.onclick=fn;return b};
 const changeView=(dyaw,dtilt=0,reset=false)=>{orbit.yaw=reset?Mesh.DEFAULT.yaw:orbit.yaw+dyaw;orbit.tilt=reset?Mesh.DEFAULT.tilt:Mesh.clamp(orbit.tilt+dtilt,.30,1.04);if(living?.current)paintLiving(living.current)};
 controls.append(control('Rotate left','left',()=>changeView(-Math.PI/8),'direct'),control('Rotate right','right',()=>changeView(Math.PI/8),'direct'),control('Reset 3D view','reset',()=>changeView(0,0,true),'restart'));
 let drag=null;svg.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};svg.setPointerCapture?.(e.pointerId);svg.dataset.dragging='true';if(!drag.touch)e.preventDefault()});
 svg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;changeView(dx*.009,drag.touch?0:-dy*.006)});
 const release=e=>{if(drag?.id===e.pointerId){drag=null;delete svg.dataset.dragging}};svg.addEventListener('pointerup',release);svg.addEventListener('pointercancel',release);svg.addEventListener('lostpointercapture',release);
 figure.append(svg,controls,legend,caption);
 const city=svg.querySelector('[data-atlas-city]'),mesh=Mesh.create(city,atlasBlocks,atlasGoals);
 svg.dataset.model='parametric-xyz-orthographic';
 return {figure,svg,caption,legend,mesh,camera:svg.querySelector('[data-atlas-camera]'),city:svg.querySelector('[data-atlas-city]'),routes:Object.fromEntries(['human','ai','shared','observed'].map(id=>[id,svg.querySelector('[data-atlas-route='+id+']')])),underlays:Object.fromEntries(['human','ai','shared','observed'].map(id=>[id,svg.querySelector('[data-atlas-underlay='+id+']')])),markers:Object.fromEntries(Object.keys(atlasGoals).map(id=>[id,svg.querySelector('[data-atlas-marker='+id+']')])),traveler:svg.querySelector('[data-atlas-traveler]'),stage:svg.querySelector('[data-atlas-stage]'),need:svg.querySelector('[data-atlas-need]'),current:null,from:null,target:null,progress:1};
}
function atlasModel(node){
 const goal=state.goal,focus=atlasGoals[goal],attempts=state.approach?state.attempts[state.approach]:[],observed=state.selected||attempts.at(-1)||null;
 const synergy=['reveal','end'].includes(node),research=['evidence','finding'].includes(node),testing=['trial','detail'].includes(node),question=node==='challenge',has=!!focus,aiVisible=has&&(question||state.asked||state.approach==='intent'||synergy||research),sharedVisible=has&&synergy;
 const [fx,fy]=focus?[focus.x,focus.y]:[207,127];
 const zoom=has?(question?1.13:testing?1.04:synergy?1.06:1.09):1;
 const centerX=(207+fx)*.5,centerY=(127+fy)*.5;
 const tx=0,ty=0;
 const bend=state.approach==='intent'?-.32:.24;
 const stages={start:'01 / ARRIVAL',goals:'01 / CHOOSE A NEED',decision:'02 / HUMAN CONTEXT',challenge:'02 / QUESTION THE BRIEF',trial:'03 / TRY THE GUIDE',detail:'03 / OBSERVE',reveal:'04 / SYNTHESIS',evidence:'04 / RESEARCH',finding:'04 / RESEARCH',end:'05 / SHARED BRIEF'};
 const route=atlasRoute(goal,.10),aiRoute=atlasRoute(goal,bend),sharedRoute=atlasRoute(goal,state.approach==='intent'?-.09:.07),observedRoute=atlasRoute(observed,-.05);
 const model={zoom:Math.min(1.055,zoom),tx,ty,focus:[centerX,centerY],masses:Object.keys(atlasGoals).map(id=>has?(id===goal?(state.approach==='intent'?1.30:1.17):state.approach==='intent'?.78:1):1),cityOpacity:1,human:route,ai:aiRoute,shared:sharedRoute,observed:observedRoute,
 humanOpacity:has?(synergy?.52:1):0,aiOpacity:aiVisible?(synergy?.68:1):0,sharedOpacity:sharedVisible?1:0,observedOpacity:observed&&(testing||synergy||research)?1:0,
 humanDraw:has?1:0,aiDraw:aiVisible?1:0,sharedDraw:sharedVisible?1:0};
 for(const id of Object.keys(atlasGoals)){model['marker-'+id]=[has?(id===goal?1.42:id===observed?1.15:.78):1,has?(id===goal||id===observed?1:.43):1,id===goal?1:0]}
 const person=observed&&testing?[atlasGoals[observed].x,atlasGoals[observed].y]:atlasStation;
 model.person=person;return {model,goal,observed,synergy,research,stage:stages[node]||'',need:focus?.label||'FOUR POSSIBLE NEEDS'};
}
function paintLiving(v){
 const l=living;if(!l||!v)return;
 projection=Mesh.camera(orbit.yaw,orbit.tilt);
 const [cx,cy]=atlasProject(...v.focus),tx=(1-v.zoom)*cx,ty=(1-v.zoom)*cy;
 l.camera.setAttribute('transform','translate('+tx.toFixed(3)+' '+ty.toFixed(3)+') scale('+v.zoom.toFixed(4)+')');l.city.setAttribute('opacity',v.cityOpacity.toFixed(3));
 l.mesh.render(orbit,Object.fromEntries(Object.keys(atlasGoals).map((id,i)=>[id,v.masses[i]])));
 l.svg.dataset.yaw=orbit.yaw.toFixed(4);l.svg.dataset.tilt=orbit.tilt.toFixed(4);
 for(const path of l.svg.querySelectorAll('[data-atlas-network]'))path.setAttribute('d',atlasPath(atlasRoute(path.dataset.atlasNetwork)));
 for(const id of ['human','ai','shared','observed']){for(const path of [l.underlays[id],l.routes[id]]){path.setAttribute('d',atlasPath(v[id]));path.setAttribute('opacity',v[id+'Opacity'].toFixed(3));if(id!=='observed'){path.setAttribute('stroke-dasharray','1 1');path.setAttribute('stroke-dashoffset',(1-v[id+'Draw']).toFixed(4))}}}
 for(const [id,g] of Object.entries(atlasGoals)){const [x,y]=atlasProject(g.x,g.y),[scale,opacity,halo]=v['marker-'+id],mark=l.markers[id];mark.setAttribute('transform','translate('+x+' '+y+') scale('+scale.toFixed(3)+')');mark.setAttribute('opacity',opacity.toFixed(3));mark.querySelector('.atlas-halo').setAttribute('opacity',(.20*halo).toFixed(3));mark.querySelector('.atlas-pin').setAttribute('stroke',halo>.5?atlasPalette.ink:atlasPalette.cobalt);mark.querySelector('.atlas-pin').setAttribute('fill',halo>.5?atlasPalette.lime:atlasPalette.ivory)}
 l.traveler.setAttribute('transform','translate('+atlasProject(...v.person,1).map(n=>n.toFixed(2)).join(' ')+')');
}
function blendLiving(a,b,t){const v={};for(const k of Object.keys(b))v[k]=Array.isArray(b[k])?b[k].map((x,i)=>a[k][i]+(x-a[k][i])*t):a[k]+(b[k]-a[k])*t;return v}
function advanceLiving(dt){
 if(!living||living.progress>=1)return;
 living.progress=Math.min(1,living.progress+dt/.9);const u=living.progress,t=1-Math.pow(1-u,3);
 living.current=blendLiving(living.from,living.target,t);paintLiving(living.current);living.svg.dataset.transition= u===1?'settled':'moving';
}
function prepareLiving(node){
 if(!living)living=createLiving();const l=living,{model,goal,observed,synergy,research,stage,need}=atlasModel(node);
 l.figure.dataset.art=artFor(node);l.figure.classList.toggle('fusion-art',synergy);l.figure.classList.toggle('trial-atlas',['trial','detail'].includes(node));l.figure.dataset.atlasGoal=goal||'';l.figure.dataset.atlasObserved=observed||'';l.figure.dataset.atlasApproach=state.approach||'';l.figure.dataset.atlasAsked=String(state.asked);
 l.stage.textContent=stage;l.need.textContent=need;
 l.routes.shared.toggleAttribute('data-fusion-shape',synergy);
 if(synergy)l.figure.dataset.fusionSignature=goal+'-'+state.approach+'-'+(state.asked?'questioned':'direct');else delete l.figure.dataset.fusionSignature;
 l.legend.querySelector('[data-key=human]').hidden=!model.humanOpacity;l.legend.querySelector('[data-key=ai]').hidden=!model.aiOpacity;l.legend.querySelector('[data-key=observed]').hidden=!model.observedOpacity;l.legend.querySelector('[data-key=shared]').hidden=!model.sharedOpacity;
 l.caption.textContent=stageArt[artFor(node)].caption;
 if(['trial','detail'].includes(node))l.caption.textContent=observed?'The highlighted need stays fixed; the dashed line follows the last choice you actually explored.':'The same need stays in view while you try this guide.';
 if(synergy)l.caption.textContent='The illustration represents your original need, the alternative AI perspective and the entry you explored. It is not a navigation or performance result.';
 l.target=model;l.from=l.current||model;
 if(!l.current||paused||mq.matches){l.current=model;l.progress=1;paintLiving(model);l.svg.dataset.transition='settled'}else{l.progress=0;l.svg.dataset.transition='moving';paintLiving(l.current)}
 return l.figure;
}
function artFor(node){if(node==='start'||node==='goals')return 'city';if(node==='decision')return 'fork';if(node==='challenge')return 'question';if(node==='end')return 'reflection';if(node==='reveal')return 'synergy';if(node==='finding'&&['agency','diversity'].includes(state.evidence))return state.evidence;return 'evidence'}

function sharedBrief(g,a){
 const q=el('section',undefined,'shared-brief');q.setAttribute('aria-labelledby','shared-brief-title');
 const h=el('h2','A shared design brief');h.id='shared-brief-title';q.append(h,el('p','Composed from this exploration · Proposed, not validated','brief-status'));
 const dl=el('dl');for(const [label,value] of [
  ['Human insight',g.situation],
  [state.asked?'Question considered':'Question to consider',g.question],
  ['Design direction',a.name+' — '+a.description],
  ['What you observed',state.complete.includes(state.approach)?'Found the requested information.':state.attempts[state.approach].length?'Explored a different item; the need still requires verification.':'Not tested during this visit.'],
  ['Next test',g.task+' Compare both approaches with the same information; observe task completion and clarity.']
 ]){dl.append(el('dt',label),el('dd',value))}
 q.append(dl,el('p','The brief is assembled from your choices and the authored example. It is not a new AI-generated design or a proven performance result.','brief-status'));
 return q;
}

function illustrate(n,node){
 const figure=prepareLiving(node);
 if(['trial','detail'].includes(node)){n.append(figure);return}
 const children=Array.from(n.children),i=children.findIndex(c=>c.classList.contains('choices'));
 const copy=el('div',undefined,'scene-copy'),actions=el('div',undefined,'scene-actions'),notes=el('div',undefined,'scene-notes');
 children.forEach((c,j)=>(i<0||j<i?copy:j===i?actions:notes).append(c));
 n.classList.add('visual-story');
 // DOM order is reading and keyboard order on narrow screens. The desktop
 // grid places the retained artwork beside the story, not below long notes.
 if(node==='start')n.append(copy,figure,actions,notes);else n.append(copy,actions,figure,notes);
}
function updateCue(){const cue=$('#scroll-cue');if(cue)cue.hidden=space.scrollHeight-space.clientHeight-space.scrollTop<=8}
function updateChapter(configured){
 const chapter=graph.chapters.findIndex(c=>c.id===configured.chapter),trail=$('#trail');
 trail.replaceChildren();const label=el('div',undefined,'chapter-label');label.append(el('strong',String(chapter+1).padStart(2,'0')+' / '+String(graph.chapters.length).padStart(2,'0')),el('span',graph.chapters[chapter].label));trail.append(label);
 const ticks=el('div',undefined,'chapter-ticks');ticks.setAttribute('aria-hidden','true');graph.chapters.forEach((c,i)=>{const t=el('i');t.dataset.chapterState=i===chapter?'current':i<chapter?'earlier':'later';ticks.append(t)});trail.append(ticks,el('span','More below ↓','scroll-cue'));trail.lastChild.id='scroll-cue';trail.lastChild.hidden=true;
 trail.setAttribute('aria-label','Chapter '+(chapter+1)+' of '+graph.chapters.length+': '+graph.chapters[chapter].label);
 exp.dataset.chapter=configured.chapter;requestAnimationFrame(updateCue)
}

function choose(label,action,fn,desc){const b=el('button',undefined,'choice');b.type='button';b.dataset.choice=action;const labelBox=el('span',label,'choice-label');if(desc)labelBox.append(el('small',desc));const arrow=glyph('direct');arrow.classList.add('arr');const leading=glyph(glyphFor(action));if(leading.dataset.phosphor!=='arrow-right')b.append(leading);else b.append(el('span',undefined,'choice-icon-spacer'));b.append(labelBox,arrow);b.onclick=fn;return b}
function choiceList(items){const n=el('div',undefined,'choices');for(const a of items)n.append(choose(...a));return n}
function story(title,body,context,em){const n=el('div',undefined,'story');if(context)n.append(el('p',context,'context'));const h=el('h1');h.append(document.createTextNode(title));if(em)h.append(document.createTextNode(' '),el('em',em));h.tabIndex=-1;n.append(h);if(body)n.append(el('p',body));return n}
function move(node,patch={}){if(!nodes.get(state.node)?.next.includes(node))throw Error('Invalid narrative edge '+state.node+' → '+node);stack.push(copy(state));state={...state,...patch,node};render(true)}
function restart(goal=null){orbit.yaw=Mesh.DEFAULT.yaw;orbit.tilt=Mesh.DEFAULT.tilt;stack=[];state={node:goal?'decision':'start',goal,approach:null,asked:false,selected:null,attempts:{topic:[],intent:[]},complete:[],evidence:null,seen:[]};render(true)}
function begin(goal){move('decision',{goal,approach:null,selected:null})}
function trial(approach){move('trial',{approach,selected:null})}
function detail(id){const tries=copy(state.attempts);tries[state.approach].push(id);const complete=id===state.goal?[...new Set([...state.complete,state.approach])]:state.complete;move('detail',{selected:id,attempts:tries,complete})}
function updateAdvance(){const btn=$('#advance'),inTrial=['trial','detail'].includes(state.node);btn.hidden=!inTrial;if(!inTrial){delete btn.dataset.choice;return}const tried=state.node==='detail';btn.dataset.choice=tried?'evidence':'skip-trial';btn.setAttribute('aria-label',tried?'Review result and continue to chapter four':'Skip interface test and continue to chapter four');btn.replaceChildren(el('span',tried?'Review result':'Skip test'),glyph('direct'));btn.onclick=()=>move('reveal');}
function render(focus=false){
 if(anim)anim.cancel();scene.replaceChildren();const g=byId(data.goals,state.goal),a=byId(data.approaches,state.approach);
 exp.dataset.node=state.node;exp.dataset.goal=state.goal||'';exp.dataset.approach=state.approach||'';
 let world='start',n,options=[];
 switch(state.node){
 case 'start':
  n=story('Better questions.','You are the designer. The brief is to build a city guide. But a traveler who has just arrived might need something much more specific. Can AI help you ask a better question before you design?','Beyond the Prompt','Better possibilities.');
  n.append(el('p','Choose a need, try two ways of organizing the same information, and turn what you learn into a shared brief.','compact story-promise'));
  if(remembered){
    const old=byId(data.goals,remembered.goal),other=approaches.find(x=>!remembered.complete.includes(x));
    n.append(el('p','Last time you explored: '+old.label+'.','compact'));
    if(other)options.push(['Try the other approach','resume',()=>{restart(old.id);trial(other)},'Return to the same need with a different interface.']);
    else{const next=data.goals.find(x=>x.id!==old.id);options.push(['Explore a different need','resume',()=>restart(next.id),next.label]);}
    options.push(['Choose a new path','start',()=>move('goals')],['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  }else options.push(['Meet the traveler','start',()=>move('goals')]);
  n.append(choiceList(options));break;
 case 'goals':
  world='choice';n=story('Start with the person.','A visitor has just arrived at Central Station in fictional Meridian. A city guide is your initial assignment. What does this person actually need right now?','01 / 05 · Understand the need');
  n.append(choiceList(data.goals.map(x=>[x.label,'goal-'+x.id,()=>begin(x.id)])));break;
 case 'decision':
  world='choice';n=story('Build the guide, or rethink it?',g.situation,'02 / 05 · Choose an approach · '+g.label);
  n.append(el('p','The original brief: make a city guide. Your chosen need: '+g.label.toLowerCase()+'. Decide whether to ask AI to execute the brief or examine the need first.','compact'));
  n.append(choiceList([['Follow the brief','direct',()=>trial('topic'),'Build a conventional guide organized by topic.'],['Question the brief with AI','question',()=>move('challenge',{asked:true}),'Explore whether a different organization would help.']]));const brief=el('details',undefined,'research-note');brief.append(el('summary','Read the full brief'),el('p',data.brief));n.append(brief);break;
 case 'challenge':
  world='challenge';n=story('AI asks a different question.',g.question,'02 / 05 · Reconsider the brief · '+g.label);
  n.append(el('p','Both prototypes contain the same four pieces of information. Only the way into them changes. You decide which to test first.','compact'));
  n.append(choiceList(data.approaches.map(x=>[x.name,'approach-'+x.id,()=>trial(x.id),x.description])));break;
 case 'trial':case 'detail':{
  world=state.approach;n=el('div',undefined,'trial');const isDetail=state.node==='detail';
  const left=story(isDetail?'What did you discover?':'Test the guide.',g.task,'03 / 05 · Test the design · '+g.label);
  left.append(el('p',isDetail?'You have seen what this entry contains. Try another entry, compare the other guide, or review your result.':'You are still the designer. Try the sample interface as if you were the traveler. Which entry would you choose to find the requested information?','compact'));n.append(left);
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
  const s=byId(data.sources,graph.reveal.sourceId);n=story(graph.reveal.title,'Same need. Same information. A different way to find it.','04 / 05 · Review the result');
  const tried=state.attempts[state.approach],found=state.complete.includes(state.approach);
  const observation=found?'You found the requested information in this guide.':tried.length?'You explored '+byId(data.goals,tried[tried.length-1]).title.toLowerCase()+', rather than the original need.':'You skipped the interface test. The design still needs to be tested.';
  const comparison=el('section',undefined,'narrative-comparison');comparison.setAttribute('aria-label','Same information, two entry points');
  for(const [id,label] of [['topic','By topic'],['intent','By need']]){const part=el('div',undefined,'comparison-part');part.dataset.approach=id;part.dataset.selected=String(id===state.approach);const labelRow=el('span',label,'comparison-label');part.append(labelRow,el('strong',g[id==='topic'?'category':'intent']));if(id===state.approach)part.append(el('span','Your chosen guide','comparison-selected'));comparison.append(part)}
  n.append(comparison,el('p',observation,'trial-observation compact'));
  n.append(choiceList([[graph.reveal.composeLabel,'compose',()=>move('end')],[graph.reveal.nextLabel,'explore-lenses',()=>move('evidence')]]));
  const pair=el('div',undefined,'synergy-pair');pair.setAttribute('aria-label','Complementary contributions');
  const human=el('section',undefined,'synergy-part');human.append(el('h2','Human · purpose and judgment'),el('p','You identified a need: '+g.label+'. You decide whether the interface serves it.','compact'));
  const ai=el('section',undefined,'synergy-part');ai.append(el('h2','AI · a different perspective'),el('p',(state.asked?'The question you considered: ':'A question you could explore: ')+g.question,'compact'));
  pair.append(human,ai);n.append(pair);
  n.append(el('p','The point is not that the second guide always wins. AI can help reveal another way to frame a problem; human judgment and testing determine whether it is useful.','synergy-result'));
  const proof=el('details',undefined,'research-note');proof.append(el('summary','Evidence and limits'),el('p',s.text),el('p',s.limit,'compact'));const link=el('a',s.citation+' ↗','text-action');link.href=s.url;proof.append(link);n.append(proof,el('p','These are authored examples, not live AI output or a controlled comparison.','compact'));break;}
 case 'evidence':
  world='evidence';n=story('What makes us better together?','The ambition is synergy. Explore what research can teach us about performance, creative diversity and human agency.','04 / 05 · Optional research · same design decision');n.append(choiceList(data.sources.map(s=>[s.label,'evidence-'+s.id,()=>move('finding',{evidence:s.id,seen:[...new Set([...state.seen,s.id])]})])));break;
 case 'finding':{
  world='evidence';const s=byId(data.sources,state.evidence);n=story(s.title,s.text,'04 / 05 · Optional research · '+s.citation);n.append(el('p',s.limit,'compact'));const a=el('a','Read the study ↗','text-action');a.href=s.url;n.append(a,choiceList([['Reflect on my choices','finish',()=>move('end')],['Explore another finding','other-evidence',()=>move('evidence')]]));break;}
 case 'end':{
  world='end';n=story('A better brief.','You began with a city guide. You now have a specific need, a design direction and a question to test. That is the purpose of working together.','05 / 05 · Write the brief');n.className='outcome';const results=el('div',undefined,'decision');
  results.append(el('p','Need: '+g.label),el('p','Brief: '+(state.asked?'Questioned before choosing':'Used directly')));
  for(const id of approaches){if(state.attempts[id].length)results.append(el('p',byId(data.approaches,id).name+': '+state.attempts[id].length+' selection(s) · '+(state.complete.includes(id)?'task found':'not completed')))}
  if(state.evidence)results.append(el('p','Explored: '+byId(data.sources,state.evidence).label));
  n.append(sharedBrief(g,a));
  options=[];if(state.complete.length<2)options.push(['Try the alternative','compare',()=>trial(approaches.find(x=>!state.complete.includes(x)))]);
  options.push(['Choose another perspective','other-evidence',()=>move('evidence')],['Remember this exploration','remember',()=>{if(remember()){const b=scene.querySelector('[data-choice=remember]');b.querySelector('.choice-label').textContent='Saved on this browser';b.disabled=true}}],['Start a new exploration','restart',()=>restart()]);
  if(remembered)options.push(['Forget saved exploration','forget',()=>{clearMemory();render(true)}]);
  n.append(choiceList(options),el('p',g.reflection,'compact'),results,el('p','Better questions make better possibilities; testing determines which are useful.','synergy-result'),el('p','These are your own choices, not a design-quality score. '+data.limitation,'compact'));const related=el('a','Explore a related inquiry: Beyond the Page ↗','text-action');related.href='../narrative-002/';n.append(related);break;}
 default:restart();return;
 }
 const configured=nodes.get(state.node);exp.dataset.world=configured.world==='approach'?state.approach:configured.world;exp.dataset.role=configured.role;illustrate(n,state.node);scene.append(n);space.scrollTop=0;$('#back').disabled=!stack.length;updateChapter(configured);updateAdvance();status(graph.chapters.find(c=>c.id===configured.chapter).label+(g?' · '+g.label:'')+(a?' · '+a.name:''));
 if(focus){const h=scene.querySelector('h1');h?.focus({preventScroll:true});space.scrollTop=0}
 const title=n.querySelector('h1');if(!paused&&!mq.matches&&title?.animate)anim=title.animate([{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:360,easing:'cubic-bezier(.22,.68,.32,1)'});
 resize();
}
function measure(){const v=visualViewport;if(v&&Math.abs(v.scale-1)>.035)return;exp.style.setProperty('--view-height',Math.floor(v?.height||innerHeight)+'px')}
function resize(){measure();requestAnimationFrame(updateCue);if(!ctx||reading)return;const r=exp.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1400000/(W*H)));const c=$('#field');const w=Math.round(W*dpr),h=Math.round(H*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h}draw()}
function draw(){if(!ctx||!W||!H||reading)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);const w=exp.dataset.world,accent=['start','end'].includes(w)?'#dcf979':['challenge'].includes(w)?'#2716be':'#5131e7',color=['start','end'].includes(w)?'#b8a2ff':'#ff845b';const seed=(goals.indexOf(state.goal)+2)*.73+(state.approach==='intent'?1.1:0),phase=time*.26+seed,small=W<760;const cx=W*(small?.81:.82),cy=H*.52,s=Math.min(W,H);const bands=small?22:38;
 for(let i=0;i<bands;i++){const v=i/(bands-1)-.5;ctx.beginPath();for(let j=0;j<=80;j++){const u=j/80,t=(u-.5)*3.1,spread=s*(state.approach==='intent'?.37:.25),split=state.node==='challenge'?Math.sign(v)*Math.pow(u,2)*s*.25:0,x=cx+s*.45*Math.sin(t+phase*.2)+spread*v*Math.cos(t*1.8+phase)+split,y=cy+s*.49*t+spread*v*Math.sin(t*2.2-phase*.3);j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.strokeStyle=i%7===0?accent:color;ctx.lineWidth=i%7===0?2:1;ctx.globalAlpha=.24+.54*Math.sin(Math.PI*i/(bands-1));ctx.stroke()}ctx.globalAlpha=1}
function frame(t){raf=0;if(paused||reading||document.hidden)return;if(lastLiving)advanceLiving(Math.min(.05,(t-lastLiving)/1000));lastLiving=t;if(!last)last=t;if(t-last>=40){time+=Math.min(.1,(t-last)/1000);last=t;draw()}raf=requestAnimationFrame(frame)}
function sync(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;lastLiving=0;if(!paused&&!reading&&!document.hidden)raf=requestAnimationFrame(frame)}
function motion(v){paused=v;exp.dataset.motion=v?'paused':'playing';const b=$('#motion'),label=v?'Play motion':'Pause motion';b.dataset.action=v?'play':'pause';b.setAttribute('aria-label',label);b.title=label;$('#motion-label').textContent=label;if(v&&anim){anim.cancel();anim=null}if(v&&mq.matches&&living?.target){living.current=living.target;living.progress=1;paintLiving(living.current);living.svg.dataset.transition='settled'}draw();sync()}
function read(v){reading=v;root.classList.toggle('reading',v);if(anim)anim.cancel();if(v){$('#source h2').tabIndex=-1;$('#source h2').focus({preventScroll:true});window.scrollTo(0,0)}else{window.scrollTo(0,0);resize();scene.querySelector('h1')?.focus({preventScroll:true})}sync()}
async function fonts(){const deadline=performance.now()+12000;let timer;try{await Promise.race([(async()=>{let f=[];while(performance.now()<deadline){f=Array.from(document.fonts||[]);if(['Bricolage','Instrument'].every(n=>f.some(x=>x.family.replace(/["']/g,'')===n)))break;await new Promise(r=>setTimeout(r,60))}for(const name of ['Bricolage','Instrument']){const face=f.find(x=>x.family.replace(/["']/g,'')===name);if(!face)throw Error('Missing '+name);await face.load();if(face.status!=='loaded')throw Error('Font failed '+name)}})(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Font deadline')),12000))])}finally{clearTimeout(timer)}}
(async()=>{try{await fonts();ctx=$('#field').getContext('2d');measure();root.classList.add('ready');exp.dataset.ready='true';$('#motion').hidden=!ctx;$('#footer').hidden=false;$('#back').onclick=()=>{if(stack.length){state=stack.pop();render(true)}};$('#reset').onclick=()=>restart();const backIcon=glyph('direct');backIcon.classList.add('back-icon');$('#back').replaceChildren(backIcon);$('#reset').replaceChildren(glyph('restart'));$('.brand').onclick=e=>{e.preventDefault();restart()};$('#motion').onclick=()=>motion(!paused);$('#source-link').onclick=e=>{e.preventDefault();read(true)};$('#return').onclick=e=>{e.preventDefault();read(false)};space.addEventListener('scroll',updateCue,{passive:true});window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});mq.addEventListener?.('change',e=>motion(e.matches));document.addEventListener('visibilitychange',sync);render();motion(paused);if(location.hash==='#source')read(true)}catch(e){root.classList.remove('ready');exp.dataset.error=String(e.message||e);status('Interactive view unavailable. Full source remains available.');console.warn('[M of EAD]',exp.dataset.error)}})()
})();