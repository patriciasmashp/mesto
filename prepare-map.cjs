const fs=require('fs'),path=require('path')
const root=__dirname,osm=JSON.parse(fs.readFileSync(path.join(root,'data/raw/osm_map.json'),'utf8')),els=osm.elements
const nodes=new Map(els.filter(e=>e.type==='node').map(e=>[e.id,e])),ways=new Map(els.filter(e=>e.type==='way').map(e=>[e.id,e]))
const lat0=56.8405,lon0=60.6065,K=1113.2,C=Math.cos(lat0*Math.PI/180)
const xy=n=>[(n.lon-lon0)*K*C,(lat0-n.lat)*K],round=n=>Math.round(n*1000)/1000
const coords=w=>(w?.nodes||[]).map(id=>nodes.get(id)).filter(Boolean).map(xy)
const area=p=>Math.abs(p.reduce((a,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-y*u},0))/2
const centroid=p=>p.reduce((a,[x,y])=>[a[0]+x/p.length,a[1]+y/p.length],[0,0])
const seed=n=>Math.abs(Math.sin(n*12.9898)*43758.5453)%1
function simplify(p,t=.012){
 if(p.length<4)return p
 const a=p[0],b=p.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy
 let max=0,k=0
 for(let i=1;i<p.length-1;i++){const u=Math.max(0,Math.min(1,((p[i][0]-a[0])*dx+(p[i][1]-a[1])*dy)/(l||1))),d=Math.hypot(p[i][0]-a[0]-u*dx,p[i][1]-a[1]-u*dy);if(d>max){max=d;k=i}}
 return max>t?[...simplify(p.slice(0,k+1),t).slice(0,-1),...simplify(p.slice(k),t)]:[a,b]
}
function ring(p,t=.012){
 if(p.length>2&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.00001)p=p.slice(0,-1)
 if(p.length<3)return []
 let far=1;for(let i=2;i<p.length;i++)if(Math.hypot(p[i][0]-p[0][0],p[i][1]-p[0][1])>Math.hypot(p[far][0]-p[0][0],p[far][1]-p[0][1]))far=i
 return [...simplify(p.slice(0,far+1),t).slice(0,-1),...simplify([...p.slice(far),p[0]],t).slice(0,-1)].map(a=>a.map(round))
}
function joinOuter(rel){
 const rest=rel.members.filter(m=>m.role==='outer'&&m.type==='way'&&ways.has(m.ref)).map(m=>[...ways.get(m.ref).nodes]);const outputs=[]
 while(rest.length){let a=rest.shift();for(let i=0;i<80&&a[0]!==a.at(-1)&&rest.length;i++){
 const j=rest.findIndex(b=>b[0]===a.at(-1)||b.at(-1)===a.at(-1)||b[0]===a[0]||b.at(-1)===a[0]);if(j<0)break;let b=rest.splice(j,1)[0]
 if(b[0]===a.at(-1))a.push(...b.slice(1));else if(b.at(-1)===a.at(-1))a.push(...b.reverse().slice(1));else if(b.at(-1)===a[0])a=[...b.slice(0,-1),...a];else a=[...b.reverse().slice(0,-1),...a]
 }if(a[0]===a.at(-1))outputs.push(a.map(id=>nodes.get(id)).filter(Boolean).map(xy))}
 return outputs
}
const buildings=[],buildingInfo=[]
for(const w of ways.values()){
 if(!w.tags?.building||w.nodes[0]!==w.nodes.at(-1))continue
 const p=ring(coords(w),.016),ar=area(p);if(p.length<3||ar<.0008||ar>12)continue
 const c=centroid(p);if(Math.abs(c[0])>14||Math.abs(c[1])>14)continue
 let h=parseFloat(w.tags.height)||((parseFloat(w.tags['building:levels'])||0)*3.1)
 if(!(h>0))h=w.tags.building==='house'?6+seed(w.id)*3:9+seed(w.id)*16
 h=Math.max(3,Math.min(h,210))/100*1.22
 buildings.push([Math.round(h*1000)/1000,Math.floor(seed(w.id+6)*6),p.flat()]);buildingInfo.push({i:buildings.length-1,c,ar,kind:w.tags.building,height:h})
}
const water=[],parks=[],roads=[],waterMembers=new Set()
for(const e of els.filter(e=>e.type==='relation'&&e.tags?.natural==='water')){e.members.forEach(m=>waterMembers.add(m.ref));for(const p of joinOuter(e)){const r=ring(p,.018);if(r.length>=3&&area(r)>.002)water.push(r.flat())}}
for(const w of ways.values()){
 const t=w.tags||{},raw=coords(w)
 if(t.natural==='water'&&!waterMembers.has(w.id)){const p=ring(raw,.018);if(p.length>=3&&area(p)>.002)water.push(p.flat())}
 if(t.leisure==='park'||t.landuse==='grass'||t.natural==='wood'){const p=ring(raw,.025);if(p.length>=3&&area(p)>.045)parks.push(p.flat())}
 if(['trunk','primary','secondary','tertiary','residential','unclassified','motorway'].includes(t.highway)&&raw.length>1){
 const p=simplify(raw,.018).map(a=>a.map(round));const kind=['trunk','primary','motorway'].includes(t.highway)?0:['secondary','tertiary'].includes(t.highway)?1:2;roads.push([kind,p.flat()])
 }
 if(t.waterway==='river'&&raw.length>1)roads.push([3,simplify(raw,.012).map(a=>a.map(round)).flat()])
}
const picks=[[56.8461,60.5947],[56.842,60.6215],[56.8327,60.6085]].map(([lat,lon])=>xy({lat,lon}))
const used=new Set(),markers=picks.map((target,idx)=>{
 const candidates=buildingInfo.filter(b=>!used.has(b.i)&&b.ar>.015&&b.height>.11&&['apartments','residential','yes','house'].includes(b.kind))
 const b=candidates.sort((a,b)=>Math.hypot(a.c[0]-target[0],a.c[1]-target[1])-Math.hypot(b.c[0]-target[0],b.c[1]-target[1]))[0]
 if(!b)throw Error('No suitably located building')
 used.add(b.i);return {index:b.i,center:b.c.map(round),height:round(b.height)}
})
const output=path.join(root,'data/map/city.json')
if(fs.existsSync(output)){
 const previous=JSON.parse(fs.readFileSync(output,'utf8'))
 if(JSON.stringify(previous.buildings)!==JSON.stringify(buildings))throw Error('Geometry changed; review project marker indexes before replacing city data')
 markers.splice(0,markers.length,...previous.markers)
}
fs.writeFileSync(output,JSON.stringify({buildings,water,parks,roads,markers,attribution:'© OpenStreetMap contributors',license:'ODbL 1.0',center:[lat0,lon0]}))
console.log('city',buildings.length,'buildings',roads.length,'roads',water.length,'water rings',parks.length,'parks',fs.statSync(path.join(root,'data/map/city.json')).size,'bytes',markers)
