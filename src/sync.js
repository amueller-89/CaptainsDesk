// Handles and recovery copies stay in this browser. Only the chosen file travels.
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
const workspaceFormat='captains-desk-workspace-1',workspaceLimit=2000000;
// Explicit allowlist. Never send local backups, unread plans or the link itself.
function workspaceData({plans,index,recent,research,layoutView,flowlines}=db){
 return {plans,index,recent,research,layoutView,flowlines};
}
function validateWorkspace(data){
 const {plans,index,recent,research,layoutView,flowlines}=data||{};
 if(!Array.isArray(plans)||!plans.length||!Array.isArray(recent)||recent.length!==plans.length||
    recent[0]!==index||new Set(recent).size!==plans.length||recent.some(i=>!Number.isInteger(i)||i<0||i>=plans.length)||
    typeof layoutView!=='boolean'||typeof flowlines!=='boolean'||typeof research?.all!=='boolean'||!Array.isArray(research.ids))
  throw Error('Incomplete workspace. Check the file before reconnecting.');
 const tech=researchState(research);
 if(tech.ids.length!==research.ids.length||tech.ids.some((id,i)=>research.ids[i]!==id))
  throw Error('Invalid research selection. Check the file before reconnecting.');
 // Reject the whole file if even one plan fails, instead of seeding starters.
 return {plans:plans.map(p=>validate(p)),index,recent,research:tech,layoutView,flowlines};
}
async function readSyncFile(handle,known){
 const file=await handle.getFile();
 if(!file.size||file.size>workspaceLimit)throw Error('The file is empty or too large. Check Drive and try again.');
 const data=JSON.parse(await file.text());
 const workspace=data.format===workspaceFormat;
 if((!workspace&&data.format!==fileFormat)||typeof data.syncId!=='string'||!data.syncId||data.syncId.startsWith('backup:')||
    !Number.isSafeInteger(data.revision)||data.revision<1)
  throw Error('Choose a file made with Sync workspace on the first computer.');
 if(known&&(known.id!==data.syncId||!!known.workspace!==workspace))throw Error('This is a different sync file. Choose the original file.');
 if(data.version!==game.version)throw Error('The file uses different game data. Use the same planner version on both computers.');
 const value=workspace?data.workspace:data.plan,raw=JSON.stringify(value);
 const base=raw===known?.base?raw:JSON.stringify(workspace?validateWorkspace(value):validate(value));
 return {workspace,id:data.syncId,revision:data.revision,base};
}
async function writeSyncFile(handle,snapshot,previous,ready){
 const {workspace,id,revision,base}=snapshot;
 const data=JSON.stringify({format:workspace?workspaceFormat:fileFormat,version:game.version,syncId:id,revision,
  [workspace?'workspace':'plan']:JSON.parse(base)});
 if(new Blob([data]).size>(workspace?workspaceLimit:500000))throw Error('This file is too large to sync. Export individual plans for backup.');
 const stream=await handle.createWritable();
 try{
  await stream.write(data);
  // Chrome stages writes until close. Check again before replacing the file.
  if(previous){
   const current=await readSyncFile(handle,previous);
   if(current.base!==previous.base||current.revision!==previous.revision)throw Error('The file changed while saving. Check again.');
  }else if((await handle.getFile()).size)throw Error('Choose a new filename to keep the existing file intact.');
  if(!ready())throw Error('The workspace changed. Try again.');
  await stream.close();
 }catch(error){await stream.abort().catch(()=>{});throw error}
}
planSync=(()=>{
 const status=$('syncStatus');
 let handle,busy=false,warning='',conflict=false,timer,stopped=false,pending=false;
 const supported=()=>storageAvailable&&window.showOpenFilePicker&&window.showSaveFilePicker;
 const active=()=>db.link.workspace||db.index===db.link.index;
 const localData=link=>link.workspace?workspaceData():db.plans[link.index];
 // Avoid repeatedly solving every plan when property order differs after validation.
 let lastRaw,lastBase;
 function canonical(link,raw){
  if(raw===link.base)return raw;
  if(raw!==lastRaw){
   const value=JSON.parse(raw);
   lastBase=JSON.stringify(link.workspace?validateWorkspace(value):validate(value));
   lastRaw=raw;
  }
  return lastBase;
 }
 function display(label='',message=''){
  warning=message;
  status.hidden=!label;
  status.classList.toggle('warn',!!message);
  status.querySelector('span').textContent=label;
  status.setAttribute('aria-label','Sync workspace · '+label);
  status.title=(db.link?db.link.name+' · ':'')+(message||label);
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
  if(!warning)display(active()?'Checking file…':'Linked plan');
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
  display(active()?'Saved to file':'Linked plan');
 }
 function saveState(){
  if(!persist(false))throw Error('Could not save your library. Export a backup before reloading.');
 }
 // Opening a different file or resolving a conflict is an explicit replacement.
 // Keep a recoverable local snapshot first, including its own research and order.
 async function adopt(snapshot,link,backup){
  const before=JSON.stringify(workspaceData()),backups=db.backups.slice();
  if(backup&&before!==snapshot.base){
   const key='backup:'+crypto.randomUUID();
   await syncHandle(key,JSON.parse(before));
   backups.unshift({key,name:plan.name,time:Date.now()});
  }
  if(stale()||!idle()||before!==JSON.stringify(workspaceData()))throw Error('The workspace changed. Try again.');
  const old=db;
  db={...old,...JSON.parse(snapshot.base),backups};
  if(link)db.link={...link,...snapshot};
  try{saveState()}catch(error){db=old;throw error}
  plan=db.plans[db.index];historyBack=[];historyNext=[];researchHistory.length=0;
  render(true);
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
   const local=localData(link),raw=JSON.stringify(local),base=canonical(link,raw);
   if(remote.base===base){
    if(link.base!==base||link.revision!==remote.revision){
     Object.assign(link,remote);saveState();
    }
   }else if(remote.base===link.base&&remote.revision===link.revision){
    const next={...remote,revision:remote.revision+1,base};
    pending=true;display('Saving…');
    await writeSyncFile(handle,next,remote,()=>!stale());
    if(stale())return;
    Object.assign(link,next);saveState();
    if(raw!==JSON.stringify(localData(link))){changed();return}
   }else{
    const diverged=base!==link.base||remote.revision<=link.revision;
    if(diverged&&!keepBoth){
     conflict=true;
     display('Review changes','Both copies changed or Drive supplied an older version. Keep both to save a local copy and continue with the file.');
     return;
    }
    if(!idle()){display('Update waiting');return}
    if(link.workspace){
     await adopt(remote,link,diverged);
     toast(diverged?'Local workspace backed up. Opened the file version.':'Workspace updated from file');
    }else{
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
   }
   saved();
  }catch(error){failure(error)}
  finally{busy=false}
 }
 async function connect(mode){
  if(busy||stale())return;
  const link=db.link,creating=mode==='create';
  busy=true;
  try{
   const chosen=creating?await window.showSaveFilePicker({types:syncTypes,suggestedName:'CaptainsDesk-workspace-'+crypto.randomUUID().slice(0,8)+'.json'}):
    mode==='resume'&&handle?handle:(await window.showOpenFilePicker({types:syncTypes}))[0];
   if(await chosen.requestPermission(syncAccess)!=='granted')throw new DOMException('Permission required','NotAllowedError');
   if(stale())return;
   let snapshot;
   if(creating){
    if((await chosen.getFile()).size)throw Error('Choose a new filename to keep the existing file intact.');
    snapshot={workspace:true,id:crypto.randomUUID(),revision:1,base:JSON.stringify(validateWorkspace(workspaceData()))};
    await writeSyncFile(chosen,snapshot,null,()=>!stale());
   }else snapshot=await readSyncFile(chosen,link);
   if(stale())return;
   await syncHandle(snapshot.id,chosen);
   if(stale())return;
   handle=chosen;
   if(!link){
    if(creating){
     db.link={...snapshot,name:chosen.name};
     try{saveState()}catch(error){delete db.link;throw error}
    }else if(snapshot.workspace){
     await adopt(snapshot,{name:chosen.name},true);
    }else{
     const at=db.plans.findIndex(p=>JSON.stringify(validate(p))===snapshot.base);
     if(at<0)db.plans.push(JSON.parse(snapshot.base));
     db.link={...snapshot,index:at<0?db.plans.length-1:at,name:chosen.name};
     switchPlan(db.link.index);
     if(lastStored!==JSON.stringify(db))throw Error('Could not remember the link. Export a backup before reloading.');
    }
    toast(creating?'File created. Open it on your other computer.':snapshot.workspace?'Workspace linked':'Linked one plan only');
   }else if(link.name!==chosen.name){link.name=chosen.name;saveState()}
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
  toast('Unlinked. Your browser and file both keep their copies.');
 }
 async function restore(index){
  if(db.link||busy)return;
  busy=true;
  try{
   const data=await syncHandle(db.backups[index].key);
   await adopt({base:JSON.stringify(validateWorkspace(data))},null,true);
   toast('Restored local workspace');
  }catch(error){failure(error)}
  finally{busy=false}
 }
 function dialog(message=''){
  const link=db.link;
  const item=(key,icon,title,detail)=>option('syncAction',key,ico(icon),title,detail);
  let body='',actions='';
  if(stopped)body=explain(warning);
  else if(!supported())body=explain('Open Captain’s Desk in desktop Chrome with browser storage enabled to link a file. You can also use Export plan and Import plan.');
  else if(busy&&!message)body=explain('Checking the file. Try again in a moment.');
  else if(!link){
   body=explain('Sync all plans, layouts, research and the current view through Google Drive for desktop.');
   actions=item('create','save','Create workspace file','On the first computer, save a new file in a private Drive folder.')+
    item('open','load','Open workspace file','On the other computer, choose the same file. Your previous workspace stays in this browser as a backup.');
   db.backups.forEach((b,i)=>actions+=item('restore:'+i,'copy','Restore local backup · '+b.name,new Date(b.time).toLocaleString()));
  }else{
   body=explain(link.workspace?'All plans and research · '+link.name:'Only “'+db.plans[link.index].name+'” syncs. Unlink and create a new workspace file to sync everything.');
   if(warning)body+='<p class="explain syncWarning">'+esc(warning)+'</p>';
   if(conflict)actions+=item('both','copy','Keep both',link.workspace?'Back up this workspace locally and use the file. Unlink to restore a backup.':'Keep a separate local copy and use the file for sync.');
   if(!link.workspace&&link.index!==db.index)actions+=item('show','file','Open linked plan',db.plans[link.index].name);
   if(handle)actions+=item('resume','sync',warning?'Reconnect':'Check now','Read the file and save pending changes.');
   actions+=item('open','load','Choose file again','Locate the original sync file in Drive.')+
    item('unlink','close','Unlink this browser','Keep both copies and stop syncing here.'+(db.backups.length?' Local backups become available.':''));
  }
  if(message)body='<p class="explain syncWarning">'+esc(message)+'</p>'+body;
  if(actions)body+=explain('Edit on one computer at a time. Wait for “Saved to file” and for Drive to finish syncing before switching.');
  openBox('Sync workspace','<div class="syncPanel">'+body+(actions?menu(actions):'')+'</div>');
 }
 function action(key){
  dismiss(false);
  if(busy||stale())return;
  if(key==='unlink')return unlink();
  if(key==='show')return switchPlan(db.link.index);
  if(key==='both')return check(true);
  if(key.startsWith('restore:'))return restore(Number(key.slice(8)));
  return connect(key);
 }
 window.addEventListener('storage',e=>{if(e.key===storeKey||e.key===null)stale()});
 window.addEventListener('focus',()=>check());
 document.addEventListener('visibilitychange',()=>check());
 window.addEventListener('beforeunload',event=>{
  if(!db.link||stopped)return;
  try{if(!pending&&canonical(db.link,JSON.stringify(localData(db.link)))===db.link.base)return}catch{}
  event.preventDefault();event.returnValue=true;
 });
 setInterval(()=>{if(db.link&&!document.hidden)check()},4000);
 if(db.link){
  if(supported()){display('Checking file…');check()}
  else display('Sync paused','Open in desktop Chrome to continue.');
 }
 return {changed,stale,dialog,action};
})();
