// Test the same embedded model, editor, actions and exports that ship on Pages.
const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 section('function change(','function switchPlan(')+section('function tip(','function calculate(')+
 section('function targetOptions(','function formula(')+section('function route(key)','function tierPicker(')+
 section('function download(csv)',"$('upload').onchange=")+section('function action(',"document.addEventListener('click'");
const file=[];
const document={getElementById(){return {focus(){},select(){}}},createElement(){return {click(){}}}};
const run=new Function('assert','document','URL','setTimeout',code+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 function toast(message){throw Error(message)}
 function start(p){plan=p;db={plans:[p],index:0};render()}
 function eq(a,b){assert(Math.abs(a-b)<1e-6,a+' != '+b)}
 function check(p,rate){
  const b=result.balance[p];
  eq(b.made-b.used,rate);
  eq(b.input,-rate);
  assert(result.imports.includes(p));
  assert(!result.outputs.includes(p));
  assert(!result.issues.includes(p));
  assert.deepEqual(validate(clone(plan)),plan);
 }
 for(const [p,ids] of Object.entries(users))for(const id of ids){
  const q=blank();
  q.sinks[p]=id;q.targets.push({p,mode:'rate',value:-17});
  start(q);check(p,-17);
 }
 start(blank());addTarget('-gas');check('gas',-48);
 eq(result.count.rflarefuelgas,1);
 assert(targetRow(plan.targets[0]).includes('data-act="sink"'));
 assert(balanceRow('gas',true).includes('>Target<'));
 action('less','gas:rate');check('gas',-49);
 action('more','gas:rate');check('gas',-48);
 action('more','gas:count');check('gas',-96);
 eq(result.count.rflarefuelgas,2);
 action('auto','rflarefuelgas');check('gas',-96);
 change(q=>setTarget(q,'gas','rate',0));check('gas',0);
 action('more','gas:rate');eq(result.balance.gas.made,1);
 assert(!plan.sinks.gas);
 change(q=>setTarget(q,'gas','rate',-12));check('gas',-12);
 assert(!plan.sources.gas);
 assert.throws(()=>validate({...plan,sinks:{}}));
 assert.throws(()=>validate({...plan,targets:[{p:'gas',mode:'count',value:-1,consume:true}]}));
 assert.throws(()=>validate({...plan,targets:[{p:'gas',mode:'rate',value:-1e10}]}));
 start(blank());addTarget('naphtha:wstage3');addTarget('-gas');
 change(q=>setTarget(q,'gas','rate',-12));check('gas',-12);
 eq(result.balance.gas.made,12);eq(result.balance.gas.used,24);
 eq(result.count.rflarefuelgas,.5);
 const graph=materialFlows(plan,result,layoutFor(plan,result));
 eq(graph.edges.filter(e=>e.p==='gas'&&!graph.rates.get(e.from).a.kind).reduce((s,e)=>s+e.rate,0),12);
 download(true);
 change(q=>setTarget(q,'gas','count',0.125));
 eq(result.balance.gas.excess,6);assert(!result.issues.includes('gas'));
 action('auto','rflarefuelgas');check('gas',0);eq(result.count.rflarefuelgas,.25);
 action('undo');action('undo');check('gas',-12);
 route('sources:steamHigh:wsteamgas');check('gas',-12);
 eq(result.count.rflarefuelgas,19.5/48);
 change(q=>{q.fixed.wstage3=1;q.fixed.wsteamgas=3/48;q.fixed.rflarefuelgas=.25});
 eq(result.balance.gas.left,7.5);eq(result.balance.gas.input,4.5);
 assert(result.issues.includes('gas'));
 change(q=>q.fixed.rflarefuelgas=.5);
 eq(result.balance.gas.over,4.5);eq(result.balance.gas.input,16.5);
 assert(result.issues.includes('gas'));
 action('disconnect','rflarefuelgas');assert(!plan.targets.some(t=>t.p==='gas'));
 action('undo');eq(result.balance.gas.over,4.5);
 action('remove','gas');assert(!result.rows.includes('rflarefuelgas'));
 start(blank());addTarget('-gas:wsteamgas');check('gas',-72);
 route('sinks:gas:rflarefuelgas');check('gas',-72);eq(result.count.rflarefuelgas,1.5);
 // A supplier must not turn surplus water into unwanted steam just because
 // the boiler uses fewer machines than the chosen water handler.
 start(blank('Water loop',1));addTarget('-sour:wstrip');
 route('sources:steamHigh:wsteame');check('sour',-36);
 eq(result.balance.water.excess,18);eq(result.count.wsteame,3/24);
 route('sinks:water:wwatercell');check('sour',-36);
 eq(result.balance.steamHigh.made,3);eq(result.balance.steamHigh.excess,0);
 eq(result.balance.water.used,21);eq(result.balance.water.input,0);
 eq(result.count.wwatercell,9);eq(result.balance.oxygen.excess,72);
 eq(result.balance.hydrogen.excess,36);assert.deepEqual(result.issues,[]);
 const loop=materialFlows(plan,result,layoutFor(plan,result));
 const waterTo=id=>loop.edges.filter(e=>e.p==='water'&&loop.rates.get(e.to).a.id===id).reduce((s,e)=>s+e.rate,0);
 eq(waterTo('wsteame'),3);eq(waterTo('wwatercell'),18);
 action('tier','wwatercell:2');eq(result.count.wwatercell,2.25);
 eq(result.count.wsteame,3/24);
 change(q=>q.targets.push({p:'steamHigh',mode:'rate',value:6}));
 eq(result.balance.steamHigh.made,9);eq(result.count.wwatercell,1.5);
 change(q=>q.fixed.wsteame=0.5);
 eq(result.balance.steamHigh.made,12);eq(result.count.wwatercell,9/8);
 action('undo');action('undo');action('undo');action('undo');
 eq(result.balance.water.excess,18);assert(!result.rows.includes('wwatercell'));
 start(blank());addTarget('virtualPollutedAir:rsmokestackexhaust');
 assert.throws(()=>setTarget(plan,'virtualPollutedAir','rate',-12),/No recipe/);
 assert.deepEqual(validate(clone(plan)),plan);
`);
run(assert,document,{createObjectURL(blob){file.push(blob)}},()=>{});
file[0].text().then(csv=>{
 assert(csv.includes('Fuel gas,12,24,-12,12,0,0,0,0'));
 console.log('Consumption targets, shared usage, fixed limits, flows, editing and exports passed.');
});
