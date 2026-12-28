// Schematic editing uses the exact drawing and validation code in the page.
const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
Function('assert',program.slice(0,program.indexOf('try{\n const saved='))+`
 const p=blank('Three inputs',3);
 p.targets=[{p:'cp1',mode:'rate',value:72}];
 p.sources.cp1='wcp1';
 p.layout={'sink:cp1:0':[8,21,0]};
 const feeds=['wood','slab','steel'];
 feeds.forEach((product,i)=>{
  p.layout['wcp1:'+i]=[8*i,12,0];
  p.layout['source:'+product+':0']=[8*i-5,0,0];
 });
 const solved=solve(p),items=layoutFor(p,solved),graph=materialFlows(p,solved,items);
 const row=(p,y)=>({p,s:[1,y,19,y,0]});
 const [wood,slab,steel]=feeds.map((p,i)=>row(p,9-i));
 const vertical={p:'steel',s:[2,5,2,11,0]};
 assert(!shiftRun(slab,1,2,[vertical],items).target);
 assert(shiftRun(slab,4,10,[],items).blocked);
 const routed=()=>{
  const router=flowRouter(items,p.flowRoutes);
  const links=productFlows(graph).map(e=>{
   const {parts}=router.network(e,graph.rates);
   const seen=new Set(parts[0].path.map(String)),todo=parts.slice(1);
   while(todo.length){
    const i=todo.findIndex(t=>t.path.some(pt=>seen.has(String(pt))));
    assert(i>=0,'disconnected '+e.p);
    for(const pt of todo.splice(i,1)[0].path)seen.add(String(pt));
   }
   for(const part of parts){
    part.shape=flowShape(part.path);
    assert(!/NaN|undefined|Infinity/.test(part.shape.d));
    for(const [x,y] of part.path)assert(!items.some(m=>x>m.x&&x<m.x+m.w&&y>m.y&&y<m.y+m.h));
   }
   if(p.flowRoutes?.[e.p]){
    assert.equal(parts.filter(t=>t.arrow).length,e.to.size);
    for(const [k,q] of [...e.from,...e.to])assert.equal(parts.find(t=>t.key===k).rate,q);
   }
   return {e,parts};
  });
  return flowRuns(links);
 };
 const original=structuredClone(p);
 editRun(p,slab,shiftRun(slab,1,10,[wood],items),items,solved);
 editRun(p,steel,shiftRun(steel,2,10,routed(),items),items,solved);
 const pins=routePins(p.flowRoutes);
 assert.deepEqual(stackAt(pins,wood.s).map(t=>[t.p,t.s[4]]),[['wood',0],['slab',1],['steel',2]]);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(p))).flowRoutes,p.flowRoutes);
 assert.deepEqual(p.layout,original.layout);
 assert.deepEqual(solve(p),solved);
 const runs=routed(),top=runs.find(t=>t.p==='steel'&&t.i===0);
 assert.deepEqual(nearestRun([top],7,9),top);
 assert(resizeRun(top,1,-18,items).blocked);
 editRun(p,top,resizeRun(top,1,3,items),items,solved);
 assert(routePins(p.flowRoutes).every(t=>t.s[2]===22));
 const stacked=structuredClone(p.flowRoutes);
 for(const d of [-1,1]){
  const current=routePins(p.flowRoutes).find(t=>t.p==='slab');
  editRun(p,current,{...shiftRun(current,d,10,[],items),group:true},items,solved);
  assert(routePins(p.flowRoutes).every(t=>t.s[1]===(d<0?8:9)));
  routed();
 }
 assert.deepEqual(p.flowRoutes,stacked);
 const middle=routePins(p.flowRoutes).find(t=>t.p==='slab');
 editRun(p,middle,shiftRun(middle,1,10,[],items),items,solved);
 assert.equal(p.flowRoutes.slab[0][4],0);
 assert.equal(p.flowRoutes.steel[0][4],1);
 assert.equal(p.flowRoutes.wood[0][4],0);
 routed();
 // Additional waypoints of a product remain connected to its shared route.
 editRun(p,vertical,{s:vertical.s},items,solved);
 assert.equal(p.flowRoutes.steel.length,2);
 routed();
 tidyRoutes(p,[...items,{x:2,y:6,w:1,h:1}],solved);
 assert.equal(p.flowRoutes.steel.length,1);
 for(const t of routePins(p.flowRoutes))editRun(p,t,null,items,solved);
 assert(!p.flowRoutes);
 for(const bad of [{bogus:[[0,1,1,1,0]]},{steel:[[0,1,1,2,0]]},{steel:[[1,1,1,1,0]]},
  {steel:[[0,2,1,2,-1]]},{steel:[[0,2,40000,2,0]]},{steel:[[0,0,1,0,1.5]]},[],null])
  assert.throws(()=>validate({...original,flowRoutes:bad}),/Invalid flowline/);
`)(assert);
console.log('Three-level solid stack, resizing, unstacking, connectivity and plan round-trip passed.');
