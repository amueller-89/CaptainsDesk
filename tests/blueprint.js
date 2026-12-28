const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {encodeBlueprint,starters,blank,solve,layoutFor,positions,recipes,machines,layoutLimit}=
 Function(js.slice(0,js.indexOf('try{\n const saved='))+
 'return {encodeBlueprint,starters,blank,solve,layoutFor,positions,recipes,machines,layoutLimit}')();

const read=require('./read-blueprint');

async function check(name,items){
 const copy=structuredClone(items);
 const decoded=read(await encodeBlueprint(name,items));
 assert.deepEqual(items,copy);
 assert.equal(decoded.name,name);
 items=items.filter(a=>!a.kind);
 assert.equal(decoded.buildings.length,items.length);
 const shifts=new Set();
 for(const [i,b] of decoded.buildings.entries()){
  const a=items[i],recipe=recipes[a.id];
  assert.deepEqual(b.ints,{OriginalEntityId:10001+i,LogisticsInputMode:0,LogisticsOutputMode:0,GeneralPriority:9});
  assert.deepEqual(b.flags,{});
  assert.deepEqual(b.tags,{Prototype:a.type});
  const auto=/^(ResearchLab\d+|OfficeBuildingT\d+|WasteSortingPlant)$/.test(a.type);
  assert.deepEqual(b.lists,auto?{}:{Recipes:[recipe.proto]});
  const [x,y,z,rotation,mirror]=b.vectors.Transform;
  const turns=machines[a.type].style==='assembly'?[3,2,1,0]:a.type.startsWith('ResearchLab')?[1,0,3,2]:[0,3,2,1];
  assert.deepEqual([z,rotation,mirror],[0,turns[a.r],0]);
  // Recover the top-left corner. Only a common translation is allowed.
  shifts.add([x-Math.trunc(a.w/2)-a.x,-y-Math.ceil(a.h/2)+1-a.y].join(','));
 }
 assert.equal(shifts.size,1);
 for(const axis of [0,1])assert.equal(Math.min(...decoded.buildings.map(b=>b.vectors.Transform[axis])),0);
}

(async()=>{
 for(const p of [...Object.values(starters).map(make=>make()),...Object.values(require('./plans')(blank))]){
  const result=solve(p),items=layoutFor(p,result);
  assert.equal(items.filter(a=>!a.kind).length,result.installed);
  await check(p.name,items);
  p.layout=positions(items);
  p.layout[items[0].key]=[-311,-125,1];
  await check('Stahl & Öl ⚙️',layoutFor(p,result));
 }
 const all=[];
 for(const [id,recipe] of Object.entries(recipes))for(const {machine:type} of Object.values(recipe.variants)){
  const [w,h]=machines[type].size,r=all.length%4;
  all.push({id,type,x:all.length*100,y:-100*r,r,w:r%2?h:w,h:r%2?w:h});
 }
 await check('All variants',all);
 await check('Prototype',Array.from({length:layoutLimit},(_,i)=>({...all[i%all.length],x:100*i})));
 await assert.rejects(encodeBlueprint('Empty',[]));
 console.log('Blueprint decoding passed for default and test plans, '+all.length+' recipe variants and '+layoutLimit+' buildings.');
})();
