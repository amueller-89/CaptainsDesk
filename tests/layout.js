const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {machines,machineId,recipes,solve,dieselPlan,wikiStarter,blank,validate,layoutFor,positions,moveGroup,intersects,layoutLimit}=
 Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {machines,machineId,recipes,solve,dieselPlan,wikiStarter,blank,validate,layoutFor,positions,moveGroup,intersects,layoutLimit}')();
assert.deepEqual(machines.AssemblyElectrifiedT2.size,[5,6]);
function check(plan,automatic=true){
 const result=solve(plan),items=layoutFor(plan,result);
 assert.equal(items.length,result.installed);
 assert.deepEqual(items,layoutFor(plan,result));
 assert.equal(new Set(items.map(a=>a.key)).size,items.length);
 for(const [i,a] of items.entries()){
  assert(Number.isInteger(a.x)&&Number.isInteger(a.y));
  assert.equal(a.type,machineId(plan,a.id));
  for(const b of items.slice(i+1)){
   assert(!intersects(a,b,automatic?(a.id===b.id?1:5):0),a.key+' vs '+b.key);
  }
 }
 return items;
}
check(blank());
const p=wikiStarter(false),base=check(p);
assert.equal(base.length,13);
const first=id=>base.find(a=>a.id===id);
const chain=['wironbf2','woxygen2','wsteel'].map(first);
for(let i=1;i<chain.length;i++)assert(chain[i-1].x+chain[i-1].w+5<=chain[i].x);
const furnaces=base.filter(a=>a.id==='wironbf2'),selection=new Set(furnaces.map(a=>a.key));
const collision=moveGroup(base,selection,first('woxygen2').x-first('wironbf2').x,first('woxygen2').y-first('wironbf2').y);
assert(collision.blocked);
const move=moveGroup(base,selection,-4,-2);
assert(!move.blocked);
for(const [i,a] of move.changed.entries()){
 assert.equal(furnaces[i].x-4,a.x);assert.equal(furnaces[i].y-2,a.y);
}
p.layout={...positions(base),...positions(move.changed)};
const restored=validate(JSON.parse(JSON.stringify(p)));
assert.deepEqual(positions(check(restored,false)),p.layout);
assert.throws(()=>validate({...p,layout:{...p.layout,'wironbf2:1':p.layout['wironbf2:0']}}),/overlap/);
assert.throws(()=>validate({...p,layout:{'wironbf2:0':[0,0,9]}}),/position/);
p.targets[0].value=210;
const grown=positions(check(p,false));
for(const [key,pos] of Object.entries(p.layout))assert.deepEqual(grown[key],pos);
p.targets[0].value=10;
const reduced=check(p,false);
assert(reduced.length<base.length);
assert.deepEqual(positions(reduced)['wironbf2:0'],p.layout['wironbf2:0']);
check(dieselPlan());
const assembly=wikiStarter(true);
const group=check(assembly),all=new Set(group.map(a=>a.key));
let rotated=group;
for(let n=0;n<4;n++){
 rotated=moveGroup(rotated,all,0,0,true).changed;
 const a=rotated.find(a=>a.id==='wcp3');
 assert.deepEqual([a.w,a.h],n%2?[5,6]:[6,5]);
 assert.deepEqual(check({...assembly,layout:positions(rotated)},false),rotated);
}
assert.deepEqual(rotated,group);
const huge=wikiStarter(false);huge.targets[0].value=1e9;
assert(solve(huge).installed>layoutLimit);
assert.deepEqual(layoutFor(huge,solve(huge)),[]);
console.log('Placement, five-tile aisles, group moves, collision, persistence, resizing, recycling and rotation passed.');
