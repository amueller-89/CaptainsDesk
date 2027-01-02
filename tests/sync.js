// Two independent browser libraries share only the file. Exercise the built
// app, using a staged write and separate per-browser permissions and handles.
const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const code=js.slice(0,js.indexOf('function toast('))+
 section('function change(','function tip(')+section('function managePlan(','function files(')+
 `
 let dragRow,submit,dialogText;
 const layer={hidden:true},boardUI={busy:()=>false};
 function render(){result=solve(plan)}
 function toast(){} function finishEdit(){}
 function openBox(title,body){dialogText=body;layer.hidden=false}
 function dismiss(){layer.hidden=true}
 function formBox(title,html,label,fn){submit=fn}
 function option(a,k,i,t,d){return t+d}
 const menu=h=>h,explain=h=>h;
 render();
 `+js.slice(js.indexOf('const syncTypes='))+`
 return {get db(){return db},state:()=>workspaceData(),checkpoint:n=>saveResearch(labCheckpoint(n)),
  unlock:all=>saveResearch({...db.research,all}),
  view(layoutView,flowlines){Object.assign(db,{layoutView,flowlines});persist()},
  add:name=>create(blank(name,1)),legacy:()=>JSON.stringify({format:fileFormat,version:game.version,syncId:'old',plan:validate(plan),revision:1}),
  action:planSync.action,switchPlan,change,plan:()=>plan,dialog:()=>dialogText,
  modal:v=>layer.hidden=!v,remove(i){submit=null;managePlan('delete',i);submit?.()},
  marker(){change(p=>{const items=layoutFor(p,solve(p));const extra=copyEndpoint(items,items.find(a=>a.kind==='sink'));
   p.layout=positions([...items,extra])})}
 };
 `;
