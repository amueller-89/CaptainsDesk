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
