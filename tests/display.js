// Check the standalone page's renderers and highlight logic without a browser.
const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 js.slice(js.indexOf('function tip('),js.indexOf('function calculate('))+
 js.slice(js.indexOf('let traceKey='),js.indexOf("document.addEventListener('pointerover'"));
function node(dataset){
 const classes=new Set();
 return {dataset,closest(){return this},classes,
  classList:{add:k=>classes.add(k),remove:(...keys)=>keys.forEach(k=>classes.delete(k))}};
}
const row=node({recipe:'hydro'}),nodes=[];
const doc={
 querySelectorAll:s=>s==='[data-material]'?nodes:[...nodes,row],
 querySelector:s=>s==='.gridrow[data-recipe="hydro"]'?row:null
};
const {traceAt,processRow,content}=new Function('document',code+`
 plan=example(); result=solve(plan);
 const content=plan.targets.map(targetRow).join('')+result.rows.map(processRow).join('')+
  group(result.imports,true)+group(result.outputs,false);
 return {traceAt,processRow,content};
`)(doc);
const boiler=processRow('boil');
assert(boiler.includes('2 at 63%') && boiler.includes('63% average load'));
assert(boiler.includes('>1.25</'));
assert(!/\d+\.\d+%/.test(content));
for(const m of content.matchAll(/data-material="([^"]+)"/g))nodes.push(node({material:m[1]}));
traceAt(row);
assert(row.classes.has('trace-row'));
for(const n of nodes){
 const p=n.dataset.material;
 assert.equal(n.classes.has('trace-in'),['light','hydrogen'].includes(p));
 assert.equal(n.classes.has('trace-out'),['diesel','sour','gas'].includes(p));
}
assert(nodes.filter(n=>n.dataset.material==='diesel').length>=3);
traceAt(nodes.find(n=>n.dataset.material==='light'));
for(const n of nodes)assert.deepEqual([...n.classes],n.dataset.material==='light'?['traced']:[]);
traceAt(null);
assert([row,...nodes].every(n=>!n.classes.size));
console.log('Whole percentages, recipe and material highlights, and clearing passed.');

// Dispatch the row action with real change, prune, solve and undo logic.
const actions=js.slice(0,js.indexOf('try{\n const saved='))+
 js.slice(js.indexOf('function change('),js.indexOf('function switchPlan('))+
 js.slice(js.indexOf('function action('),js.indexOf("document.addEventListener('click'"));
const run=new Function('id','setup',actions+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 plan=example();setup(plan);db={plans:[plan],index:0};render();
 const before=clone(plan);
 action('disconnect',id);
 const after={plan:validate(plan),result};
 action('undo');
 return {before,after,restored:plan};
`);
for(const id of ['distill','strip','hydro']){
 assert(content.includes('data-act="disconnect" data-key="'+id+'"'));
 const {before,after,restored}=run(id,()=>{});
 assert.deepEqual(restored,before);
 assert(!after.result.rows.includes(id));
 if(id==='distill'){
  assert(after.result.imports.includes('light'));
  // Sour water stripping still needs six units of steam.
  assert(Math.abs(after.result.count.boil-0.25)<1e-8);
 }
 if(id==='strip')assert(after.result.outputs.includes('sour'));
 if(id==='hydro')assert.equal(after.result.rows.length,0);
}
const shared=run('hydro',p=>{
 p.targets.push({p:'gas',mode:'rate',value:6},{p:'steam',mode:'rate',value:24});
 p.sources.gas='hydro';
});
assert.deepEqual(shared.after.result.rows,['boil']);
assert.deepEqual(shared.restored,shared.before);
console.log('Recipe disconnect, shared branches and undo passed.');

// A reordered view must not change solver tie-breaking, machine positions or flows.
const reorder=js.slice(js.indexOf('function reorderRecipe('),js.indexOf("const chain=$('chain')"));
const testOrder=Function('assert',actions+reorder+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 plan=wikiStarter(true);db={plans:[plan],index:0};render();
 plan.layout=positions(layoutFor(plan,result));
 const original=clone(plan),baseline=result,ids=result.rows;
 reorderRecipe(0,0);assert.equal(historyBack.length,0);
 reorderRecipe(0,ids.length-1);
 const reordered=ids.slice(1).concat(ids[0]);
 assert.deepEqual(plan.recipeOrder,reordered);
 assert.deepEqual(result,baseline);
 assert.deepEqual(plan.layout,original.layout);
 assert.deepEqual(validate(clone(plan)),plan);
 assert.throws(()=>validate({...plan,recipeOrder:['unknown']}));
 assert.throws(()=>validate({...plan,recipeOrder:[ids[0],ids[0]]}));
 travel(true);assert.deepEqual(plan,original);
 travel(false);assert.deepEqual(plan.recipeOrder,reordered);
 reorderRecipe(ids.length-1,0);assert.deepEqual(plan.recipeOrder,ids);
 action('disconnect','wcp3');
 assert(!plan.recipeOrder.includes('wcp3'));
 assert.deepEqual(plan.recipeOrder,ids.filter(id=>result.rows.includes(id)));
 change(p=>{p.targets.push({p:'cp3',mode:'rate',value:6});p.sources.cp3='wcp3'});
 assert.equal(plan.recipeOrder.filter(id=>id==='wcp3').length,1);
 assert.deepEqual(new Set(plan.recipeOrder),new Set(result.rows));
`);
testOrder(assert);
console.log('Recipe reorder, undo/redo, persistence, disconnection and stable layout passed.');

