const assert=require('node:assert/strict'),fs=require('fs');
const {boostCost,recipes,makers,users,products,blank,solve,dieselPlan,wastePlan,wikiStarter,tierFor,factor,network,prune,competingSupplies,layoutFor,layoutLimit,intersects}=Function(
 ['model','catalog','wiki','placement'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n')+
 ';return {boostCost,recipes,makers,users,products,blank,solve,dieselPlan,wastePlan,wikiStarter,tierFor,factor,network,prune,competingSupplies,layoutFor,layoutLimit,intersects}')();
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b);
// A disposal route can return useful inputs. Remelt the actual byproduct
// and supply the balance from glass mix, even when cullet is cheaper.
const glass=require('./plans')(blank).glass;
for(const fresh of ['wglassbf','wglassbf2','wglassarc','wglassarc2']){
 for(const handler of ['wcullet','wcullet2','wculletarc','wculletarc2']){
  const q={...glass,sources:{glass:'wglass',moltenGlass:fresh},sinks:{brokenGlass:handler}};
  const {balance,count,issues}=solve(q);
  eq(balance.glass.made,36);eq(balance.brokenGlass.made,36);
  eq(balance.brokenGlass.used,36);eq(balance.brokenGlass.input,0);
  eq(balance.moltenGlass.used,72);eq(balance.glassMix.input,60);
  eq(count[fresh]*factor(q,fresh)*recipes[fresh].o.moltenGlass,48);
  eq(count[handler]*factor(q,handler)*recipes[handler].o.moltenGlass,24);
  assert.deepEqual(issues,[]);
 }
}
const extra=solve({...glass,targets:[...glass.targets,{p:'brokenGlass',mode:'rate',value:-12}]});
eq(extra.balance.brokenGlass.input,12);eq(extra.balance.brokenGlass.used,48);
eq(extra.balance.glassMix.input,50);assert.deepEqual(extra.issues,[]);
const pinned=solve({...glass,fixed:{wcullet:2}});
eq(pinned.balance.brokenGlass.input,36);eq(pinned.balance.glass.made,36);
const tight=solve({...glass,fixed:{wglassbf:1}});
eq(tight.balance.brokenGlass.input,36);eq(tight.balance.glass.made,36);
assert.deepEqual(tight.issues,[]);
let t=dieselPlan(),r=solve(t);
eq(r.installed,18);eq(r.balance.diesel.made,72);eq(r.kw,2480);eq(r.workers,124);
assert.deepEqual(r.issues,[]);
assert.deepEqual(r.imports.sort(),['crude','limestone','sea','water']);
for(const k of ['heavy','gas','light','medium','sour','hydrogen','exhaust','co2','steamLow','steamHigh','ammonia','sulfur']){
 eq(r.balance[k].made,r.balance[k].used);assert(r.balance[k].made>0);
}
assert(Object.values(r.count).every(n=>n>0));
t=wastePlan();r=solve(t);eq(r.balance.trash.input,144);eq(r.balance.acid.excess,10.8);
eq(r.balance.water.input,17.55);eq(r.installed,8);assert.deepEqual(r.issues,[]);
t=wikiStarter(false);
t.fixed.wsteel=1;r=solve(t);eq(r.balance.steel.shortage,48);
t.fixed.wsteel=4;r=solve(t);eq(r.balance.steel.excess,24);
t.sinks.exhaust='rsmokestackexhaust';t.fixed.rsmokestackexhaust=0;
r=solve(t);eq(r.balance.exhaust.left,288);
t=blank('Shared steel',3);t.targets=[{p:'steel',mode:'rate',value:36},{p:'cp3',mode:'rate',value:12}];t.sources={steel:'wsteel',cp3:'wcp3'};t.fixed.wsteel=1;
r=solve(t);eq(r.balance.steel.shortage,24);eq(r.count.wcp3,2);eq(r.balance.cp3.shortage,0);
delete t.fixed.wsteel;t.targets[0]={p:'steel',mode:'count',value:1};
r=solve(t);eq(r.balance.steel.excess,12);eq(r.issues.length,0);
t=blank('Parts',3);t.targets=[{p:'cp3',mode:'rate',value:12},{p:'cp2',mode:'rate',value:12},{p:'cp1',mode:'rate',value:24}];
t.sources={cp3:'wcp3',cp2:'wcp2',cp1:'wcp1',steel:'wsteel',electronics:'welecs'};r=solve(t);
eq(r.count.wcp1,4);eq(r.count.wcp2,3);eq(r.count.wcp3,2);eq(r.balance.steel.used,60);eq(r.count.welecs,1.5);
t.targets=[];prune(t);assert.deepEqual(t.sources,{});eq(solve(t).machines,0);
for(const [id,rec] of Object.entries(recipes))for(const p of Object.keys(rec.o)){
 const q=blank();q.targets=[{p,mode:'rate',value:17}];q.sources[p]=id;
 const val=solve(q);eq(val.balance[p].made,17);assert(!val.issues.length)
}
console.log('All single-source recipes and expected balances passed.');
let cases=[];
function checkNetworks(boosted){
let seed=312;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const pick=a=>a[Math.floor(rand()*a.length)];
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
 if(boosted)for(const [i,id] of rows.entries())if(i%3===0&&boostCost(t,id))(t.boosts??={})[id]=true;
 const res=solve(t);
 if(res.installed<=layoutLimit){
  const items=layoutFor(t,res);
  assert.equal(items.filter(a=>!a.kind).length,res.installed);
  for(const [i,a] of items.entries())for(let j=0;j<i;j++){
   const b=items[j];
   assert(!intersects(a,b,a.kind&&b.kind?2:a.id===b.id?1:5));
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
 const handlerImport=p=>!!t.sinks[p]&&!t.sources[p]&&!consumes(p)&&
  !(t.sinks[p] in t.fixed)&&res.links[t.sinks[p]].length===1;
 const avoidable=p=>competing.has(p)&&!consumes(p);
 cases.push({keys,rows,fixed:t.fixed,
  A:keys.map(p=>rows.map(id=>((res.yields[id][p]||0)-(recipes[id].i[p]||0))*factor(t,id))),
  target:keys.map(p=>res.target[p]||0),
  source:keys.map(p=>Number(!!t.sources[p]&&!consumes(p))),
  unfixed:keys.map(p=>Number(!!t.sources[p]&&!consumes(p)&&!(t.sources[p] in t.fixed))),
  consume:keys.map(p=>Number(consumes(p))),
  sink:keys.map(p=>Number(!!t.sinks[p]&&!consumes(p))),
  handlerImport:keys.map(p=>Number(handlerImport(p))),
  competing:keys.map(p=>Number(avoidable(p))),
  cost:[total((b,p)=>(t.sources[p] in t.fixed)?0:b.shortage),total(b=>b.shortage),
   total(b=>b.consume?b.over+b.left:0),total(b=>b.consume?0:b.left),
   total((b,p)=>(avoidable(p)?b.excess:0)+(handlerImport(p)?b.input:0)),
   total(b=>b.consume?b.over:b.input),res.machines]});
}
}
// Replay the same networks with eligible machines boosted.
checkNetworks(false);
checkNetworks(true);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(cases));
console.log(cases.length,'randomized networks balanced');
