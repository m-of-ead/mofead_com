/* 043C — Form / Transformation. One persistent set of round points in 3D. */
(function(global){
 'use strict';
 const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(-15+6*x))};
 const hash=x=>{const v=Math.sin(x*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
 const HOLD=4.5,MORPH=.95,HALF=HOLD+MORPH,CYCLE=2*HALF;
 const norm=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
 function phase(t){const q=((t%CYCLE)+CYCLE)%CYCLE;return q<HOLD?{name:'cube',mix:0,progress:0}:q<HALF?{name:'cube-to-sphere',mix:(q-HOLD)/MORPH,progress:(q-HOLD)/MORPH}:q<HALF+HOLD?{name:'sphere',mix:1,progress:1}:{name:'sphere-to-cube',mix:1-(q-HALF-HOLD)/MORPH,progress:(q-HALF-HOLD)/MORPH}}
 function points(n){const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
  const ex=i===0||i===n-1,ey=j===0||j===n-1,ez=k===0||k===n-1;if(!ex&&!ey&&!ez)continue;
  const x=2*i/(n-1)-1,y=2*j/(n-1)-1,z=2*k/(n-1)-1;
  const sx=x*Math.sqrt(1-y*y/2-z*z/2+y*y*z*z/3),sy=y*Math.sqrt(1-z*z/2-x*x/2+z*z*x*x/3),sz=z*Math.sqrt(1-x*x/2-y*y/2+x*x*y*y/3);
  const normal=norm(ex?x:0,ey?y:0,ez?z:0),id=out.length;
  out.push({id,x,y,z,sx,sy,sz,normal,edge:Number(ex)+Number(ey)+Number(ez)>1,delay:hash(id+83)*.14,seed:hash(id+319)})
 }return out}
 const rotate=(x,y,z,cy,sy,cx,sx,cz,sz)=>{const a=x*cy+z*sy,b=-x*sy+z*cy,c=y*cx-b*sx,d=y*sx+b*cx;return [a*cz-c*sz,a*sz+c*cz,d]};
 function create(ctx){
  let w=1,h=1,top=0,bottom=1,model=[],n=0,active=new Map(),targets=[],serial=0,stats={dashCount:0,pointCount:0,particleCount:0,activeCount:0,impulseCount:0,markShape:'circle',fitBounds:null};
  function resize(width,height,upper,lower){
   if(width!==w||height!==h||Math.abs(upper-top)>2||Math.abs(lower-bottom)>2)active.clear();
   w=Math.max(1,width);h=Math.max(1,height);top=clamp(upper,0,h);bottom=clamp(lower,top,h);const next=w<500?13:19;if(next!==n){n=next;model=points(n);active.clear()}targets=[];
  }
  function draw(t,theme,color){
   ctx.clearRect(0,0,w,h);const ah=bottom-top;if(ah<16||!model.length)return;
   const state=phase(t),mobile=w<500,light=theme!=='dark',ay=.68+t*.30,ax=-.34+.10*Math.sin(t*.23),az=-.09+.06*Math.sin(t*.16),cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax),cz=Math.cos(az),sz=Math.sin(az);
   const centerX=w*.5,centerY=(top+bottom)*.5,unit=Math.min(w*.79,ah*.92)/3.72,cam=5.8,sphereRadius=1.31;
   const buckets=Array.from({length:16},()=>[]),groups=new Set();targets=[];let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity,scattered=0,ordered=0,maxDisplacement=0,sum=0;
   for(const [id,a] of active)if(t-a.time>=3.65)active.delete(id);
   for(const p of model){
    let m=state.mix;if(state.name==='cube-to-sphere')m=ease((state.progress-p.delay)/(1-p.delay));else if(state.name==='sphere-to-cube')m=1-ease((state.progress-p.delay)/(1-p.delay));
    const swell=1+.075*Math.sin(PI*m),x=(p.x+(p.sx*sphereRadius-p.x)*m)*swell,y=(p.y+(p.sy*sphereRadius-p.y)*m)*swell,z=(p.z+(p.sz*sphereRadius-p.z)*m)*swell;
    const [a,b,c]=rotate(x,y,z,cy,sy,cx,sx,cz,sz),persp=cam/(cam-c),px=centerX+a*unit*persp,py=centerY+b*unit*persp;
    const [nx,ny,nz]=norm(p.normal[0]*(1-m)+p.sx*m,p.normal[1]*(1-m)+p.sy*m,p.normal[2]*(1-m)+p.sz*m),normal=rotate(nx,ny,nz,cy,sy,cx,sx,cz,sz);
    const facing=clamp(normal[2],0,1),illum=clamp(.45-normal[0]*.28-normal[1]*.22+facing*.27,.25,1),depth=clamp((c+1.9)/3.8,0,1),edge=p.edge*(1-m);
    let alpha=(light?.12:.085)+(light?.97:.92)*Math.pow(facing,.66)*(.27+.73*illum)+.12*depth+.20*edge;
    alpha=clamp(alpha,.075,.96);const radius=clamp(unit*(mobile?.0145:.012),.8,1.8)*(.83+.28*depth)*(1+.15*edge);
    targets.push({id:p.id,x:px,y:py,z:c,facing});let dx=0,dy=0;const hit=active.get(p.id);
    if(hit){const age=Math.max(0,t-hit.time),amp=ease(age/.62)*(1-ease((age-.74)/2.88)),d=hit.force*amp,curl=Math.sin(age*2.7+hit.seed*TAU)*9*amp;
     dx=Math.cos(hit.angle)*d-Math.sin(hit.angle)*curl;dy=Math.sin(hit.angle)*d+Math.cos(hit.angle)*curl;
     let f=1;if(dx>0)f=Math.min(f,(w-4-px)/dx);else if(dx<0)f=Math.min(f,(px-4)/-dx);if(dy>0)f=Math.min(f,(bottom-4-py)/dy);else if(dy<0)f=Math.min(f,(py-top-4)/-dy);f=clamp(f,0,1);dx*=f;dy*=f;
     const dis=Math.hypot(dx,dy);maxDisplacement=Math.max(maxDisplacement,dis);sum+=dis;scattered++;groups.add(hit.group)
    }else ordered++;
    const xx=px+dx,yy=py+dy;minx=Math.min(minx,xx-radius);maxx=Math.max(maxx,xx+radius);miny=Math.min(miny,yy-radius);maxy=Math.max(maxy,yy+radius);
    const index=clamp(Math.round(alpha*15),1,15);buckets[index].push(xx,yy,radius);
   }
   ctx.fillStyle=light?'#d44822':(color||'#ff633a');for(let i=1;i<16;i++){const b=buckets[i];if(!b.length)continue;ctx.globalAlpha=i/15;ctx.beginPath();for(let k=0;k<b.length;k+=3){ctx.moveTo(b[k]+b[k+2],b[k+1]);ctx.arc(b[k],b[k+1],b[k+2],0,TAU)}ctx.fill()}ctx.globalAlpha=1;
   const trackSample=targets.reduce((best,p)=>p.facing>.4&&(!best||Math.hypot(p.x-centerX,p.y-centerY)<Math.hypot(best.x-centerX,best.y-centerY))?p:best,null)||targets[Math.floor(targets.length/2)];
   stats={shape:state.name,morph:state.mix,cycleSeconds:CYCLE,holdSeconds:HOLD,transitionSeconds:MORPH,rotation:ay,markShape:'circle',pointCount:model.length,dashCount:ordered,particleCount:scattered,activeCount:active.size,impulseCount:groups.size,maxDisplacement,meanDisplacement:scattered?sum/scattered:0,trackSample,fitBounds:{minx,miny,maxx,maxy,top,bottom,w,h}};
  }
  function burst(x,y,t){
   if(x<0||x>w||y<top||y>bottom||!targets.length)return 0;
   const mobile=w<500,r=mobile?80:Math.min(145,(bottom-top)*.33),near=targets.filter(p=>!active.has(p.id)).map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d);if(!near.length||near[0].d>r*.55)return 0;
   const group=++serial,max=Math.max(0,Math.min(mobile?230:440,700-active.size));let count=0;
   for(const {p,d} of near){if(d>=r||count>=max)break;const seed=hash(p.id*37+group*113),falloff=1-ease(d/r);if(seed>falloff*.86+.14)continue;const angle=(d<1?seed*TAU:Math.atan2(p.y-y,p.x-x))+(seed-.5)*1.5;
    active.set(p.id,{time:t,angle,force:(mobile?55:105)*(.3+.7*falloff)*(.65+.55*hash(seed*731)),seed,group});count++}
   return count;
  }
  return {resize,draw,burst,clear(){active.clear()},get stats(){return stats}};
 }
 global.MofeadLivingFlow=Object.freeze({create});
})(globalThis);
