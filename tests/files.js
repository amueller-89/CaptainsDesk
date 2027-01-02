// Exercise the actual embedded data model, import validation and file serializers.
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../docs/index.html','utf8');
const favicon=html.match(/<link rel="icon" [^>]*href="data:image\/svg\+xml;base64,([^"]+)"/);
assert(favicon,'Missing embedded SVG favicon');
const icon=Buffer.from(favicon[1],'base64').toString();
const header=html.match(/<div class="brand"><svg [^>]+>([\s\S]*?)<\/svg>/);
assert.equal(header[1],icon.match(/^<svg [^>]+>([\s\S]*?)<\/svg>$/)[1],'Favicon and header artwork differ');
assert(!/<(?:script|link|img)[^>]+(?:src|href)="(?:https?:|\/|\.\/)/.test(html));
const js=html.split('<script>')[1].split('</script>')[0];
new Function(js);
const checks=js.slice(0,js.indexOf('try{\n const saved='))+js.slice(js.indexOf('function download(csv)'),js.indexOf("$('upload').onchange="));
const run=new Function('document','URL','setTimeout',checks+`
plan=dieselPlan();plan.boosts={wstage2:true};plan.tiers.wacid=1;plan.name='Diesel & water';
result=solve(plan);download(false);download(true);
return {plan,validate,solve,result};
`);
let files=[],links=[];
const link={click(){links.push(this.download)}};
const {plan,validate,solve,result}=run({createElement(){return link}},{createObjectURL(blob){files.push(blob);return 'blob:example'}},()=>{});
(async()=>{
 const obj=JSON.parse(await files[0].text());
 assert.deepEqual(obj.plan,plan);assert.deepEqual(validate(obj.plan),plan);
 assert.deepEqual(solve(validate(obj.plan)),result);
 assert.throws(()=>validate({...plan,tiers:{wstage2:19}}));
 assert.throws(()=>validate({...plan,targets:[{p:'xyz',mode:'rate',value:1}]}));
 const csv=await files[1].text();
 assert(csv.includes('Diesel,72,0,72,0,72,0,0'));
 assert(csv.includes('Heavy oil to diesel,Cracking unit,'));
 assert(csv.includes(',Yes,0.25'));
 assert.equal(links.length,2);
 console.log('Standalone parse, JSON round-trip, bad input rejection and CSV contents passed.');
})()

// Exercise the menu against the same saved library and dispatch as the page.
const section=(start,end)=>js.slice(js.indexOf(start),js.indexOf(end));
const library=js.slice(0,js.indexOf('try{\n const saved='))+
 section('function change(','function chooseButton(')+section('function planIcon(','function targetRow(')+
 section('const menu=','function formBox(')+section('function plans(button)','function files(button)')+
 section('function action(',"document.addEventListener('click'");
Function('assert',library+`
 let saved,body,header,submit;
 function openBox(title,html,button,slim,extra){body=html;header=extra}
 function naming(title,name,done){submit=done}
 function formBox(title,html,label,done){body=html;submit=done}
 function persist(){saved=clone(db)}
 function render(){result=solve(plan)}
 function finishEdit(){} function dismiss(){} function toast(message){throw Error(message)}
 function load(data){db=loadLibrary(data,false);plan=db.plans[db.index];render()}
 function order(expected){
  plans();
  assert.deepEqual(db.recent,expected);
  assert.equal(db.index,expected[0]);
  assert.equal(plan,db.plans[db.index]);
  assert(header.includes('data-act="new"')&&!body.includes('data-act="new"'));
  for(const a of ['switch','rename','duplicate','delete']){
   const keys=[...body.matchAll(/data-act="([^"]+)" data-key="([0-9]+)"/g)].filter(m=>m[1]===a).map(m=>Number(m[2]));
   assert.deepEqual(keys,expected);
  }
  assert.equal(body.split('aria-current="true"').length,2);
  assert(!body.includes(ico('check',16)));
 }
 load({plans:defaultPlans(),index:1});order([1,0,2]);
 action('switch','2');order([2,1,0]);
 action('switch','0');load(saved);order([0,2,1]);
 action('rename','0');submit('Custom diesel');assert.equal(plan.name,'Custom diesel');
 action('rename','2');submit('Waste <&>');order([0,2,1]);
 assert(body.includes('Waste &lt;&amp;&gt;'));assert.equal(plan.name,'Custom diesel');
 action('undo');assert.equal(plan.name,'Advanced diesel');assert.equal(db.plans[2].name,'Waste <&>');
 action('duplicate','2');submit('Other waste');order([3,0,2,1]);
 assert.deepEqual(plan.targets,db.plans[2].targets);assert.notEqual(plan.targets,db.plans[2].targets);
 action('rename','3');submit('Copy');
 action('delete','0');assert(body.includes('Advanced diesel'));order([3,0,2,1]);
 submit();order([2,1,0]);assert.equal(plan.name,'Copy');
 action('undo');assert.equal(plan.name,'Other waste');load(saved);order([2,1,0]);
 action('delete','2');submit();order([1,0]);assert.equal(plan.name,'Waste <&>');
 action('delete','0');submit();order([0]);
 action('delete','0');submit();order([0]);assert.deepEqual(plan,blank());
 load({plans:[defaultPlans()[0],{},defaultPlans()[2]],index:2,recent:[2,1,1,0,8,'oops']});
 order([1,0]);assert.equal(db.unread.length,1);
`)(assert);
console.log('Plan row actions, history, recent order, reload and library recovery passed.');
