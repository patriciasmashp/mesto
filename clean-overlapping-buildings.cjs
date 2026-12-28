(function removeOverlaps(){
const fs=require('fs'),T=require('three'),city=require('./data/map/city.json'),outer=require('./data/map/outer.json');const records=[],selected=new Set(city.markers.map(m=>'c'+m.index));
function record(id,h,a){if(a.length<6)return;const p=[];for(let i=0;i<a.length;i+=2)p.push([a[i],a[i+1]]);const box=[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];records.push({id,h,p,box})}
city.buildings.forEach(([h,,a],i)=>record('c'+i,h,a));outer.buildings.forEach(([h,a],i)=>record('o'+i,h,a));
const dist=(p,a,b)=>{let dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)};
function inPoly(p,r){const [x,y]=p,b=r.box;if(x<b[0]-.0008||x>b[2]+.0008||y<b[1]-.0008||y>b[3]+.0008)return false;let yes=false;const poly=r.p;for(let i=0,k=poly.length-1;i<poly.length;k=i++){const a=poly[i],c=poly[k];if(dist(p,a,c)<.0008)return true;if((a[1]>y)!==(c[1]>y)&&x<(c[0]-a[0])*(y-a[1])/(c[1]-a[1])+a[0])yes=!yes}return yes}
const skip=new Set(),details={};
for(const r of records){if(selected.has(r.id))continue;const b=r.box,candidates=records.filter(q=>q.id!==r.id&&(q.h>r.h+.003||(Math.abs(q.h-r.h)<.003&&(selected.has(q.id)||(!selected.has(r.id)&&q.id<r.id))))&&q.box[0]<b[2]-.0002&&q.box[2]>b[0]+.0002&&q.box[1]<b[3]-.0002&&q.box[3]>b[1]+.0002);
 if(!candidates.length)continue;
 const samples=[];for(let i=0;i<r.p.length;i++){const a=r.p[i],b=r.p[(i+1)%r.p.length];samples.push(a,[(a[0]+b[0])/2,(a[1]+b[1])/2]);}
 if(!samples.every(p=>candidates.some(q=>inPoly(p,q))))continue;
 const tris=T.ShapeUtils.triangulateShape(r.p.map(([x,z])=>new T.Vector2(x,z)),[]);
 for(const tri of tris){const [a,b,c]=tri.map(i=>r.p[i]);samples.push([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]);}
 let sx=Math.max(.018,(b[2]-b[0])/30),sz=Math.max(.018,(b[3]-b[1])/30);
 for(let x=b[0]+sx/2;x<b[2];x+=sx)for(let z=b[1]+sz/2;z<b[3];z+=sz){const p=[x,z];if(inPoly(p,r))samples.push(p)}
 if(samples.every(p=>candidates.some(q=>inPoly(p,q)))){skip.add(r.id);details[r.id]=candidates.filter(q=>samples.some(p=>inPoly(p,q))).map(q=>q.id)}
}
const edgeKey=(a,b)=>{const x=a.map(c=>Math.round(c*1000)).join(','),y=b.map(c=>Math.round(c*1000)).join(',');return x<y?x+'|'+y:y+'|'+x};
const edges=new Map();for(const r of records){if(skip.has(r.id))continue;for(let i=0;i<r.p.length;i++){const a=r.p[i],b=r.p[(i+1)%r.p.length],k=edgeKey(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(r)}}
const avoid={};let count=0;for(const [k,rs] of edges){if(rs.length<2)continue;const s=rs.sort((a,b)=>b.h-a.h||Number(selected.has(b.id))-Number(selected.has(a.id))||a.id.localeCompare(b.id));for(const q of s.slice(1)){if(q.id===s[0].id)continue;(avoid[q.id]??=[]).push(k);count++}}
console.log('Removed covered outlines',skip.size,'shared lower edge faces',count,'specific c1586:',details.c1586);
if(!skip.has('c1586'))throw Error('Target duplicate not removed');
fs.writeFileSync('data/map/building-clean.json',JSON.stringify({skip:[...skip],avoid,detail:details.c1586}));
// The current scene module already imports the generated overlap masks.
})()
