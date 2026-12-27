// The file is an importable plan. Its handle stays in this browser, and the
// last shared snapshot lives alongside the local plan for offline recovery.
async function syncHandle(id,value){
 const database=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('captains-desk-files',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('handles');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=database.transaction('handles',value===undefined?'readonly':'readwrite');
   const store=tx.objectStore('handles');
   const request=value===undefined?store.get(id):value===null?store.delete(id):store.put(value,id);
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=()=>reject(tx.error);
  });
 }finally{database.close()}
}
const syncTypes=[{description:"Captain’s Desk sync file",accept:{'application/json':['.json']}}];
const syncAccess={mode:'readwrite'};
async function readSyncFile(handle,known){
 const file=await handle.getFile();
 if(!file.size||file.size>500000)throw Error('The file is empty or too large. Check Google Drive and try again.');
 const data=JSON.parse(await file.text());
 if(data.format!==fileFormat||typeof data.syncId!=='string'||!data.syncId||!Number.isSafeInteger(data.revision)||data.revision<1)
  throw Error('Choose a file made with Create sync file on the first computer.');
 if(known&&known.id!==data.syncId)throw Error('This is a different sync file. Choose the original file.');
 if(data.version!==game.version)throw Error('The file uses different game data. Use the same planner version on both computers.');
 // Avoid solving a large factory twice on every poll of an unchanged file.
 const raw=JSON.stringify(data.plan);
 const base=raw===known?.base?raw:JSON.stringify(validate(data.plan));
 return {id:data.syncId,revision:data.revision,base};
}
async function writeSyncFile(handle,snapshot,previous,ready){
 const data=JSON.stringify({format:fileFormat,version:game.version,syncId:snapshot.id,revision:snapshot.revision,plan:JSON.parse(snapshot.base)});
 if(new Blob([data]).size>500000)throw Error('This plan is too large to sync. Export a backup from File.');
 const stream=await handle.createWritable();
 try{
  await stream.write(data);
  // Chrome stages writes until close. Check again before replacing the file.
  if(previous){
   const current=await readSyncFile(handle,previous);
   if(current.base!==previous.base||current.revision!==previous.revision)throw Error('The file changed while saving. Check again.');
  }else if((await handle.getFile()).size)throw Error('Choose a new filename to keep the existing file intact.');
  if(!ready())throw Error('The plan changed. Try again.');
  await stream.close();
 }catch(error){await stream.abort().catch(()=>{});throw error}
}
planSync=(()=>{
 const status=$('syncStatus');
 let handle,busy=false,warning='',conflict=false,timer,stopped=false,pending=false;
 const supported=()=>storageAvailable&&window.showOpenFilePicker&&window.showSaveFilePicker;
 function display(label='',message=''){
  warning=message;
  status.hidden=!label;
  status.classList.toggle('warn',!!message);
  status.querySelector('span').textContent=label;
  status.setAttribute('aria-label','Sync plan · '+label);
  status.title=(db.link?db.plans[db.link.index].name+' · ':'')+(message||label);
 }
 function stale(){
  if(!storageAvailable||stopped)return stopped;
  const stored=localStorage.getItem(storeKey);
  if(stored!==lastStored&&(db.link||JSON.parse(stored)?.link)){
   stopped=true;
   display('Reload needed','Another tab changed your plans. Export any unsaved edits, then reload this tab.');
  }
  return stopped;
 }
 function changed(){
  if(!db.link||stopped)return;
  if(!warning)display(db.index===db.link.index?'Checking file…':'Linked plan');
  clearTimeout(timer);
  timer=setTimeout(()=>check(),600);
 }
 function idle(){return !edit&&!dragRow&&!boardUI.busy()&&layer.hidden&&!$('recipeBook').open}
 function failure(error){
  if(stopped)return;
  const message=error.name==='NotAllowedError'?'Allow Chrome to read and save the selected file.':
   error.name==='NotFoundError'?'Check that Drive is running or choose the original file again.':
   error instanceof SyntaxError?'The file is incomplete or unreadable. Check Drive and try again.':error.message;
  if(db.link)display('Check sync',message);
  else dialog(message);
 }
 function saved(){
  conflict=false;pending=false;
  display(db.index===db.link.index?'Saved to file':'Linked plan');
 }
 function saveState(){
  if(!persist())throw Error('Could not save your library. Export a backup before reloading.');
 }
 async function check(keepBoth=false){
  const link=db.link;
  if(!link||busy||stale()||!supported()||(!keepBoth&&warning))return;
  busy=true;
  try{
   handle??=await syncHandle(link.id);
   if(!handle||await handle.queryPermission(syncAccess)!=='granted'){
    display('Reconnect','Reconnect this browser to continue syncing.');return;
   }
   const remote=await readSyncFile(handle,link);
   if(stale())return;
   const local=db.plans[link.index],raw=JSON.stringify(local);
   const base=raw===link.base?raw:JSON.stringify(validate(local));
   if(remote.base===base){
    if(link.base!==base||link.revision!==remote.revision){
     Object.assign(link,remote);saveState();
    }
   }else if(remote.base===link.base&&remote.revision===link.revision){
    const next={id:link.id,revision:remote.revision+1,base};
    pending=true;display('Saving…');
    await writeSyncFile(handle,next,remote,()=>!stale());
    if(stale())return;
    Object.assign(link,next);saveState();
    if(raw!==JSON.stringify(db.plans[link.index]))return;
   }else{
    const diverged=base!==link.base||remote.revision<=link.revision;
    if(diverged&&!keepBoth){
     conflict=true;
     display('Review changes','Both copies changed or Drive supplied an older version. Keep both to save your browser copy as a separate plan and continue with the file.');
     return;
    }
    if(!idle())return;
    if(diverged){
     db.recent.push(db.plans.length);
     db.plans.push({...local,name:local.name.slice(0,55)+' · local copy'});
    }
    db.plans[link.index]=JSON.parse(remote.base);
    Object.assign(link,remote);
    if(db.index===link.index){
     plan=db.plans[link.index];historyBack=[];historyNext=[];render();
    }
    saveState();
    toast(diverged?'Kept a local copy and opened the file version':'Updated '+db.plans[link.index].name+' from file');
   }
   saved();
  }catch(error){failure(error)}
  finally{busy=false}
 }
 async function connect(mode){
  if(busy||stale())return;
  const link=db.link,index=db.index,current=plan;
  busy=true;
  try{
   const creating=mode==='create';
   const chosen=creating?await window.showSaveFilePicker({types:syncTypes,suggestedName:'CaptainsDesk-'+crypto.randomUUID().slice(0,8)+'.json'}):
    mode==='resume'&&handle?handle:(await window.showOpenFilePicker({types:syncTypes}))[0];
   if(await chosen.requestPermission(syncAccess)!=='granted')throw new DOMException('Permission required','NotAllowedError');
   if(stale())return;
   let snapshot;
   if(creating){
    if((await chosen.getFile()).size)throw Error('Choose a new filename to keep the existing file intact.');
    snapshot={id:crypto.randomUUID(),revision:1,base:JSON.stringify(validate(current))};
    await writeSyncFile(chosen,snapshot,null,()=>!stale()&&db.plans[index]===current);
   }else snapshot=await readSyncFile(chosen,link);
   if(stale())return;
   await syncHandle(snapshot.id,chosen);
   if(stale())return;
   handle=chosen;
   if(!link){
    if(creating&&db.plans[index]!==current)throw Error('The plan changed. Open the new file to link it.');
    const at=creating?index:db.plans.findIndex(p=>JSON.stringify(validate(p))===snapshot.base);
    if(at<0)db.plans.push(JSON.parse(snapshot.base));
    db.link={...snapshot,index:at<0?db.plans.length-1:at,name:chosen.name};
    switchPlan(db.link.index);
    if(lastStored!==JSON.stringify(db))throw Error('Could not remember the link. Export a backup before reloading.');
    toast(creating?'File created. Open it on your other computer.':'Sync file linked');
   }else link.name=chosen.name;
   display('Checking file…');
  }catch(error){
   if(error.name!=='AbortError')failure(error);
   return;
  }finally{busy=false}
  await check();
 }
 function unlink(){
  if(busy||stale())return;
  const link=db.link;
  delete db.link;
  if(!persist()){db.link=link;return failure(Error('Could not save the change. Export a backup.'))}
  syncHandle(link.id,null).catch(()=>{});
  handle=null;conflict=false;pending=false;display();
  toast('Unlinked. Your browser plan and file are both intact.');
 }
 function dialog(message=''){
  const link=db.link;
  const item=(key,icon,title,detail)=>option('syncAction',key,ico(icon),title,detail);
  let body='',actions='';
  if(stopped)body=explain(warning);
  else if(!supported())body=explain('Open Captain’s Desk in desktop Chrome with browser storage enabled to link a file. You can also use Export plan and Import plan.');
  else if(busy)body=explain('Checking the file. Try again in a moment.');
  else if(!link){
   body=explain('Keep one plan and its layout on two computers with Google Drive for desktop. Other plans and research stay in this browser.');
   actions=item('create','save','Create sync file','On the first computer, save “'+plan.name+'” under a new filename in a private Drive folder.')+
    item('open','load','Open sync file','On the other computer, choose that same file. Existing plans are kept.');
  }else{
   body=explain(db.plans[link.index].name+' · '+link.name);
   if(warning)body+='<p class="explain syncWarning">'+esc(warning)+'</p>';
   if(conflict)actions+=item('both','copy','Keep both','Keep a separate local copy and use the file for sync.');
   if(link.index!==db.index)actions+=item('show','file','Open linked plan',db.plans[link.index].name);
   if(handle)actions+=item('resume','sync',warning?'Reconnect':'Check now','Read the file and save pending changes.');
   actions+=item('open','load','Choose file again','Locate the original sync file in Drive.')+
    item('unlink','close','Unlink this browser','Keep the browser plan and the file. Stop syncing here.');
  }
  if(message)body='<p class="explain syncWarning">'+esc(message)+'</p>'+body;
  if(actions)body+=explain('Edit on one computer at a time. Wait for “Saved to file” and for Drive to finish syncing before switching.');
  openBox('Sync plan','<div class="syncPanel">'+body+(actions?menu(actions):'')+'</div>');
 }
 function action(key){
  dismiss(false);
  if(busy||stale())return;
  if(key==='unlink')return unlink();
  if(key==='show')return switchPlan(db.link.index);
  if(key==='both')return check(true);
  return connect(key);
 }
 window.addEventListener('storage',e=>{if(e.key===storeKey||e.key===null)stale()});
 window.addEventListener('focus',()=>check());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 window.addEventListener('beforeunload',event=>{
  if(!db.link||stopped)return;
  try{if(!pending&&JSON.stringify(validate(db.plans[db.link.index]))===db.link.base)return}catch{}
  event.preventDefault();event.returnValue=true;
 });
 setInterval(()=>{if(db.link&&!document.hidden)check()},4000);
 if(db.link){
  if(supported()){display('Checking file…');check()}
  else display('Sync paused','Open in desktop Chrome to continue.');
 }
 return {changed,stale,dialog,action};
})();
