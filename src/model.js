'use strict';
const roman=['','I','II','III','IV','V'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function blank(name='Untitled plan',tier=2){
 return {name,tier,targets:[],sources:{},sinks:{},tiers:{},fixed:{}};
}
function tierFor(plan,id){
 const allowed=recipes[id].tiers;
 return plan.tiers[id]??allowed.reduce((a,b)=>Math.abs(a-plan.tier)<=Math.abs(b-plan.tier)?a:b);
}
function multiplier(id,t){return recipes[id].variants[t].scale}
function boostCost(plan,id){return machines[machineId(plan,id)].boostUnity||0}
function factor(plan,id){
 const speed=plan.boosts?.[id]&&boostCost(plan,id)?2:1;
 return multiplier(id,tierFor(plan,id))*speed;
}
// A zero rate or a machine count needs an explicit direction. Otherwise the sign decides.
function consuming(t){return t.mode==='rate'&&t.value!==0?t.value<0:t.consume===true}
function targetSide(t){return consuming(t)?'sinks':'sources'}
function targetRecipe(plan,t){return plan[targetSide(t)][t.p]}
function writeTarget(t,mode,value,consume){
 t.mode=mode;t.value=value;
 if(consume&&(mode==='count'||value===0))t.consume=true;
 else delete t.consume;
}
function network(plan){
 // Walk both ways, once per recipe. Unreachable branches are excluded immediately.
 const rows=[],links={},seen=new Set(),queue=plan.targets.map(t=>[targetSide(t),t.p]);
 for(let idx=0;idx<queue.length;idx++){
  const [side,p]=queue[idx],id=plan[side][p];
  if(!id)continue;
  const r=recipes[id];
  links[id]??=[];
  if(!links[id].some(l=>l.p===p&&l.side===side))links[id].push({side,p});
  if(seen.has(id))continue;
  seen.add(id);rows.push(id);
  for(const k of Object.keys(r.i))queue.push(['sources',k]);
  for(const k of Object.keys(r.o))queue.push(['sinks',k]);
 }
 return {rows,links};
}
// Display order is independent of solver pivots, placement and flow allocation.
function recipeRows(plan,rows){
 if(!plan.recipeOrder)return rows;
 const remaining=new Set(rows);
 return plan.recipeOrder.filter(id=>remaining.delete(id)).concat([...remaining]);
}
function targetRows(plan){
 if(!plan.targetOrder)return plan.targets;
 const remaining=new Map(plan.targets.map(t=>[t.p,t])),ordered=[];
 for(const p of plan.targetOrder){
  if(remaining.has(p)){ordered.push(remaining.get(p));remaining.delete(p)}
 }
 return ordered.concat([...remaining.values()]);
}
function prune(plan){
 if(plan.targetOrder){
  if(plan.targets.length<2)delete plan.targetOrder;
  else plan.targetOrder=targetRows(plan).map(t=>t.p);
 }
 const {rows,links}=network(plan);
 if(plan.recipeOrder){
  if(rows.length<2)delete plan.recipeOrder;
  else plan.recipeOrder=recipeRows(plan,rows);
 }
 for(const side of ['sources','sinks'])for(const [p,id] of Object.entries(plan[side])){
  if(!links[id]?.some(l=>l.p===p&&l.side===side))delete plan[side][p];
 }
 if(plan.boosts){
  for(const id in plan.boosts)if(!rows.includes(id)||!boostCost(plan,id))delete plan.boosts[id];
  if(!Object.keys(plan.boosts).length)delete plan.boosts;
 }
 for(const side of ['fixed','tiers'])for(const id in plan[side])if(!rows.includes(id))delete plan[side][id];
}
const EPS=1e-8;
// Primal simplex in dictionary form. Each material starts with either an import
// or an export in the basis, so a feasible starting point always exists.
// Costs are compared lexicographically: no arbitrary large penalty constants.
function simplex(A,b,basis,cost){
 const m=b.length,n=cost.length,tiers=cost[0].length;
 const reduced=cost.map(x=>x.slice());
 for(let i=0;i<m;i++)for(let j=0;j<n;j++){
  const a=A[i][j];if(!a)continue;
  for(let k=0;k<tiers;k++)reduced[j][k]-=cost[basis[i]][k]*a;
 }
 for(let step=0;step<15000;step++){
  // Bland's rule for ties, including zero-length pivots in recirculation loops.
  const enter=reduced.findIndex(c=>c.find(x=>Math.abs(x)>EPS)<0);
  if(enter<0){
   const x=Array(n).fill(0);
   basis.forEach((v,i)=>x[v]=Math.max(0,b[i]));
   return x;
  }
  let leave=-1,ratio=Infinity;
  for(let i=0;i<m;i++){
   const a=A[i][enter];if(a<=EPS)continue;
   const q=b[i]/a;
   if(q<ratio-EPS||(Math.abs(q-ratio)<=EPS&&basis[i]<basis[leave])){ratio=q;leave=i}
  }
  if(leave<0)throw Error('Unbounded production model');
  const row=A[leave],pivot=row[enter];
  b[leave]/=pivot;
  for(let j=0;j<n;j++)row[j]/=pivot;
  basis[leave]=enter;
  for(let i=0;i<m;i++)if(i!==leave){
   const a=A[i][enter];if(Math.abs(a)<1e-12)continue;
   b[i]=Math.max(0,b[i]-a*b[leave]);
   for(let j=0;j<n;j++)A[i][j]-=a*row[j];
  }
  const pivotCost=reduced[enter].slice();
  for(let j=0;j<n;j++)if(row[j])for(let k=0;k<tiers;k++)reduced[j][k]-=row[j]*pivotCost[k];
 }
 throw Error('Solver iteration limit');
}
// Only charge excess that a dedicated supplier can avoid. A co-product from
// another row, or a supplier with a second job, can have unavoidable surplus.
function competingSupplies(plan,rows,links,fixed){
 const active=new Set(rows),supplies=new Set();
 for(const [p,id] of Object.entries(plan.sources)){
  if(!active.has(id)||own(fixed,id)||links[id].length!==1)continue;
  if(makers[p].some(other=>other!==id&&active.has(other)))continue;
  const r=recipes[id];
  if(Object.keys(r.o).some(k=>k!==p&&users[k].some(other=>active.has(other))))continue;
  for(const input of Object.keys(r.i)){
   const handler=plan.sinks[input];
   if(!handler||handler===id||!active.has(handler)||own(fixed,handler))continue;
   // This priority is safe when the handler can take the surplus directly.
   // Don't force extra imports or expand a second disposal chain to do it.
   const h=recipes[handler];
   if(Object.keys(h.i).length!==1||Object.keys(h.o).some(k=>plan.sinks[k]))continue;
   supplies.add(p);break;
  }
 }
 return supplies;
}
function solve(plan){
 const {rows,links}=network(plan),fixed={...plan.fixed},target={},locked={},keys=new Set();
 const consumers=new Set(),netConsumption=new Set();
 const yields=Object.fromEntries(rows.map(id=>[id,outputsFor(recipes[id],rows)]));
 const item=(id,p)=>((yields[id][p]||0)-(recipes[id].i[p]||0))*factor(plan,id);
 for(const t of plan.targets){
  const id=targetRecipe(plan,t);
  if(consuming(t)){
   consumers.add(t.p);
   if(t.mode==='rate')netConsumption.add(t.p);
  }
  if(t.mode==='count'){
   if(locked[id])throw Error('Only one machine target per shared recipe.');
   locked[id]=t.p;fixed[id]=t.value;
  }
  // Rates constrain made minus used. Counts pin the selected recipe instead.
  target[t.p]=t.mode==='count'?0:t.value;
  keys.add(t.p);
 }
 for(const id of rows)for(const p of [...Object.keys(recipes[id].i),...Object.keys(recipes[id].o)])keys.add(p);
 const free=rows.filter(id=>!own(fixed,id)), goods=[...keys],n=free.length,m=goods.length;
 const competing=competingSupplies(plan,rows,links,fixed);
 const A=[],b=[],basis=[],cost=free.map(id=>[0,0,0,0,0,0,1]);
 const required=p=>!!plan.sources[p]&&!consumers.has(p);
 for(const [i,p] of goods.entries()){
  let rhs=target[p]||0;
  for(const id of rows)if(own(fixed,id))rhs-=item(id,p)*fixed[id];
  const sign=rhs<0?-1:1;
  const row=Array(n+2*m).fill(0);
  free.forEach((id,j)=>row[j]=item(id,p)*sign);
  const a=n+2*i;
  row[a]=sign;row[a+1]=-sign;
  A.push(row);b.push(Math.abs(rhs));basis.push(rhs<0?a+1:a);
  // Before minimizing total imports and time, avoid feeding surplus handlers
  // with imports (e.g. broken glass) or making unnecessary supply (e.g. steam).
  // Explicit consumption and assigned sources have their own priorities.
  // A bottleneck in a pinned producer should surface there, not as an
  // arbitrary cancellation of the requested downstream recipe.
  const bottleneck=required(p)&&own(fixed,plan.sources[p]);
  const exact=netConsumption.has(p)?1:0;
  const surplus=plan.sinks[p]&&!consumers.has(p);
  // A fixed handler or one selected as a supplier has an independent job.
  // Discouraging its input can force the upstream plant to overproduce.
  const handler=plan.sinks[p];
  const handlerImport=surplus&&!plan.sources[p]&&!own(fixed,handler)&&links[handler]?.length===1?1:0;
  cost.push([required(p)&&!bottleneck?1:0,required(p)?1:0,exact,0,handlerImport,1,0],
            [0,0,exact,surplus?1:0,required(p)&&competing.has(p)?1:0,0,0]);
 }
 // Measure activity in units of the largest material flow during pivots.
 // This keeps high-throughput sorters and fractional yields on similar scales.
 const scales=free.map((_,j)=>Math.max(1,...A.map(row=>Math.abs(row[j]))));
 scales.forEach((scale,j)=>{
  for(const row of A)row[j]/=scale;
  cost[j][cost[j].length-1]/=scale;
 });
 const x=n?simplex(A,b,basis,cost):[];
 scales.forEach((scale,j)=>x[j]/=scale);
 const count={},balance={},imports=[],outputs=[],issues=[];
 let equivalents=0,installed=0,kw=0,workers=0,unity=0;
 for(const id of rows){
  const v=own(fixed,id)?fixed[id]:x[free.indexOf(id)];
  count[id]=v<EPS?0:v;
  const n=Math.ceil(count[id]-EPS),variant=recipes[id].variants[tierFor(plan,id)];
  equivalents+=count[id];installed+=n;
  const cost=plan.boosts?.[id]?boostCost(plan,id):0;
  if(cost)unity+=n*cost;else kw+=n*variant.kw;
  workers+=n*machines[variant.machine].workers;
 }
 for(const p of goods){
  let made=0,used=0,estimate;
  for(const id of rows){
   const f=count[id]*factor(plan,id);
   if(f>0&&yields[id][p]&&recipes[id].variable?.includes(p))estimate=estimateNote(recipes[id],rows);
   made+=f*(yields[id][p]||0);used+=f*(recipes[id].i[p]||0);
  }
  const need=target[p]||0,delta=made-used-need;
  // At a negative target the LP slack is a target error, not the physical import.
  const consume=consumers.has(p),exact=netConsumption.has(p);
  const deficit=delta< -EPS?-delta:0,extra=delta>EPS?delta:0;
  const input=consume?(used-made>EPS?used-made:0):deficit;
  const excess=consume?(made-used>EPS?made-used:0):extra;
  const shortage=required(p)?deficit:0,over=exact?deficit:0;
  const left=plan.sinks[p]&&(!consume||exact)?extra:0;
  balance[p]={made,used,estimate,need,input,excess,shortage,left,over,consume,goal:own(target,p)};
  if(exact||input&&!shortage)imports.push(p);
  if((own(target,p)&&!consume)||excess)outputs.push(p);
  if(shortage||left||over)issues.push(p);
 }
 return {rows,yields,count,locked,links,target,machines:equivalents,installed,kw,workers,unity,balance,imports,outputs,issues};
}
