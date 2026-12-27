const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {machines,machineId,recipes,solve,dieselPlan,wikiStarter,blank,validate,stages,autoLayout,copyEndpoint,removeEndpoint,layoutFor,positions,moveGroup,intersects,layoutLimit}=
 Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {machines,machineId,recipes,solve,dieselPlan,wikiStarter,blank,validate,stages,autoLayout,copyEndpoint,removeEndpoint,layoutFor,positions,moveGroup,intersects,layoutLimit}')();
assert.deepEqual(machines.AssemblyElectrifiedT2.size,[5,6]);
function check(plan,automatic=true){
 const result=solve(plan),items=layoutFor(plan,result);
 assert.equal(items.filter(a=>!a.kind).length,result.installed);
 assert.deepEqual(items,layoutFor(plan,result));
 if(automatic){
  let right=-Infinity;
  for(const ids of stages(plan,result)){
   const stage=items.filter(a=>ids.includes(a.id));
   const centers=stage.map(a=>a.x+a.w/2);
   assert(Math.max(...centers)-Math.min(...centers)<=.5,'one column per step');
   assert(Math.min(...stage.map(a=>a.x))>=right+5,'separate columns');
   right=Math.max(...stage.map(a=>a.x+a.w));
   for(const id of ids){
    const stack=stage.filter(a=>a.id===id);
    assert(stack.every((a,i)=>a.x===stack[0].x&&(!i||a.y>stack[i-1].y)));
   }
  }
 }
 assert.equal(new Set(items.map(a=>a.key)).size,items.length);
 for(const [i,a] of items.entries()){
  assert(Number.isInteger(a.x)&&Number.isInteger(a.y));
  if(!a.kind)assert.equal(a.type,machineId(plan,a.id));
  for(const b of items.slice(i+1)){
   assert(!intersects(a,b,automatic?(a.kind&&b.kind?2:a.id===b.id?1:5):0),a.key+' vs '+b.key);
  }
 }
 return items;
}
check(blank());
const p=wikiStarter(false),base=check(p);
assert.equal(base.filter(a=>!a.kind).length,13);
const first=id=>base.find(a=>a.id===id);
const chain=['wironbf2','woxygen2','wsteel'].map(first);
for(let i=1;i<chain.length;i++)assert(chain[i-1].x+chain[i-1].w+5<=chain[i].x);
for(let i=0;i<3;i++){
 const centers=chain.map(({id})=>base.find(a=>a.key===id+':'+i)).map(a=>a.y+a.h/2);
 assert(Math.max(...centers)-Math.min(...centers)<=.5,'aligned steel stacks');
}
const largeSteel=wikiStarter(false);
largeSteel.targets[0].value=144;
assert.equal(check(largeSteel).filter(a=>a.id==='wsteel').length,6);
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
// Older files store only buildings. Place the new endpoints around their
// actual positions, including a factory moved far from the original grid.
const legacy=dieselPlan(),original=check(legacy);
const machinesOnly=original.filter(a=>!a.kind).map(a=>({...a,x:a.x-500,y:a.y+130}));
legacy.layout=positions(machinesOnly);
const migrated=validate(legacy),floor=check(migrated,false);
for(const a of original)assert.deepEqual(migrated.layout[a.key],[a.x-500,a.y+130,0]);
assert.equal(floor.filter(a=>a.kind==='source').length,4);
assert.equal(floor.filter(a=>a.kind==='sink').length,5);
for(const bad of ['source:water:2','sink:bogus:0','source:water:01','input:water:0']){
 assert.throws(()=>validate({...legacy,layout:{...legacy.layout,[bad]:[2,3,0]}}),/position/);
}
const saved=migrated.layout;
for(const key of ['source:water:0','sink:diesel:0','sink:diesel:1']){
 const list=check(migrated,false),a=list.find(b=>b.key===key),copy=copyEndpoint(list,a);
 migrated.layout=positions([...list,copy]);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(migrated))),migrated);
 assert(moveGroup([...list,copy],new Set([copy.key]),a.x-copy.x,a.y-copy.y).blocked);
}
for(const [key,pos] of Object.entries(saved))assert.deepEqual(migrated.layout[key],pos);
const arranged=autoLayout(migrated,solve(migrated));
assert.equal(arranged.length,original.length+3);
assert.deepEqual(check({...migrated,layout:positions(arranged)},false),arranged);
const copies=check(migrated,false);
migrated.layout=removeEndpoint(copies,copies.find(a=>a.key==='sink:diesel:0'));
assert.equal(check(migrated,false).filter(a=>a.id==='sink:diesel').length,2);
assert.deepEqual(validate(migrated),migrated);
migrated.sources.water='wground';
assert(!check(migrated,false).some(a=>a.id==='source:water'));
assert(!Object.keys(validate(migrated).layout).some(k=>k.startsWith('source:water:')));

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
