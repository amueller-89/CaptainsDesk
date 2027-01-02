const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {recipes,products,makers,users,machines,defs,artwork,solve,blank,validate,positions,layoutFor,
 wikiStarter,productQuery,defaultPlans,loadLibrary,multiplier,machineName,gameIcon,materialSymbol,plantSymbol}=Function(program.slice(0,program.indexOf('try{\n const saved='))+
 'return {recipes,products,makers,users,machines,defs,artwork,solve,blank,validate,positions,layoutFor,wikiStarter,productQuery,defaultPlans,loadLibrary,multiplier,machineName,gameIcon,materialSymbol,plantSymbol}')();
const eq=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b);
assert(!defs.includes('undefined'));
const wiki=Object.values(recipes);
assert.equal(Object.keys(products).length,225);
assert.equal(Object.keys(machines).length,96);
assert.equal(Object.values(machines).filter(m=>m.boostUnity===.25).length,72);
assert.equal(wiki.length,360);
assert.equal(new Set(wiki.map(r=>r.proto)).size,360);
for(const key of [...Object.keys(products).map(p=>'mat-'+p),...Object.keys(machines).map(m=>'plant-'+m)]){
 assert.equal(Buffer.from(artwork[key],'base64').toString('ascii',8,12),'WEBP');
 assert(defs.includes('id="'+key+'"'));
}
assert(gameIcon('missing',materialSymbol('oxygen')).includes('#db4141'));
assert(gameIcon('missing',plantSymbol('Crusher')).includes('plant-Crusher'));
let variants=0;
for(const r of wiki){
 assert.match(r.id,/^[a-z0-9]+$/);
 for(const t of r.tiers){
  variants++;
  const v=r.variants[t],m=machines[v.machine];
  assert(multiplier(r.id,t)>0);
  assert(!machineName(r,t).includes('undefined'));
  const out=Object.keys(r.o).length>0,p=Object.keys(out?r.o:r.i)[0],q=blank('Tier test',t);
  q[out?'sources':'sinks'][p]=r.id;q.targets=[{p,mode:'count',value:1,...(out?{}:{consume:true})}];
  const result=solve(q);
  assert.equal(result.installed,1);
  assert.equal(result.kw,v.kw);assert.equal(result.workers,m.workers);
  const a=layoutFor(q,result)[0];
  assert.deepEqual([a.w,a.h],m.size);
  assert.equal(a.type,v.machine);
  for(const [side,key] of [['i','used'],['o','made']])for(const [k,n] of Object.entries(r[side])){
   eq(result.balance[k][key],n*v.scale);
  }
  for(const k of r.variable||[]){
   assert(result.balance[k].made>0);assert(result.balance[k].estimate);
  }
 }
}
assert.equal(variants,509);
assert.equal(wiki.filter(r=>r.variable).length,12);
for(const [query,id] of [['CPIII','cp3'],['VP II','vp2'],['lab eq 1','lab1'],['Lab Equipment II','lab2'],['CP IV','constructionparts4'],['LE 3','labequipment3'],['VP III','vehicleparts3']]){
 assert.equal(productQuery(query),id);
}
for(const hub of [false,true]){
 const p=wikiStarter(hub),r=solve(p),items=layoutFor(p,r);
 assert.deepEqual(r.issues,[]);
 assert(r.rows.every(id=>recipes[id].proto));
 const raw=hub?['coal','copperOre','ironOre','limestone','sand','stone','wood']:['coal','ironOre','limestone'];
 assert.deepEqual([...r.imports].sort(),raw);
 for(const target of p.targets)eq(r.balance[target.p].made-r.balance[target.p].used,target.value);
 p.layout=positions(items);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(p))),p);
 if(!hub){
  eq(r.installed,13);eq(r.balance.coal.input,45);
  for(const id of ['wsteel','woxygen2','wironbf2'])eq(r.count[id],3);
  eq(r.balance.oxygen.used,54);
  eq(r.balance.moltenIron.used,144);
 }else{
  // Medium oil is an unassigned co-product. Refining it just to eliminate
  // the surplus would raise the coal bill and produce unrequested naphtha.
  eq(r.installed,46);eq(r.balance.coal.input,52.84375);
  eq(r.balance.medium.excess,17);eq(r.balance.naphtha.excess,0);
  eq(r.balance.lab1.made,18);
  eq(r.balance.lab1.used,12);
 }
}
// The same priority applies outside a recycling loop. Salt production needs
// 48 of the 72 brine from distillation. Electrolyze the remaining 24.
const {brine,scrap,steam,retired}=require('./plans')(blank);
for(const q of [brine,scrap,steam,retired]){
 const r=solve(q);
 assert.deepEqual(r.issues,[]);
 assert.equal(layoutFor(q,r).filter(a=>!a.kind).length,r.installed);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),q);
}
eq(solve(steam).balance.hydrogen.excess,36);
eq(solve(steam).balance.steamHigh.made,3);
eq(solve(scrap).balance.iron.excess,72);
eq(solve(scrap).balance.coal.input,13.5);
eq(solve(retired).count.rshreddingretiredwaste,2);
eq(solve(retired).balance.recyclables.made,6);
assert(solve(retired).balance.recyclables.estimate.includes('glass'));
const {maintenance,pressed}=require('./plans')(blank);
for(const q of [maintenance,pressed]){
 const r=solve(q);
 assert.deepEqual(r.issues,[]);
 eq(r.balance.recyclables.made,9);eq(r.balance.recyclables.used,9);
 eq(r.balance.ironScrap.excess,12);eq(r.balance.copperScrap.excess,6);
 eq(r.balance.goldScrap.made,0);eq(r.balance.aluminumScrap.made,0);
 assert(r.balance.recyclables.estimate.includes('50%'));
 assert(!r.balance.maint1.estimate);
 assert.deepEqual(validate(q),q);
}
eq(solve(pressed).balance.recyclablesPressed.made,3);
for(const [p,id,value] of [['recyclables','sortrecyclables',-144],['recyclablesPressed','sortrecyclablespressed',-48]]){
 const q={...blank(),targets:[{p,mode:'rate',value}],sinks:{[p]:id}};
 const r=solve(q);
 eq(r.count[id],1);eq(r.workers,32);eq(r.kw,300);
 eq(r.outputs.reduce((sum,k)=>sum+r.balance[k].made,0),288);
 assert(r.outputs.every(k=>r.balance[k].estimate.includes('mixed')));
}
const cells={...blank(),targets:[{p:'solarCell',mode:'rate',value:-8}],sinks:{solarCell:'rshreddingpolycells',recyclables:'sortrecyclables'}};
const sorted=solve(cells);
eq(sorted.balance.brokenGlass.made,2);eq(sorted.balance.ironScrap.made,1);
eq(sorted.balance.copperScrap.made,0);

