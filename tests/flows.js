const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {wikiStarter,example,solve,layoutFor,materialFlows,productFlows,flowRouter,flowShape,positions,directFlow,moveGroup}=
 Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {wikiStarter,example,solve,layoutFor,materialFlows,productFlows,flowRouter,flowShape,positions,directFlow,moveGroup}')();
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
  eq(total,Math.min(b.made,b.used));
  for(const [side,key,expected] of [['i','to',b.used],['o','from',b.made]]){
   let sum=0;
   for(const [k,unit] of rates){
    const v=unit[side][p]||0;
    const routed=lines.filter(e=>e[key]===k).reduce((s,e)=>s+e.rate,0);
    assert(routed<=v+1e-6);sum+=v;
   }
   eq(sum,expected);
  }
 }
 const groups=productFlows({edges,rates}),router=flowRouter(items);
 assert.equal(groups.length,new Set(edges.map(e=>e.p)).size);
 for(const g of groups){
  eq(g.rate,edges.filter(e=>e.p===g.p).reduce((s,e)=>s+e.rate,0));
  for(const side of [g.from,g.to])eq(g.rate,[...side.values()].reduce((s,n)=>s+n,0));
  const {parts,dots}=router.network(g,rates);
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
 return {items,rates,edges,groups};
}
check(wikiStarter(false));check(wikiStarter(true));
let p=example(),{items,rates,edges,groups}=check(p);
assert.equal(edges.length,11);
assert.equal(groups.length,5);
const steam=groups.find(g=>g.p==='steam');
eq(steam.rate,30);eq(steam.from.get('boil:1'),15);
eq(steam.to.get('distill:0'),12);eq(steam.to.get('strip:0'),6);
eq(groups.find(g=>g.p==='light').rate,96);
const rotated=moveGroup(items,new Set(items.map(a=>a.key)),0,0,true).changed;
assert.equal(check({...p,layout:positions(rotated)}).groups.length,5);
check({...p,layout:Object.fromEntries(items.map((a,i)=>[a.key,[i*12,i*10,0]]))});
eq(rates.get('boil:0').load,.625);
eq(rates.get('boil:0').o.steam,15);
eq(edges.find(e=>e.from==='boil:1'&&e.to==='strip:0').rate,3);
eq(edges.find(e=>e.p==='water').rate,9);
p.layout={...positions(items),'boil:0':[-12,-5,1]};
assert.deepEqual(check(p).edges,edges);
p.targets[0].value=36;
eq(check(p).edges.find(e=>e.p==='water').rate,4.5);
p=example();p.sinks.heavy='crack';p.sources.hydrogen='reform';check(p);
p=example();p.fixed.boil=0;assert(!check(p).edges.some(e=>e.p==='steam'));
p=example();p.fixed.distill=1;check(p);
p=example();p.tiers.hydro=3;p.tiers.distill=1;check(p);
p=example();p.sources={diesel:'hydro'};p.sinks={};assert.equal(check(p).edges.length,0);
console.log('Per-machine loads, shared product lines, branch totals, rotation, imports, recycling and tier changes passed.');