// Both fields share a single saved target. Tier changes preserve full-load counts regardless of the last field edited.
assert(content.includes('data-amount="diesel" data-mode="rate"'));
assert(content.includes('data-amount="diesel" data-mode="count"'));
assert(!content.includes('target type'));
const targetCode=js.slice(js.indexOf('function targetValue('),js.indexOf('function targetField('));
Function('assert',actions+targetCode+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 function toast(message){assert(message.includes('share a recipe'))}
 function check(p,mode,rate,count){
  const t=plan.targets.find(t=>t.p===p);
  assert.equal(t.mode,mode);
  assert(Math.abs(targetValue(t,'rate')-rate)<1e-7);
  assert(Math.abs(targetValue(t,'count')-count)<1e-7);
  assert.deepEqual(validate(clone(plan)),plan);
 }
 plan=example();db={plans:[plan],index:0};render();
 check('diesel','rate',72,2);
 action('tier','distill:3');check('diesel','rate',72,2);
 assert.equal(result.count.distill,1);
 action('tier','hydro:3');check('diesel','rate',144,2);
 action('tier',':1');check('diesel','rate',144,2);
 action('tier','hydro:0');check('diesel','rate',36,2);
 action('tier',':2');check('diesel','rate',72,2);
 change(q=>setTarget(q,'diesel','rate',31));
 action('tier',':3');check('diesel','rate',62,31/36);
 action('undo');check('diesel','rate',31,31/36);
 action('undo');check('diesel','rate',72,2);
 action('more','diesel:count');check('diesel','count',108,3);
 action('undo');check('diesel','rate',72,2);
 change(q=>setTarget(q,'diesel','count',2.5));
 action('tier','hydro:3');check('diesel','count',180,2.5);
 action('less','diesel:rate');check('diesel','rate',179,179/72);
 change(q=>setTarget(q,'diesel','rate',0));check('diesel','rate',0,0);
 action('more','diesel:count');action('auto','hydro');check('diesel','rate',72,1);
 change(q=>{q.targets.push({p:'gas',mode:'rate',value:6});q.sources.gas='hydro'});
 action('more','diesel:count');action('more','gas:count');
 check('diesel','rate',144,3);check('gas','count',36,3);
 action('tier','hydro:2');check('diesel','rate',108,3);check('gas','count',18,3);
 plan=wikiStarter(true);render();
 const loads=plan.targets.map(t=>targetValue(t,'count'));
 action('tier',':4');
 plan.targets.forEach((t,i)=>assert(Math.abs(targetValue(t,'count')-loads[i])<1e-7));
 check('lab1','rate',12,.75);check('lab2','rate',24,1);
 action('undo');check('lab1','rate',6,.75);
 action('tier','wlab2:4');
 check('lab1','count',0,.75);check('lab2','rate',24,1);
 action('undo');check('lab1','rate',6,.75);
 change(q=>setTarget(q,'lab1','count',1));
 check('lab1','count',12,1);
 change(q=>setTarget(q,'lab2','rate',18));
 check('lab1','count',6,1);
`)(assert);
console.log('Paired target fields, steppers, tiers, shared recipes, internal use and undo passed.');
