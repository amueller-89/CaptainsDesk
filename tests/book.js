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
  const box=page.match(/<input type="checkbox" id="bookTechnology"[^>]*>/)[0];
  assert(page.includes('<h2>'+esc(n.name)+'</h2>'+box));
  assert.equal(box.includes(' disabled'),!!n.start);
  assert.equal(box.includes(' checked'),db.research.ids.includes(id));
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
   assert(!page.includes('one machine at full load'));
   if(page.includes('class="bookRow"'))assert(page.includes('class="bookUnit"> per 60 seconds'));
   assert(!/undefined|NaN/.test(page),p);
   const ids=[...page.matchAll(/data-book="recipe:([^"]+)"/g)].map(m=>m[1]);
   assert.deepEqual(ids,(uses?users:makers)[p]);
  }
 }
 for(const [id,r] of Object.entries(recipes))for(const t of r.tiers){
  const page=bookRecipe(id,t),v=r.variants[t];
  const preview=recipePreview('recipe:'+id+':'+t);
  assert(preview.includes(esc(machineName(r,t)))&&preview.includes('Per 60 s'));
  assert(preview.includes('Inputs</b>')&&preview.includes('Outputs</b>'));
  assert(!/undefined|NaN|Not researched/.test(preview),id);
  if(!Object.keys(r.i).length)assert(preview.includes('Extraction'));
  if(!Object.keys(r.o).length)assert(preview.includes('Disposal'));
  assert(page.includes(esc(machineName(r,t))));
  assert(!/One machine at full load|data-unlock|bookUnlock|Add to research/.test(page));
  assert(page.indexOf('class="bookStats"')>page.indexOf('Outputs</h3>'));
  if(v.requires?.length)assert(page.includes('class="bookResearch"')&&page.indexOf('class="bookResearch"')<page.indexOf('Inputs</h3>'));
  assert(!/undefined|NaN/.test(page),id);
  for(const side of [r.i,outputsFor(r,result.rows)])for(const [p,n] of Object.entries(side)){
   if(!n)continue;
   assert(page.includes('data-book="item:'+p+'"'));
   assert(page.includes(esc(fmt(n*v.scale))+'</b>'));
   const mark=side!==r.i&&r.variable?.includes(p)?'≈':'';
   assert(preview.includes(esc(products[p])+'</span><strong>'+mark+esc(fmt(n*v.scale))+'</strong>'),id);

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
 // The enclosing unlock or technology wins over a nested product icon.
 const nested=(selector,dataset)=>({closest:q=>({dataset:q.includes(selector)?dataset:{material:'water'}})});
 assert.equal(bookTarget(nested('.unlocks button',{book:'recipe:wsteel:1'})),'recipe:wsteel:1');
 assert.equal(bookTarget(nested('[data-node]',{node:'ResearchSteelSmelting'})),'tech:ResearchSteelSmelting');
 assert.equal(bookTarget({closest:()=>null}),undefined);
 const countChoice={dataset:{recipe:'wsteel'}};
 const countField={dataset:{countTarget:''},closest:()=>({querySelector:()=>countChoice})};
 assert.equal(bookTarget({closest:()=>countField}),'recipe:wsteel');
 countChoice.dataset.recipe='wstage2';
 assert.equal(bookTarget({closest:()=>countField}),'recipe:wstage2');
 for(const id of result.rows){
  const key=machineId(plan,id),html=processRow(id);
  assert(own(researchBuildings,key));
  assert.equal(html.split('data-book="building:'+key+'"').length,3);
  assert(html.includes('data-recipe="'+id+'"'));
 }
 for(const t of plan.targets){
  const html=targetRow(t);
  assert(html.includes('data-book="item:'+t.p+'"'));
  assert(html.includes('data-count-target'));
 }
 for(const key of Object.keys(machines))assert(own(researchBuildings,key));
 assert.deepEqual({plan,db,result},saved);
 db.research.all=false;
 const before=clone(db);
 assert(bookRecipe('wsteel',2).includes('Not researched</span>'));
 const locked=recipePreview('recipe:wsteel');
 assert(locked.includes('Not researched')&&locked.includes('Molten steel')&&locked.includes('Steel</span>'));
 assert(locked===recipePreview('recipe:wsteel:'+tierFor(plan,'wsteel')));
 assert(recipePreview('recipe:wsteel:1').includes('<strong>12</strong>'));
 assert(recipePreview('recipe:wsteel:2').includes('<strong>24</strong>'));
 assert(recipePreview('recipe:sortrecyclables').includes('≈'));
 assert(bookItem('steel').includes('data-book="recipe:wsteel"'));
 assert.equal(search('','recipe').length,360);
 assert.deepEqual(db,before);
 // Reach every tier via the linked technologies, leaving the plan intact.
 const initial=db.research;
 for(const [id,r] of Object.entries(recipes))for(const t of r.tiers){
  db.research=initial;
  const page=bookRecipe(id,t);
  for(const group of r.variants[t].requires||[]){
   for(const key of group)assert(page.includes('data-book="tech:'+key+'"'));
   if(!group.some(k=>db.research.ids.includes(k)))db.research=toggleResearch(db.research,group[0]);
  }
  assert(availableTiers(id).includes(t),id+':'+t);
  assert(!bookRecipe(id,t).includes('Not researched'));
  assert.deepEqual(researchState(db.research),db.research);
 }
 let writes=0;
 function persist(){writes++}
 const document={getElementById:()=>({classList:{toggle(){}},removeAttribute(){}})};
 const checked=id=>bookTech(id).match(/<input type="checkbox" id="bookTechnology"[^>]*>/)[0].includes(' checked');
 const toggle=id=>saveResearch(toggleResearch(db.research,id));
 db.research=initial;
 const iron='ResearchSteelSmelting',advanced='ResearchAdvancedSmelting';
 toggle(iron);
 assert(checked(iron)&&!checked(advanced));
 assert.deepEqual(availableTiers('wsteel'),[1]);
 const tierOne=db.research;
 toggle(advanced);
 assert(checked(advanced));
 assert.deepEqual(availableTiers('wsteel'),[1,2]);
 assert.deepEqual(loadLibrary(clone(db),false).research,db.research);
 toggle(advanced);assert(!checked(advanced));assert(checked(iron));
 assert.deepEqual(availableTiers('wsteel'),[1]);
 undoResearch();assert(checked(advanced));
 undoResearch();assert.equal(db.research,tierOne);
 undoResearch();assert.deepEqual(db,before);assert.equal(writes,6);
 assert.deepEqual(plan,saved.plan);assert.deepEqual(result,saved.result);
 db.research={...initial,all:true};
 toggle(advanced);
 assert(!db.research.all&&checked(advanced)&&checked(iron));
 toggle(iron);assert(!checked(advanced)&&!checked(iron));
`)(assert);
console.log('Recipe book search, item links, machine rates, estimates, technology checkboxes, tier availability, persistence and undo passed.');