const split=solve(brine);
eq(split.balance.brine.made,72);eq(split.balance.brine.used,72);
eq(split.balance.salt.made,6);eq(split.balance.chlorine.made,16);
assert.deepEqual(split.issues,[]);
const p=blank();
p.sources.steel='wsteel';
for(let n=1;n<=17;n++){
 p.targets=[{p:'steel',mode:'count',value:n}];
 const items=layoutFor(p,solve(p)).filter(a=>!a.kind);
 assert.equal(items.length,n);
 assert(items.every((a,i)=>a.x===items[0].x&&a.y===i*(a.h+1)));
 // Existing horizontal layouts retain their positions until Auto-arrange.
 const layout=Object.fromEntries(items.map((a,i)=>[a.key,[i*(a.w+1),0,0]]));
 const saved=validate({...p,layout});
 for(const a of items)assert.deepEqual(saved.layout[a.key],layout[a.key]);
}
// The seawater pump runs at 108. The double-speed recipe is separate.
eq(recipes.roceanwaterpumping.o.sea*multiplier('roceanwaterpumping',1),108);
eq(recipes.wsea.o.sea*multiplier('wsea',1),216);
assert.deepEqual(makers.steel,['wsteel']);
const existing=wikiStarter(false);existing.name='My own steel';existing.targets[0].value=96;
const old={plans:[{...existing,sources:{steel:'unavailable'}},existing],index:1};
const upgraded=loadLibrary(old,true);
assert.equal(upgraded.unread.length,1);assert.equal(upgraded.plans.length,4);
assert.deepEqual(upgraded.plans[upgraded.index],existing);
assert.deepEqual(loadLibrary(JSON.parse(JSON.stringify(upgraded)),false),upgraded);
assert.deepEqual(loadLibrary(null,true).plans,defaultPlans());
assert.deepEqual(loadLibrary({plans:[existing],index:0},false).plans,[existing]);
for(const plan of defaultPlans())assert.deepEqual(validate(plan),plan);
console.log(wiki.length,'recipes,',variants,'machine variants, icon coverage, save migration and layouts passed.');
