// Check the standalone page's renderers and highlight logic without a browser.
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../docs/index.html','utf8');
const js=html.split('<script>')[1].split('</script>')[0];
const footer=html.slice(html.indexOf('id="total"'),html.indexOf('id="balance"'));
assert(footer.includes('powerTotal')&&footer.includes('workerTotal'));
assert(!/data-tip=|title=/.test(footer));
assert(!footer.includes("to build"));
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 js.slice(js.indexOf('function tip('),js.indexOf('function calculate('))+
 js.slice(js.indexOf('let traceKey='),js.indexOf("document.addEventListener('pointerover'"));
function node(dataset){
 const classes=new Set();
 return {dataset,closest(){return this},classes,
  classList:{add:k=>classes.add(k),remove:(...keys)=>keys.forEach(k=>classes.delete(k))}};
}
const row=node({recipe:'wstage2'}),nodes=[];
const doc={
 querySelectorAll:s=>s==='[data-material]'?nodes:[...nodes,row],
 querySelector:s=>s==='.gridrow[data-recipe="wstage2"]'?row:null
};
const {traceAt,processRow,content}=new Function('document',code+`
 plan=dieselPlan(); result=solve(plan);
 const content=plan.targets.map(targetRow).join('')+result.rows.map(processRow).join('')+
  group(result.imports,true)+group(result.outputs,false);
 return {traceAt,processRow,content};
`)(doc);
const tower=processRow('wstage2');
assert(tower.includes('2 at 77%') && tower.includes('77% average load'));
assert(tower.includes('>1.543</'));
assert(!/data-tip="[^"]*(average load|Change recipe|Change machine|Choose supply|Choose use)/.test(content));
assert(!/class="balanceRow"[^>]+data-tip="(Choose|Use surplus)/.test(content));
assert(/class="part [^>]*data-tip="[^"]*60 s/.test(tower));
assert(!/\d+\.\d+%/.test(content));
for(const m of content.matchAll(/data-material="([^"]+)"/g))nodes.push(node({material:m[1]}));
traceAt(row);
assert(row.classes.has('trace-row'));
for(const n of nodes){
 const p=n.dataset.material;
 assert.equal(n.classes.has('trace-in'),['medium','steamHigh'].includes(p));
 assert.equal(n.classes.has('trace-out'),['diesel','light'].includes(p));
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
 plan=dieselPlan();setup(plan);db={plans:[plan],index:0};render();
 const before=clone(plan);
 action('disconnect',id);
 const after={plan:validate(plan),result};
 action('undo');
 return {before,after,restored:plan};
`);
for(const id of ['wstage1','wstrip','wstage2']){
 assert(content.includes('data-act="disconnect" data-key="'+id+'"'));
 const {before,after,restored}=run(id,()=>{});
 assert.deepEqual(restored,before);
 assert(!after.result.rows.includes(id));
 if(id==='wstage1')assert(after.result.imports.includes('medium'));
 if(id==='wstrip')assert(after.result.outputs.includes('sour'));
 if(id==='wstage2')assert.equal(after.result.rows.length,0);
}
const shared=run('wstage2',p=>{
 p.targets.push({p:'light',mode:'rate',value:6},{p:'water',mode:'rate',value:24});
 p.sources.water='wground';
});
assert.deepEqual(shared.after.result.rows,['wground']);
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
 plan=wikiStarter(false);db={plans:[plan],index:0};render();
 check('steel','rate',72,3);
 action('tier','wcrushironcrushed:1');check('steel','rate',72,3);
 assert.equal(result.count.wcrushironcrushed,4.5);
 action('tier','wsteel:1');check('steel','rate',36,3);
 action('tier',':1');check('steel','rate',36,3);
 action('tier','wsteel:0');check('steel','rate',36,3);
 action('tier',':2');check('steel','rate',72,3);
 change(q=>setTarget(q,'steel','rate',31));
 action('tier',':1');check('steel','rate',15.5,31/24);
 action('undo');check('steel','rate',31,31/24);
 action('undo');check('steel','rate',72,3);
 action('more','steel:count');check('steel','count',96,4);
 action('undo');check('steel','rate',72,3);
 change(q=>setTarget(q,'steel','count',2.5));
 action('tier','wsteel:1');check('steel','count',30,2.5);
 action('less','steel:rate');check('steel','rate',29,29/12);
 change(q=>setTarget(q,'steel','rate',0));check('steel','rate',0,0);
 action('more','steel:count');action('auto','wsteel');check('steel','rate',12,1);
 plan={...blank(),targets:[{p:'oxygen',mode:'rate',value:32},{p:'hydrogen',mode:'rate',value:16}],
  sources:{oxygen:'wwatercell',hydrogen:'wwatercell'}};render();
 action('more','oxygen:count');action('more','hydrogen:count');
 check('oxygen','rate',64,3);check('hydrogen','count',48,3);
 action('tier','wwatercell:1');check('oxygen','rate',24,3);check('hydrogen','count',12,3);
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

const checkRecovery=Function('assert','plans',code+js.slice(js.indexOf('function formula('),js.indexOf('function routePicker('))+`
 plan=dieselPlan();result=solve(plan);
 assert(!balanceRow('crude',true).includes('data-tip'));
 assert(!formula('wstage2',1,true).includes('title='));
 assert(!formula('wstage2',1).includes('title='));
 plan=plans(blank).steam;result=solve(plan);
 assert(balanceRow('water',true).includes('Made 21 · Used 21'));
 plan=plans(blank).maintenance;result=solve(plan);
 const row=processRow('rmaintenancet1recycling'),balance=balanceRow('ironScrap',false);
 assert(row.includes('≈9')&&row.includes('50% recovery')&&!row.includes('≈480'));
 assert(balance.includes('≈12')&&balance.includes('input materials'));
 assert(formula('sortrecyclables',144,true).includes('≈192'));
 assert(!formula('sortrecyclables',144,true).includes('Gold scrap'));
 assert(processRow('sortrecyclables').includes('≈6'));
`);
checkRecovery(assert,require('./plans'));
console.log('Estimated recycling yields, picker, tooltips and highlights passed.');
