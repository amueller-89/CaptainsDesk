// Exercise the complete catalog and both directions of every product link.
const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 section('function bookTier(','const recipeBook=')+section('function bookTarget(',"document.addEventListener('contextmenu'")+
 section('function tip(','function calculate(')+section('function formula(','function routePicker(');
Function('assert',code+`
 plan=dieselPlan();db=loadLibrary({plans:[plan]},false);result=solve(plan);
 const saved=structuredClone({plan,db,result});
 const index=bookIndex();
 const search=(q,kind='all')=>bookMatches(index,q,kind);
 assert.equal(index.length,Object.keys(products).length+Object.keys(recipes).length+researchIds.length);
 assert.equal(search('','tech').length,209);
 assert.equal(search('steel smelting','tech')[0].key,'tech:ResearchSteelSmelting');
 for(const id of researchIds){
  const n=research[id],page=bookTech(id);
  assert(page.includes(esc(n.name))&&!page.includes('undefined'));
  for(const key of n.buildings||[])assert(page.includes('data-book="building:'+key+'"'));
  for(const key of n.recipes||[])assert(page.includes('data-book="recipe:'+key+':'));
 }
 for(const key of Object.keys(researchBuildings)){
  const page=bookBuilding(key);
  assert(page.includes(esc(researchBuildings[key]))&&!page.includes('undefined'));
 }
 assert(researchUnlocks('ResearchSteelSmelting').includes('recipe:wsteel:1'));
 assert(bookBuilding('CasterCooledT2').includes('recipe:wsteel:2'));
 assert(bookRecipe('wsteel',1).includes('data-book="tech:ResearchSteelSmelting"'));
 assert.equal(search('','item').length,225);
 assert.equal(search('','recipe').length,360);
 assert.equal(search('CP III')[0].key,'item:cp3');
 assert.equal(search('steel casting')[0].key,'recipe:wsteel');
 assert(search('cooled caster','recipe').some(a=>a.id==='wsteel'));
 assert(!search('zzzz-none').length);
 for(const p of Object.keys(products)){
  for(const uses of [true,false]){
   const page=bookItem(p,uses);
   assert(page.includes('per 60 s'));
   assert(!/undefined|NaN/.test(page),p);
   const ids=[...page.matchAll(/data-book="recipe:([^"]+)"/g)].map(m=>m[1]);
   assert.deepEqual(ids,(uses?users:makers)[p]);
  }
 }
 for(const [id,r] of Object.entries(recipes))for(const t of r.tiers){
  const page=bookRecipe(id,t),v=r.variants[t];
  assert(page.includes('Per 60 s')&&page.includes(esc(machineName(r,t))));
  assert(!/undefined|NaN/.test(page),id);
  for(const side of [r.i,outputsFor(r,result.rows)])for(const [p,n] of Object.entries(side)){
   if(!n)continue;
   assert(page.includes('data-book="item:'+p+'"'));
   assert(page.includes(esc(fmt(n*v.scale))+'</b>'));
  }
  for(const key of (v.requires||[]).flat())assert(page.includes(esc(research[key].name)));
 }
 assert(bookRecipe('wsteel',1).includes('<b>12</b>'));
 assert(bookRecipe('wsteel',2).includes('<b>24</b>'));
 assert(bookRecipe('sortrecyclables',1).includes('≈'));
 assert(bookItem('diesel').includes('data-book="recipe:wstage2"'));
 assert(formula('wsteel',3,true).includes('data-book="item:moltenSteel"'));
 assert.equal(bookTarget({closest:()=>({dataset:{material:'water'}})}),'item:water');
 assert.equal(bookTarget({closest:()=>({dataset:{recipe:'wsteel'}})}),'recipe:wsteel');
 assert.equal(bookTarget({closest:()=>({dataset:{book:'recipe:wsteel:1'}})}),'recipe:wsteel:1');
 assert.equal(bookTarget({closest:()=>null}),undefined);
 assert.deepEqual({plan,db,result},saved);
 db.research.all=false;
 const before=clone(db);
 assert(bookRecipe('wsteel',2).includes('Locked'));
 assert(bookItem('steel').includes('data-book="recipe:wsteel"'));
 assert.equal(search('','recipe').length,360);
 assert.deepEqual(db,before);
 assert(bookRecipe('wsteel',2).includes('Unlock recipe'));
 // Every exact variant becomes selectable without changing the saved plan.
 const initial=db.research;
 for(const [id,r] of Object.entries(recipes))for(const t of r.tiers){
  db.research=initial;
  const locked=!availableTiers(id).includes(t);
  assert.equal(bookRecipe(id,t).includes('data-unlock'),locked);
  db.research=researchForRecipe(initial,id,t);
  assert(availableTiers(id).includes(t),id+':'+t);
  assert.equal(db.research.all,false);
  assert.equal(researchForRecipe(db.research,id,t),db.research);
  assert(!bookRecipe(id,t).includes('data-unlock'));
  assert.deepEqual(researchState(db.research),db.research);
  for(const group of r.variants[t].requires||[])if(group.length>1){
   const alternate=toggleResearch(initial,group.at(-1));
   const added=researchForRecipe(alternate,id,t);
   assert(alternate.ids.every(key=>added.ids.includes(key)));
  }
 }
 let writes=0;
 function persist(){writes++}
 const document={getElementById:()=>({classList:{toggle(){}},removeAttribute(){}})};
 db.research=initial;
 saveResearch(researchForRecipe(db.research,'wsteel',1));
 assert.deepEqual(availableTiers('wsteel'),[1]);
 assert(bookRecipe('wsteel',1,true).includes('data-undo-unlock'));
 assert(bookRecipe('wsteel',2).includes('Unlock recipe'));
 const tierOne=db.research;
 saveResearch(researchForRecipe(db.research,'wsteel',2));
 assert.deepEqual(availableTiers('wsteel'),[1,2]);
 assert.deepEqual(loadLibrary(clone(db),false).research,db.research);
 undoResearch();assert.equal(db.research,tierOne);
 undoResearch();assert.deepEqual(db,before);assert.equal(writes,4);
 assert.deepEqual(plan,saved.plan);assert.deepEqual(result,saved.result);
 db.research={...initial,all:true};
 assert(bookRecipe('wsteel',2).includes('Add to research'));
 saveResearch(researchForRecipe(db.research,'wsteel',2));
 assert(db.research.all&&db.research.ids.includes('ResearchAdvancedSmelting'));
 assert(!bookRecipe('wsteel',2).includes('data-unlock'));
`)(assert);
console.log('Recipe book search, item links, machine rates, estimates and variant unlocks, research persistence and undo passed.');
