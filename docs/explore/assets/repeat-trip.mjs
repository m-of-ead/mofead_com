// Synthetic fixture evaluation, deterministic and local.
function requirements(spec,context,overrides={}){
 const needed={always:true,outdoor:context.outdoor,"outdoor-rain":context.outdoor&&context.rain,"indoor-rain":!context.outdoor&&context.rain,optional:false,"different-outlet":context.adapter};
 const items=spec.items.map(item=>{const required=!!needed[item.rule],essential=item.rule==="always",manual=!essential&&typeof overrides[item.id]==="boolean",included=essential?true:manual?overrides[item.id]:required;return {...item,required,essential,included,manual,explanation:manual?(included?"Included by your choice.":"Excluded by your choice.")+" "+item.reason:required?item.reason:"Not required by this scenario. "+item.reason}});
 const count=field=>({included:items.filter(x=>x[field]).length,required:items.filter(x=>x.required).length,covered:items.filter(x=>x.required&&x[field]).length,missing:items.filter(x=>x.required&&!x[field]).map(x=>x.id),optionalIncluded:items.filter(x=>!x.required&&x[field]).length});
 return {items,fixed:count("priorPacked"),adaptive:count("included")};
}
function tripBoard(spec,context,overrides={},controls=false){
 const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"),m=requirements(spec,context,overrides);
 const pane=(title,key,stats,live)=>`<section class="trip-pane"><p class="eyebrow">${title}</p><p class="trip-metric" data-coverage="${key}">${stats.covered}<span> / ${stats.required}</span></p><p class="trip-caption">Scenario requirements included · ${stats.included} items</p><ul class="trip-items">${m.items.map(x=>`<li data-item="${esc(x.id)}" data-included="${x[key]}" data-required="${x.required}"><div><strong>${esc(x.label)}</strong><small>${live?esc(x.explanation):esc(x.history+" · "+(x.priorPacked?"Previously packed":"Not packed previously"))}</small></div>${live&&controls&&!x.essential?`<button type="button" data-toggle="${esc(x.id)}" aria-label="${x.included?"Exclude":"Include"} ${esc(x.label)}" aria-pressed="${x.included}">${x.included?"Included":"Add"}</button>`:`<span class="trip-state">${x[key]?"Included":"Not included"}</span>`}</li>`).join("")}</ul>${stats.missing.length?`<p class="trip-warning">Missing required items: ${esc(stats.missing.map(id=>m.items.find(x=>x.id===id).label).join(", "))}.</p>`:`<p class="trip-ok">All defined scenario requirements are included.</p>`}<p class="trip-caption">${stats.optionalIncluded} included items outside the defined requirements.</p></section>`;
 return pane("Fixed · last trip","priorPacked",m.fixed,false)+pane("Adaptive · this trip","included",m.adaptive,true);
}
function tripPreview(spec){
 const m=requirements(spec,spec.defaults);return `<div class="trip-preview" aria-label="Default synthetic scenario coverage"><p class="eyebrow">Different outlet · dry city trip</p><div><strong>${m.fixed.covered}/${m.fixed.required}</strong><span>Fixed list</span></div><div><strong>${m.adaptive.covered}/${m.adaptive.required}</strong><span>Adaptive list</span></div><p>Defined requirements included. Rule-based example, not a user study.</p></div>`;
}
export {requirements,tripBoard,tripPreview};
