const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {recipes,products,makers,users,footprints,defs,palette,solve,blank,validate,positions,layoutFor,
 wikiStarter,productQuery,catalogIds,multiplier,machineName}=Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {recipes,products,makers,users,footprints,defs,palette,solve,blank,validate,positions,layoutFor,wikiStarter,productQuery,catalogIds,multiplier,machineName}')();

const eq=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b);
assert(!defs.includes('undefined'));
for(const p of Object.keys(products))assert(palette[p],p);
const wiki=Object.values(recipes).filter(r=>r.url);
let variants=0;
for(const r of wiki){
 assert.match(r.url,/^https:\/\/coigame\.com\/Wiki\/\d+\/[\w-]+$/);
 assert.match(r.id,/^[a-z0-9]+$/);
 assert(footprints[r.m],r.m);
 for(const t of r.tiers){
  variants++;
  assert(multiplier(r.id,t)>0);
  assert(!machineName(r,t).includes('undefined'));
  const p=Object.keys(r.o)[0],q=blank('Tier test',t);
  q.sources[p]=r.id;q.targets=[{p,mode:'count',value:1}];
  const result=solve(q);
  assert.equal(result.installed,1);
  assert.equal(result.balance[p].made,r.o[p]*r.scale[t]);
 }
}
for(const [query,id] of [['CPIII','cp3'],['VP II','vp2'],['lab eq 1','lab1'],['Lab Equipment II','lab2']]){
 assert.equal(productQuery(query),id);
}
for(const hub of [false,true]){
 const p=wikiStarter(hub),r=solve(p),items=layoutFor(p,r);
 assert.deepEqual(r.issues,[]);
 assert(r.rows.every(id=>recipes[id].url));
 const raw=hub?['coal','copperOre','ironOre','limestone','sand','stone','wood']:['coal','ironOre','limestone'];
 assert.deepEqual([...r.imports].sort(),raw);
 for(const target of p.targets)eq(r.balance[target.p].made-r.balance[target.p].used,target.value);
 p.layout=positions(items);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(p))),p);
 if(!hub){
  for(const id of ['wsteel','woxygen2','wironbf2'])eq(r.count[id],4);
  eq(r.balance.oxygen.used,72);
  eq(r.balance.moltenIron.used,192);
 }else{
  eq(r.balance.lab1.made,18);
  eq(r.balance.lab1.used,12);
 }
}
const p=blank();
p.sources.steel='wsteel';
for(let n=1;n<=17;n++){
 p.targets=[{p:'steel',mode:'count',value:n}];
 const items=layoutFor(p,solve(p)),rows=Object.groupBy(items,a=>a.y);
 const lengths=Object.values(rows).map(a=>a.length);
 assert.deepEqual(lengths,[6,8,10,12,14,16].includes(n)?[n/2,n/2]:[n]);
}
assert.deepEqual(catalogIds(makers.steel,[]),['wsteel']);
p.sources.steel='steel';
assert.deepEqual(validate(p),p);
assert(catalogIds(makers.steel,solve(p).rows).includes('steel'));
assert(catalogIds(users.heavy,['hydro']).includes('crack'));
console.log(wiki.length,'wiki recipes,',variants,'machine variants, starter plans, saved recipes and row counts passed.');
