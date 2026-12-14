// Public website-only smoke checks. No credentials, deployment, private repositories or uploads.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const origin='https://mofead.com';
const routes=[
 {url:'/',file:'index.html',type:'html'},
 {url:'/manifest.webmanifest',file:'manifest.webmanifest',type:'manifest'},
 {url:'/catalog.json',file:'catalog.json',type:'catalog'},
 {url:'/explore/library.json',file:'explore/library.json',type:'library'}
];
const need=(v,m)=>{if(!v)throw Error(m)};
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
export function validate(type,body){
 if(type==='html'){
  need(/<!doctype html/i.test(body)&&/<title>[^<]*M of EAD/i.test(body)&&/<meta[^>]*name=["']mofead-release["']/i.test(body),'Expected MOFEAD home shell missing');
  return;
 }
 const data=JSON.parse(body);
 if(type==='manifest'){
  need(data.name==='M of EAD'&&data.display==='standalone'&&Array.isArray(data.icons)&&data.icons.some(i=>i.sizes==='192x192')&&data.icons.some(i=>i.sizes==='512x512'),'Manifest shape mismatch');
 }else{
  const rows=data[type==='catalog'?'objects':'records'];
  need(nonempty(data.schemaVersion)&&Array.isArray(rows)&&rows.length>0,'Catalog/library shape mismatch');
  need(new Set(rows.map(x=>x.id)).size===rows.length&&rows.every(x=>nonempty(x.id)&&nonempty(x.version)&&nonempty(x.representations?.read)),'Duplicate or incomplete public record');
 }
}
async function bodyBounded(res){
 const rd=res.body?.getReader();need(rd,'Empty body');
 const chunks=[];let n=0;
 try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;need(n<=2_000_000,'Public response too large');chunks.push(Buffer.from(value))}}finally{await rd.cancel().catch(()=>{})}
 return Buffer.concat(chunks).toString('utf8');
}
async function live(r,transport=fetch){
 const started=Date.now(),url=origin+r.url;
 const res=await transport(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:r.type==='html'?'text/html':'application/json, application/manifest+json'}});
 need(res.status===200,'HTTP '+res.status);
 const mime=res.headers.get('content-type')||'';
 need(r.type==='html'?/text\/html/i.test(mime):/json/i.test(mime),'Unexpected response type');
 validate(r.type,await bodyBounded(res));
 return {route:r.url,status:res.status,elapsedMs:Date.now()-started};
}
async function fixtures(){
 for(const r of routes){const b=await readFile(new URL('../docs/'+r.file,import.meta.url),'utf8');validate(r.type,b)}
 assert.throws(()=>validate('html','<!doctype html><title>Not found</title>'));
 assert.throws(()=>validate('manifest','{}'));
 assert.throws(()=>validate('library',JSON.stringify({schemaVersion:'1.0',records:[{id:'same',version:'001',representations:{read:'/' }},{id:'same',version:'002',representations:{read:'/'}}]})));
 await assert.rejects(live(routes[0],async()=>new Response('not found',{status:404})));
 await assert.rejects(live(routes[1],async()=>new Response('<html>proxy</html>',{status:200,headers:{'content-type':'text/html'}})));
 console.log('Public repository files and failure fixtures passed.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);need(args.length===1&&['--local','--live'].includes(args[0]),'Choose --local or --live');
 if(args[0]==='--local')await fixtures();
 else{
  // Fixed known public routes only; never follow catalog links or fetch private hosts.
  const results=await Promise.allSettled(routes.map(r=>live(r)));
  results.forEach((x,i)=>console.log(JSON.stringify(x.status==='fulfilled'?x.value:{route:routes[i].url,status:'failed',reason:String(x.reason?.message||'request failed').slice(0,160)})));
  if(results.some(x=>x.status==='rejected'))process.exitCode=1;
 }
}
