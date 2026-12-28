// Two independent browser libraries share only the file. Exercise the built
// plan model with production sync source (excluded from the dev page).
// Seed the normal three plans and restore link metadata for this test only.
const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const section=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const sync=fs.readFileSync(__dirname+'/../src/sync.js','utf8');
const code=js.slice(0,js.indexOf(' delete db.link;'))+
 ' if(saved===null)persist();'+section('}catch{storageAvailable=false;', 'function toast(')+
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
 `+sync.slice(sync.indexOf('const syncTypes='))+`
 return {db,action:planSync.action,switchPlan,change,plan:()=>plan,dialog:()=>dialogText,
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
 const events={},status={classList:{toggle(){}},querySelector(){return this},setAttribute(){}};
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
 a.switchPlan(1);a.change(p=>p.name='My steel');a.marker();
 await a.action('create');
 assert.equal(mac.status.textContent,'Saved to file');
 assert.equal(writes,1);
 assert.deepEqual(Object.keys(JSON.parse(content)).sort(),['format','plan','revision','syncId','version']);
 assert.deepEqual(JSON.parse(content).plan,a.plan());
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
})().catch(err=>{console.error(err);process.exitCode=1});
