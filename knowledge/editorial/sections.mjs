// Immutable legacy records describe lenses rather than publication sections.
// The sidecar supplies their editorial metadata. New records can carry it directly.
import {readFileSync} from 'node:fs';
const legacy=JSON.parse(readFileSync(new URL('./sections.json',import.meta.url),'utf8'));
const routes=['explore','ai','design'];
const route=s=>s==='exploration'?'explore':s;
export function placement(record){
 const data=record.primarySection?record:legacy[record.id]||record;
 const lenses=[...new Set((record.lenses||[]).map(x=>route(x.toLowerCase())).filter(x=>routes.includes(x)))];
 const primary=route(data.primarySection)||(lenses.length===1?lenses[0]:null);
 const secondary=route(data.secondarySection);
 if(!routes.includes(primary)||(secondary&&(!routes.includes(secondary)||secondary===primary)))
  throw Error('Set one primary section and at most one distinct secondary for '+record.id);
 const result={primarySection:primary};
 if(secondary)result.secondarySection=secondary;
 for(const key of ['titleZh','summaryZh','teaser'])if(typeof data[key]==='string'&&data[key].trim())result[key]=data[key].trim();
 if(data.hasChinesePreview===true)result.hasChinesePreview=true;
 return result;
}
export function latestFirst(a,b){
 const stamp=r=>r.publishedAt||r.recordDate||r.date||'';
 return stamp(b).localeCompare(stamp(a))||a.id.localeCompare(b.id);
}
export function latestBySection(records){
 const leads={};
 for(const item of [...records].sort(latestFirst)){
  if(item.kind!=='editorial'||!(item.publishedAt||item.recordDate))continue;
  if(!leads[item.primarySection])leads[item.primarySection]=item;
 }
 return leads;
}
