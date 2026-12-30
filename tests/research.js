// Exercise the shipped library, research gates and picker actions together.
const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 section('function change(','function switchPlan(')+section('function tip(','function calculate(')+
 section('function reorderRecipe(',"const chain=$('chain')")+
 section('const menu=','function formBox(')+section('function targetOptions(','function fix(')+
 section('function action(',"document.addEventListener('click'");
Function('assert','document',code+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 function toast(message){throw Error(message)}
 let menuHtml;
 function openBox(title,body){menuHtml=body}
 function start(p){plan=p;db=loadLibrary({plans:[p]},false);historyBack=[];historyNext=[];render()}
 const select=id=>{db.research=toggleResearch(db.research,id)};
 const reload=()=>{db=loadLibrary(clone(db),false);plan=db.plans[db.index];render()};
 start(blank());
 assert.equal(researchIds.length,209);
 // The fresh-library default must not change existing selections or old plans.
 const fresh=loadLibrary(null,true);
 assert.deepEqual(fresh.research,labCheckpoint(0));
 assert.deepEqual(loadLibrary(null,false).research,fresh.research);
 assert.deepEqual(fresh.plans,defaultPlans());
 const totals=[40,86,141,176,209];
 assert.equal(labLabels.length,totals.length);
 for(const [level,count] of totals.entries()){
  const checkpoint=labCheckpoint(level);
  assert.equal(checkpoint.ids.length,count);
  assert(!checkpoint.all);
  assert.equal(selectedLab(checkpoint),level);
  assert.deepEqual(researchState(checkpoint),checkpoint);
  assert.deepEqual(loadLibrary({...db,research:checkpoint},false).research,checkpoint);
  for(const id of researchIds)assert.equal(checkpoint.ids.includes(id),research[id].lab<=level);
  if(level<4)assert(checkpoint.ids.includes('ResearchResearchLab'+(level+2)));
  assert.equal(selectedLab({...checkpoint,all:true}),-1);
 }
 // Exercise the shipped handlers separately from checkbox toggles.
 {
  const list={querySelector:()=>null},map={},id='ResearchSteelSmelting';
  let active,highlight,centered;
  const center=(...args)=>centered=args,paint=()=>{},toggle=select;
  const click=(view,checkbox=false)=>view.onclick({target:{
   closest:()=>({dataset:{node:id}}),matches:q=>q==='input'&&checkbox
  }});
  ${section(' list.onclick=e=>{', ' box.locateTechnology=id=>')}
  const before=db.research;
  click(list);
  assert.deepEqual(centered,[id,true]);
  assert.equal(highlight,id);
  assert.equal(db.research,before);
  click(map);
  const unlocked=db.research;
  assert(unlocked.ids.includes(id));
  click(map);
  assert.equal(db.research,unlocked);
  click(map,true);
  assert(!db.research.ids.includes(id));
  click(list,true);
  assert.deepEqual(db.research,unlocked);
  db.research=before;
 }
 const custom=toggleResearch(labCheckpoint(0),'ResearchSteelSmelting');
 assert.equal(selectedLab(custom),-1);
 assert.deepEqual(loadLibrary({...db,research:custom},false).research,custom);
 assert.equal(selectedLab(researchState({all:false})),-1);
 assert.equal(db.research.all,true);
 assert.equal(db.research.ids.length,5);
 assert.equal(researchMatches('steel smelting')[0].id,'ResearchSteelSmelting');
 assert.equal(researchMatches('steel casting')[0].id,'ResearchSteelSmelting');
 assert.equal(researchMatches('LARGE crusher')[0].id,'ResearchAdvancedSmelting');
 assert.equal(researchMatches('cooled caster')[0].id,'ResearchSteelSmelting');
 assert.equal(researchMatches('zzzunknown').length,0);
 assert(recipeTerms('wsteel').includes('Advanced smelting'));
 // Only directly unlocked buildings and recipes belong in a hover list.
 const names=id=>researchUnlocks(id).split('</li>').filter(Boolean).map(s=>s.replace(/<[^>]+>/g,''));
 assert.deepEqual(names('ResearchSteelSmelting'),['Oxygen furnace','Air separator','Cooled caster',
  'Steelmaking I','Air separation','Steel casting','Vent nitrogen','Vent oxygen']);
 assert.deepEqual(names('ResearchElectricity'),['Diesel generator']);
 assert.deepEqual(names('ResearchIndustrialMixerT2'),['Mixer II']);
 assert.deepEqual(names('ResearchTools'),[]);
 assert.deepEqual(names('ResearchPipeTransports'),['Pipe connector']);
 assert.equal(names('ResearchAdvancedSmelting').length,14);
 for(const id of Object.keys(researchBuildings)){
  assert(artwork[(machines[id]?'plant-':'building-')+id]);
 }
 for(const key of researchIds){
  const node=research[key],progress=toggleResearch(researchState(),key);
  assert(progress.ids.includes(key));
  assert(parentsMet(node,new Set(progress.ids)));
  assert(researchMatches(node.name).some(match=>match.id===key));
  if(node.icon)assert(artwork[node.icon]);
  const unlocks=names(key);
  assert.equal(unlocks.length,new Set(unlocks).size);
  assert(!unlocks.some(name=>!name||name.includes('undefined')));
 }
 // The search stays open while a technology and its prerequisites unlock.
 const element=dataset=>{
  const classes=new Set(),input={};
  return {dataset,classes,querySelector:()=>input,classList:{toggle:(key,on)=>on?classes.add(key):classes.delete(key)},
   setAttribute(key,value){this[key]=value}};
 };
 const cards=researchIds.map(node=>element({node}));
 const treeEdges=researchIds.flatMap(to=>research[to].parents.map(from=>element({from,to})));
 const active='ResearchAdvancedSmelting',found=new Set(researchMatches('advanced smelting').map(m=>m.id));
 const branch=new Set(toggleResearch(db.research,active).ids);
 paintResearchTree(cards,treeEdges,branch,found,active);
 assert(branch.has('ResearchResearchLab3')&&!found.has('ResearchResearchLab3'));
 for(const card of cards){
  const id=card.dataset.node;
  assert.equal(card.querySelector('input').checked,branch.has(id));
  assert.equal(card.classes.has('unlocked'),branch.has(id));
  if(branch.has(id))assert(!card.classes.has('dim'));
 }
 assert(cards.some(card=>card.classes.has('dim')));
 for(const path of treeEdges){
  const {from,to}=path.dataset;
  if(branch.has(from)&&branch.has(to))assert(path.classes.has('done')&&!path.classes.has('near'));
 }
 paintResearchTree(cards,treeEdges,new Set(db.research.ids),new Set(researchIds),active);
 assert(cards.every(card=>!card.classes.has('dim')));
 assert(treeEdges.every(path=>!path.classes.has('done')));
 db.research.all=false;
 assert.equal(targetOptions('steel',false).length,0);
 assert.deepEqual(targetOptions('moltenIron',false),['wironscrap']);
 paintResearchTree(cards,treeEdges,branch,new Set(researchIds),null);
 assert(!cards.some(card=>card.classes.has('active')));
 assert(!treeEdges.some(path=>path.classes.has('near')));
 assert(cards.filter(card=>card.classes.has('unlocked')).length===branch.size);
 // Both supply and use pickers show locked recipes last, as plain book links.
 const savedPlan=clone(plan);
 const row=(id,t)=>'<button data-choice="'+id+'">'+t+'</button>';
 for(const p of Object.keys(products))for(const consume of [true,false]){
  const choices=targetOptions(p,consume,true),allowed=targetOptions(p,consume);
  const links=choices.filter(id=>!allowed.includes(id));
  const html=recipeChoices(choices,row);
  const selectable=allowed.map(id=>row(id,choiceTier(id))).join('');
  assert(html.startsWith(selectable));
  const tail=html.slice(selectable.length);
  assert(!tail.includes('data-act')&&!tail.includes('data-choice'));
  assert.equal(!!tail,links.length>0);
  assert.equal(tail.includes('aria-description="Not researched · Open in recipe book"'),links.length>0);
  assert.deepEqual([...tail.matchAll(/data-book="recipe:([^"]+)">([^<]+)<\\/button>/g)].map(m=>[m[1],m[2]]),
   links.map(id=>[id,esc(recipes[id].name)]));
 }
 const iron=targetOptions('moltenIron',false,true);
 assert(recipeChoices(iron,row,'IRON SCRAP').startsWith(row('wironscrap',1)));
 assert(!recipeChoices(iron,row,'iron scrap').includes('recipe:wironbf"'));
 assert.equal(recipeChoices(iron,row,'unknownrecipe'),'');
 const steel=targetOptions('steel',false,true);
 assert(recipeChoices(steel,row,'cooled caster').includes('data-book="recipe:wsteel"'));
 assert(recipeChoices(steel,row,'molten steel').includes('data-book="recipe:wsteel"'));
 assert(recipeChoices(steel,row,'steel smelting').includes('data-book="recipe:wsteel"'));
 assert.deepEqual(plan,savedPlan);
 assert.equal(preferred('moltenIron'),'wironscrap');
 assert.equal(preferred('sour',true),undefined);
 assert.deepEqual(availableTiers('sortrecyclables'),[]);
 select('ResearchSteelSmelting');
 assert.deepEqual(availableTiers('wsteel'),[1]);
 assert.deepEqual(availableTiers('wair'),[1]);
 assert(!recipeTerms('wsteel').includes('Advanced smelting'));
 assert.equal(choiceTier('wsteel'),1);
 assert(recipeChoices(steel,row,'cooled caster').includes(row('wsteel',1)));
 assert(!recipeChoices(steel,row).includes('data-book="recipe:wsteel"'));
 assert.deepEqual(plan,savedPlan);
 assert.equal(preferred('moltenSteel'),'woxygen');
 addTarget('steel');
 assert.equal(tierFor(plan,'wsteel'),1);
 assert.equal(plan.targets[0].value,12);
 route('sources:moltenSteel:woxygen');
 tierPicker('wsteel');
 assert(!menuHtml.includes('Cooled caster II'));
 tierPicker('woxygen');
 assert(!menuHtml.includes('Oxygen furnace II'));
 const baseline=clone(plan),saved=db.research.ids;
 db.research.all=true;reload();
 assert.deepEqual(plan,baseline);
 assert.deepEqual(db.research.ids,saved);
 assert.deepEqual(availableTiers('wsteel'),[1,2]);
 db.research.all=false;reload();
 assert.deepEqual(availableTiers('wsteel'),[1]);
 select('ResearchAdvancedSmelting');
 assert.deepEqual(availableTiers('wsteel'),[1,2]);
 tierPicker('wsteel');assert(menuHtml.includes('Cooled caster II'));
 action('tier','wsteel:0');
 assert.equal(tierFor(plan,'wsteel'),2);
 assert.equal(result.count.wsteel,1);
 const current=clone(plan),before=structuredClone(result);
 select('ResearchResearchLab2');
 assert(!db.research.ids.includes('ResearchAdvancedSmelting'));
 assert.deepEqual(availableTiers('wsteel'),[]);
 reload();assert.deepEqual(plan,current);assert.deepEqual(result,before);
 // Alternative parents survive losing one route. Other recipes need two groups.
 db.research=researchState({all:false});
 select('ResearchResearchLab3');select('ResearchFermentation');
 assert(!db.research.ids.includes('ResearchCornCrop'));
 select('ResearchCornCrop');select('ResearchResearchLab3');
 assert(db.research.ids.includes('ResearchFermentation'));
 select('ResearchCornCrop');assert(!db.research.ids.includes('ResearchFermentation'));
 db.research={all:false,ids:['ResearchSaltProduction']};
 assert.deepEqual(availableTiers('wbrinemix'),[]);
 db.research.ids.push('ResearchGlassSmelting');
 assert.deepEqual(availableTiers('wbrinemix'),[1]);
 db.research=researchState({all:false,ids:researchIds});
 for(const r of Object.values(recipes))assert.deepEqual(availableTiers(r.id),r.tiers);
 start(wikiStarter(true));
 plan.layout=positions(layoutFor(plan,result));
 const original=clone(plan),balance=structuredClone(result);
 assert(planIcon(plan,26).includes('#mat-cp3'));
 reorderTarget(1,0);
 assert(planIcon(plan,26).includes('#mat-vp2'));
 assert.deepEqual(result,balance);
 assert.deepEqual(plan.layout,original.layout);
 assert.deepEqual(validate(clone(plan)),plan);
 assert.throws(()=>validate({...plan,targetOrder:['unknown']}));
 assert.throws(()=>validate({...plan,targetOrder:['cp3','cp3']}));
 travel(true);assert.deepEqual(plan,original);
 travel(false);reload();assert.equal(targetRows(plan)[0].p,'vp2');
 action('remove','vp2');assert.equal(targetRows(plan)[0].p,'cp3');
 assert(!plan.targetOrder.includes('vp2'));
`)(assert,{getElementById(){return {focus(){},select(){}}}});
console.log('Research graph, unlock tooltips, search, picker filters, locked recipe links, tier filtering, unlock persistence and target icons passed.');
