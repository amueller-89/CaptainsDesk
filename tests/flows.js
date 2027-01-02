const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {blank,wikiStarter,dieselPlan,wastePlan,solve,layoutFor,materialFlows,productFlows,flowRouter,flowShape,positions,directFlow,moveGroup,machineColors,networkColors,palette}=
 Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {blank,wikiStarter,dieselPlan,wastePlan,solve,layoutFor,materialFlows,productFlows,flowRouter,flowShape,positions,directFlow,moveGroup,machineColors,networkColors,palette}')();
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function check(plan){
 const r=solve(plan),items=layoutFor(plan,r);
 const {edges,rates}=materialFlows(plan,r,items),route=flowRouter(items);
 for(const e of edges){
  assert(e.rate>0&&e.from!==e.to);
  const a=rates.get(e.from),b=rates.get(e.to);
  assert(a.o[e.p]&&b.i[e.p]);
  const path=route(a.a,b.a);
  for(const s of [flowShape(path),flowShape(directFlow(a.a,b.a))]){
   assert(!/NaN|undefined|Infinity/.test(s.arrow+s.d));
  }
  for(const [x,y] of path.slice(1,-1)){
   assert(!items.some(m=>x>m.x&&x<m.x+m.w&&y>m.y&&y<m.y+m.h));
  }
 }
 for(const [p,b] of Object.entries(r.balance)){
  const lines=edges.filter(e=>e.p===p);
  const total=lines.reduce((s,e)=>s+e.rate,0);
  const internal=lines.filter(e=>!rates.get(e.from).a.kind&&!rates.get(e.to).a.kind);
  eq(internal.reduce((s,e)=>s+e.rate,0),Math.min(b.made,b.used));
  const supplied=r.imports.includes(p)?b.input:0,exported=Math.max(0,b.made-b.used);
  eq(total,b.made+supplied);
  eq(lines.filter(e=>rates.get(e.from).a.kind==='source').reduce((s,e)=>s+e.rate,0),supplied);
  eq(lines.filter(e=>rates.get(e.to).a.kind==='sink').reduce((s,e)=>s+e.rate,0),exported);
  for(const [side,key,expected] of [['i','to',b.used],['o','from',b.made]]){
   let sum=0;
   for(const [k,unit] of rates){
    const v=unit[side][p]||0;
    const routed=lines.filter(e=>e[key]===k).reduce((s,e)=>s+e.rate,0);
    assert(routed<=v+1e-6);
    if(unit.a.kind)eq(routed,v);
    else sum+=v;
   }
   eq(sum,expected);
  }
 }
 const groups=productFlows({edges,rates}),router=flowRouter(items);
 assert.equal(groups.length,new Set(edges.map(e=>e.p)).size);
 const networks=[];
 for(const g of groups){
  eq(g.rate,edges.filter(e=>e.p===g.p).reduce((s,e)=>s+e.rate,0));
  for(const side of [g.from,g.to])eq(g.rate,[...side.values()].reduce((s,n)=>s+n,0));
  const {parts,dots}=router.network(g,rates);
  networks.push({e:g,parts});
  const terminals=g.from.size+g.to.size;
  assert.equal(parts.filter(t=>t.arrow).length,g.to.size);
  if(terminals===2)assert.equal(parts.length,1);
  else{
   assert(dots.length);
   assert.equal(parts.filter(t=>t.key).length,terminals);
   for(const t of parts.filter(t=>t.key))eq(t.rate,(t.arrow?g.to:g.from).get(t.key));
  }
  const todo=parts.map(t=>t.path.map(String)),seen=new Set(todo.shift());
  while(todo.length){
   const i=todo.findIndex(path=>path.some(p=>seen.has(p)));
   assert(i>=0,'disconnected '+g.p);
   for(const point of todo.splice(i,1)[0])seen.add(point);
  }
  for(const t of parts){
   assert(t.path.length>=2);
   assert(!/NaN|undefined|Infinity/.test(flowShape(t.path).d));
  }
 }
 if(!plan.layout){
  const wires=networkColors(networks),blocks=machineColors(items,r.yields);
  assert.deepEqual(networkColors(networks,wires),wires);
  if(wires.has('oxygen'))assert.equal(wires.get('oxygen')[0],palette.oxygen);
  const seen=new Map();
  for(const {e,parts} of networks)for(const {path} of parts){
   for(const [i,[x,y]] of path.entries()){
    if(i)assert(x===path[i-1][0]||y===path[i-1][1],'diagonal on '+e.p);
    for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
     const key=[x+dx,y+dy,wires.get(e.p)[0]].join();
     assert(!seen.has(key)||seen.get(key)===e.p,e.p+' too close to '+seen.get(key));
    }
    seen.set([x,y,wires.get(e.p)[0]].join(),e.p);
   }
  }
  for(const a of items)for(const b of items){
   if(a.kind||b.kind||a.id===b.id)continue;
   if(a.x<=b.x+b.w+5&&b.x<=a.x+a.w+5&&a.y<=b.y+b.h+5&&b.y<=a.y+a.h+5)
    assert.notEqual(blocks.get(a.id)[1],blocks.get(b.id)[1]);
  }
 }
 return {items,rates,edges,groups};
}
// Even products with identical preferred hues must separate when brought together.
const line=(p,y)=>({e:{p,from:new Map(),to:new Map()},parts:[{path:[[2,y],[3,y],[4,y]]}]});
const far=networkColors([line('water',1),line('sea',9)]);
const near=networkColors([line('water',1),line('sea',2)],far);
assert.notEqual(near.get('water')[0],near.get('sea')[0]);
check(wikiStarter(false));check(wikiStarter(true));
check(wastePlan());
const boosted=check({...dieselPlan(),boosts:{wstage2:true}});
assert.equal(boosted.items.filter(a=>a.id==='wstage2').length,1);
eq(boosted.rates.get('wstage2:0').o.diesel,36*2*boosted.rates.get('wstage2:0').load);
for(const p of Object.values(require('./plans')(blank)))check(p);
let p=dieselPlan(),{items,rates,edges,groups}=check(p);
assert(groups.length>10);assert(edges.length>groups.length);
// Copies split only external rates. Water is also produced internally.
const splitPlan={...p,layout:{...positions(items),'source:water:1':[-18,9,0],
 'sink:diesel:1':[110,5,0],'sink:diesel:2':[116,5,0]}};
