const assert=require('node:assert/strict'),fs=require('node:fs'),read=require('./read-blueprint');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const names='blank,beltExample,layoutFor,solve,beltBlueprint,encodeBlueprint,auditBelts,arrangeBeltRow,validate,recipes,flowRouter,materialFlows,productFlows';
const {blank,beltExample,layoutFor,solve,beltBlueprint,encodeBlueprint,auditBelts,arrangeBeltRow,validate,recipes,flowRouter,materialFlows,productFlows}=
 Function(js.slice(0,js.indexOf('try{\n const saved='))+'return {'+names+'}')();
const layout=p=>layoutFor(p,solve(p)),route=p=>beltBlueprint(p,layout(p));
const copy=structuredClone;
function rotate(p){
 const items=layout(p);
 for(const a of items)p.layout[a.key]=[1-a.y-a.h,a.x,(a.r+1)%4];
 for(const [s] of Object.values(p.flowRoutes)){
  const [x,y,a,b]=s;
  s.splice(0,4,-b,x,-y,a);
 }
}
function trial(id,product,n){
 const p=blank('Trial',3);
 p.sources[product]=id;p.targets=[{p:product,mode:'count',value:n}];
 arrangeBeltRow(p,layout(p));
 return p;
}
// Reconstruct the decoded transports independently. Follow the facing ports
// backwards from every actual input tile through the full network to a store.
function trace(entities,items,gap){
 const dirs=[[1,0],[0,1],[-1,0],[0,-1]],used=new Set(),ends=new Map(),starts=new Map(),forks=new Set();
 const unsigned=n=>n<0?-2*n-1:2*n;
 function add([x,y,z],[dx,dy],n=1){return [x+dx*n,y+dy*n,z]}
 function endpoint(map,e,q,d){
  const k=[q,add(q,d)].join('|');
  assert(!map.has(k));map.set(k,e);
 }
 function occupy(q){assert(!used.has(String(q)),'Overlap at '+q);used.add(String(q))}
 const machines=items.filter(a=>!a.kind),outlets=new Map(),loads=[];
 for(const [j,e] of entities.entries()){
  const {Transform:t,Trajectory:path,Pillars:p}=e.vectors,kind=e.tags.Prototype;
  if(path){
   assert.equal(kind,'FlatConveyorT1');
   assert.equal(path.length,7+3*unsigned(path[6]));
   const cells=[path.slice(7,10)];
   for(let i=10;i<path.length;i+=3){
    const [x,y,z]=cells.at(-1),[u,v,w]=path.slice(i,i+3);
    assert.equal(z,w);assert((x===u)!==(y===v));
    for(let k=1;k<=Math.abs(u-x)+Math.abs(v-y);k++)cells.push([x+k*Math.sign(u-x),y+k*Math.sign(v-y),z]);
   }
   for(const q of cells)occupy(q);
   assert.equal(path[2],0);assert.equal(path[5],0);
   endpoint(starts,e,cells[0],path.slice(0,2));endpoint(ends,e,cells.at(-1),path.slice(3,5));
   if(p){
    assert.equal(p.length,1+2*unsigned(p[0]));
    for(let i=1;i<p.length;i+=2)assert(cells.some(([x,y])=>x===p[i]&&y===p[i+1]));
   }
   continue;
  }
  const [x,y,z,r,mirror]=t,d=dirs[r],q=[x,y,z];
  assert.equal(mirror,0);
  if(kind.startsWith('Assembly')){
   const a=machines[j];assert.equal(kind,a.type);
   assert.equal(r,3-a.r);
   assert.deepEqual([x,y],[a.x+Math.floor(a.w/2),-a.y-Math.floor((a.h-1)/2)]);
   assert.deepEqual(e.lists.Recipes,['CpAssemblySteelT3']);
   for(let k=1;k<=3;k++){
    const [u,v]=[[a.x+k,a.y],[a.x+5,a.y+k],[a.x+k,a.y+5],[a.x,a.y+k]][a.r];
    endpoint(starts,e,[u,-v,0],dirs[(r+2)%4]);
   }
   loads.push(e);
  }else if(kind==='StorageUnitT2'){
   outlets.set(e,e.tags.StorageStoredProduct);
   for(const i of [-1,1])endpoint(ends,e,add(add(q,d,2),dirs[(r+1)%4],i),d);
  }else if(kind.startsWith('Lift')){
   const down=kind.includes('__'),height=+kind.at(-1),inward=dirs[(r+(down?2:0))%4];
   const first=[x-Number(inward[0]===1),y-Number(inward[1]===1),down?height:0];
   const last=add(first,inward);last[2]=down?0:height;
   for(const [u,v] of [first,last])for(let i=0;i<=height;i++)occupy([u,v,i]);
   endpoint(starts,e,first,inward.map(n=>-n));endpoint(ends,e,last,inward);
  }else{
   assert.equal(kind,'MiniZip_IoPortShape_FlatConveyor');forks.add(e);occupy(q);
   for(const axis of dirs){endpoint(starts,e,q,axis);endpoint(ends,e,q,axis)}
  }
 }
 const prev=new Map(),next=new Map();
 for(const [k,e] of ends){
  const dest=starts.get(k.split('|').reverse().join('|'));
  if(!dest)continue;
  if(!prev.has(dest))prev.set(dest,[]);
  prev.get(dest).push(e);next.set(e,(next.get(e)||0)+1);
 }
 for(const e of entities){
  assert.equal(next.get(e)||0,loads.includes(e)?0:forks.has(e)?2:1);
  assert.equal(prev.get(e)?.length||0,loads.includes(e)?3:outlets.has(e)?0:1);
 }
 assert.equal(loads.length,3);assert.equal(forks.size,6);
 const seen=new Set(loads);
 for(const m of loads){
  const sources=prev.get(m).map(e=>{
   const path=[];
   while(!outlets.has(e)){
    assert(!path.includes(e));seen.add(e);path.push(e);e=prev.get(e)[0];
   }
   seen.add(e);
   if(outlets.get(e)!=='Product_Wood'){
    assert.match(path[0].tags.Prototype,/FlatConveyor__([12])$/);
    if(forks.has(path[1]))assert.equal(gap,3);
   }
   return outlets.get(e);
  });
  assert.deepEqual(sources.sort(),['Product_ConcreteSlab','Product_Steel','Product_Wood']);
 }
 assert.equal(seen.size,entities.length);
}

