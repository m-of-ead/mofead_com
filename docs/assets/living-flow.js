/* Living Flow: an original arc-length filament / particle field.
 * The curve geometry is the existing MOFEAD Optical Flow composition.
 * No third-party runtime, textures, timers, network or user data.
 */
(function(global){
 'use strict';
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)},TAU=Math.PI*2;
 const hash=(x)=>{const y=Math.sin(x*127.1+311.7)*43758.5453123;return y-Math.floor(y)};
 function create(ctx){
  let w=1,h=1,top=0,bottom=1,targets=[],active=new Map(),serial=0,stats={dashCount:0,particleCount:0,activeCount:0,impulseCount:0,maxDisplacement:0,meanDisplacement:0,fitBounds:null},accent='#ff633a',light=true;
  function resize(width,height,upper,lower){
   if(width!==w||height!==h||Math.abs(upper-top)>2||Math.abs(lower-bottom)>2)active.clear();
   w=Math.max(1,width);h=Math.max(1,height);top=clamp(upper,0,h);bottom=clamp(lower,top,h);targets=[];
  }
  function curves(t){
   const mobile=w<500,n=mobile?44:Math.min(92,Math.round(w/18)+31),steps=mobile?84:116,raw=[];
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   for(let j=0;j<n;j++){
    const v=j/(n-1)*2-1,pts=[];
    for(let k=0;k<=steps;k++){
     const s=k/steps,tw=2.3*Math.sin(s*2.8+.2)+s*3.8+t*.12+.19*Math.sin(t*.21+s*6),taper=Math.pow(Math.sin(Math.PI*s),.68),width=(.18+.17*Math.sin(Math.PI*s))*taper;
     const x=s+.078*v*taper*Math.sin(tw),y=.47+.23*Math.sin(s*5.9-.85)+.12*s+v*width*Math.cos(tw);
     pts.push([x,y]);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    raw.push(pts)
   }
   const mx=Math.max(14,Math.min(34,w*.022)),ah=Math.max(1,bottom-top),aw=Math.max(1,w-2*mx),sx=aw/Math.max(.001,x1-x0),sy=ah*.78/Math.max(.001,y1-y0),dy=top+ah*.5-(y0+y1)*sy*.5;
   return raw.map(pts=>{let distance=0;const p=pts.map(([x,y],i)=>{const a=mx+(x-x0)*sx,b=dy+y*sy;if(i){const last=pts[i-1];distance+=Math.hypot((x-last[0])*sx,(y-last[1])*sy)}return [a,b,distance]});return {p,length:distance}})
  }
  function sample(lane,s){
   const p=lane.p,d=clamp(s,0,lane.length);let lo=0,hi=p.length-1;
   while(hi-lo>1){const m=(lo+hi)>>1;if(p[m][2]<d)lo=m;else hi=m}
   const a=p[lo],b=p[hi],len=Math.max(.0001,b[2]-a[2]),u=(d-a[2])/len;
   return {x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,tx:(b[0]-a[0])/len,ty:(b[1]-a[1])/len}
  }
  function safeOffset(x,y,dx,dy){
   let f=1;
   if(dx>0)f=Math.min(f,(w-3-x)/dx);else if(dx<0)f=Math.min(f,(x-3)/-dx);
   if(dy>0)f=Math.min(f,(bottom-3-y)/dy);else if(dy<0)f=Math.min(f,(y-top-3)/-dy);
   f=clamp(f,0,1);return [dx*f,dy*f]
  }
  function draw(t,theme,color){
   accent=color||accent;light=theme!=='dark';ctx.clearRect(0,0,w,h);
   if(bottom-top<16)return;
   for(const [key,a] of active)if(t-a.time>=3.65)active.delete(key);
   const lanes=curves(t),mobile=w<500,period=mobile?11.8:15,dashLength=mobile?5.2:7.2,width=mobile?.85:1.02,groups=new Set(),visibleIds=new Set();
   targets=[];let dashCount=0,particleCount=0,maxDisplacement=0,sumDisplacement=0,moved=0,minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity;
   const bounds=(x,y,pad=0)=>{minx=Math.min(minx,x-pad);miny=Math.min(miny,y-pad);maxx=Math.max(maxx,x+pad);maxy=Math.max(maxy,y+pad)};
   const strokeBuckets=Array.from({length:8},()=>[]),dotBuckets=Array.from({length:8},()=>[]);
   const stroke=(x,y,tx,ty,len,alpha)=>{if(alpha<=.02||len<.1)return;const i=clamp(Math.round(alpha*7),0,7);strokeBuckets[i].push(x-tx*len/2,y-ty*len/2,x+tx*len/2,y+ty*len/2);bounds(x,y,len/2+width);dashCount++};
   const dot=(x,y,r,alpha)=>{if(alpha<=.02||r<.1)return;const i=clamp(Math.round(alpha*7),0,7);dotBuckets[i].push(x,y,r);bounds(x,y,r);particleCount++};
   for(let j=0;j<lanes.length;j++){
    const lane=lanes[j],v=j/(lanes.length-1)*2-1,shade=.45+.55*Math.sin((v+1)*Math.PI*.5),phase=t*(mobile?17:24)*(0.85+hash(j)*.30)+hash(j+9)*period,alpha=(light?.22:.20)+(light?.40:.48)*shade;
    for(let k=Math.ceil(-phase/period);k<=Math.floor((lane.length-phase)/period);k++){
     const distance=k*period+phase,p=sample(lane,distance),key=j+':'+k,fade=smooth(0,period*.85,distance)*smooth(0,period*.85,lane.length-distance),a=active.get(key);
     targets.push({key,j,k,x:p.x,y:p.y,tx:p.tx,ty:p.ty});visibleIds.add(key);
     if(!a){stroke(p.x,p.y,p.tx,p.ty,dashLength*fade,alpha*fade);continue}
     groups.add(a.group);
     const age=Math.max(0,t-a.time),split=smooth(0,.23,age)*(1-smooth(2.45,3.62,age)),spread=smooth(0,.82,age)*(1-smooth(.9,3.50,age)),angle=a.angle,drift=a.force*spread;
     // The moving dash is replaced, not covered by a second particle effect.
     // Each independent fragment has a different direction and settling path.
     const tangentOffset=dotOffset=>{const q=safeOffset(p.x,p.y,Math.cos(angle)*drift+dotOffset*p.tx,Math.sin(angle)*drift+dotOffset*p.ty);return [p.x+q[0],p.y+q[1]]};
     const q=tangentOffset(0),disp=Math.hypot(q[0]-p.x,q[1]-p.y);maxDisplacement=Math.max(maxDisplacement,disp);sumDisplacement+=disp;moved++;
     if(split<.999)stroke(q[0],q[1],p.tx,p.ty,dashLength*fade*(1-split),alpha*fade*(1-split));
     if(split>.001){
      for(let b=0;b<2;b++){
       const theta=angle+(b?1:-1)*(.20+a.jitter*.53),f=drift*(b?.74:1.08),curl=Math.sin(age*2.2+a.jitter*TAU)*(b?1:-1)*9*spread;
       const [dx,dy]=safeOffset(p.x,p.y,Math.cos(theta)*f+p.tx*curl,Math.sin(theta)*f+p.ty*curl);
       dot(p.x+dx,p.y+dy,(mobile?.96:1.15)*(b?.76:1),alpha*fade*split*(b?.75:1));
      }
     }
    }
   }
   // A moving slot can leave the bounded trajectory; retire it rather than wrap a scattered dot across the screen.
   for(const key of active.keys())if(!visibleIds.has(key))active.delete(key);
   ctx.strokeStyle=accent;ctx.fillStyle=accent;ctx.lineWidth=width;ctx.lineCap='round';
   for(let i=0;i<8;i++){
    const s=strokeBuckets[i],d=dotBuckets[i];ctx.globalAlpha=i/7;
    if(s.length){ctx.beginPath();for(let k=0;k<s.length;k+=4){ctx.moveTo(s[k],s[k+1]);ctx.lineTo(s[k+2],s[k+3])}ctx.stroke()}
    if(d.length){ctx.beginPath();for(let k=0;k<d.length;k+=3){ctx.moveTo(d[k]+d[k+2],d[k+1]);ctx.arc(d[k],d[k+1],d[k+2],0,TAU)}ctx.fill()}
   }
   ctx.globalAlpha=1;
   stats={dashCount,particleCount,activeCount:active.size,impulseCount:groups.size,maxDisplacement,meanDisplacement:moved?sumDisplacement/moved:0,fitBounds:Number.isFinite(minx)?{minx,miny,maxx,maxy,top,bottom,w,h}:null,trackSample:targets[Math.floor(targets.length*.43)]||null};
  }
  function burst(x,y,t){
   if(!targets.length||x<0||x>w||y<top-16||y>bottom+16)return 0;
   const mobile=w<500,r=mobile?102:Math.min(175,w*.16),available=targets.filter(p=>!active.has(p.key)).map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d);
   if(!available.length||available[0].d>r)return 0;
   const group=++serial;let count=0;const limit=Math.max(0,Math.min(mobile?330:680,1200-active.size));
   for(const {p,d} of available){
    if(d>=r||count>=limit)break;
    const seed=hash(p.j*193+p.k*17+group*23),falloff=1-smooth(r*.28,r,d);
    if(falloff<.09||seed>falloff*.87+.13)continue;
    const direction=d<2?seed*TAU:Math.atan2(p.y-y,p.x-x)+(seed-.5)*1.12;
    active.set(p.key,{time:t,angle:direction,force:(mobile?67:116)*(.32+.68*falloff)*(.6+.65*hash(seed*813)),jitter:seed,group});count++;
   }
   return count
  }
  return {resize,draw,burst,clear(){active.clear()},get stats(){return stats}};
 }
 global.MofeadLivingFlow=Object.freeze({create});
})(globalThis);
