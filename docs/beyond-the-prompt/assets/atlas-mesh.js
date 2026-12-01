/* Spatial Narrative 015 — original parametric XYZ mesh with an orthographic
 * vector renderer. No external model, texture, WebGL or runtime library.
 * Geometry is retained; a camera rotates in world coordinates. Disjoint
 * extrusions are painter-sorted; conceptual routes are an intentional overlay. */
(()=>{'use strict';
const NS='http://www.w3.org/2000/svg';
const P=Object.freeze({cobalt:'#2420ce',ink:'#201454',violet:'#5131e7',purple:'#8b72ff',lilac:'#e5dfff',ivory:'#f9f8ef',coral:'#ff633a',lime:'#dcf979'});
const DEFAULT={yaw:.51,tilt:.64};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const worldCenter=[207,127,24];
function camera(yaw,tilt){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 function transform([x,y,z]){x-=worldCenter[0];y-=worldCenter[1];z-=worldCenter[2];const u=c*x-s*y,v=s*x+c*y;return [u,st*v-ct*z,ct*v+st*z]}
 const bounds=[];for(const x of [0,414])for(const y of [0,254])for(const z of [-10,70])bounds.push(transform([x,y,z]));
 const xs=bounds.map(a=>a[0]),ys=bounds.map(a=>a[1]),scale=Math.min(416/(Math.max(...xs)-Math.min(...xs)),252/(Math.max(...ys)-Math.min(...ys)));
 return {eye:[s*ct,c*ct,st],point(v){const q=transform(v);return [230+q[0]*scale,150+q[1]*scale,q[2]]}};
}
function normal(v){const a=v[0],b=v[1],c=v[2],u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]);return [u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function polyNode(parent,id){const p=document.createElementNS(NS,'polygon');p.dataset.meshFace=id;p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke',P.cobalt);p.setAttribute('stroke-width','.65');parent.append(p);return p}
function create(group,blocks,goals){
 const ground=document.createElementNS(NS,'g'),architecture=document.createElementNS(NS,'g');ground.dataset.meshLayer='ground';architecture.dataset.meshLayer='architecture';group.append(ground,architecture);
 const solids=[];let counter=0;
 function extrusion(id,foot,z,h,colors,focus=null,layer=architecture){
  const n=foot.length,verts=foot.map(([x,y])=>[x,y,z]).concat(foot.map(([x,y])=>[x,y,z+h])),faces=[Array.from({length:n},(_,i)=>i+n),Array.from({length:n},(_,i)=>n-1-i)];
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n,i+n])}
  const g=document.createElementNS(NS,'g');g.dataset.meshSolid=id;layer.append(g);
  const nodes=faces.map((idx,i)=>{const node=polyNode(g,id+'-'+i);return {idx,node}});
  const solid={id,verts,faces:nodes,g,z,h,colors,focus,layer,center:[foot.reduce((s,p)=>s+p[0],0)/n,foot.reduce((s,p)=>s+p[1],0)/n,z+h*.5]};solids.push(solid);return solid;
 }
 const box=(id,x,y,w,d,z,h,colors,focus=null,layer)=>extrusion(id,[[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z,h,colors,focus,layer);
 const cylinder=(id,x,y,r,z,h,colors,focus=null)=>extrusion(id,Array.from({length:12},(_,i)=>{const t=i/12*Math.PI*2;return [x+r*Math.cos(t),y+r*Math.sin(t)]}),z,h,colors,focus);
 const base=box('island',0,0,414,254,-9,9,[P.lilac,P.violet,P.cobalt],null,ground);base.faces.forEach(f=>f.node.setAttribute('stroke-width','1'));
 const streets=[];
 for(const [x,y,w,h] of [[0,60,414,14],[0,99,414,17],[0,157,414,18],[0,193,414,10],[103,0,15,254],[201,0,16,254],[349,0,13,254]]){
  const node=polyNode(ground,'street-'+counter++);node.setAttribute('fill',P.ivory);node.setAttribute('stroke','none');streets.push({node,verts:[[x,y,.2],[x+w,y,.2],[x+w,y+h,.2],[x,y+h,.2]]})
 }
 const anchors=new Set([2,8,16,23]),coral=new Set([5,12,20]);
 const nearest=(x,y)=>Object.keys(goals).reduce((a,b)=>Math.hypot(x-goals[a].x,y-goals[a].y)<Math.hypot(x-goals[b].x,y-goals[b].y)?a:b);
 blocks.forEach(([x,y,w,d,h],i)=>{
  const isBlue=anchors.has(i),isCoral=coral.has(i),focus=nearest(x+w*.5,y+d*.5),height=isBlue?h+20:isCoral?h+11:h*.8+4;
  const colors=isBlue?[P.purple,P.violet,P.cobalt]:isCoral?[P.coral,P.coral,P.ink]:[i%3===0?P.ivory:P.lilac,P.purple,P.violet];
  if(i===5||i===16){cylinder('tower-'+i,x+w*.5,y+d*.5,Math.min(w,d)*.44,0,height,colors,focus);return}
  if(isBlue){box('plinth-'+i,x,y,w,d,0,6,[P.lilac,P.purple,P.violet],focus);box('tower-'+i,x+3,y+3,w-6,d-6,6,height-6,colors,focus);box('crown-'+i,x+w*.25,y+d*.22,w*.50,d*.56,height,5,[P.ivory,P.purple,P.cobalt],focus)}
  else{box('block-'+i,x,y,w,d,0,height,colors,focus);if(isCoral)box('cap-'+i,x+w*.22,y+d*.22,w*.56,d*.56,height,4,[P.lilac,P.purple,P.violet],focus)}
 });
 // A sculptural station: paired lime volumes and an elevated canopy.
 box('station-podium',168,119,72,34,0,5,[P.ivory,P.purple,P.violet]);
 box('station-west',172,123,12,26,5,19,[P.lime,P.lime,P.cobalt]);
 box('station-east',224,123,12,26,5,19,[P.lime,P.lime,P.cobalt]);
 box('station-canopy',168,119,72,34,24,5,[P.lime,P.purple,P.cobalt]);
 for(const [i,[x,y]] of [[17,61],[15,175],[51,187],[98,113],[141,183],[158,113],[245,182],[299,116],[358,116],[396,177],[395,64],[211,41],[211,223]].entries()){
  cylinder('public-sculpture-'+i,x,y,3.4+i%3*.4,0,5+i%3*2,[i%3===0?P.coral:P.purple,P.purple,P.violet])
 }
 const pointString=(q)=>q.map(p=>p[0].toFixed(2)+','+p[1].toFixed(2)).join(' ');
 let prev='';
 function render(view,massing={}){
  const signature=[view.yaw.toFixed(4),view.tilt.toFixed(4),...Object.keys(goals).map(k=>(massing[k]||1).toFixed(3))].join('|');if(signature===prev)return;prev=signature;
  const cam=camera(view.yaw,view.tilt),ordered=[];
  for(const solid of solids){
   const factor=solid.focus?(massing[solid.focus]||1):1,v=solid.verts.map(([x,y,z])=>[x,y,z*factor]),visible=[];
   for(const face of solid.faces){const pts=face.idx.map(i=>v[i]),n=normal(pts),on=dot(n,cam.eye)>1e-6;face.node.setAttribute('display',on?'inline':'none');if(!on)continue;
    const q=pts.map(cam.point),d=q.reduce((s,p)=>s+p[2],0)/q.length;face.node.setAttribute('points',pointString(q));face.node.setAttribute('fill',n[2]>1e-6?solid.colors[0]:Math.abs(n[0])>Math.abs(n[1])?solid.colors[2]:solid.colors[1]);visible.push({node:face.node,d});
   }
   visible.sort((a,b)=>a.d-b.d).forEach(f=>solid.g.append(f.node));
   if(solid.layer===architecture)ordered.push({node:solid.g,d:cam.point([solid.center[0],solid.center[1],solid.center[2]*factor])[2]});
  }
  for(const s of streets)s.node.setAttribute('points',pointString(s.verts.map(cam.point)));
  ordered.sort((a,b)=>a.d-b.d).forEach(x=>architecture.append(x.node));
 }
 group.dataset.meshVertices=String(solids.reduce((s,x)=>s+x.verts.length,0));group.dataset.meshFaces=String(solids.reduce((s,x)=>s+x.faces.length,0));
 return {render};
}
window.MofeadAtlas3D=Object.freeze({P,DEFAULT,clamp,camera,create});
})();
