const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {machines,footprints,recipes,solve,example,blank,validate,layoutFor,positions,moveGroup,intersects,layoutLimit}=
 Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {machines,footprints,recipes,solve,example,blank,validate,layoutFor,positions,moveGroup,intersects,layoutLimit}')();
assert.deepEqual(Object.keys(footprints).sort(),Object.keys(machines).sort());
assert.deepEqual(footprints.assembly,[5,6]);
function check(plan,automatic=true){
 const result=solve(plan),items=layoutFor(plan,result);
 assert.equal(items.length,result.installed);
 assert.deepEqual(items,layoutFor(plan,result));
 assert.equal(new Set(items.map(a=>a.key)).size,items.length);
 for(const [i,a] of items.entries()){
  assert(Number.isInteger(a.x)&&Number.isInteger(a.y));
  assert.equal(a.type,recipes[a.id].m);
  for(const b of items.slice(i+1)){
   assert(!intersects(a,b,automatic?(a.id===b.id?1:5):0),a.key+' vs '+b.key);
  }
 }
 return items;
}
check(blank());
const p=example(),base=check(p);
assert.equal(base.length,8);
const first=id=>base.find(a=>a.id===id);
const chain=['boil','distill','hydro','strip'].map(first);
for(let i=1;i<chain.length;i++)assert(chain[i-1].x+chain[i-1].w+5<=chain[i].x);
const boilers=base.filter(a=>a.id==='boil'),selection=new Set(boilers.map(a=>a.key));
const collision=moveGroup(base,selection,first('distill').x-first('boil').x,first('distill').y-first('boil').y);
assert(collision.blocked);
const move=moveGroup(base,selection,-4,-2);
assert(!move.blocked);
for(const [i,a] of move.changed.entries()){
 assert.equal(boilers[i].x-4,a.x);assert.equal(boilers[i].y-2,a.y);
}
p.layout={...positions(base),...positions(move.changed)};
const restored=validate(JSON.parse(JSON.stringify(p)));
assert.deepEqual(positions(check(restored,false)),p.layout);
assert.throws(()=>validate({...p,layout:{...p.layout,'boil:1':p.layout['boil:0']}}),/overlap/);
assert.throws(()=>validate({...p,layout:{'boil:0':[0,0,9]}}),/position/);
p.targets[0].value=210;
const grown=positions(check(p,false));
for(const [key,pos] of Object.entries(p.layout))assert.deepEqual(grown[key],pos);
p.targets[0].value=10;
const reduced=check(p,false);
assert(reduced.length<base.length);
assert.deepEqual(positions(reduced)['boil:0'],p.layout['boil:0']);
const loop=example();loop.sinks.heavy='crack';loop.sources.hydrogen='reform';
check(loop);
const assembly={...blank(),targets:[{p:'cp3',mode:'rate',value:36}],sources:{cp3:'cp3',cp2:'cp2',cp1:'cp1',steel:'steel',electronics:'electronic'}};
const group=check(assembly),all=new Set(group.map(a=>a.key));
let rotated=group;
for(let n=0;n<4;n++){
 rotated=moveGroup(rotated,all,0,0,true).changed;
 const a=rotated.find(a=>a.id==='cp3');
 assert.deepEqual([a.w,a.h],n%2?[5,6]:[6,5]);
 assert.deepEqual(check({...assembly,layout:positions(rotated)},false),rotated);
}
assert.deepEqual(rotated,group);
const huge=example();huge.targets[0].value=1e9;
assert(solve(huge).installed>layoutLimit);
assert.deepEqual(layoutFor(huge,solve(huge)),[]);
console.log('Placement, five-tile aisles, group moves, collision, persistence, resizing, recycling and rotation passed.');
