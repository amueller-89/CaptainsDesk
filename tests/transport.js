const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const names='products,research,transportOptions,transportKinds,pickTransport,segmentLoads,loadAt,materialFlows,productFlows,flowRouter,layoutFor,solve,dieselPlan';
const {products,research,transportOptions,transportKinds,pickTransport,segmentLoads,loadAt,materialFlows,productFlows,flowRouter,layoutFor,solve,dieselPlan}=
 Function(js.slice(0,js.indexOf('try{\n const saved='))+'return {'+names+'}')();
for(const p of Object.keys(transportKinds))assert(Object.hasOwn(products,p),p);
for(const options of Object.values(transportOptions)){
 let prev=0;
 for(const t of options){
  assert(t.cost>=prev);prev=t.cost;
  for(const id of t.unlock)assert(research[id],id);
 }
}
for(const [p,ids] of [
 ['water',['PipeT1','PipeT2','PipeT3','PipeT4']],
 ['wood',['FlatConveyorT1','FlatConveyorT2','FlatConveyorT3']],
 ['ironOre',['LooseMaterialConveyor','LooseMaterialConveyorT2','LooseMaterialConveyorT3']]
]){
 let min=0;
 for(const [i,id] of ids.entries()){
  const max=[60,200,450,900][i];
  for(const n of [min+.000001,max,max+1e-12])assert.equal(pickTransport(p,n).id,id);
  min=max;
 }
 assert.match(pickTransport(p,min+.1).problem,/Exceeds/);
}
const locked={all:false,ids:[]};
assert.equal(pickTransport('diesel',60,locked).id,'PipeT1');
assert.match(pickTransport('steamHigh',61,locked).problem,/Pipes II/);
assert.match(pickTransport('wood',60,locked).problem,/Research Conveyor belts/);
assert.equal(pickTransport('crude',201,{all:false,ids:['ResearchConveyorBeltsT3']}).id,'PipeT4');
assert.equal(pickTransport('crude',201,{all:true,ids:[]}).id,'PipeT3');
assert.equal(pickTransport('moltenSteel',120).id,'MoltenMetalChannel');
assert.match(pickTransport('virtualElectricity',2).problem,/No compatible/);
for(const n of [0,null,Infinity,-1])assert(pickTransport('wood',n).problem);
// Shared pipe sheds demand at each tap. Both side taps fit a smaller tier.
const parts=[
 {key:'source',rate:250,path:[[0,0],[1,0]]},
 {path:[[1,0],[2,0],[3,0],[4,0],[5,0]]},
 {key:'first',rate:60,arrow:true,path:[[2,0],[2,1]]},
 {key:'second',rate:135,arrow:true,path:[[4,0],[4,1]]},
 {key:'last',rate:55,arrow:true,path:[[5,0],[5,1]]}
];
segmentLoads({rate:250},parts);
assert.deepEqual(parts[1].loads,[250,190,190,55]);
assert.deepEqual([1.5,2.5,4.5].map(x=>pickTransport('water',loadAt(parts,x,0)).id),['PipeT3','PipeT2','PipeT1']);
assert.equal(loadAt(parts,2,.8),60);
parts.push({path:[[2,0],[2,-1],[3,-1],[3,0]]});
segmentLoads({rate:250},parts);
assert.equal(loadAt(parts,2.5,0),null);
const p=dieselPlan(),result=solve(p),items=layoutFor(p,result),graph=materialFlows(p,result,items);
const group=productFlows(graph).find(g=>g.p==='crude');
const network=flowRouter(items).network(group,graph.rates);
segmentLoads(group,network.parts);
assert.deepEqual(new Set(network.parts.flatMap(t=>t.loads.map(q=>pickTransport('crude',q).id))),new Set(['PipeT2','PipeT1']));
console.log('Transport catalog, capacities, research, shared segments and diesel pipe split passed.');
