// Exercise the picker, change transaction and saved layouts from the built page.
const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const code=js.slice(0,js.indexOf('try{\n const saved='))+
 section('function change(','function switchPlan(')+section('function tip(','function calculate(')+
 section('const menu=','function formBox(')+section('function formula(','function routePicker(')+
 section('function tierPicker(','function fix(')+section('function action(',"document.addEventListener('click'");
Function('assert',code+`
 function persist(){} function finishEdit(){} function dismiss(){} function render(){result=solve(plan)}
 function toast(message){throw Error(message)}
 let menuHtml;
 function openBox(title,body){menuHtml=body}
 function start(p){plan=p;db={plans:[p],index:0};historyBack=[];historyNext=[];render()}
 function eq(a,b){assert(Math.abs(a-b)<1e-6,a+' != '+b)}
 function swap(id,rid,t){
  const key=id+':'+rid+':'+t;
  assert(processRow(id).includes('data-act="machine"'));
  action('machine',id);assert(menuHtml.includes('data-key="'+key+'"'),key);
  action('replaceMachine',key);
  assert(!result.rows.includes(id));assert(result.rows.includes(rid));
  assert.deepEqual(validate(clone(plan)),plan);
 }
 // A rate pins output. A count pins machines and changes the upstream demand.
 const boostPlan={...blank('Boost',3),sources:{cp3:'wcp3'},targets:[{p:'cp3',mode:'rate',value:15}]};
 start(boostPlan);
 eq(result.count.wcp3,2.5);eq(result.kw,450);
 action('boost','wcp3');
 assert(processRow('wcp3').includes('aria-pressed="true"'));
 eq(result.count.wcp3,1.25);eq(result.installed,2);eq(result.workers,16);
 eq(result.kw,0);eq(result.unity,.5);eq(result.balance.steel.input,15);
 assert.deepEqual(validate(clone(plan)),plan);
 action('undo');assert.deepEqual(plan,boostPlan);eq(result.unity,0);
 action('redo');eq(result.unity,.5);
 action('boost','wcp3');assert.deepEqual(plan,boostPlan);
 start({...boostPlan,targets:[{p:'cp3',mode:'count',value:1}],sources:{...boostPlan.sources,steel:'wsteel'}});
 const steel=result.count.wsteel;
 action('boost','wcp3');
 eq(result.count.wcp3,1);eq(result.count.wsteel,2*steel);eq(result.balance.cp3.made,12);
 action('boost','wsteel');eq(result.count.wsteel,steel);eq(result.unity,.5);
 action('disconnect','wcp3');assert(!plan.boosts);
 start({...blank(),targets:[{p:'water',mode:'rate',value:-48}],sinks:{water:'wsteam'}});
 action('boost','wsteam');eq(result.count.wsteam,.5);eq(result.balance.water.used,48);
 swap('wsteam','wsteame',1);assert(!plan.boosts);
 assert(processRow('wsteame').includes('Boost unavailable'));
 action('boost','wsteame');assert(!plan.boosts);
 assert.throws(()=>validate({...plan,boosts:{wsteame:true}}));
 assert.throws(()=>validate({...boostPlan,boosts:{wcp3:1}}));
 assert.throws(()=>validate({...boostPlan,boosts:{bogus:true}}));
 // Verify every catalog family and tier with a rate target.
 assert.equal(new Set(machineFamilies.flat()).size,machineFamilies.flat().length);
 for(const family of machineFamilies)for(const id of family){
  const p=Object.keys(recipes[id].o)[0];
  const q=blank();q.targets=[{p,mode:'rate',value:15}];q.sources[p]=id;
  for(const other of family)if(other!==id)for(const tier of recipes[other].tiers){
   start(q);const n=result.count[id];
   swap(id,other,tier);
   eq(result.count[other],n);assert.equal(tierFor(plan,other),tier);assert.equal(plan.tier,2);
   assert.deepEqual(result.issues,[]);
  }
 }
 start(wikiStarter(false));
 const crusher=plan.sources.ironCrushed;
 action('tier',crusher+':2');
 assert(processRow(crusher).includes('<span>Large crusher</span>'));
 assert(!processRow(crusher).includes('machine override'));
 action('machine',crusher);
 assert(menuHtml.includes('Large crusher')&&!menuHtml.includes('Crusher Large'));
 assert.equal(machineName(recipes.wsalt,2),'Heated evaporation pond');
 assert.equal(machineName(recipes.wcool2,2),'Large cooling tower');
 assert.equal(machineName(recipes.wcrushgravel,2),'Large crusher');
 action('undo');
 const before=clone(plan);swap('woxygen2','woxygen',1);
 eq(result.count.woxygen,6);eq(result.count.wsteel,3);
 eq(result.balance.steel.made,72);eq(result.balance.oxygen.used,108);
 assert.equal(plan.sources.moltenIron,'wironbf2');
 action('undo');assert.deepEqual(plan,before);
 action('tier','wsteel:1');eq(result.count.wsteel,3);eq(result.balance.steel.made,36);
 assert.equal(plan.tier,2);action('tier','wsteel:0');assert.deepEqual(plan,before);
 start({...blank('Steam loop',1),targets:[{p:'sour',mode:'rate',value:-36}],
  sources:{steamHigh:'wsteame'},sinks:{sour:'wstrip',water:'wwatercell'}});
 plan.layout=positions(layoutFor(plan,result));
 plan.layout['wsteame:0']=[-20,-20,1];
 plan.recipeOrder=['wwatercell','wsteame','wstrip'];
 const original=clone(plan);
 swap('wsteame','wsteam',1);
 assert.deepEqual(plan.layout['wsteam:0'],[-20,-20,1]);
 assert.deepEqual(plan.recipeOrder,['wwatercell','wsteam','wstrip']);
 eq(result.balance.coal.input,30/16);eq(result.count.wwatercell,9);
 assert(!processRow('wstrip').includes('data-act="machine"'));
 action('undo');assert.deepEqual(plan,original);
 action('redo');eq(result.count.wsteam,3/48);
 change(q=>q.fixed.wsteam=0.25);
 swap('wsteam','wsteame',1);eq(plan.fixed.wsteame,0.25);assert(!own(plan.fixed,'wsteam'));
 // A replacement must still handle every connection of a shared row.
 start({...blank(),targets:[{p:'steamHigh',mode:'count',value:2},{p:'coal',mode:'rate',value:-60}],
  sources:{steamHigh:'wsteam'},sinks:{coal:'wsteam'}});
 assert(!machineAlternatives('wsteam',result).includes('wsteame'));
 action('replaceMachine','wsteam:wsteame:1');eq(result.count.wsteam,2);
 start({...blank(),targets:[{p:'steamHigh',mode:'count',value:2}],sources:{steamHigh:'wsteam'}});
 swap('wsteam','wsteame',1);eq(result.count.wsteame,2);eq(result.balance.steamHigh.made,48);
 start({...blank(),targets:[{p:'water',mode:'rate',value:-24}],sinks:{water:'wsteame'}});
 swap('wsteame','wsteam',1);eq(plan.targets[0].value,-48);eq(result.count.wsteam,1);
 const layout={'wironbf:0':[0,0,0],'wsteel:0':[10,0,0]};
 replacePositions(layout,'wironbf','wironarc');
 assert.deepEqual(layout,{'wironarc:0':[0,0,0],'wsteel:0':[10,0,0]});
 start({...blank('Crusher clearance',1),targets:[{p:'gravel',mode:'rate',value:24},{p:'water',mode:'rate',value:48}],
  sources:{gravel:'wcrushgravel',water:'wground'},layout:{'wcrushgravel:0':[0,0,0],'wground:0':[7,0,0]}});
 const compact=clone(plan);
 action('tier','wcrushgravel:2');
 assert.deepEqual(plan.layout['wground:0'],[7,0,0]);
 assert.notDeepEqual(plan.layout['wcrushgravel:0'],[0,0,0]);
 assert.deepEqual(validate(plan),plan);
 action('undo');assert.deepEqual(plan,compact);
 assert.equal(palette.oxygen,'#db4141');
`)(assert);
console.log('Machine choices, target loads, tier resets, links, positions, undo and red oxygen passed.');