const load=Function('document','window','localStorage','syncHandle','setInterval','setTimeout','clearTimeout',code);
let content='',writes=0,intervene;
function device(){
 const handles=new Map(),storage={getItem(){return this.value??null},setItem(k,data){this.value=data}};
 const handle={name:'Test.json',permission:'granted',queryPermission(){return this.permission},
  requestPermission(){return this.permission='granted'},getFile(){return new Blob([content])},
  createWritable(){
   let staged;
   return {write(text){staged=text;intervene?.()},close(){writes++;content=staged},abort(){}};
  }};
 const events={},status={classList:{toggle(){}},querySelector(){return this},setAttribute(){},removeAttribute(){}};
 const doc={getElementById:()=>status,addEventListener(){}};
 const win={showSaveFilePicker:()=>handle,showOpenFilePicker:()=>[handle],addEventListener(k,f){events[k]=f}};
 async function cache(k,v){if(v===undefined)return handles.get(k);if(v===null)handles.delete(k);else handles.set(k,v)}
 const start=()=>load(doc,win,storage,cache,()=>{},()=>{},()=>{});
 return {handle,status,storage,start,handles,events,tick:()=>events.focus()};
}
const wait=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const mac=device(),pc=device();
 let a=mac.start(),b=pc.start();
 a.switchPlan(1);a.change(p=>{p.name='My steel';p.boosts={wsteel:true}});a.marker();
 a.checkpoint(2);a.view(true,false);
 await a.action('create');
 assert.equal(mac.status.textContent,'Saved to file');
 assert.equal(writes,1);
 const first=JSON.parse(content);
 assert.deepEqual(Object.keys(first).sort(),['format','revision','syncId','version','workspace']);
 assert.deepEqual(Object.keys(first.workspace).sort(),['flowlines','index','layoutView','plans','recent','research']);
 assert.deepEqual(first.workspace,a.state());
 b.change(p=>p.name='PC only');b.checkpoint(1);
 const original=structuredClone(b.state());
 await b.action('open');
 assert.deepEqual(a.state(),b.state());assert.equal(b.db.backups.length,1);
 assert.equal(b.plan().name,'My steel');assert.deepEqual(b.plan().boosts,{wsteel:true});
 assert.equal(b.db.layoutView,true);assert.equal(b.db.flowlines,false);
 a.add('Couch');a.checkpoint(3);a.view(false,true);await mac.tick();
 assert.equal(writes,2);
 b=pc.start();await wait();
 assert.equal(b.plan().name,'Couch');assert.deepEqual(a.state(),b.state());
 b.remove(0);b.switchPlan(1);b.remove(1);await pc.tick();
 assert.equal(writes,3);assert.equal(b.db.plans.length,2);
 a.modal(true);await mac.tick();assert.equal(a.db.plans.length,4);
 a.modal(false);await mac.tick();assert.deepEqual(a.state(),b.state());
 assert.equal(a.db.backups.length,0);
 a.modal(true);a.checkpoint(3);a.unlock(true);await mac.tick();a.modal(false);
 await pc.tick();assert.deepEqual(a.state(),b.state());assert.equal(writes,4);
 b.change(p=>p.name='Unsynced');b.checkpoint(0);
 const offline=structuredClone(b.state());
 a.switchPlan(0);a.unlock(false);a.change(p=>p.name='From Drive');await mac.tick();
 pc.handle.permission='prompt';b=pc.start();await wait();
 assert.equal(pc.status.textContent,'Reconnect');await b.action('resume');
 assert.equal(pc.status.textContent,'Review changes');
 assert.deepEqual(b.state(),offline);assert.equal(writes,5);
 await b.action('both');assert.deepEqual(a.state(),b.state());assert.equal(b.db.backups.length,2);
 assert.equal(JSON.parse(content).workspace.backups,undefined);
 const valid=content;
 for(const mutate of [f=>f.workspace.plans.push({}),f=>f.workspace.plans[1]={},f=>f.workspace.index=12,
   f=>f.workspace.recent=[0,0],f=>f.workspace.research.ids.push('invalid'),f=>delete f.workspace.flowlines,
   f=>f.version='0.0',f=>f.syncId='other',f=>f.format='captains-desk-2']){
  const file=JSON.parse(valid);mutate(file);content=JSON.stringify(file);
  await b.action('resume');assert.equal(pc.status.textContent,'Check sync');
  assert.deepEqual(a.state(),b.state());assert.equal(writes,5);
 }
 content=valid;await b.action('unlink');
 b=pc.start();await wait();await b.action('restore:0');assert.deepEqual(b.state(),offline);
 await b.action('restore:2');assert.deepEqual(b.state(),original);assert.equal(content,valid);
 // Change a plan again while an earlier revision is being staged.
 a.change(p=>p.name='Staged');
 intervene=()=>a.change(p=>p.name='Latest');await mac.tick();intervene=null;
 await mac.tick();assert.equal(JSON.parse(content).workspace.plans[a.db.index].name,'Latest');
 const version=JSON.parse(content).revision;
 a=mac.start();await wait();assert.equal(a.plan().name,'Latest');assert.equal(JSON.parse(content).revision,version);
 // Never overwrite the newer copy if Drive briefly reports an older file.
 content=valid;await mac.tick();assert.equal(mac.status.textContent,'Review changes');assert.equal(content,valid);
 console.log('Whole workspace, research, active plan, layout, reload, conflicts, validation and local recovery passed.');
 // An older link must never start sharing unrelated plans or research.
 const oldMac=device(),oldPC=device();
 await legacy(oldMac,oldPC);
})().catch(err=>{console.error(err);process.exitCode=1});
async function legacy(mac,pc){
 let a=mac.start(),b=pc.start();
 a.switchPlan(1);a.change(p=>p.name='My steel');a.marker();
 content=a.legacy();writes=1;
 await a.action('open');
 assert.equal(mac.status.textContent,'Saved to file');
 assert.equal(writes,1);
 assert.deepEqual(Object.keys(JSON.parse(content)).sort(),['format','plan','revision','syncId','version']);
 assert.deepEqual(JSON.parse(content).plan,a.plan());
 // Simulate a linked browser from before the workspace field existed.
 const prior=JSON.parse(mac.storage.value);
 delete prior.link.workspace;delete prior.layoutView;delete prior.flowlines;delete prior.backups;
 mac.storage.value=JSON.stringify(prior);a=mac.start();await wait();
 a.checkpoint(3);await mac.tick();assert.equal(writes,1);assert(!JSON.parse(content).workspace);
 await b.action('create');
 assert.match(b.dialog(),/new filename/);assert.equal(writes,1);
 await b.action('open');
 assert.equal(b.db.plans.length,4);assert.deepEqual(a.plan(),b.plan());
 assert.equal(pc.handles.size,1);
 b.remove(0);assert.equal(b.db.link.index,2);
 b.remove(2);assert.equal(b.db.plans.length,3);assert.match(b.dialog(),/Unlink/);b.modal(false);
 b.change(p=>p.name='Windows edit');await pc.tick();
 assert.equal(writes,2);
 a.modal(true);await mac.tick();assert.equal(a.plan().name,'My steel');
 a.modal(false);await mac.tick();assert.equal(a.plan().name,'Windows edit');
 a.switchPlan(0);a.change(p=>p.name='Local only');await mac.tick();assert.equal(writes,2);
 b.change(p=>p.name='New name');await pc.tick();await mac.tick();
 assert.equal(a.plan().name,'Local only');assert.equal(a.db.plans[1].name,'New name');
 a.switchPlan(1);a.change(p=>p.name='Offline Mac');
 b.change(p=>p.name='Later PC');await pc.tick();
 mac.handle.permission='prompt';a=mac.start();await wait();
 assert.equal(mac.status.textContent,'Reconnect');
 await a.action('resume');assert.equal(mac.status.textContent,'Review changes');
 assert.equal(a.plan().name,'Offline Mac');
 await a.action('both');
 assert.equal(a.plan().name,'Later PC');assert.equal(a.db.plans.at(-1).name,'Offline Mac · local copy');
 const good=content,count=writes;
 for(const invalid of ['','{',JSON.stringify({...JSON.parse(good),syncId:'unrelated'}),JSON.stringify({...JSON.parse(good),plan:{}})]){
  content=invalid;await a.action('resume');assert.equal(mac.status.textContent,'Check sync');
  assert.equal(writes,count);assert.equal(a.plan().name,'Later PC');
 }
 content=good;await a.action('resume');
 a.change(p=>p.name='Mac pending');
 intervene=()=>{const f=JSON.parse(content);f.revision++;f.plan.name='Concurrent write';content=JSON.stringify(f)};
 await mac.tick();intervene=null;
 assert.equal(mac.status.textContent,'Check sync');assert.equal(writes,count);
 assert.equal(JSON.parse(content).plan.name,'Concurrent write');
 await a.action('unlink');assert.equal(mac.handles.size,0);assert(!a.db.link);assert.equal(a.plan().name,'Mac pending');
 a=mac.start();await wait();assert(!a.db.link);assert.equal(a.plan().name,'Mac pending');
 b=pc.start();await wait();assert.equal(b.plan().name,'Concurrent write');
 pc.storage.value=JSON.stringify({...b.db,index:0});b.change(p=>p.name='Stale');await pc.tick();
 assert.equal(pc.status.textContent,'Reload needed');assert.equal(writes,count);
 console.log('Sync setup, layout, two-way edits, reload, reconnect, conflicts, failed writes, stale tabs and unlink passed.');
}
