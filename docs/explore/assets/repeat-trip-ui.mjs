import {requirements,tripBoard} from './repeat-trip.mjs';
const res=await fetch('record.json');if(!res.ok)throw Error('Record unavailable');const rec=await res.json(),spec=rec.experiment;let ctx={...spec.defaults},overrides={};const q=id=>document.getElementById(id);
function paint(focus){const m=requirements(spec,ctx,overrides);q('trip-board').innerHTML=tripBoard(spec,ctx,overrides,true);q('trip-announcement').textContent='Adaptive list includes '+m.adaptive.covered+' of '+m.adaptive.required+' defined requirements.';if(focus)q('trip-board').querySelector('[data-toggle="'+focus+'"]')?.focus();}
for(const d of spec.dimensions)q('trip-'+d.key).addEventListener('change',()=>{ctx[d.key]=q('trip-'+d.key).value==='true';paint()});
q('trip-board').addEventListener('click',e=>{const b=e.target.closest('button[data-toggle]');if(!b)return;const id=b.dataset.toggle,item=requirements(spec,ctx,overrides).items.find(x=>x.id===id);if(item&&!item.essential){overrides[id]=!item.included;paint(id)}});
q('trip-reset').onclick=()=>{overrides={};paint()};
paint();q('trip-controls').hidden=false;document.querySelector('.trip-lab').dataset.ready='true';
