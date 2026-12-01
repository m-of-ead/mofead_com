// Original deterministic XYZ form grammar. No external dependency.
function model(params){
 const count=Math.max(5,Math.min(18,Math.round(params.count))),twist=Math.max(-22,Math.min(22,params.twist)),gap=Math.max(8,Math.min(22,params.gap)),yaw=((params.yaw%360)+360)%360;
 const solids=[],N=24,z0=-(count-1)*gap/2;
 for(let i=0;i<count;i++){const a=(i-(count-1)/2)*twist*Math.PI/180,z=z0+i*gap,r=88+10*Math.sin(i/(count-1)*Math.PI),verts=[];
 for(let h=0;h<2;h++)for(let j=0;j<N;j++){let t=j*2*Math.PI/N,x=r*Math.sign(Math.cos(t))*Math.pow(Math.abs(Math.cos(t)),.68),y=r*Math.sign(Math.sin(t))*Math.pow(Math.abs(Math.sin(t)),.68);verts.push([x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z+(h?5:0)])}
 const faces=[Array.from({length:N},(_,j)=>j+N)];for(let j=0;j<N;j++){const k=(j+1)%N;faces.push([j,k,k+N,j+N])}solids.push({verts,faces,index:i})}
 return {count,twist,gap,yaw,solids};
}
function formSVG(params){
 const m=model(params),a=m.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tilt=.72,ct=Math.cos(tilt),st=Math.sin(tilt),scale=Math.min(2.0,300/((m.count-1)*m.gap*ct+245*st+10));
 const project=([x,y,z])=>{const u=c*x-s*y,v=s*x+c*y;return [320+u*scale,200+(st*v-ct*z)*scale,ct*v+st*z]};
 const eye=[s*ct,c*ct,st],faces=[],pals=[["#e5dfff","#8b72ff","#5131e7"],["#dcf979","#b7cd61","#2420ce"],["#ff633a","#d43c23","#2420ce"],["#8b72ff","#5131e7","#2420ce"]];
 for(const o of m.solids){for(let k=0;k<o.faces.length;k++){const pts=o.faces[k].map(j=>o.verts[j]),u=pts[1].map((n,i)=>n-pts[0][i]),v=pts[2].map((n,i)=>n-pts[0][i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(n.reduce((q,x,i)=>q+x*eye[i],0)<=1e-6)continue;const q=pts.map(project),palette=pals[(o.index===m.count-1)?1:o.index%4],fill=k===0?palette[0]:Math.abs(n[0])>Math.abs(n[1])?palette[1]:palette[2];faces.push({depth:q.reduce((a,p)=>a+p[2],0)/q.length,points:q.map(p=>p.slice(0,2).map(x=>x.toFixed(2)).join(",")).join(" "),fill})}}
 faces.sort((a,b)=>a.depth-b.depth);return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="Parametric sculpture of ${m.count} twisted layers" data-layers="${m.count}" data-vertices="${m.count*48}"><path d="M80 340H560 M320 44V356" stroke="#2420ce" stroke-width=".75" opacity=".22" stroke-dasharray="3 7"/><g stroke="#201454" stroke-width=".65" stroke-linejoin="round">${faces.map(f=>`<polygon points="${f.points}" fill="${f.fill}"/>`).join("")}</g></svg>`;
}
export {model,formSVG};