function checkCopies(q){
 const {groups}=check(q),result=solve(q);
 const diesel=groups.find(g=>g.p==='diesel'),water=groups.find(g=>g.p==='water');
 assert.equal(diesel.to.size,3);
 for(let i=0;i<3;i++)eq(diesel.to.get('sink:diesel:'+i),q.targets[0].value/3);
 for(let i=0;i<2;i++)eq(water.from.get('source:water:'+i),result.balance.water.input/2);
 eq(water.rate,result.balance.water.used);
}
checkCopies(splitPlan);
checkCopies({...splitPlan,targets:[{p:'diesel',mode:'rate',value:36}]});
const steam=groups.find(g=>g.p==='steamHigh');
eq(steam.rate,solve(p).balance.steamHigh.made);
eq(steam.from.get('wsteamheavy:0'),steam.rate);
eq(steam.to.get('wstage1:0'),steam.to.get('wstage1:1'));
eq(groups.find(g=>g.p==='light').rate,solve(p).balance.light.made);
const rotated=moveGroup(items,new Set(items.map(a=>a.key)),0,0,true).changed;
assert.equal(check({...p,layout:positions(rotated)}).groups.length,groups.length);
check({...p,layout:Object.fromEntries(items.map((a,i)=>[a.key,[i*20,i*20,0]]))});
eq(rates.get('wstage2:0').load,solve(p).count.wstage2/2);
eq(rates.get('wsteamheavy:0').o.steamHigh,steam.rate);
p.layout={...positions(items),'wsteamheavy:0':[-32,-25,1]};
assert.deepEqual(check(p).edges,edges);
p.targets[0].value=36;
eq(check(p).groups.find(g=>g.p==='steamHigh').rate,steam.rate/2);
p=dieselPlan();p.fixed.wsteamheavy=0;assert(!check(p).edges.some(e=>e.p==='steamHigh'));
p=dieselPlan();p.fixed.wstage2=1;check(p);
p=dieselPlan();p.tiers.wacid=1;check(p);
p=dieselPlan();p.sources={diesel:'wstage2'};p.sinks={};assert(check(p).edges.every(e=>e.from.startsWith('source:')||e.to.startsWith('sink:')));
console.log('Per-machine loads, shared product lines, branch totals, rotation, imports, recycling and tier changes passed.');
