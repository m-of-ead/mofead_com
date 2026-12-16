/* 043F — Navigation forms. One persistent set of round points in 3D. */
(function(global){
 'use strict';
 const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(-15+6*x))};
 const hash=x=>{const v=Math.sin(x*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
 const range=(a,b)=>a+Math.random()*(b-a);
 function sequence(shape,next){
  return {shape,next,hold:range(7,11),release:range(1.8,2.7),drift:range(1.4,3.2),
   gather:range(3.2,4.8),seed:range(0,10000),spin:range(-1,1),speed:range(.16,.25)};
 }
 const norm=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
 function points(n){const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
  const ex=i===0||i===n-1,ey=j===0||j===n-1,ez=k===0||k===n-1;if(!ex&&!ey&&!ez)continue;
  const x=2*i/(n-1)-1,y=2*j/(n-1)-1,z=2*k/(n-1)-1;
  const sx=x*Math.sqrt(1-y*y/2-z*z/2+y*y*z*z/3),sy=y*Math.sqrt(1-z*z/2-x*x/2+z*z*x*x/3),sz=z*Math.sqrt(1-x*x/2-y*y/2+x*x*y*y/3);
  const normal=norm(ex?x:0,ey?y:0,ez?z:0),id=out.length;
  out.push({id,x,y,z,sx,sy,sz,normal,edge:Number(ex)+Number(ey)+Number(ez)>1})
 }
 // One lane follows both sides in 4π. Spread the remainder across lanes on small screens.
 const lanes=n===13?5:7;
 for(let j=0;j<lanes;j++){
  const start=Math.round(j*out.length/lanes),end=Math.round((j+1)*out.length/lanes);
  for(let i=start;i<end;i++){
   out[i].phase=2*TAU*(i-start)/(end-start);
   out[i].cross=(j+.5)/lanes;
  }
 }
 return out}
 // A figure-eight centerline in projection. The crossing branches are 1.36 units apart in 3D.
 // Rotate the local transverse frame by half a turn per lap to connect the two edges.
 function bandPoint(u,v){
  const x=Math.cos(u),y=Math.sin(u),c2=x*x-y*y;
  const dx=-1.42*y,dy=1.52*c2,dz=.68*x;
  const flat=Math.hypot(dx,dy),speed=Math.hypot(flat,dz);
  const nx=-dy/flat,ny=dx/flat;
  const twist=.5*u+.12,side=.293*v*Math.cos(twist),lift=.293*v*Math.sin(twist);
  return [1.42*x+nx*side-ny*dz/speed*lift,
          1.52*x*y+ny*side+nx*dz/speed*lift,
          .68*y+flat/speed*lift];
 }
 function pose(shape){
  if(shape==='mobius')return turn(turn([0,0,0,1],.09,.065,0),0,0,-.21);
  return turn(turn([0,0,0,1],0,.68,0),-.43,0,0);
 }
 function ribbonFrame(model,rotate,unit,cam,t){
  // Track the moving bounding box so the twist never pulls the silhouette off center.
  let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
  for(const p of model){
   const u=p.phase+t*.52;
   const [a,b,c]=rotate(...bandPoint(u,p.cross));
   const f=unit*cam/(cam-c);
   p.rx=a*f;p.ry=b*f;p.rz=c;
   left=Math.min(left,p.rx);right=Math.max(right,p.rx);
   low=Math.min(low,p.ry);high=Math.max(high,p.ry);
   // A short traveling crest follows the same surface continuously over the half twist.
   p.signal=Math.pow(.5+.5*Math.cos(u-1.32*t),14);
  }
  return [(left+right)/2,(low+high)/2];
 }
 // Compose rotations around screen-space axes, including after a vertical flip.
 function turn(q,x,y,z){
  const angle=Math.hypot(x,y,z);
  if(!angle)return q;
  const f=Math.sin(angle/2)/angle,a=x*f,b=y*f,c=z*f,d=Math.cos(angle/2),[i,j,k,l]=q;
  const v=[d*i+a*l+b*k-c*j,d*j+b*l+c*i-a*k,d*k+c*l+a*j-b*i,d*l-a*i-b*j-c*k];
  const length=Math.hypot(...v);
  return v.map(n=>n/length);
 }
 function matrix([x,y,z,w]){
  return (a,b,c)=>[
   (1-2*(y*y+z*z))*a+2*(x*y-w*z)*b+2*(x*z+w*y)*c,
   2*(x*y+w*z)*a+(1-2*(x*x+z*z))*b+2*(y*z-w*x)*c,
   2*(x*z-w*y)*a+2*(y*z+w*x)*b+(1-2*(x*x+y*y))*c];
 }
 function dust(model,seed){
  for(const p of model){
   const i=seed+p.id*13;
   p.u=hash(i);p.v=hash(i+1);p.depth=hash(i+2);p.release=hash(i+3)*.27;
   p.gather=hash(i+4)*.34;p.angle=hash(i+5)*TAU;p.bend=hash(i+6)-.5;
  }
 }
 function create(ctx,initial){
  let w=1,h=1,top=0,bottom=1,model=[],n=0,active=new Map(),targets=[],serial=0,stats={dashCount:0,pointCount:0,particleCount:0,activeCount:0,impulseCount:0,markShape:'circle',fitBounds:null};
  let q=turn(turn(turn([0,0,0,1],0,.66,0),-.44,0,0),0,0,-.045);
  if(initial)q=pose(initial);
  // Show each form once before shuffling, without immediate repeats at the seam.
  const queue=['sphere'];
  function following(current){
   if(!queue.length){
    const others=['cube','mobius','sphere'].filter(v=>v!==current);
    if(Math.random()<.5)others.reverse();
    queue.push(others[0],...(Math.random()<.5?[current,others[1]]:[others[1],current]));
   }
   return queue.shift();
  }
  let ribbonTime=0,aligned=false;
  let seq=sequence(initial||'cube','mobius'),age=0,prev=0,dragging=false,vx=0,vy=0,rotation=0;
  let pinned=null,blend=0;
  // Retarget from the pixels currently on screen, including when hovering during dispersion.
  function preview(name){
   if(!name){pinned=null;return}
   if(dragging||!['sphere','mobius','cube'].includes(name))return;
   pinned=name;
   if(seq.shape===name&&age<seq.hold){age=0;return}
   for(const p of model)p.from=p.screen;
   queue.length=0;
   seq=sequence(name,following(name));age=0;aligned=false;blend=1;
   q=pose(name);ribbonTime=0;vx=vy=0;active.clear();dust(model,seq.seed);
  }
  function grab(){dragging=true;vx=vy=0}
  function move(dx,dy,seconds){
   const scale=3.4/Math.max(130,Math.min(w*.79,(bottom-top)*.92));
   q=turn(q,-dy*scale,dx*scale,0);
   vx=clamp(dx*scale/seconds,-3,3);vy=clamp(dy*scale/seconds,-3,3);
  }
  function end(cancel){dragging=false;if(cancel)vx=vy=0}
  function resize(width,height,upper,lower){
   if(width!==w||height!==h||Math.abs(upper-top)>2||Math.abs(lower-bottom)>2)active.clear();
   w=Math.max(1,width);h=Math.max(1,height);top=clamp(upper,0,h);bottom=clamp(lower,top,h);const next=w<500?13:19;if(next!==n){n=next;model=points(n);dust(model,seq.seed);active.clear()}targets=[];
  }
  function draw(t,theme,color,reduced=false){
   if(reduced){pinned=null;blend=0;active.clear()}
   const ah=bottom-top;ctx.clearRect(0,0,w,h);if(ah<16||!model.length)return;
   const dt=Math.max(0,t-prev);prev=t;
   if(!dragging&&!reduced){
    if(!pinned)age+=dt;
    blend=Math.max(0,blend-dt/.92);
    if(age>=seq.hold+seq.release+seq.drift+seq.gather){
     age=0;seq=sequence(seq.next,following(seq.next));dust(model,seq.seed);aligned=false;
    }
    const spin=seq.speed*dt;
    rotation+=spin;
    const scattered=age>=seq.hold+seq.release;
    // Reframe only while every particle is in the dust field. Keep the drag pose while visible.
    if(scattered&&!aligned){
     aligned=true;
     if(seq.next==='mobius'){
      q=pose('mobius');
      ribbonTime=0;
     }else if(seq.shape==='mobius'){
      q=turn(turn([0,0,0,1],0,range(.35,.85),0),-.43,0,0);
     }
    }
    if((scattered?seq.next:seq.shape)==='mobius'){
     ribbonTime+=dt;
     // A small change in inclination reveals the twist without ever flattening the default view.
     q=turn(q,(-vy+.088*Math.cos(ribbonTime*.82))*dt,(vx+.092*Math.cos(ribbonTime*.74))*dt,.05*Math.sin(ribbonTime*.83)*dt);
    }else q=turn(q,-vy*dt,spin+vx*dt,0);
    vx*=Math.exp(-4.4*dt);vy*=Math.exp(-4.4*dt);
   }
   const u=reduced?-1:age-seq.hold, tail=u-seq.release-seq.drift;
   const stage=u<=0?'form':u<seq.release?'release':tail<=0?'drift':'gather';
   const shape=tail>0?seq.next:seq.shape,m=shape==='sphere',ribbon=shape==='mobius';
   const mobile=w<500,light=theme!=='dark',rotate=matrix(q);
   const unit=Math.min(w*.79,ah*.92)/3.72,cam=7.8,sphereRadius=1.31;
   const centerX=w/2,centerY=top+ah*.466;
   // Center the projected silhouette. The centroid of the 3D model is lower on screen at some angles.
   let ox=0,oy=0;
   if(ribbon)[ox,oy]=ribbonFrame(model,rotate,unit,cam,ribbonTime);
   else if(!m){
    let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity;
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
     const [i,j,k]=rotate(x,y,z),f=unit*cam/(cam-k);
     l=Math.min(l,i*f);r=Math.max(r,i*f);a=Math.min(a,j*f);b=Math.max(b,j*f);
    }
    ox=(l+r)/2;oy=(a+b)/2;
   }
   const buckets=Array.from({length:16},()=>[]),groups=new Set();targets=[];let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity,scattered=0,ordered=0,maxDisplacement=0,sum=0;
   for(const [id,a] of active)if(t-a.time>=3.65)active.delete(id);
   for(const p of model){
    let px,py,c,facing,alpha,radius;
    if(ribbon){
     px=centerX+p.rx-ox;py=centerY+p.ry-oy;c=p.rz;
     const depth=clamp((c+1.1)/2.2,0,1);
     facing=depth;
     alpha=clamp(.20+.69*depth+.32*p.signal+.06*p.cross,.12,1);
     radius=clamp(unit*(mobile?.0125:.009),.87,1.65)*(.75+.45*depth+.23*p.signal);
    }else{
     const [a,b,z]=m?rotate(p.sx*sphereRadius,p.sy*sphereRadius,p.sz*sphereRadius):rotate(p.x,p.y,p.z);
     c=z;
     const persp=cam/(cam-c);
     px=centerX+a*unit*persp-ox;py=centerY+b*unit*persp-oy;
     const normal=m?rotate(p.sx,p.sy,p.sz):rotate(...p.normal);
     facing=clamp(normal[2],0,1);
     const illum=clamp(.45-normal[0]*.28-normal[1]*.22+facing*.27,.25,1),depth=clamp((c+1.9)/3.8,0,1),edge=m?0:p.edge;
     alpha=clamp(.15+.89*Math.pow(facing,.63)*(.39+.61*illum)+.10*depth+.16*edge,.15,1);
     radius=clamp(unit*(mobile?.016:.013),1.05,1.95)*(.86+.25*depth)*(1+.10*edge);
    }
    if(stage!=='form'){
     // A persistent particle flies along a bent path to its own slowly advecting star.
     const f=tail<=0?ease((u/seq.release-p.release)/(1-p.release)):
       1-ease((tail/seq.gather-p.gather)/(1-p.gather));
     const wave=p.angle+u*(.36+p.depth*.46);
     const starX=w*(-.055+1.11*p.u+.062*Math.sin(wave+4*p.v));
     const starY=h*(-.055+1.11*p.v+.073*Math.cos(wave*.83+4*p.u));
     const bend=(seq.spin*.55+p.bend)*f*(1-f);
     const dx=starX-px,dy=starY-py;
     px+=dx*f-dy*bend;
     py+=dy*f+dx*bend*Math.min(1,h/w);
     const lightness=.24+.65*p.depth+.09*Math.sin(2*wave);
     alpha+=(lightness-alpha)*f;
     radius+=(.65+.85*p.depth**3-radius)*f;
    }
    if(blend&&p.from&&!reduced){
     const k=ease((1-blend-p.release*.46)/(1-p.release*.46));
     const [startX,startY,startAlpha,startRadius]=p.from;
     const bend=k*(1-k)*p.bend*.27;
     const dx=px-startX,dy=py-startY;
     px=startX+dx*k-dy*bend;
     py=startY+dy*k+dx*bend*Math.min(1,h/w);
     alpha=startAlpha+(alpha-startAlpha)*k;
     radius=startRadius+(radius-startRadius)*k;
    }
    targets.push({id:p.id,x:px,y:py,z:c,facing});let dx=0,dy=0;const hit=active.get(p.id);
    if(hit){const age=Math.max(0,t-hit.time),amp=ease(age/.62)*(1-ease((age-.74)/2.88)),d=hit.force*amp,curl=Math.sin(age*2.7+hit.seed*TAU)*9*amp;
     dx=Math.cos(hit.angle)*d-Math.sin(hit.angle)*curl;dy=Math.sin(hit.angle)*d+Math.cos(hit.angle)*curl;
     const dis=Math.hypot(dx,dy);maxDisplacement=Math.max(maxDisplacement,dis);sum+=dis;scattered++;groups.add(hit.group)
    }else ordered++;
    const xx=px+dx,yy=py+dy;
    // Smooth attenuation near the copy and page edges, no hard band or piled-up dots.
    if(stage!=='form'||blend||hit){
     const air=ease(Math.min(xx,w-xx,yy,h-yy)/Math.max(28,Math.min(w,h)*.09));
     const focus=ease((yy-top*.45)/Math.max(1,top*.75));
     alpha*=air*(.26+.74*focus)*(.24+.76*ease((h-yy)/Math.max(1,h-bottom+45)));
    }
    p.screen=[xx,yy,alpha,radius];if(alpha<.015)continue;minx=Math.min(minx,xx-radius);maxx=Math.max(maxx,xx+radius);miny=Math.min(miny,yy-radius);maxy=Math.max(maxy,yy+radius);
    const index=clamp(Math.round(alpha*15),1,15);buckets[index].push(xx,yy,radius);
   }
   ctx.fillStyle=color||(light?'#d44822':'#ff633a');for(let i=1;i<16;i++){const b=buckets[i];if(!b.length)continue;ctx.globalAlpha=i/15;ctx.beginPath();for(let k=0;k<b.length;k+=3){ctx.moveTo(b[k]+b[k+2],b[k+1]);ctx.arc(b[k],b[k+1],b[k+2],0,TAU)}ctx.fill()}ctx.globalAlpha=1;
   const trackSample=targets.reduce((best,p)=>p.facing>.4&&(!best||Math.hypot(p.x-centerX,p.y-centerY)<Math.hypot(best.x-centerX,best.y-centerY))?p:best,null)||targets[Math.floor(targets.length/2)];
   stats={pinned,blend,fillColor:ctx.fillStyle,nextShape:seq.next,shape:stage==='form'?shape:stage,stage,centerX,centerY,dragging,orientation:q.slice(),
    holdSeconds:seq.hold,transitionSeconds:seq.release+seq.drift+seq.gather,rotation,markShape:'circle',pointCount:model.length,dashCount:ordered,particleCount:scattered,activeCount:active.size,impulseCount:groups.size,maxDisplacement,meanDisplacement:scattered?sum/scattered:0,trackSample,fitBounds:{minx,miny,maxx,maxy,top,bottom,w,h}};
  }
  function burst(x,y,t){
   if(x<0||x>w||y<top||y>bottom||!targets.length)return 0;
   const mobile=w<500,r=mobile?80:Math.min(145,(bottom-top)*.33),near=targets.filter(p=>!active.has(p.id)).map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d);if(!near.length||near[0].d>r*.55)return 0;
   const group=++serial,max=Math.max(0,Math.min(mobile?230:440,700-active.size));let count=0;
   for(const {p,d} of near){if(d>=r||count>=max)break;const seed=hash(p.id*37+group*113),falloff=1-ease(d/r);if(seed>falloff*.86+.14)continue;const angle=(d<1?seed*TAU:Math.atan2(p.y-y,p.x-x))+(seed-.5)*1.5;
    active.set(p.id,{time:t,angle,force:(mobile?55:105)*(.3+.7*falloff)*(.65+.55*hash(seed*731)),seed,group});count++}
   return count;
  }
  return {sample:()=>model.map(p=>p.screen?.slice()),resize,draw,burst,grab,move,end,preview,clear(){pinned=null;blend=0;active.clear();end(true)},get stats(){return {...stats,pinned,blend,dragging}}};
 }
 // Decimate in object space once. No per-frame screen-space culling or point swaps.
 function miniature(shape,small){
  let q=pose(shape),spin=0;
  const mesh=[];
  if(shape==='mobius'){
   // Uniform arc length along the centerline. Two laps close the twisted edge.
   const length=[0],steps=1024;
   for(let i=1;i<=steps;i++){
    const u=(i-.5)*TAU*2/steps;
    length.push(length[i-1]+Math.hypot(1.42*Math.sin(u),1.52*Math.cos(2*u),.68*Math.cos(u)));
   }
   const lanes=small?2:3,n=small?68:104;
   for(let i=0,j=1;i<n;i++){
    const d=i*length[steps]/n;
    while(length[j]<d)j++;
    const u=(j-1+(d-length[j-1])/(length[j]-length[j-1]))*2*TAU/steps;
    for(let l=0;l<lanes;l++)mesh.push({p:bandPoint(u,(l+.5)/lanes),phase:u});
   }
  }else if(shape==='cube'){
   for(const v of points(small?6:8))mesh.push({p:[v.x,v.y,v.z],normal:v.normal,edge:v.edge});
  }else{
   const rings=small?10:15;
   for(let j=0;j<=rings;j++){
    const a=PI*j/rings,r=Math.sin(a),n=Math.max(1,Math.round(2*r*rings));
    for(let i=0;i<n;i++){
     const b=TAU*i/n,p=[r*Math.cos(b),Math.cos(a),r*Math.sin(b)];
     mesh.push({p,normal:p});
    }
   }
  }
  function drag(x,y){q=turn(q,-y,x,0)}
  const rest=pose(shape);
  function advance(dt){
   spin+=dt;
   if(shape!=='mobius')return;
   // Ease back from an edge-on drag using the shortest quaternion arc.
   const sign=q.reduce((v,n,i)=>v+n*rest[i],0)<0?-1:1;
   const t=1-Math.exp(-2.65*dt);
   const v=q.map((n,i)=>n+(sign*rest[i]-n)*t),length=Math.hypot(...v);
   q=v.map(n=>n/length);
  }
  function project(w,h,mobile,burst){
   const ribbon=shape==='mobius',sphere=shape==='sphere';
   const rot=matrix(ribbon?turn(q,.075*Math.sin(spin*.64),.13*Math.sin(spin*.52),.135*Math.sin(spin*.41)):
    turn(q,0,spin*.24,0));
   const raw=mesh.map(({p,normal,edge,phase})=>{
    const [x,y,z]=rot(...p),f=7.8/(7.8-z);
    const a=ribbon?.47+.29*z+.22*Math.pow(.5+.5*Math.cos(phase-spin*2),6):
     .14+.09*z+.69*Math.sqrt(Math.max(0,rot(...normal)[2]))+(edge?.16:0);
    return [x*f,y*f,clamp(a,.09,1)];
   });
   const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1]);
   const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
   const fit=Math.min((w-5)/(r-l),(h-5)/(b-t));
   const scale=Math.min(fit,(h-5)/(sphere?2.04:ribbon?1.88:3.49));
   const radius=clamp(h*.012,.79,1.38)*(ribbon?.88:1);
   const count=mobile?866:1946;
   const dots=Array(count).fill([w/2,h/2,0,0]);
   for(let i=0;i<raw.length;i++){
    const [x,y,a]=raw[i],k=burst*(.6+.4*hash(i+17));
    const X=w/2+(x-(l+r)/2)*scale,Y=h/2+(y-(t+b)/2)*scale;
    const tx=2+(w-4)*hash(7*i+2),ty=2+(h-4)*hash(7*i+3);
    dots[Math.floor(i*count/raw.length)]=[X+(tx-X)*k,Y+(ty-Y)*k,a*(1-.32*k),radius*(.78+.32*a)];
   }
   return dots;
  }
  return {drag,advance,project,count:mesh.length};
 }
 global.MofeadLivingFlow=Object.freeze({create,miniature});
})(window);
