'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x>0&&x<.001?'<0.001':Number(x.toFixed(3)).toLocaleString('en-US',{maximumFractionDigits:3});
const plain=x=>Number(x.toFixed(8));
const clone=obj=>JSON.parse(JSON.stringify(obj));
const previousKey='coi.factory.standalone.v1',storeKey='captains-desk.v2';
const fileFormat='captains-desk-2';
let storageAvailable=true,planSync,lastStored;
let db,plan,result,historyBack=[],historyNext=[],anchor,noticeTimer,edit,searchHandler,modalSubmit;
function validate(input,refit=false){
 if(!input||typeof input.name!=='string'||!Number.isInteger(input.tier)||!roman[input.tier]||!Array.isArray(input.targets))throw Error('Not a planner file');
 const p=blank(input.name.trim().slice(0,70)||'Untitled plan',input.tier);
 for(const side of ['sources','sinks'])for(const [k,id] of Object.entries(input[side]||{})){
  if(!own(products,k)||!(side==='sources'?makers:users)[k].includes(id))throw Error('Unknown product or recipe');
  p[side][k]=id;
 }
 for(const [id,t] of Object.entries(input.tiers||{})){
  if(!own(recipes,id)||!recipes[id].tiers.includes(t))throw Error('Unknown machine tier');
  p.tiers[id]=t;
 }
 if(input.boosts!==undefined){
  if(!input.boosts||typeof input.boosts!=='object'||Array.isArray(input.boosts))throw Error('Invalid boosts');
  for(const [id,on] of Object.entries(input.boosts)){
   if(!own(recipes,id)||on!==true||!boostCost(p,id))throw Error('Invalid machine boost');
   (p.boosts??={})[id]=true;
  }
 }
 for(const [id,q] of Object.entries(input.fixed||{})){
  if(!own(recipes,id)||!Number.isFinite(q)||q<0||q>1e9)throw Error('Invalid machine count');
  p.fixed[id]=q;
 }
 for(const t of input.targets){
  if(!t||typeof t.p!=='string'||!own(p[targetSide(t)],t.p)||p.targets.some(u=>u.p===t.p)||!['rate','count'].includes(t.mode)||!Number.isFinite(t.value)||(t.mode==='count'&&t.value<0)||Math.abs(t.value)>1e9)throw Error('Invalid target');
  const target={p:t.p};
  writeTarget(target,t.mode,t.value,consuming(t));
  p.targets.push(target);
 }
 for(const [key,catalog] of [['recipeOrder',recipes],['targetOrder',products]]){
  const ids=input[key];
  if(ids===undefined)continue;
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!own(catalog,id))||new Set(ids).size!==ids.length)throw Error('Invalid row order');
  p[key]=ids.slice();
 }
 prune(p);
 const solved=solve(p);
 if(input.flowRoutes!==undefined)p.flowRoutes=checkFlowRoutes(input.flowRoutes);
 if(input.layout!==undefined){
  p.layout=checkPositions(input.layout);
  if(solved.installed<=layoutLimit)p.layout=positions(layoutFor(p,solved,refit));
 }
 if(p.flowRoutes&&solved.installed<=layoutLimit)tidyRoutes(p,layoutFor(p,solved),solved);
 return p;
}
// Upgrade plans independently. Keep the previous library intact, including
// any unsupported routes. Seed the three starters only on the first upgrade.
function loadLibrary(saved,upgrade){
 const plans=[],unread=[],restoredIndices=new Map();
 let index;
 for(const [i,input] of (saved?.plans||[]).entries()){
  try{
   const restored=validate(input,upgrade||saved.version!==game.version);
   restoredIndices.set(i,plans.length);
   if(i===saved.index)index=plans.length;
   plans.push(restored);
  }catch{unread.push(input)}
 }
 if(upgrade||!plans.length)for(const p of defaultPlans()){
  if(plans.some(q=>q.name===p.name))p.name+=' · '+game.version;
  if(index===undefined&&saved?.plans?.[saved.index]?.name===p.name)index=plans.length;
  plans.push(p);
 }
 // Keep menu order independent of the stored array and the layout's plan index.
 const previous=Array.isArray(saved?.recent)?saved.recent:[];
 const recent=[...new Set([index??0,...previous.filter(i=>restoredIndices.has(i)).map(i=>restoredIndices.get(i)),...plans.keys()])];
 const link=saved?.link;
 const linked=link&&typeof link.id==='string'&&typeof link.base==='string'&&Number.isSafeInteger(link.revision)&&
  (link.workspace===true?plans.length&&!unread.length&&!upgrade&&saved.plans?.length===plans.length:restoredIndices.has(link.index));
 const research=saved==null?labCheckpoint(0):researchState(saved.research);
 const restoredLink=linked&&(link.workspace?link:{...link,index:restoredIndices.get(link.index)});
 return {...(restoredLink?{link:restoredLink}:{}),
  backups:saved?.backups||[],layoutView:saved?.layoutView===true,flowlines:saved?.flowlines!==false,
  version:game.version,research,plans,index:index??0,recent,unread:[...(saved?.unread||[]),...unread]};
}
try{
 const saved=localStorage.getItem(storeKey);
 lastStored=saved;
 const library=JSON.parse(saved??localStorage.getItem(previousKey));
 db=loadLibrary(library,saved===null);
 if(library?.flowlines===undefined)db.flowlines=(localStorage.getItem(storeKey+'.flowlines')??localStorage.getItem(previousKey+'.flowlines'))!=='off';
 if(saved===null)persist();
}catch{storageAvailable=false;$('storageNotice').hidden=false}
db??=loadLibrary(null,false);
plan=db.plans[db.index];
function persist(notify=true){
 if(!storageAvailable)return false;
 try{
  if(planSync?.stale())return false;
  const data=JSON.stringify(db);
  localStorage.setItem(storeKey,data);lastStored=data;
  if(notify)planSync?.changed();
  return true;
 }catch{$('storageNotice').hidden=false;return false}
}
function toast(text){
 $('toast').textContent=text;clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>$('toast').textContent='',3200);
}
function change(fn){
 finishEdit();
 const next=clone(plan);
 try{
  fn(next);prune(next);
  const solved=solve(next);
  if(next.layout&&solved.installed<=layoutLimit){
   const changed=new Set(solved.rows.filter(id=>!result.rows.includes(id)||machineId(next,id)!==machineId(plan,id)));
   next.layout=positions(layoutFor(next,solved,true,changed));
  }
  if(next.flowRoutes&&solved.installed<=layoutLimit)tidyRoutes(next,layoutFor(next,solved),solved);
 }catch(e){toast(e.message);return}
 if(JSON.stringify(plan)===JSON.stringify(next))return;
 remember(plan);plan=next;db.plans[db.index]=plan;persist();render();
}
function remember(p){historyBack.push(clone(p));if(historyBack.length>80)historyBack.shift();historyNext=[]}
function travel(back){
 finishEdit();const from=back?historyBack:historyNext,to=back?historyNext:historyBack;
 if(!from.length)return;
 to.push(plan);plan=from.pop();db.plans[db.index]=plan;persist();render();
}
function switchPlan(i){
 db.recent=[i,...db.recent.filter(j=>j!==i)];
 db.index=i;plan=db.plans[i];historyBack=[];historyNext=[];persist();render();
}
function create(p){db.plans.push(p);switchPlan(db.plans.length-1)}
function tip(s){return ' data-tip="'+esc(s)+'"'}
function act(a,k=''){return ' data-act="'+a+'" data-key="'+k+'"'}
function iconButton(a,k,icon,label,extra=''){
 return '<button class="icon '+extra+'"'+act(a,k)+(a==='dismiss'?'':tip(label))+' aria-label="'+esc(label)+'">'+ico(icon)+'</button>';
}
const down=ico('down',14);
function chooseButton(a,k,text){
 const id=a==='recipe'?k:plan[a+'s'][k];
 return '<button class="choose" data-recipe="'+id+'"'+act(a,k)+' aria-haspopup="dialog"><span>'+esc(text)+'</span>'+down+'</button>';
}
function targetValue(t,mode){
 if(t.mode===mode)return t.value;
 if(mode==='count')return result.count[targetRecipe(plan,t)];
 const b=result.balance[t.p];
 return consuming(t)?b.made-b.used:Math.max(0,b.made-b.used);
}
function unlockedRate(t){
 const rate=targetValue(t,'rate');
 return consuming(t)?Math.min(0,rate):rate;
}
function setTarget(next,p,mode,value){
 const t=next.targets.find(t=>t.p===p);
 const consume=mode==='rate'&&value!==0?value<0:consuming(t);
 if(consume!==consuming(t)){
  const recipe=preferred(p,consume);
  if(!recipe)throw Error((filtering()?'No researched recipe ':'No recipe in the catalog ')+(consume?'consumes ':'produces ')+products[p]+'.');
  attachChoice(next,recipe);
  delete next[targetSide(t)][p];
  next[consume?'sinks':'sources'][p]=recipe;
 }
 const id=next[consume?'sinks':'sources'][p];
 if(mode==='count'&&result.locked[id]&&result.locked[id]!==p){
  // A shared recipe can only have one count. Keep the other product's net rate.
  const other=next.targets.find(t=>t.p===result.locked[id]);
  writeTarget(other,'rate',unlockedRate(other),consuming(other));
  toast(products[other.p]+' now uses its net rate because these products share a recipe.');
 }
 if(mode==='count'||t.mode==='count')delete next.fixed[id];
 writeTarget(t,mode,value,consume);
}
function preserveTargetCounts(next,oldId,newId){
 const ids=new Set(next.targets.map(t=>targetRecipe(next,t)));
 if(!oldId&&!result.rows.some(id=>tierFor(next,id)!==tierFor(plan,id)))return;
 const load=id=>result.count[id===newId?oldId:id];
 // Size the rest of the chain with the original target loads. A target
 // can also feed another target, so its net rate need not scale linearly.
 const fixed={...next.fixed};
 for(const id of ids)fixed[id]=load(id);
 const {balance}=solve({...next,fixed});
 for(const t of next.targets){
  if(t.mode==='count')continue;
  const before=result.balance[t.p],after=balance[t.p];
  const net=after.made-after.used;
  if(Math.abs(net-(before.made-before.used))>EPS){
   const consume=consuming(t);
   writeTarget(t,'rate',consume?Math.max(-1e9,Math.min(0,net)):Math.max(0,Math.min(1e9,net)),consume);
  }
 }
 // A rate alone cannot preserve a count if internal demand exceeds capacity.
 while(ids.size){
  const updated=solve(next);
  const changed=[...ids].filter(id=>Math.abs(updated.count[id]-load(id))>EPS);
  if(!changed.length)break;
  for(const id of changed){
   const t=next.targets.find(t=>targetRecipe(next,t)===id);
   writeTarget(t,'count',load(id),consuming(t));ids.delete(id);
  }
 }
}
function targetField(t,mode){
 const p=t.p,key=p+':'+mode,rate=mode==='rate',label=products[p]+(rate?' rate per 60 seconds':' machine count');
 const hint=rate?'Made minus used per 60 seconds. Enter a negative rate to consume a product.':'Machines at full load, including internal demand';
 const lookup=rate?'':' data-count-target';
 return '<label for="target-'+key+'"'+lookup+tip(hint)+'>'+(rate?'Rate':'Machines')+'</label>'+
 '<div class="stepper"'+lookup+'><button'+act('less',key)+' aria-label="Decrease '+label+'">'+ico('minus',14)+'</button>'+
 '<input id="target-'+key+'" data-amount="'+p+'" data-mode="'+mode+'" aria-label="'+label+'" type="number" step="any" min="'+(rate?-1e9:0)+'" max="1000000000">'+
 '<button'+act('more',key)+' aria-label="Increase '+label+'">'+ico('plus',14)+'</button></div>';
}
function targetChoice(t){
 const id=targetRecipe(plan,t);
 return chooseButton(consuming(t)?'sink':'source',t.p,recipes[id].name);
}
function planIcon(p,size){
 const first=targetRows(p)[0];
 return first?mat(first.p,size):ico('folder',size);
}
function targetRow(t){
 const p=t.p;
 const handle=plan.targets.length<2?mat(p,32):
  '<button class="reorder" aria-label="Reorder '+esc(products[p])+' target" aria-keyshortcuts="ArrowUp ArrowDown"'+tip('Drag to reorder · First target sets the plan icon')+'>'+mat(p,32)+'</button>';
 return '<div class="target" data-target="'+p+'" data-book="item:'+p+'"><div class="product" data-material="'+p+'">'+handle+'<span>'+products[p]+'</span></div>'+
 targetChoice(t)+
 '<div class="qty">'+targetField(t,'rate')+targetField(t,'count')+'</div>'+
 iconButton('remove',p,'close','Remove '+products[p]+' target','danger')+'</div>';
}
function syncTargets(){
 for(const t of plan.targets)for(const mode of ['rate','count']){
  const input=$('target-'+t.p+':'+mode);
  if(mode==='rate'){
   const button=input.closest('.target').querySelector('.choose');
   if(button.dataset.recipe!==targetRecipe(plan,t)||button.dataset.act!==(consuming(t)?'sink':'source'))button.outerHTML=targetChoice(t);
  }
  if(input===edit?.input)continue;
  const value=targetValue(t,mode);
  input.value=t.mode===mode||Math.abs(value)<.001?plain(value):Number(value.toFixed(3));
 }
}
function part(p,v,source,estimate){
 const side=source?'source':'sink',linked=!!plan[side+'s'][p];
 const info=result.balance[p],issue=source?info.shortage||info.over:info.left;
 const mark=estimate?'≈':'';
 const label=products[p]+' · '+mark+fmt(v)+' / 60 s'+(estimate?' · '+estimate:'');
 return '<button data-material="'+p+'" class="part '+(issue?'issue':linked?'linked':'')+'"'+act(side,p)+tip(label)+' aria-label="'+esc(label)+(source?' · Choose supply':' · Choose use')+'">'+mat(p,21)+mark+esc(fmt(v))+ico(linked?'check':'plus',12)+'</button>';
}
function parts(id,source){
 const r=recipes[id],process=result.count[id]*factor(plan,id);
 const items=Object.entries(source?r.i:result.yields[id]).filter(([,v])=>v).map(([p,v])=>
  part(p,v*process,source,!source&&r.variable?.includes(p)&&estimateNote(r,result.rows))).join('');
 return '<div class="stack '+(source?'inputs':'outputs')+'">'+(items||'<span class="unit">'+(source?'Extraction':'Disposal')+'</span>')+'</div>';
}
function boostButton(id){
 const cost=boostCost(plan,id),on=!!plan.boosts?.[id];
 const hint=cost?'Boost · 2× speed · No power · '+fmt(cost)+' Unity per machine / month':'Boost unavailable';
 return '<button class="boost"'+act('boost',id)+tip(hint)+' aria-label="Boost '+esc(recipes[id].name)+'" aria-pressed="'+on+'"'+(cost?'':' disabled')+'>'+ico('boost',17)+'</button>';
}
function processRow(id){
 const r=recipes[id],count=result.count[id],installed=Math.ceil(count-EPS),locked=result.locked[id]||own(plan.fixed,id);
 const usage=installed?Math.round(100*count/installed+EPS)+'%':'Idle';
 const t=tierFor(plan,id),tier=tierText(r,t);
 const adjustable=r.tiers.length>1||machineAlternatives(id,result).length>0;
 const building=' data-book="building:'+r.variants[t].machine+'"';
 const machine=adjustable?'<button class="machine'+(tier&&plan.tiers[id]?' override':'')+'"'+building+act('machine',id)+' aria-haspopup="dialog"><span>'+buildingName(r,t)+'</span>'+(tier?'<b>'+tier+'</b>':'')+down+'</button>':
  '<div class="machine"'+building+'><span>'+machineName(r,t)+'</span></div>';
 const goals=plan.targets.filter(t=>targetRecipe(plan,t)===id).map(t=>products[t.p]);
 const disconnect='Disconnect '+r.name+(goals.length?' and remove '+(goals.length===1?'target ':'targets ')+goals.join(', '):'');
 const handle=result.rows.length<2?'<span'+building+'>'+plant(id,40)+'</span>':
  '<button class="reorder"'+building+' aria-label="Reorder '+esc(r.name)+'" aria-keyshortcuts="ArrowUp ArrowDown"'+tip('Drag to reorder · ↑ / ↓')+'>'+plant(id,40)+'</button>';
 return '<div class="gridrow" data-recipe="'+id+'"><div class="entry">'+handle+'<div>'+
 chooseButton('recipe',id,r.name)+
 '<div class="machineLine">'+machine+boostButton(id)+'</div></div></div>'+
 '<div class="count"><button'+act('fix',id)+' class="'+(locked?'locked':'')+'" aria-label="Set machine count for '+r.name+' · '+(locked?'Fixed':'Automatic')+' · '+installed+' built · '+usage+' average load">'+esc(fmt(count))+(locked?ico('lock',13):'')+'</button>'+
 '<span class="util">'+(installed&&count<installed-EPS?installed+' at '+usage:locked?'Fixed':installed?'100%':'Idle')+'</span></div>'+
 parts(id,true)+'<span class="arrow">'+ico('next',16)+'</span>'+parts(id,false)+
 iconButton('disconnect',id,'close',disconnect,'disconnect danger')+'</div>';
}
function balanceRow(p,input){
 const b=result.balance[p],goal=b.goal&&input===b.consume;
 const total=input?b.input:Math.max(0,b.made-b.used);
 const details=[];
 if(b.estimate)details.push(b.estimate);
 if(b.made>EPS&&b.used>EPS)details.push('Made '+fmt(b.made)+' · Used '+fmt(b.used)+' / 60 s');
 let badge='Target';
 if(goal&&input){
  if(b.over||b.left)badge=b.over?'Over':'Short';
 }else if(goal){
  if(b.shortage)badge='Short';
  else if(b.need&&b.excess)badge='+'+fmt(b.excess);
  if(b.need&&(b.shortage||b.excess))details.push('Target '+fmt(b.need)+' / 60 s');
 }
 return '<button data-material="'+p+'" class="balanceRow"'+act(input?'source':'sink',p)+(details.length?tip(details.join(' · ')):'')+'>'+mat(p,23)+'<span>'+products[p]+'</span>'+
 (goal?'<small>'+esc(badge)+'</small>':'')+'<span class="num">'+(b.estimate?'≈':'')+esc(fmt(total))+'</span>'+ico('plus',15)+'</button>';
}
function group(keys,input){
 return '<div class="subhead '+(input?'':'output')+'"><h2>'+ico(input?'ins':'outs',18)+(input?'Inputs':'Outputs')+'</h2><small>'+keys.length+'</small></div><div class="balanceList">'+
 (keys.map(p=>balanceRow(p,input)).join('')||'<p>'+(input?'No external inputs':'No net outputs')+'</p>')+'</div>';
}
function calculate(){
 stopReorder();clearTrace();
 result=solve(plan);syncTargets();
 const {rows,issues,installed}=result;
 $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;
 $('problem').innerHTML=issues.length?ico('alert')+'<b>Check balance</b>'+issues.map(k=>{
  const b=result.balance[k],id=plan[b.shortage?'sources':'sinks'][k];
  if(b.consume){
   const edit=result.locked[id]||own(plan.fixed,id)?act('fix',id):act(b.over?'source':'sink',k);
   return '<button data-book="item:'+k+'"'+edit+'>'+products[k]+' · '+esc(fmt(b.over||b.left))+(b.over?' over':' short of')+' consumption target</button>';
  }
  return '<button data-book="item:'+k+'"'+(result.locked[id]||own(plan.fixed,id)?act('fix',id):act(b.shortage?'source':'sink',k))+'>'+products[k]+' · '+esc(fmt(b.shortage||b.left))+(b.shortage?' short':' unhandled')+'</button>';
 }).join(''):'';
 updateResearchButton();
 $('dataMode').textContent='CoI '+game.version;
 $('rowCount').textContent=rows.length;
 $('chain').innerHTML=rows.length?'<div class="gridrow labels"><span>Recipe &amp; machine</span><span>Machines</span><span>Inputs</span><span></span><span>Outputs</span></div>'+recipeRows(plan,rows).map(processRow).join(''):
 '<div class="empty"><b>No recipes yet</b>Add a product above to start a production chain.</div>';
 $('total').hidden=!rows.length;
 $('buildCount').textContent=installed;
 $('powerTotal').textContent=result.kw>=1000?fmt(result.kw/1000)+' MW':fmt(result.kw)+' kW';
 $('workerTotal').textContent=fmt(result.workers);
 $('unityUsage').hidden=!result.unity;
 $('unityTotal').textContent=fmt(result.unity)+'/mo';
 $('buildLabel').textContent=installed===1?'machine':'machines';
 $('summary').innerHTML=group(result.imports,true)+group(result.outputs,false);
}
function render(restoreView=false){
 hideTip();
 document.title=plan.name+" · Captain's Desk";
 $('name').innerHTML=planIcon(plan,34)+'<span>'+esc(plan.name)+'</span>';
 $('default').innerHTML='Default <b>Tier '+roman[plan.tier]+'</b>'+down;
 $('targets').innerHTML=targetRows(plan).map(targetRow).join('')||'<div class="empty">Choose a product, then set its net rate or machine count.</div>';
 calculate();
 if(restoreView)boardUI.restore();
 else if(!$('layout').hidden)boardUI.refresh();
}
function finishEdit(){
 if(!edit)return;
 if(edit.recorded&&(plan.layout||plan.flowRoutes)&&result.installed<=layoutLimit){
  const items=layoutFor(plan,result);
  if(plan.layout)plan.layout=positions(items);
  tidyRoutes(plan,items,result);persist();
 }
 edit=null;syncTargets();
}
// Looking up a quantity must not start an edit or select its text on return.
$('targets').addEventListener('mousedown',e=>{
 if(e.button===2&&e.target.matches('input[data-amount]'))e.preventDefault();
});
document.addEventListener('focusin',e=>{
 const input=e.target,p=input.dataset.amount;
 if(!p)return;
 edit={input,start:clone(plan),recorded:false};input.select();
});
document.addEventListener('focusout',e=>{if(e.target.dataset.amount)finishEdit()});
document.addEventListener('input',e=>{
 const input=e.target,p=input.dataset.amount;
 if(!p||!input.validity.valid||input.value==='')return;
 try{setTarget(plan,p,input.dataset.mode,Number(input.value))}
 catch(err){toast(err.message);return}
 if(edit&&!edit.recorded){remember(edit.start);edit.recorded=true}
 prune(plan);
 calculate();persist();
});
// Reorder a view of either list. Commit once on drop for a single undo step.
function reorderRecipe(from,to){
 const order=recipeRows(plan,result.rows).slice();
 if(from===to||to<0||to>=order.length)return;
 order.splice(to,0,order.splice(from,1)[0]);
 change(next=>{next.recipeOrder=order});
}
function reorderTarget(from,to){
 const order=targetRows(plan).map(t=>t.p);
 if(from===to||to<0||to>=order.length)return;
 order.splice(to,0,order.splice(from,1)[0]);
 change(next=>{next.targetOrder=order});
}
const chain=$('chain');
let dragRow=null;
for(const [list,selector,reorder] of [[chain,'.gridrow[data-recipe]',reorderRecipe],[$('targets'),'.target',reorderTarget]]){
 list.addEventListener('keydown',e=>{
  if(dragRow||!e.target.matches('.reorder')||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const handles=[...list.querySelectorAll('.reorder')],from=handles.indexOf(e.target);
  const to=from+(e.key==='ArrowUp'?-1:1);
  if(!handles[to])return;
  reorder(from,to);
  const handle=list.querySelectorAll('.reorder')[to];
  handle.focus({preventScroll:true});handle.scrollIntoView({block:'nearest'});
 });
 list.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('.reorder');
  if(!handle||e.button!==0||dragRow)return;
  e.preventDefault();finishEdit();hideTip();clearTrace();
  const row=handle.closest(selector),rows=[...list.querySelectorAll(selector)];
  const from=rows.indexOf(row),boxes=rows.map(n=>n.getBoundingClientRect());
  dragRow={list,reorder,row,rows,from,to:from,boxes,start:e.clientY,y:e.clientY,scroll:window.scrollY,pointer:e.pointerId};
  list.setPointerCapture(e.pointerId);
 });
 list.addEventListener('pointermove',e=>{
  const d=dragRow;
  if(!d||d.pointer!==e.pointerId)return;
  d.y=e.clientY;
  if(!d.active){
   if(Math.abs(d.y-d.start)<4)return;
   d.active=true;list.classList.add('sorting');d.row.classList.add('lifted');
  }
  previewOrder();
  if(!d.frame)d.frame=requestAnimationFrame(scrollOrder);
 });
 list.addEventListener('pointerup',e=>{
  if(dragRow?.pointer!==e.pointerId)return;
  if(dragRow.active){dragRow.y=e.clientY;previewOrder()}
  stopReorder(true);
 });
 for(const type of ['pointercancel','lostpointercapture'])list.addEventListener(type,e=>{
  if(dragRow?.pointer===e.pointerId)stopReorder();
 });
}
function previewOrder(){
 const d=dragRow;
 const {row,rows,boxes,from}=d,box=boxes[from];
 const dy=Math.max(boxes[0].top-box.top,Math.min(boxes.at(-1).bottom-box.bottom,d.y-d.start+window.scrollY-d.scroll));
 row.style.transform='translateY('+dy+'px)';
 // Use the leading edge and the original row midpoints, even for uneven heights.
 let to=from;
 while(to>0&&box.top+dy<boxes[to-1].top+boxes[to-1].height/2)to--;
 while(dy>0&&to<rows.length-1&&box.bottom+dy>boxes[to+1].top+boxes[to+1].height/2)to++;
 if(to===d.to)return;
 d.to=to;
 rows.forEach((n,i)=>{
  if(i===from)return;
  const offset=i>from&&i<=to?-box.height:i<from&&i>=to?box.height:0;
  n.style.transform=offset?'translateY('+offset+'px)':'';
 });
}
function scrollOrder(){
 const d=dragRow;
 d.frame=0;
 const edge=56,delta=Math.min(0,d.y-header.offsetHeight-edge)||Math.max(0,d.y-innerHeight+edge);
 if(!delta)return;
 const before=window.scrollY;
 window.scrollBy(0,Math.sign(delta)*Math.min(18,Math.ceil(Math.abs(delta)/3)));
 if(window.scrollY!==before){previewOrder();d.frame=requestAnimationFrame(scrollOrder)}
}
function stopReorder(drop=false){
 const d=dragRow;if(!d)return;
 dragRow=null;
 if(d.frame)cancelAnimationFrame(d.frame);
 if(d.list.hasPointerCapture(d.pointer))d.list.releasePointerCapture(d.pointer);
 d.list.classList.remove('sorting');d.row.classList.remove('lifted');
 for(const n of d.rows)n.style.transform='';
 if(drop&&d.active)d.reorder(d.from,d.to);
}
window.addEventListener('blur',()=>stopReorder());
window.addEventListener('resize',()=>stopReorder());
// Keep the preview on the owning row when crossing its ingredient icons.
const previewSelector='#recipeBook button[data-book^="recipe:"],#layer .option[data-book^="recipe:"],#layer .tinyrow[data-book^="recipe:"],[data-preview]';
function tipOwner(target){
 return target.closest(previewSelector)||target.closest('[data-tip]');
}
let tipTimer;
function showTip(el){
 hideTip();
 const node=el.dataset.node;
 const preview=el.matches(previewSelector);
 const div=document.createElement(node?'ul':'div');div.id='tip';
 div.setAttribute('role','tooltip');
 if(node){
  const items=researchUnlocks(node);
  if(!items)return;
  div.className='unlocks';div.innerHTML=items;
 }else if(preview){
  div.className='recipePreview';
  div.innerHTML=recipePreview(el.dataset.preview||el.dataset.book);
 }else div.textContent=el.dataset.tip;
 const ref=node?'tech:'+node:!preview&&bookTarget(el);
 if(ref){
  div.dataset.book=ref;
  div.setAttribute('role',node?'group':'button');
  div.onpointerenter=()=>clearTimeout(tipTimer);
  div.onpointerleave=hideTip;
  // Keep the owning control focused until the click has reached this popup.
  div.onmousedown=e=>e.preventDefault();
 }
 // A modal book is in the browser's top layer, above body-level popups.
 (el.closest('dialog')||document.body).append(div);
 const b=el.getBoundingClientRect();
 if(node||preview){
  const w=div.offsetWidth,h=div.offsetHeight;
  const left=b.right+w+14<=innerWidth?b.right+8:b.left>=w+14?b.left-w-8:b.left+(b.width-w)/2;
  const top=left>=b.right||left+w<=b.left?b.top+(b.height-h)/2:b.top>=h+14?b.top-h-8:b.bottom+8;
  div.style.left=Math.max(6,Math.min(innerWidth-w-6,left))+'px';
  div.style.top=Math.max(6,Math.min(innerHeight-h-6,top))+'px';
  return;
 }
 div.style.left=Math.max(6,Math.min(innerWidth-div.offsetWidth-6,b.left+b.width/2-div.offsetWidth/2))+'px';
 div.style.top=(b.top>div.offsetHeight+12?b.top-div.offsetHeight-7:b.bottom+7)+'px';
}
function hideTip(){clearTimeout(tipTimer);$('tip')?.remove()}
// Trace the recipe across the whole plan. An individual material takes
// precedence so that its own supply chain can still be isolated.
let traceKey='';
function clearTrace(){
 if(!traceKey)return;
 document.querySelectorAll('.traced,.trace-in,.trace-out,.trace-row').forEach(n=>n.classList.remove('traced','trace-in','trace-out','trace-row'));
 traceKey='';
}
function traceAt(target){
 const el=target?.closest?.('[data-material], [data-recipe]');
 const key=el?.dataset.material?'material:'+el.dataset.material:el?.dataset.recipe?'recipe:'+el.dataset.recipe:'';
 if(key===traceKey)return;
 clearTrace();
 if(!key)return;
 traceKey=key;
 const {material,recipe}=el.dataset;
 const r=recipes[recipe];
 if(r)document.querySelector('.gridrow[data-recipe="'+recipe+'"]')?.classList.add('trace-row');
 document.querySelectorAll('[data-material]').forEach(n=>{
  const p=n.dataset.material;
  if(material===p)n.classList.add('traced');
  else if(r&&own(r.i,p))n.classList.add('trace-in');
  else if(r&&result.yields[r.id]?.[p])n.classList.add('trace-out');
 });
}
document.addEventListener('pointerover',e=>{
 if(e.pointerType!=='mouse'||dragRow)return;
 traceAt(e.target);
 const el=tipOwner(e.target);
 if(!el||el.contains(e.relatedTarget))return;
 // Crossing an adjacent row on the way to an unlock must not replace the list.
 if(el.dataset.node&&$('tip')?.classList.contains('unlocks')){
  clearTimeout(tipTimer);
  tipTimer=setTimeout(()=>showTip(el),260);
 }else showTip(el);
});
document.addEventListener('pointerout',e=>{
 if(e.pointerType==='mouse'&&!dragRow)traceAt(e.relatedTarget);
 const el=tipOwner(e.target);
 if(el&&!el.contains(e.relatedTarget)){
  clearTimeout(tipTimer);
  if($('tip')?.dataset.book)tipTimer=setTimeout(hideTip,300);
  else hideTip();
 }
});
// Remember keyboard navigation before pressing Tab changes :focus-visible.
let keyboardFocus;
document.addEventListener('pointerdown',()=>{keyboardFocus=null},true);
document.addEventListener('focusin',e=>{
 if(!e.target.matches(':focus-visible'))return;
 if(e.target.matches('button,a'))keyboardFocus=e.target;
 traceAt(e.target);
 const el=e.target.closest(previewSelector)||e.target.closest('[data-node][data-tip]');
 if(el)showTip(el);
});
document.addEventListener('focusout',e=>{keyboardFocus=null;clearTrace();if(!$('tip')?.contains(e.relatedTarget))hideTip()});
window.addEventListener('blur',()=>{clearTrace();hideTip()});
window.addEventListener('scroll',e=>{if(e.target!==$('tip'))hideTip()},true);
const layer=$('layer');
let focusReturn,resumePicker;
function dialogOpener(){
 // Escape switches to keyboard mode. Release clicked buttons before a dialog
 // can remember them for focus restoration, including native dialogs.
 const el=document.activeElement;
 if(!el?.matches('button:not(:focus-visible)'))return el;
 el.blur();
 return null;
}
function dismiss(restore=true){
 layer.hidden=true;layer.innerHTML='';anchor=null;modalSubmit=null;searchHandler=null;refreshResearch=null;hideTip();
 if(resumePicker){
  const resume=resumePicker;resumePicker=null;
  resume();return;
 }
 if(restore&&focusReturn?.isConnected)focusReturn.focus({preventScroll:true});
}
// A book lookup can start inside a picker. Keep its DOM, filter and scroll
// until the user finishes inspecting the technology in Research.
function locateTechnology(id){
 const box=layer.firstElementChild;
 if(box?.locateTechnology){box.locateTechnology(id);return}
 if(box){
  const previous={anchor,modalSubmit,searchHandler,refreshResearch};
  const style=layer.className,scroll=box.scrollTop,state=db.research;
  resumePicker=()=>{
   ({anchor,modalSubmit,searchHandler,refreshResearch}=previous);
   layer.className=style;layer.hidden=false;layer.append(box);
   if(state!==db.research)refreshResearch?.();
   place();layer.firstElementChild.scrollTop=scroll;
   layer.firstElementChild.focus({preventScroll:true});
  };
 }
 researchDialog(id);
}
function place(){
 const box=layer.firstElementChild;
 if(!box||!anchor)return;
 const b=anchor.getBoundingClientRect(),width=box.offsetWidth;
 const top=b.bottom+6,up=b.top-12,below=innerHeight-top-10;
 if(box.offsetHeight>Math.max(up,below) && (b.left>width+22||innerWidth-b.right>width+22)){
  box.style.left=(b.left>width+22?b.left-width-8:b.right+8)+'px';
  box.style.top=Math.max(10,Math.min(innerHeight-box.offsetHeight-10,b.top-box.offsetHeight*.35))+'px';
  return;
 }
 const flip=below<box.offsetHeight&&up>below;
 box.style.maxHeight=Math.max(150,Math.min(innerHeight-24,flip?up:below))+'px';
 box.style.left=Math.max(10,Math.min(innerWidth-width-10,b.left-4))+'px';
 box.style.top=Math.max(8,flip?b.top-box.offsetHeight-6:top)+'px';
}
function openBox(title,body,button=null,slim=false,headAction=''){
 hideTip();clearTrace();
 if(layer.hidden)focusReturn=dialogOpener();
 if(button&&layer.contains(button))button=anchor;
 anchor=innerWidth>=650&&innerHeight>=490&&button?.isConnected?button:null;
 searchHandler=null;modalSubmit=null;refreshResearch=null;
 layer.className=anchor?'':'modal';layer.hidden=false;
 layer.innerHTML='<div class="dialog '+(anchor?'pop ':'')+(slim?'slim':'')+'" role="dialog" tabindex="-1" aria-modal="true" aria-label="'+esc(title)+'"><div class="dialogHead"><strong>'+esc(title)+'</strong>'+headAction+iconButton('dismiss','','close','Close','dialogClose')+'</div>'+body+'</div>';
 place();
 const initial=layer.querySelector('[autofocus]')||layer.querySelector('.checked')||layer.querySelector('.option,.dialogHead button');
 initial?.focus({preventScroll:true});if(initial?.tagName==='INPUT')initial.select();
}
const menu=html=>'<div class="menu">'+html+'</div>';
function option(a,k,leading,title,detail='',checked=false,more=''){
 const lookup=a==='source'||a==='sink'?' data-book="item:'+k+'"':'';
 return '<button class="option '+(checked?'checked':'')+'"'+lookup+act(a,k)+'>'+leading+'<span>'+esc(title)+(detail?'<div class="hint">'+esc(detail)+'</div>':'')+'</span>'+more+(checked?ico('check',16):'')+'</button>';
}
const explain=s=>'<p class="explain">'+esc(s)+'</p>';
function formBox(title,body,confirm,fn,button,extra=''){
 openBox(title,'<form><div class="block">'+body+'</div><div class="dialogActions">'+extra+'<div class="push"></div><button type="button" class="neutral" data-act="dismiss">Cancel</button><button type="submit" class="primary">'+esc(confirm)+'</button></div></form>',button);
 modalSubmit=fn;
}
layer.addEventListener('submit',e=>{e.preventDefault();if(!modalSubmit)return;const fn=modalSubmit;const data=new FormData(e.target);dismiss();fn(data)});
function quantityField(value){
 return '<input class="field" autofocus type="number" step="any" name="value" min="0" max="1000000000" required value="'+Number(value.toPrecision(14))+'">';
}
function naming(title,name,fn,confirm='Save'){
 formBox(title,'<label>Plan name<input class="field" name="name" autofocus required maxlength="70" pattern=".*\\S.*" value="'+esc(name)+'"></label>',confirm,d=>fn(d.get('name').trim()));
}
function plans(button){
 const rows=db.recent.map(i=>{
  const p=db.plans[i],count=p.targets.length,current=i===db.index;
  return '<div class="planRow"><button class="option"'+act('switch',i)+(current?' aria-current="true" autofocus':'')+'>'+
   planIcon(p,26)+'<span>'+esc(p.name)+'<span class="hint">'+count+' target'+(count===1?'':'s')+(db.link?.index===i?' · Linked':'')+'</span></span></button>'+
   iconButton('rename',i,'edit','Rename '+p.name)+iconButton('duplicate',i,'copy','Duplicate '+p.name)+
   iconButton('delete',i,'trash','Delete '+p.name,'danger')+'</div>';
 }).join('');
 openBox('Your plans',menu(rows),button,false,iconButton('new','','plus','New plan'));
}
function managePlan(action,index){
 const source=db.plans[index];
 if(action==='duplicate'){
  return naming('Duplicate plan',source.name.slice(0,65)+' copy',name=>create({...clone(source),name}),'Duplicate');
 }
 if(action==='rename'){
  return naming('Rename plan',source.name,name=>{
   if(index===db.index)change(next=>next.name=name);
   else{source.name=name;persist()}
  });
 }
 if(db.link?.index===index)return planSync.dialog('Unlink this plan before deleting it.');
 formBox('Delete plan?','<p>Delete <b>'+esc(source.name)+'</b> from '+(db.link?.workspace?'the synced workspace':'this browser')+'? This cannot be undone.</p>','Delete',()=>{
  db.plans.splice(index,1);
  if(db.link?.index>index)db.link.index--;
  db.recent=db.recent.filter(i=>i!==index).map(i=>i>index?i-1:i);
  if(!db.plans.length)db.plans.push(blank());
  if(index===db.index)return switchPlan(db.recent[0]??0);
  if(index<db.index)db.index--;
  persist();
 });
}
function files(button){
 openBox('File',menu(option('sync','',ico('sync'),'Sync workspace',db.link?.workspace?db.link.name:db.link?'One plan · '+db.plans[db.link.index].name:'All plans, layouts and research')+
 option('export','',ico('save'),'Export plan','Editable JSON file')+option('import','',ico('load'),'Import plan','Open a saved JSON file')+
 option('csv','',ico('layers'),'Export balance','Spreadsheet-ready CSV')+
 (db.unread.length?option('recover','',ico('save'),'Download older plans',db.unread.length+' with unavailable recipes or invalid data'):''))
 +menu(option('starter','diesel',mat('diesel',24),'Advanced diesel','72 diesel · byproduct recovery')+
 option('starter','steel',mat('steel',24),'Steelworks','72 steel')+
 option('starter','waste',mat('trash',24),'Waste recovery','Consume 144 waste')+
 option('starter','hub',mat('cp3',24),'Assembly hub','Parts, labs and maintenance')+
 option('help','',ico('help'),'How it works')),button,true);
}
function add(){
 let consume=false;
 openBox('Add product','<div class="seg direction"><button class="on" aria-pressed="true">Produce</button><button aria-pressed="false">Consume</button></div><label class="search">'+ico('search',19)+'<input autofocus type="search" autocomplete="off" placeholder="Product, recipe, machine or technology" aria-label="Search products"></label><div class="results" id="results"></div>');
 const selected=new Set(plan.targets.map(t=>t.p));
 const existing=Object.keys(result.balance);
 const items=Object.keys(products).filter(k=>!selected.has(k)).sort((a,b)=>{
  const tier=k=>result.imports.includes(k)?0:result.outputs.includes(k)?1:existing.includes(k)?2:3;
  return tier(a)-tier(b)||products[a].localeCompare(products[b]);
 });
 function list(q=''){
  const text=productQuery(q);
  const tokens=text.split(/\s+/);
  const routes=Object.fromEntries(items.map(p=>[p,targetOptions(p,consume)]));
  const hits=items.filter(k=>routes[k].length&&(!text||routes[k].some(id=>{
   const terms=(products[k]+' '+k+' '+recipeTerms(id)).toLowerCase();
   return tokens.every(t=>terms.includes(t));
  })));
  const score=k=>k===text||products[k].toLowerCase()===text?0:products[k].toLowerCase().startsWith(text)?1:2;
  hits.sort((a,b)=>score(a)-score(b)||(consume?Number(result.outputs.includes(b))-Number(result.outputs.includes(a)):0));
  $('results').innerHTML=hits.map(p=>{
   const key=consume?'-'+p:p,id=preferred(p,consume),choices=targetOptions(p,consume,true).length;
   const r=recipes[id],hint=r.name.toLowerCase()===products[p].toLowerCase()?machineName(r,choiceTier(id)):r.name;
   const quick='<button class="option" data-preview="recipe:'+id+':'+choiceTier(id)+'" data-book="item:'+p+'"'+act('addTarget',key)+'>'+mat(p,27)+'<span>'+esc(products[p])+
    '<div class="hint" data-book="'+(hint===r.name?'recipe:'+id:'item:'+p)+'">'+esc(hint)+'</div></span>'+ico('plus',16)+'</button>';
   if(choices===1)return quick;
   return '<div class="addRow">'+quick+'<button class="alternatives" data-book="item:'+p+'"'+act('alternatives',key)+' aria-label="Choose recipe for '+products[p]+'" aria-expanded="false">'+choices+' recipes '+down+'</button></div><div class="variants" hidden></div>';
  }).join('')||'<div class="empty">'+(filtering()?'No matching researched recipes. <button data-act="research">Check research</button>':'No more matching products in the catalog.')+'</div>';
  $('results').scrollTop=0;
 }
 list();const input=layer.querySelector('input');input.oninput=()=>list(input.value);
 refreshResearch=()=>{
  const results=$('results'),scroll=results.scrollTop;
  const key=results.querySelector('.alternatives[aria-expanded=true]')?.dataset.key;
  list(input.value);
  const expanded=key&&[...results.querySelectorAll('.alternatives')].find(b=>b.dataset.key===key);
  if(expanded)alternatives(key,expanded);
  results.scrollTop=scroll;
 };
 const buttons=layer.querySelectorAll('.direction button');
 buttons.forEach((button,i)=>button.onclick=()=>{
  consume=i===1;
  buttons.forEach(b=>{b.classList.toggle('on',b===button);b.setAttribute('aria-pressed',String(b===button))});
  list(input.value);input.focus();
 });
 searchHandler=e=>{
  const buttons=[...$('results').querySelectorAll('.option')].filter(n=>n.getClientRects().length),idx=buttons.indexOf(document.activeElement);
  if(e.key==='Enter'&&idx<0){e.preventDefault();buttons[0]?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();(buttons[idx+(e.key==='ArrowDown'?1:-1)]||input).focus();
  }
 };
}
function targetOptions(p,consume,includeLocked=false){
 const ids=consume?users[p]:makers[p].filter(id=>outputsFor(recipes[id],result.rows)[p]);
 return !includeLocked&&filtering()?ids.filter(id=>choiceTier(id)!==null):ids;
}
function preferred(p,consume=false){
 const options=targetOptions(p,consume);
 const allowed=id=>options.includes(id)?id:null;
 if(consume)return allowed(plan.sinks[p])||allowed(disposal[p])||options.find(id=>!Object.keys(recipes[id].o).length)||options.find(id=>result.rows.includes(id))||options[0];
 return allowed(plan.sources[p])||options.find(id=>result.rows.includes(id))||allowed(primary[p])||options[0];
}
// Locked rows are book links only. Keep them out of automatic recipe selection.
function recipeChoices(ids,renderChoice,query=''){
 const words=researchTerms(productQuery(query)).split(' ').filter(Boolean);
 let available='',locked='';
 for(const id of ids){
  const r=recipes[id],t=choiceTier(id);
  if(words.length){
   const materials=Object.keys({...r.i,...r.o}).map(p=>p+' '+products[p]);
   const text=researchTerms([recipeTerms(id,t===null?r.tiers:[t]),...materials].join(' '));
   if(!words.every(word=>text.includes(word)))continue;
  }
  if(t===null){
   locked+='<button class="option lockedRecipe" aria-haspopup="dialog" aria-description="Not researched · Open in recipe book" data-book="recipe:'+id+'">'+esc(r.name)+'</button>';
  }else available+=renderChoice(id,t);
 }
 return available+(locked?'<div class="lockedRecipes" role="group" aria-label="Recipes not researched">'+locked+'</div>':'');
}
function alternatives(key,button){
 const consume=key.startsWith('-'),p=consume?key.slice(1):key;
 const box=button.parentElement.nextElementSibling;
 const expand=box.hidden;
 layer.querySelectorAll('.variants').forEach(n=>n.hidden=true);
 layer.querySelectorAll('.alternatives').forEach(n=>n.setAttribute('aria-expanded','false'));
 if(!expand)return;
 box.innerHTML=recipeChoices(targetOptions(p,consume,true),(id,t)=>{
  const r=recipes[id];
  return '<button class="option" data-book="recipe:'+id+':'+t+'"'+act('addTarget',key+':'+id)+'>'+plant(id,34,t)+'<span>'+r.name+'<div class="hint">'+machineName(r,t)+'</div>'+formula(id,multiplier(id,t),true)+'</span>'+ico('plus')+'</button>';
 });
 box.hidden=false;button.setAttribute('aria-expanded','true');
 button.parentElement.scrollIntoView({block:'start'});
}
function addTarget(key){
 const consume=key.startsWith('-'),[p,selected]=(consume?key.slice(1):key).split(':');
 change(next=>{
  const id=selected||preferred(p,consume);
  attachChoice(next,id);
  next[consume?'sinks':'sources'][p]=id;
  const rate=consume?-recipes[id].i[p]:outputsFor(recipes[id],result.rows)[p];
  if(!rate)throw Error('The estimated feed contains no '+products[p].toLowerCase()+'.');
  next.targets.push({p,mode:'rate',value:rate*factor(next,id)});
 });
 const box=$('target-'+p+':rate');box?.focus();box?.select();
}
function formula(id,scale,named=false){
 const r=recipes[id];
 const items=(obj,out=false)=>Object.entries(obj).filter(([,q])=>q).map(([p,q])=>{
  const approx=out&&r.variable?.includes(p);
  return '<span data-book="item:'+p+'">'+mat(p,18)+(approx?'≈':'')+esc(fmt(q*scale))+(named?' '+products[p]:'')+'</span>';
 }).join('');
 const outputs=items(outputsFor(r,result.rows),true);
 if(named)return '<div class="flows"><div><b>In</b><div class="inout">'+(items(r.i)||'Extraction')+'</div></div><div><b>Out</b><div class="inout">'+(outputs||'Disposal')+'</div></div></div>';
 return '<div class="inout">'+(items(r.i)||'Extract')+ico('next',14)+(outputs||'Dispose')+'</div>';
}
function routePicker(side,p,button){
 const source=side==='sources',isTarget=plan.targets.some(t=>t.p===p&&targetSide(t)===side),id=plan[side][p];
 const options=targetOptions(p,!source,true);
 const b=result.balance[p];
 const signature=b?'Made '+fmt(b.made)+'  ·  Used '+fmt(b.used)+(b.need?'  ·  Target '+fmt(b.need):''):'';
 let content=explain(signature);
 if(!source&&b?.need>0)content+=explain('The target is reserved first. These recipes use any extra output.');
 if(!isTarget)content+=menu(option('route',side+':'+p+':',ico(source?'ins':'outs',20),source?'Import as needed':'Keep as output',source?'Import the remaining demand':'Leave surplus available for export',!id));
 function choices(query){
  return recipeChoices(options,(rid,t)=>{
   const r=recipes[rid];
   return '<button data-book="recipe:'+rid+':'+t+'" class="option '+(id===rid?'checked':'')+'"'+act('route',side+':'+p+':'+rid)+'>'+plant(rid,36,t)+'<span>'+esc(r.name)+'<div class="hint">'+esc(machineName(r,t))+'</div>'+formula(rid,multiplier(rid,t),true)+'</span>'+(id===rid?ico('check'):'')+'</button>';
  },query)||'<div class="empty">No matching recipes</div>';
 }
 const lens=options.length?'<button class="icon" id="filterRecipes" aria-label="Filter recipes" title="Filter recipes" aria-expanded="false" aria-controls="recipeFilter">'+ico('search',18)+'</button>':'';
 if(options.length){
  content+='<div class="line"><label class="search" id="recipeFilter" hidden><input type="search" autocomplete="off" placeholder="Filter recipes" aria-label="Filter recipes"></label>'+
   '<div class="menu" id="recipeChoices">'+choices('')+'</div></div>';
 }else content+=explain('No '+(source?'producer':'consumer')+' in this catalog.');
 const uses=result.rows.filter(id=>recipes[id].i[p]||result.yields[id][p]);
 if(uses.length){
  content+='<div class="line"><span class="eyebrow">In this plan</span></div><div class="formula">'+uses.map(id=>{
   const r=recipes[id],q=result.count[id]*factor(plan,id)*((result.yields[id][p]||0)-(r.i[p]||0));
   return '<div class="tinyrow" data-book="recipe:'+id+'"><span>'+r.name+'</span><b>'+(q>EPS?'+':'')+(r.variable?.includes(p)?'≈':'')+esc(fmt(q))+'</b></div>';
  }).join('')+'</div>';
 }
 openBox((source?'Supply ':'Use ')+products[p].replace(/^./,c=>c.toLowerCase()),content,button,false,lens);
 layer.querySelector('.dialogHead strong').dataset.book='item:'+p;
 if(!options.length)return;
 const toggle=$('filterRecipes'),filter=$('recipeFilter'),input=filter.querySelector('input'),list=$('recipeChoices');
 function update(){list.innerHTML=choices(input.value)}
 refreshResearch=update;
 toggle.onclick=()=>{
  filter.hidden=!filter.hidden;
  toggle.setAttribute('aria-expanded',String(!filter.hidden));
  if(filter.hidden){input.value='';update();toggle.focus()}
  else input.focus();
  place();
 };
 input.oninput=update;
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();toggle.click()}
  if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus()}
 };
}
function recipePicker(id,button){
 const links=result.links[id];
 if(links.length===1){const l=links[0];return routePicker(l.side,l.p,button)}
 openBox(recipes[id].name,explain('This recipe is shared. Choose which connection to change.')+menu(links.map(l=>option(l.side==='sources'?'source':'sink',l.p,mat(l.p),(l.side==='sources'?'Supply ':'Use ')+products[l.p].toLowerCase())).join('')),button);
 layer.querySelector('.dialogHead strong').dataset.book='recipe:'+id;
}
function route(key){
 const [side,p,id]=key.split(':'),old=plan[side][p];
 if(old===id)return;
 change(next=>{
  if(id){attachChoice(next,id);next[side][p]=id}else delete next[side][p];
  if(id&&next.targets.some(t=>t.p===p&&targetSide(t)===side&&t.mode==='count')){
   if(result.locked[id]&&result.locked[id]!==p)throw Error('Edit the rate for one of these shared targets first.');
   delete next.fixed[id];
  }
 });
}
function tierPicker(id,button){
 if(!id){
  const choices=[1,2,3,4,5].map(t=>option('tier',':'+t,ico('factory',21),'Tier '+roman[t],'',plan.tier===t)).join('');
  return openBox('Default machine tier',explain('Applies to all recipes without an override. The nearest available tier is used when necessary.')+menu(choices),button);
 }
 const r=recipes[id],alternatives=machineAlternatives(id,result).filter(other=>availableTiers(other).length);
 const choice=(rid,t)=>{
  const candidate=recipes[rid],same=rid===id,current=same&&(r.tiers.length===1||t===plan.tiers[id]);
  const key=same?id+':'+t:id+':'+rid+':'+t;
  const label=machineName(candidate,t);
  const v=candidate.variants[t];
  const detail=(alternatives.length?candidate.name+' · ':'')+fmt(v.kw)+' kW · '+machines[v.machine].workers+' workers';
  return '<button data-book="recipe:'+rid+':'+t+'" class="option'+(current?' checked':'')+'"'+(current?' aria-current="true"':'')+act(same?'tier':'replaceMachine',key)+'>'+
   plant(rid,34,t)+'<span>'+esc(label)+'<div class="hint">'+esc(detail)+'</div>'+formula(rid,multiplier(rid,t))+'</span>'+
   (current?ico('check',16):'')+'</button>';
 };
 const suggested=availableDefault(plan,id);
 let choices=r.tiers.length>1&&suggested!==null?option('tier',id+':0',ico('reset'),'Use default',machineName(r,suggested),!plan.tiers[id]&&tierFor(plan,id)===suggested):'';
 choices+=[id,...alternatives].map(rid=>availableTiers(rid).map(t=>choice(rid,t)).join('')).join('');
 openBox('Change machine',menu(choices||option('research','',ico('flask'),'Check research','No compatible machines researched')),button);
 refreshResearch=()=>tierPicker(id,button);
}
function replaceMachine(key){
 const [id,rid,t]=key.split(':');
 if(!machineAlternatives(id,result).includes(rid)||!availableTiers(rid).includes(Number(t)))return;
 change(next=>{
  for(const {side,p} of result.links[id])next[side][p]=rid;
  if(own(next.fixed,id))next.fixed[rid]=next.fixed[id];
  if(next.boosts?.[id])next.boosts[rid]=true;
  if(recipes[rid].tiers.length>1)next.tiers[rid]=Number(t);
  if(next.recipeOrder)next.recipeOrder=next.recipeOrder.map(k=>k===id?rid:k);
  if(next.layout)replacePositions(next.layout,id,rid);
  prune(next);
  preserveTargetCounts(next,id,rid);
 });
}
function fix(id,button){
 const locked=result.locked[id];
 formBox(recipes[id].name,'<label>Machines at full load'+quantityField(result.count[id])+'</label><p style="margin-top:10px">'+(locked?'This fixes gross '+(result.balance[locked].consume?'consumption':'production')+' of '+products[locked]+'.':'Fixing a count overrides automatic sizing. Any shortfall will appear above the plan.')+'</p>',
 'Fix count',d=>change(next=>{
  const value=Number(d.get('value'));
  const count=value===Number(result.count[id].toPrecision(14))?result.count[id]:value;
  if(locked)next.targets.find(t=>t.p===locked).value=count;
  else next.fixed[id]=count;
 }),button,'<button type="button" class="plain" data-act="auto" data-key="'+id+'">Automatic</button>');
 layer.querySelector('.dialogHead strong').dataset.book='recipe:'+id;
}
function sourceList(){
 const rows=recipeRows(plan,result.rows).map(id=>{
  const r=recipes[id],v=r.variants[tierFor(plan,id)];
  return '<div class="sourceRow" data-book="recipe:'+id+'"><span>'+r.name+'<br><small>'+r.proto+'</small></span><small>'+(plan.boosts?.[id]?fmt(boostCost(plan,id))+' Unity / month':fmt(v.kw)+' kW')+' · '+machines[v.machine].workers+' workers</small></div>';
 }).join('');
 openBox('Recipe data','<div class="block"><p>Captain of Industry '+game.version+' · build '+game.build+' · '+game.difficulty+' difficulty</p>'+
  '<p>'+Object.keys(recipes).length+' recipes and '+Object.keys(machines).length+' machines from the game’s wiki export. Game data and icons © MaFi Games.</p>'+
  '<p>Power and staffing assume all installed machines run at full load. ≈ marks estimated recycling yields at '+recoveryPercent+'% recovery. Materials without a recipe are external supplies.</p>'+rows+'</div>');
}
function help(){
 const feedback='<a class="feedback" href="https://github.com/amueller-89/CaptainsDesk/issues/new" target="_blank" rel="noopener noreferrer" title="Open a public issue on GitHub">Feedback / bug report'+ico('external',15)+'</a>';
 const steps=[
  ['Set a target','Add product','Press / and choose a product.'],
  ['Set net output','Edit Rate','Enter production minus use per 60 seconds.'],
  ['Consume a product','Set a negative rate','Enter −12 to consume 12 more than you make.'],
  ['Supply an input','Pick a producer','Click an ingredient and choose a recipe.'],
  ['Use a surplus','Pick a consumer','Click an output and choose a recipe.'],
  ['Change machines','Switch tiers','Click the machine name below a recipe.'],
  ['Fix machine count','Set a quantity','Click a machine count and choose Fix count.'],
  ['Find recipes','Open Recipe book','Right-click an item, recipe or machine.'],
  ['Find a technology','Open Research','Right-click a technology in the recipe book.'],
  ['Filter recipes','Select technologies','In Research, check the technologies you have.'],
  ['Unlock a recipe','Open its research','Check the box beside each required technology’s title.'],
  ['Arrange machines','Move or rotate','In Layout, drag a selection or press R to rotate.'],
  ['Split a flow','Copy a marker','Select a source or sink in Layout and press D.'],
  ['Export buildings','Generate blueprint','Copy the code in Layout and press F4 in game.'],
  ['Save a backup','File → Export plan','Save the current plan as a JSON file.'],
  ['Sync workspace','File → Sync workspace','Open the same private Drive file on both computers.']
 ];
 openBox('How to plan','<table class="planGuide"><thead><tr><th scope="col">Goal</th><th scope="col">Action</th><th scope="col">How</th></tr></thead><tbody>'+
  steps.map(([goal,action,how])=>'<tr><th scope="row">'+esc(goal)+'</th><td>'+esc(action)+'</td><td>'+esc(how)+'</td></tr>').join('')+
  '</tbody></table>',null,false,feedback);
}
function download(csv){
 let data;
 if(csv){
  const grid=[['Material','Made / 60 s','Used / 60 s','Target / 60 s','Imported / 60 s','Net output / 60 s','Shortfall','Unprocessed surplus or unmet consumption','Overconsumption']];
  for(const [k,b] of Object.entries(result.balance))grid.push([products[k]+(b.estimate?' (estimated)':''),...[b.made,b.used,b.need,b.shortage?0:b.input,Math.max(0,b.made-b.used),b.shortage,b.left,b.over].map(plain)]);
  grid.push([],['Recipe','Machine','Tier','Full-load equivalents','Machines','Boost','Unity / month']);
  for(const id of recipeRows(plan,result.rows)){
   const r=recipes[id],t=tierFor(plan,id);
   const n=Math.ceil(result.count[id]-EPS),boost=plan.boosts?.[id];
   grid.push([r.name,buildingName(r,t),tierText(r,t),plain(result.count[id]),n,boost?'Yes':'No',boost?n*boostCost(plan,id):0]);
  }
  data=grid.map(row=>row.join(',')).join('\r\n');
 }else data=JSON.stringify({format:fileFormat,version:game.version,plan},null,2);
 saveFile(data,(plan.name.replace(/[^\p{L}\p{N} -]/gu,'')||'captains-desk')+(csv?'.csv':'.json'),csv?'text/csv':'application/json');
}
function saveFile(data,name,type){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$('upload').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>500000)throw Error('File too large.');
  const saved=JSON.parse(await file.text());
  if(saved.format!==fileFormat&&!/^coi-planner-[a-z]+-1$/.test(saved.format))throw Error("Expected an exported Captain's Desk JSON file.");
  create(validate(saved.plan,saved.version!==game.version));toast('Imported as a new plan');
 }catch(err){toast('Import failed. '+err.message)}
};
async function showBlueprint(name,layout){
 const items=layout.filter(a=>!a.kind);
 const {w,h}=bounds(items);
 let code;
 try{code=await encodeBlueprint(name,items)}
 catch(err){toast('Blueprint failed. '+err.message);return}
 openBox('Buildings only','<div class="block"><p>'+items.length+' building'+(items.length===1?'':'s')+' · '+w+' × '+h+' tiles</p>'+
  (items.some(a=>plan.boosts?.[a.id])?'<p>Enable boosts in game after importing.</p>':'')+
  '<textarea id="blueprintString" class="field" rows="4" aria-label="Blueprint string" readonly spellcheck="false"></textarea>'+
  '<p>In game, press F4 and choose <b>Import from string</b>.</p></div>'+
  '<div class="dialogActions"><button class="neutral" id="saveBlueprint">Save .txt</button>'+
  '<button class="primary" autofocus id="copyBlueprint">'+ico('copy')+'Copy string</button></div>');
 const field=$('blueprintString');
 field.value=code;
 field.onclick=()=>field.select();
 $('copyBlueprint').onclick=async()=>{
  try{await navigator.clipboard.writeText(code);toast('Blueprint copied')}
  catch{field.focus();field.select();toast('String selected. Press Ctrl+C or ⌘C to copy.')}
 };
 $('saveBlueprint').onclick=()=>saveFile(code,(name.replace(/[^\p{L}\p{N} -]/gu,'')||'blueprint')+'.txt','text/plain');
}
function action(a,k,button){
 switch(a){
 case 'research':return researchDialog();
 case 'plans':return plans(button);
 case 'new':return naming('New plan','',name=>{boardUI.show(false);create(blank(name,plan.tier));add()},'Create');
 case 'rename':case 'duplicate':case 'delete':return managePlan(a,Number(k));
 case 'files':return files(button);
 case 'sync':return planSync.dialog();
 case 'syncAction':return planSync.action(k);
 case 'help':return help();
 case 'sources':return sourceList();
 case 'add':return add();
 case 'alternatives':return alternatives(k,button);
 case 'source':return routePicker('sources',k,button);
 case 'sink':return routePicker('sinks',k,button);
 case 'recipe':return recipePicker(k,button);
 case 'default':return tierPicker('',button);
 case 'machine':return tierPicker(k,button);
 case 'boost':return change(next=>{
  if(!boostCost(next,k))return;
  if(next.boosts?.[k])delete next.boosts[k];
  else (next.boosts??={})[k]=true;
 });
 case 'fix':return fix(k,button);
 }
 dismiss(false);
 switch(a){
 case 'undo':case 'redo':return travel(a==='undo');
 case 'starter':return create(starters[k]());
 case 'recover':return saveFile(JSON.stringify(db.unread,null,2),'older-plans.json','application/json');
 case 'switch':if(Number(k)!==db.index)switchPlan(Number(k));return;
 case 'export':case 'csv':return download(a==='csv');
 case 'import':return $('upload').click();
 case 'addTarget':return addTarget(k);
 case 'route':return route(k);
 case 'replaceMachine':return replaceMachine(k);
 case 'disconnect':return change(next=>{
  next.targets=next.targets.filter(t=>targetRecipe(next,t)!==k);
  for(const {side,p} of result.links[k])delete next[side][p];
 });
 case 'remove':return change(next=>{
  if(consuming(next.targets.find(t=>t.p===k)))delete next.sinks[k];
  next.targets=next.targets.filter(t=>t.p!==k);
 });
 case 'more':case 'less':return change(next=>{
  const [p,mode]=k.split(':'),t=next.targets.find(t=>t.p===p);
  const value=targetValue(t,mode)+(a==='more'?1:-1);
  setTarget(next,p,mode,plain(Math.min(1e9,Math.max(mode==='rate'?-1e9:0,value))));
 });
 case 'tier':return change(next=>{
  const [id,v]=k.split(':'),t=Number(v);
  if(id&&recipes[id].tiers.length===1)return;
  if(!id){
   next.tier=t;
   if(filtering())for(const rid of result.rows){
    if(own(plan.tiers,rid))continue;
    if(availableDefault(next,rid)!==null)applyAvailableDefault(next,rid);
    else if(tierFor(next,rid)!==tierFor(plan,rid))next.tiers[rid]=tierFor(plan,rid);
   }
  }else if(!t)applyAvailableDefault(next,id);
  else if(availableTiers(id).includes(t))next.tiers[id]=t;
  preserveTargetCounts(next);
 });
 case 'auto':return change(next=>{
  const t=next.targets.find(t=>t.p===result.locked[k]);
  if(t)setTarget(next,t.p,'rate',unlockedRate(t));
  else delete next.fixed[k];
 });
 }
}
document.addEventListener('click',e=>{
 if(e.target===layer){dismiss();return}
 const lookup=e.target.closest('#tip[data-book],#techInfo button[data-book],.lockedRecipe');
 if(lookup){recipeBook.open(bookTarget(e.target));return}
 const btn=e.target.closest('button[data-act]');if(!btn)return;
 if(btn.dataset.act==='dismiss'){dismiss();return}
 action(btn.dataset.act,btn.dataset.key||'',btn);
});
document.addEventListener('keydown',e=>{
 if(dragRow){if(e.key==='Escape')stopReorder();return}
 if(!layer.hidden){
  if(e.key==='Escape'){e.preventDefault();dismiss();return}
  if(e.key==='Tab'){
   const list=[...layer.querySelectorAll('button:not(:disabled),a[href],input,textarea')],first=list[0],last=list.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
  searchHandler?.(e);return;
 }
 if(e.target.matches('input')){
  if(e.key==='Enter')e.target.blur();
  if(e.key==='Escape'&&edit){plan=edit.start;db.plans[db.index]=plan;if(edit.recorded)historyBack.pop();edit=null;e.target.blur();persist();render()}
  return;
 }
 if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  if(e.defaultPrevented||e.isComposing||e.target===keyboardFocus||e.target.isContentEditable||e.target.matches('textarea,select'))return;
  e.preventDefault();
  if(!e.repeat&&!boardUI.busy())$($('layout').hidden?'layoutTab':'productionTab').click();
  return;
 }
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(!e.shiftKey)}
 if(e.key==='/'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();boardUI.show(false);add()}
});
window.addEventListener('resize',()=>{hideTip();if(anchor)place()});
// The tabs wrap to a second line on narrow screens.
const header=document.querySelector('header');
new ResizeObserver(([entry])=>{
 document.documentElement.style.setProperty('--header-height',entry.contentRect.height+'px');
}).observe(header);
installArt();
document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=ico(n.dataset.icon));
render();
