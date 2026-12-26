const assert=require('node:assert/strict'),fs=require('fs');
const {recipes,makers,users,products,blank,solve,example,tierFor,factor,network,prune,competingSupplies,layoutFor,layoutLimit,intersects}=Function(
 ['model','wiki','placement'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n')+
 ';return {recipes,makers,users,products,blank,solve,example,tierFor,factor,network,prune,competingSupplies,layoutFor,layoutLimit,intersects}')();
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b);
let t=example(),r=solve(t);
eq(r.count.hydro,2);eq(r.count.boil,1.25);eq(r.machines,7.25);eq(r.installed,8);eq(r.balance.water.input,33);
assert(!r.issues.length);
t.sources.hydrogen='reform';r=solve(t);eq(r.balance.naphtha.excess,18);eq(r.balance.oxygen?.made||0,0);
t.sinks.heavy='crack';r=solve(t);
eq(r.count.distill,96/66);eq(r.count.crack,r.count.distill);eq(r.balance.heavy.excess,0);eq(r.balance.crude.input,96*96/66);
console.log('Recycling',r.count);
t=example();t.sinks.gas='flare';r=solve(t);eq(r.balance.gas.excess,0);eq(r.count.flare,1);
t.fixed.hydro=1;r=solve(t);eq(r.balance.diesel.shortage,36);
t.fixed.hydro=3;r=solve(t);eq(r.balance.diesel.excess,36);eq(r.balance.gas.excess,0);
t.fixed.flare=0;r=solve(t);eq(r.balance.gas.left,18);
t=example();t.tier=1;r=solve(t);eq(r.count.hydro,4);eq(r.balance.water.input,33);
t.tiers.hydro=3;r=solve(t);eq(r.count.hydro,1);
t.targets[0]={p:'diesel',mode:'count',value:2};r=solve(t);eq(r.balance.diesel.made,144);eq(r.count.hydro,2);
t.sources.steam='gasboil';r=solve(t);eq(r.balance.gas.input,0);eq(r.balance.gas.excess,9);
t=example();t.targets.push({p:'gas',mode:'rate',value:12});t.sources.gas='hydro';r=solve(t);eq(r.count.hydro,2);
t.targets[1].value=18;r=solve(t);eq(r.count.hydro,3);eq(r.balance.diesel.excess,36);
t=blank('shared',3);t.targets=[{p:'steel',mode:'rate',value:36},{p:'cp3',mode:'rate',value:12}];t.sources={steel:'steel',cp3:'cp3'};t.fixed.steel=1;
r=solve(t);eq(r.balance.steel.shortage,12);eq(r.count.cp3,1);eq(r.balance.cp3.shortage,0);
delete t.fixed.steel;t.targets[0]={p:'steel',mode:'count',value:1};
r=solve(t);eq(r.balance.steel.excess,24);eq(r.issues.length,0);
t=blank();t.targets=[{p:'cp3',mode:'rate',value:12},{p:'cp2',mode:'rate',value:12},{p:'cp1',mode:'rate',value:24}];
t.sources={cp3:'cp3',cp2:'cp2',cp1:'cp1',steel:'steel',electronics:'electronic'};r=solve(t);
eq(r.count.cp1,4);eq(r.count.cp2,3);eq(r.count.cp3,2);eq(r.balance.steel.used,60);eq(r.count.electronic,1.5);
t.targets=[];prune(t);assert.deepEqual(t.sources,{});eq(solve(t).machines,0);
for(const [id,rec] of Object.entries(recipes))for(const p of Object.keys(rec.o)){
 const q=blank();q.targets=[{p,mode:'rate',value:17}];q.sources[p]=id;
 const val=solve(q);eq(val.balance[p].made,17);assert(!val.issues.length)
}
console.log('All single-source recipes and expected balances passed.');
let seed=312;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const pick=a=>a[Math.floor(rand()*a.length)];
let cases=[];
for(let n=0;n<480;n++){
 const t=blank();
 for(const p of Object.keys(products)){
  if(makers[p].length&&rand()<.8)t.sources[p]=pick(makers[p]);
  if(users[p].length&&rand()<.27)t.sinks[p]=pick(users[p]);
 }
 for(const p of Object.keys(t.sources))if(rand()<.15)t.targets.push({p,value:1+Math.floor(rand()*100),mode:'rate'});
 if(n>=360)for(const p of Object.keys(t.sinks)){
  if(!t.targets.some(t=>t.p===p)&&rand()<.25)t.targets.push({p,value:-1-Math.floor(rand()*100),mode:'rate'});
 }
 t.tier=pick([1,2,3,4,5]);prune(t);
 const {rows}=network(t);
 for(const id of rows)if(rand()<.09)t.fixed[id]=Math.floor(rand()*4);
 const res=solve(t);
 if(res.installed<=layoutLimit){
  const items=layoutFor(t,res);
  assert.equal(items.length,res.installed);
  for(const [i,a] of items.entries())for(let j=0;j<i;j++){
   const b=items[j];
   assert(!intersects(a,b,a.id===b.id?1:5));
  }
 }
 for(const b of Object.values(res.balance)){
  if(b.consume){
   eq(b.made+b.input,b.used+b.excess);
   eq(b.made-b.used-b.need,b.left-b.over);
  }else eq(b.made+b.input,b.need+b.used+b.excess);
 }
 if(!rows.length)continue;
 const keys=Object.keys(res.balance);
 const total=fn=>keys.reduce((sum,p)=>sum+fn(res.balance[p],p),0);
 const consumes=p=>res.target[p]<0;
 const competing=competingSupplies(t,rows,res.links,t.fixed);
 const avoidable=p=>competing.has(p)&&!consumes(p);
 cases.push({keys,rows,fixed:t.fixed,
  A:keys.map(p=>rows.map(id=>((recipes[id].o[p]||0)-(recipes[id].i[p]||0))*factor(t,id))),
  target:keys.map(p=>res.target[p]||0),
  source:keys.map(p=>Number(!!t.sources[p]&&!consumes(p))),
  unfixed:keys.map(p=>Number(!!t.sources[p]&&!consumes(p)&&!(t.sources[p] in t.fixed))),
  consume:keys.map(p=>Number(consumes(p))),
  sink:keys.map(p=>Number(!!t.sinks[p]&&!consumes(p))),
  competing:keys.map(p=>Number(avoidable(p))),
  cost:[total((b,p)=>(t.sources[p] in t.fixed)?0:b.shortage),total(b=>b.shortage),
   total(b=>b.consume?b.over+b.left:0),total(b=>b.consume?0:b.left),
   total((b,p)=>avoidable(p)?b.excess:0),
   total(b=>b.consume?b.over:b.input),res.machines]});
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(cases));
console.log(cases.length,'randomized networks balanced');
