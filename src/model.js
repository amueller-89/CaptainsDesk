'use strict';
// Original sample catalog, retained for saved plans. Wiki data loads in wiki.js.
const products={
 diesel:'Diesel',light:'Light oil',crude:'Crude oil',heavy:'Heavy oil',naphtha:'Naphtha',gas:'Fuel gas',
 steam:'Steam',water:'Water',sour:'Sour water',hydrogen:'Hydrogen',oxygen:'Oxygen',exhaust:'Exhaust',
 sulfur:'Sulfur',ammonia:'Ammonia',coal:'Coal',rubber:'Rubber',plastic:'Plastic',fert:'Fertilizer',
 wood:'Wood',chips:'Wood chips',paper:'Paper',sand:'Sand',gravel:'Gravel',limestone:'Limestone',
 stone:'Rock',brine:'Brine',sea:'Seawater',salt:'Salt',glass:'Glass',cement:'Cement',slab:'Concrete slabs',
 ironOre:'Iron ore',copperOre:'Copper ore',iron:'Iron',copper:'Copper',steel:'Steel',slag:'Slag',
 scrap:'Scrap',parts:'Mechanical parts',electronics:'Electronics',cp1:'Construction parts I',
 cp2:'Construction parts II',cp3:'Construction parts III',acid:'Acid',waste:'Wastewater',air:'Air'
};
const machines={
 refinery:'Refinery',tower:'Distillation tower',boiler:'Boiler',cell:'Electrolyzer',stripper:'Sour water stripper',
 oil:'Oil pump',reactor:'Chemical plant',flare:'Flare',furnace:'Furnace',assembly:'Assembly',mine:'Mine',
 crusher:'Crusher',pump:'Pump',waterworks:'Water treatment',farm:'Forestry',kiln:'Kiln',mixer:'Mixer',mill:'Mill'
};
const roman=['','I','II','III','IV','V'], speeds=[0,.5,1,2];
const recipes={}, makers={},users={};
for(const key of Object.keys(products)){makers[key]=[];users[key]=[]}
function recipe(id,name,m,i,o,tiers=[1,2,3]){
 const r={id,name,m,i,o,tiers};
 recipes[id]=r;
 for(const p of Object.keys(i))users[p].push(id);
 for(const p of Object.keys(o))makers[p].push(id);
}
recipe('hydro','Diesel hydrotreating','refinery',{light:48,hydrogen:6},{diesel:36,sour:6,gas:6});
recipe('distill','Crude distillation','tower',{crude:96,steam:12},{light:48,heavy:30,naphtha:18});
recipe('boil','Coal-fired steam','boiler',{coal:6,water:24},{steam:24,exhaust:6});
recipe('electro','Water electrolysis','cell',{water:12},{hydrogen:12,oxygen:6});
recipe('strip','Sour water stripping','stripper',{sour:12,steam:6},{water:9,ammonia:3,sulfur:3},[1,2]);
recipe('basic','Basic oil refining','refinery',{crude:60},{diesel:18,heavy:24,sour:12,gas:6});
recipe('crack','Heavy oil cracking','refinery',{heavy:30,steam:6},{light:18,gas:9,sour:3},[2,3]);
recipe('reform','Naphtha reforming','reactor',{naphtha:18,steam:6},{hydrogen:12,gas:6});
recipe('hgas','Gas reforming','reactor',{gas:12,steam:6},{hydrogen:18,exhaust:6});
recipe('gasboil','Gas-fired steam','boiler',{gas:6,water:24},{steam:24,exhaust:3});
recipe('oilboil','Oil-fired steam','boiler',{heavy:12,water:30},{steam:30,exhaust:9});
recipe('pump','Crude extraction','oil',{},{crude:48});
recipe('fresh','Groundwater pumping','pump',{},{water:60});
recipe('saline','Seawater pumping','pump',{},{sea:90});
recipe('desal','Desalination','waterworks',{sea:60,steam:6},{water:48,brine:12});
recipe('brine','Brine evaporation','waterworks',{brine:12},{salt:3});
recipe('waste','Water recycling','waterworks',{waste:24},{water:18,slag:3});
recipe('cond','Steam condensation','waterworks',{steam:18},{water:18});
recipe('charcoal','Charcoal burning','kiln',{wood:18},{coal:9,exhaust:6});
recipe('coalmine','Coal mining','mine',{},{coal:36});
makers.coal.reverse();
recipe('flare','Fuel gas flaring','flare',{gas:24},{},[1]);
recipe('vent','Exhaust venting','flare',{exhaust:60},{},[1]);
recipe('scrub','Exhaust scrubbing','waterworks',{exhaust:24,water:6,limestone:3},{waste:6,sulfur:3});
recipe('acid','Acid production','reactor',{sulfur:6,water:12,oxygen:6},{acid:18});
recipe('rubber','Synthetic rubber','reactor',{naphtha:12,sulfur:3},{rubber:12});
recipe('plastic','Plastic molding','reactor',{naphtha:18,gas:6},{plastic:18});
recipe('fert','Fertilizer mixing','mixer',{ammonia:6,water:12},{fert:18});
recipe('air','Air separation','cell',{air:30},{oxygen:12});
recipe('timber','Timber harvesting','farm',{},{wood:24});
recipe('chips','Wood chipping','mill',{wood:12},{chips:24});
recipe('paper','Paper milling','mill',{chips:18,water:12},{paper:12,waste:9});
recipe('stone','Rock mining','mine',{},{stone:60});
recipe('gravel','Rock crushing','crusher',{stone:36},{gravel:30,sand:6});
recipe('slag','Slag crushing','crusher',{slag:24},{gravel:18,sand:6});
recipe('sand','Sand milling','mill',{gravel:24},{sand:24});
recipe('lime','Limestone mining','mine',{},{limestone:48});
recipe('cement','Cement firing','kiln',{limestone:24,coal:6},{cement:18,exhaust:12});
recipe('slab','Concrete mixing','mixer',{gravel:18,cement:6,water:12},{slab:24});
recipe('glass','Glass melting','furnace',{sand:18,coal:3,limestone:6},{glass:12,exhaust:6});
recipe('ironmine','Iron mining','mine',{},{ironOre:48});
recipe('cumine','Copper mining','mine',{},{copperOre:48});
recipe('iron','Iron smelting','furnace',{ironOre:24,coal:6},{iron:18,slag:6,exhaust:6});
recipe('iron2','Scrap remelting','furnace',{scrap:18,coal:3},{iron:15,slag:3});
recipe('steel','Steelmaking','furnace',{iron:24,oxygen:6},{steel:18,slag:3});
recipe('steel2','Electric steelmaking','furnace',{scrap:18,iron:6},{steel:21,slag:3},[2,3]);
recipe('copper','Copper smelting','furnace',{copperOre:24,coal:6},{copper:18,slag:6,exhaust:6});
recipe('parts','Machining','assembly',{steel:12},{parts:24});
recipe('electronic','Electronics assembly','assembly',{copper:24,rubber:4},{electronics:24});
recipe('electronic2','Insulated electronics','assembly',{copper:24,plastic:3},{electronics:24});
recipe('cp1','Steel construction','assembly',{steel:12,wood:12,slab:18},{cp1:24});
recipe('cp1iron','Iron construction','assembly',{iron:18,wood:12,slab:18},{cp1:24});
recipe('cp2','Parts II assembly','assembly',{cp1:24,electronics:12},{cp2:12});
recipe('cp3','Parts III assembly','assembly',{cp2:12,steel:6},{cp3:6});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function blank(name='Untitled plan',tier=2){
 return {name,tier,targets:[],sources:{},sinks:{},tiers:{},fixed:{}};
}
function example(){
 return {...blank('Advanced diesel'),targets:[{p:'diesel',mode:'rate',value:72}],
 sources:{diesel:'hydro',light:'distill',hydrogen:'electro',steam:'boil'},sinks:{sour:'strip'}};
}
function tierFor(plan,id){
 const allowed=recipes[id].tiers;
 return plan.tiers[id]??allowed.reduce((a,b)=>Math.abs(a-plan.tier)<=Math.abs(b-plan.tier)?a:b);
}
function multiplier(id,t){return (recipes[id].scale||speeds)[t]}
function factor(plan,id){return multiplier(id,tierFor(plan,id))}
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
function prune(plan){
 const {rows,links}=network(plan);
 if(plan.recipeOrder){
  if(rows.length<2)delete plan.recipeOrder;
  else plan.recipeOrder=recipeRows(plan,rows);
 }
 for(const side of ['sources','sinks'])for(const [p,id] of Object.entries(plan[side])){
  if(!links[id]?.some(l=>l.p===p&&l.side===side))delete plan[side][p];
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
 const item=(id,p)=>((recipes[id].o[p]||0)-(recipes[id].i[p]||0))*factor(plan,id);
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
  // After shortages, signed targets and assigned surplus, avoid making extra
  // supply (e.g. steam) to use up a handler's input. Then minimize imports and time.
  // A bottleneck in a pinned producer should surface there, not as an
  // arbitrary cancellation of the requested downstream recipe.
  const bottleneck=required(p)&&own(fixed,plan.sources[p]);
  const exact=netConsumption.has(p)?1:0;
  cost.push([required(p)&&!bottleneck?1:0,required(p)?1:0,exact,0,0,1,0],
            [0,0,exact,plan.sinks[p]&&!consumers.has(p)?1:0,required(p)&&competing.has(p)?1:0,0,0]);
 }
 const x=n?simplex(A,b,basis,cost):[];
 const count={},balance={},imports=[],outputs=[],issues=[];
 let machines=0,installed=0;
 for(const id of rows){
  const v=own(fixed,id)?fixed[id]:x[free.indexOf(id)];
  count[id]=v<EPS?0:v;
  machines+=count[id];installed+=Math.ceil(count[id]-EPS);
 }
 for(const p of goods){
  let made=0,used=0;
  for(const id of rows){
   const f=count[id]*factor(plan,id);
   made+=f*(recipes[id].o[p]||0);used+=f*(recipes[id].i[p]||0);
  }
  const need=target[p]||0,delta=made-used-need;
  // At a negative target the LP slack is a target error, not the physical import.
  const consume=consumers.has(p),exact=netConsumption.has(p);
  const deficit=delta< -EPS?-delta:0,extra=delta>EPS?delta:0;
  const input=consume?(used-made>EPS?used-made:0):deficit;
  const excess=consume?(made-used>EPS?made-used:0):extra;
  const shortage=required(p)?deficit:0,over=exact?deficit:0;
  const left=plan.sinks[p]&&(!consume||exact)?extra:0;
  balance[p]={made,used,need,input,excess,shortage,left,over,consume,goal:own(target,p)};
  if(exact||input&&!shortage)imports.push(p);
  if((own(target,p)&&!consume)||excess)outputs.push(p);
  if(shortage||left||over)issues.push(p);
 }
 return {rows,count,locked,links,target,machines,installed,balance,imports,outputs,issues};
}
