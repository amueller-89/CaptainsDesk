// Only the straight runs placed by the user are saved. Endpoints are inclusive
// tile indices. A stack shares the same run, ordered from ground level up.
function verticalRun(s){return s[0]===s[2]}
function sameRun(a,b){return a.slice(0,4).every((n,i)=>n===b[i])}
function runBox([x,y,u,v]){return {x,y,w:u-x+1,h:v-y+1}}
function runPoints([x,y,u,v]){return [[x+.5,y+.5],[u+.5,v+.5]]}
function checkFlowRoutes(routes){
 const invalid=()=>{throw Error('Invalid flowline placement')};
 if(!routes||typeof routes!=='object'||Array.isArray(routes))invalid();
 const clean={};
 let count=0,length=0;
 for(const [p,list] of Object.entries(routes)){
  if(!own(products,p)||!Array.isArray(list)||!list.length||list.length>64)invalid();
  clean[p]=list.map(s=>{
   if(!Array.isArray(s)||s.length!==5||!s.every(n=>Number.isInteger(n)&&Math.abs(n)<=1000000))invalid();
   const [x,y,u,v,z]=s;
   if(x>u||y>v||(x===u)===(y===v)||z<0||z>=Object.keys(products).length)invalid();
   length+=u-x+v-y+1;
   if(++count>256||length>32768)invalid();
   return s.slice();
  });
 }
 return clean;
}
function routePins(routes){
 return Object.entries(routes||{}).flatMap(([p,list])=>list.map((s,i)=>({p,i,s})));
}
function stackAt(pins,s){
 return pins.filter(pin=>sameRun(pin.s,s)).sort((a,b)=>a.s[4]-b.s[4]);
}
function tidyRoutes(plan,items,result){
 if(!plan.flowRoutes)return;
 const levels=new Map();
 for(const {p,s} of routePins(plan.flowRoutes).sort((a,b)=>a.s[4]-b.s[4])){
  const id=s.slice(0,4).join(),box=runBox(s);
  const stack=levels.get(id)||new Set();
  if(stack.has(p)||!result.balance[p]||items.some(m=>intersects(m,box))){
   const list=plan.flowRoutes[p];
   list.splice(list.indexOf(s),1);
   if(!list.length)delete plan.flowRoutes[p];
  }else{
   s[4]=stack.size;stack.add(p);levels.set(id,stack);
  }
 }
 if(!Object.keys(plan.flowRoutes).length)delete plan.flowRoutes;
}
// Translate a visible segment to the tile centers it passes through. Exclude
// the half-tile anchors that sit exactly on machine boundaries.
function flowRuns(links){
 const runs=[];
 for(const {e,parts} of links)for(const part of parts){
  const pts=part.shape.pts;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];
   if(a[0]!==b[0]&&a[1]!==b[1])continue;
   const lo=a.map((n,j)=>Math.ceil(Math.min(n,b[j])-.5));
   const hi=a.map((n,j)=>Math.floor(Math.max(n,b[j])-.5));
   if(hi[0]+hi[1]<=lo[0]+lo[1])continue;
   runs.push({p:e.p,i:part.pin,s:part.pin===undefined?[...lo,...hi,0]:part.run});
  }
 }
 return runs;
}
function nearestRun(runs,x,y){
 let best=Infinity,hit;
 for(const run of runs){
  const [a,b,u,v]=run.s;
  const d=Math.hypot(Math.max(0,a-x,x-u),Math.max(0,b-y,y-v));
  if(d<best){best=d;hit=run}
 }
 return hit;
}
// Move perpendicular to a run. Dropping on a parallel run adopts its span.
// A crossing or a single shared corner never creates a stack.
function shiftRun(run,delta,along,runs,items,slide=0){
 const s=run.s.slice(),axis=verticalRun(s)?0:1,k=1-axis;
 s[axis]+=delta;s[axis+2]+=delta;s[4]=0;
 s[k]+=slide;s[k+2]+=slide;
 const candidates=runs.filter(t=>t.p!==run.p&&verticalRun(t.s)===verticalRun(s)&&
  t.s[axis]===s[axis]&&Math.max(s[k],t.s[k])<Math.min(s[k+2],t.s[k+2])&&
  along>=t.s[k]-.5&&along<=t.s[k+2]+.5);
 const target=candidates.sort((a,b)=>Number(a.i===undefined)-Number(b.i===undefined)||b.s[4]-a.s[4])[0];
 if(target){
  const next=target.s.slice();next[4]++;
  return {s:next,target,blocked:runs.some(t=>t.p===run.p&&t.i!==undefined&&sameRun(t.s,next))};
 }
 // Shorten the ends against obstacles but never jump through a footprint.
 for(const m of items){
  if(!intersects(m,runBox(s)))continue;
  const start=k?m.y:m.x,end=start+(k?m.h:m.w);
  if(along<start)s[k+2]=start-1;
  else if(along>=end)s[k]=end;
  else return {s,blocked:true};
 }
 return {s,blocked:s[k]>=s[k+2]||s.some(n=>Math.abs(n)>1000000)};
}
function resizeRun(run,end,delta,items){
 const s=run.s.slice(),k=verticalRun(s)?1:0;
 s[k+end*2]+=delta;
 return {s,group:true,blocked:s[k]>=s[k+2]||s.some(n=>Math.abs(n)>1000000)||items.some(m=>intersects(m,runBox(s)))};
}
function editRun(plan,run,drop,items,result){
 const routes=plan.flowRoutes??={};
 if(drop?.group&&run.i!==undefined){
  for(const {p,i,s} of stackAt(routePins(routes),run.s)){
   routes[p][i]=[...drop.s.slice(0,4),s[4]];
  }
 }else{
  if(run.i!==undefined)routes[run.p].splice(run.i,1);
  if(drop){
   const {s,target}=drop;
   if(target&&target.i===undefined)(routes[target.p]??=[]).push(target.s.slice());
   (routes[run.p]??=[]).push(s.slice());
  }
 }
 if(!routes[run.p]?.length)delete routes[run.p];
 plan.flowRoutes=checkFlowRoutes(routes);
 tidyRoutes(plan,items,result);
}