(async()=>{
 for(const gap of [3,4]){
  const p=beltExample();
  for(const [s] of Object.values(p.flowRoutes))s[1]=s[3]=12-gap;
  for(let turn=0;turn<4;turn++){
   const items=layout(p),data=route(p);
   // Compare the visible input arrows against an independently rotated
   // slot on every assembler, including each end of the pinned run.
   const graph=materialFlows(p,solve(p),items),router=flowRouter(items,p.flowRoutes);
   for(const g of productFlows(graph)){
    if(!p.flowRoutes[g.p])continue;
    const k=['wood','slab','steel'].indexOf(g.p)+1.5;
    for(const part of router.network(g,graph.rates).parts.filter(t=>t.arrow)){
     const a=items.find(a=>a.key===part.key);
     const [x,y]=[[k,0],[6,k],[5-k,6],[0,5-k]][turn];
     assert.deepEqual(part.path.at(-1),[a.x+x,a.y+y]);
    }
   }
   const code=await encodeBlueprint(p.name,items,data);
   const {buildings}=read(code,/Experimental input belts/);
   assert.equal(buildings.length,gap===3?33:35);
   trace(buildings,items,gap);
   rotate(p);
  }
 }
 for(const [id,p] of [['welecs','electronics'],['wparts','parts'],['wcp1','cp1'],['wcpiron','cp1']]){
  for(const n of [1,2,4,6]){
   const plan=trial(id,p,n);
   for(let i=0;i<4;i++){
    const data=route(plan);
    assert.equal(data.buildings.length,n);
    assert.equal(data.stores.length,Object.keys(recipes[id].i).length);
    rotate(plan);
   }
  }
 }
 const centered=beltExample();
 for(const [i,p] of ['wood','slab','steel'].entries())centered.layout['source:'+p+':0'][0]=i*8;
 for(let r=0;r<4;r++){route(centered);rotate(centered)}
 const good=beltExample(),data=route(good);
 function broken(edit){
  const bad=copy(data);edit(bad);assert.throws(()=>auditBelts(bad));
 }
 broken(b=>b.parts.at(-1).out=[0,1]); // still adjacent, faces away
 broken(b=>b.parts.at(-1).path.at(-1)[0]--);
 broken(b=>b.parts.at(-1).path.forEach(q=>q[2]--));
 broken(b=>b.parts.splice(-2,1)); // last lift
 broken(b=>b.parts.at(-2).transform[3]=3);
 broken(b=>b.parts.at(-2).transform[0]--); // wrong input
 broken(b=>b.parts.push(copy(b.parts[1])));
 broken(b=>b.parts.find(a=>a.path).pillars.push([1,-9]));
 broken(b=>b.stores[2].product='wood');
 broken(b=>b.buildings.at(-1).rotation=2);
 broken(b=>b.parts[0].transform[2]=2);
 function rejected(edit){
  const p=copy(good);edit(p);assert.throws(()=>route(p));
 }
 rejected(p=>p.flowRoutes.steel=[[8,6,8,11,2]]); // crossing
 rejected(p=>p.flowRoutes.steel[0][4]=1);
 rejected(p=>p.flowRoutes.steel[0][4]=3);
 rejected(p=>p.flowRoutes.wood[0]=[1,10,19,10,0]);
 rejected(p=>delete p.flowRoutes.wood);
 rejected(p=>p.layout['source:steel:0'][1]=2);
 rejected(p=>p.layout['wcp1:2'][2]=2);
 rejected(p=>p.layout['wcp1:1'][1]++);
 assert.throws(()=>trial('welecs','electronics',19),/450/);
 const split=trial('welecs','electronics',10);
 const splitBelts=route(split),feeds=auditBelts(splitBelts);
 const copper=splitBelts.parts.filter(a=>a.path&&feeds.get(a)==='copper');
 assert.equal(copper[0].rate,240);
 assert.equal(copper[0].type,'FlatConveyorT3');
 assert.equal(copper[1].rate,24);
 assert.equal(copper[1].type,'FlatConveyorT1');
 assert.equal(copper[2].rate,216);
 assert.equal(copper[2].type,'FlatConveyorT3');
 assert.throws(()=>beltBlueprint(split,layout(split),{all:false,ids:['ResearchConveyorBelts','ResearchConveyorBeltsT2']}),/Conveyor belts III/);
 const mixed=trial('welecs','electronics',10);
 mixed.layout['source:copper:0']=[-5,0,0];mixed.layout['source:rubber:0']=[3,0,0];
 mixed.flowRoutes.copper[0][4]=0;mixed.flowRoutes.rubber[0][4]=1;
 for(let turn=0;turn<4;turn++){
  const belts=route(mixed);
  const code=await encodeBlueprint(mixed.name,layout(mixed),belts);
  const wire=read(code,/Experimental input belts/).buildings.filter(a=>a.vectors.Trajectory);
  // Ten assemblers use 24 copper each. The single-ended feed successively
  // sheds 24 at every junction. All rubber inputs together need only 40.
  const paths=belts.parts.filter(a=>a.path);
  assert.deepEqual(paths.slice(0,10).map(a=>a.rate),[240,24,216,24,192,24,168,24,144,24]);
  assert.deepEqual(wire.map(a=>a.tags.Prototype),paths.map(a=>'FlatConveyorT'+(a.rate<=60?1:a.rate<=200?2:3)));
  assert.equal(wire.at(-1).tags.Prototype,'FlatConveyorT1');
  paths[0].type='FlatConveyorT2';
  await assert.rejects(encodeBlueprint(mixed.name,layout(mixed),belts),/Incorrect belt tier/);
  rotate(mixed);
 }
 assert.throws(()=>beltBlueprint(good,layout(good),{all:false,ids:[]}),/Research Conveyor belts/);
 assert(!/captains-desk\.v2|coi\.factory\.standalone|indexedDB|showSaveFilePicker|showOpenFilePicker/.test(js));
 const storage=new Map([['captains-desk.v2','production']]);
 const init=Function('localStorage',js.slice(0,js.indexOf('function toast('))+'return plan');
 const db={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 assert.deepEqual(init(db),good);
 assert.deepEqual(init(db),good); // reload restores all three levels
 assert.deepEqual(validate(copy(good)),good);
 assert.equal(storage.get('captains-desk.v2'),'production');
 assert.deepEqual([...storage.keys()],['captains-desk.v2','captains-desk.belt-dev.v1']);
 console.log('Decoded forward and reverse splits, 3/4-tile spacing, all turns, 64 row variants, damaged taps, clearances and dev isolation passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
