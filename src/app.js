'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x>0&&x<.001?'<0.001':Number(x.toFixed(3)).toLocaleString('en-US',{maximumFractionDigits:3});
const plain=x=>Number(x.toFixed(8));
const clone=obj=>JSON.parse(JSON.stringify(obj));
const storeKey='coi.factory.standalone.v1';
let db,plan,result,historyBack=[],historyNext=[],anchor,noticeTimer,edit,searchHandler,modalSubmit;
function validate(input){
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
 for(const [id,q] of Object.entries(input.fixed||{})){
  if(!own(recipes,id)||!Number.isFinite(q)||q<0||q>1e9)throw Error('Invalid machine count');
  p.fixed[id]=q;
 }
 for(const t of input.targets){
  if(typeof t.p!=='string'||!own(p.sources,t.p)||p.targets.some(u=>u.p===t.p)||!['rate','count'].includes(t.mode)||!Number.isFinite(t.value)||t.value<0||t.value>1e9)throw Error('Invalid target');
  p.targets.push({p:t.p,value:t.value,mode:t.mode});
 }
 if(input.recipeOrder!==undefined){
  const ids=input.recipeOrder;
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!own(recipes,id))||new Set(ids).size!==ids.length)throw Error('Invalid recipe order');
  p.recipeOrder=ids.slice();
 }
 prune(p);
 const solved=solve(p);
 if(input.layout!==undefined){
  p.layout=checkPositions(input.layout);
  if(solved.installed<=layoutLimit)p.layout=positions(layoutFor(p,solved));
 }
 return p;
}
try{
 const saved=JSON.parse(localStorage.getItem(storeKey));
 if(saved&&saved.plans.length){
  const plans=saved.plans.map(validate);db={plans,index:plans[saved.index]?saved.index:0};
 }
}catch{$('storageNotice').hidden=false}
db??={plans:[example()],index:0};
plan=db.plans[db.index];
function persist(){
 try{localStorage.setItem(storeKey,JSON.stringify(db))}catch{$('storageNotice').hidden=false}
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
  if(next.layout&&solved.installed<=layoutLimit)next.layout=positions(layoutFor(next,solved));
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
 db.index=i;plan=db.plans[i];historyBack=[];historyNext=[];persist();render();
}
function create(p){db.plans.push(p);switchPlan(db.plans.length-1)}
function tip(s){return ' data-tip="'+esc(s)+'"'}
function act(a,k=''){return ' data-act="'+a+'" data-key="'+k+'"'}
function iconButton(a,k,icon,label,extra=''){
 return '<button class="icon '+extra+'"'+act(a,k)+tip(label)+' aria-label="'+esc(label)+'">'+ico(icon)+'</button>';
}
const down=ico('down',14);
function chooseButton(a,k,text,hint){
 const id=a==='source'?plan.sources[k]:k;
 return '<button class="choose" data-recipe="'+id+'"'+act(a,k)+tip(hint)+'><span>'+esc(text)+'</span>'+down+'</button>';
}
function targetValue(t,mode){
 if(t.mode===mode)return t.value;
 if(mode==='count')return result.count[plan.sources[t.p]];
 const b=result.balance[t.p];
 return Math.max(0,b.made-b.used);
}
function setTarget(next,p,mode,value){
 const id=next.sources[p],t=next.targets.find(t=>t.p===p);
 if(mode==='count'&&result.locked[id]&&result.locked[id]!==p){
  // A shared producer can only have one count. Keep the other product's net rate.
  const other=next.targets.find(t=>t.p===result.locked[id]);
  other.value=targetValue(other,'rate');other.mode='rate';
  toast(products[other.p]+' now uses its net rate because these products share a recipe.');
 }
 if(mode==='count'||t.mode==='count')delete next.fixed[id];
 t.mode=mode;t.value=value;
}
function preserveTargetCounts(next){
 const ids=new Set(next.targets.map(t=>next.sources[t.p]));
 if(!result.rows.some(id=>tierFor(next,id)!==tierFor(plan,id)))return;
 // Size the rest of the chain with the original target loads. A target
 // can also feed another target, so its net rate need not scale linearly.
 const fixed={...next.fixed};
 for(const id of ids)fixed[id]=result.count[id];
 const {balance}=solve({...next,fixed});
 for(const t of next.targets){
  if(t.mode==='count')continue;
  const before=result.balance[t.p],after=balance[t.p];
  const net=after.made-after.used;
  if(Math.abs(net-(before.made-before.used))>EPS)t.value=Math.max(0,Math.min(1e9,net));
 }
 // A rate alone cannot preserve a count if internal demand exceeds capacity.
 while(ids.size){
  const updated=solve(next);
  const changed=[...ids].filter(id=>Math.abs(updated.count[id]-result.count[id])>EPS);
  if(!changed.length)break;
  for(const id of changed){
   const t=next.targets.find(t=>next.sources[t.p]===id);
   t.mode='count';t.value=result.count[id];ids.delete(id);
  }
 }
}
function targetField(t,mode){
 const p=t.p,key=p+':'+mode,rate=mode==='rate',label=products[p]+(rate?' rate per 60 seconds':' machine count');
 const hint=rate?'Net output per 60 seconds after internal use':'Machines at full load, including internal demand';
 return '<label for="target-'+key+'"'+tip(hint)+'>'+(rate?'Rate / 60 s':'Machines')+'</label>'+
 '<div class="stepper"><button'+act('less',key)+' aria-label="Decrease '+label+'">'+ico('minus',14)+'</button>'+
 '<input id="target-'+key+'" data-amount="'+p+'" data-mode="'+mode+'" aria-label="'+label+'" type="number" step="any" min="0" max="1000000000">'+
 '<button'+act('more',key)+' aria-label="Increase '+label+'">'+ico('plus',14)+'</button></div>';
}
function targetRow(t){
 const p=t.p,id=plan.sources[p];
 return '<div class="target"><div class="product" data-material="'+p+'">'+mat(p,32)+'<span>'+products[p]+'</span></div>'+
 chooseButton('source',p,recipes[id].name,'Change recipe for '+products[p])+
 '<div class="qty">'+targetField(t,'rate')+targetField(t,'count')+'</div>'+
 iconButton('remove',p,'close','Remove '+products[p]+' target','danger')+'</div>';
}
function syncTargets(){
 for(const t of plan.targets)for(const mode of ['rate','count']){
  const input=$('target-'+t.p+':'+mode);
  if(input===edit?.input)continue;
  const value=targetValue(t,mode);
  input.value=t.mode===mode||value<.001?plain(value):Number(value.toFixed(3));
 }
}
function part(p,v,source){
 const side=source?'source':'sink',linked=!!plan[side+'s'][p];
 const info=result.balance[p],issue=source?info.shortage:info.left;
 const label=products[p]+' · '+fmt(v)+' / 60 s · '+(source?'Choose supply':'Choose use');
 return '<button data-material="'+p+'" class="part '+(issue?'issue':linked?'linked':'')+'"'+act(side,p)+tip(label)+' aria-label="'+esc(label)+'">'+mat(p,21)+esc(fmt(v))+ico(linked?'check':'plus',12)+'</button>';
}
function parts(id,source){
 const r=recipes[id],process=result.count[id]*factor(plan,id);
 return '<div class="stack '+(source?'inputs':'outputs')+'">'+(Object.entries(source?r.i:r.o).map(([p,v])=>part(p,v*process,source)).join('')||'<span class="unit">'+(source?'Extraction':'Disposal')+'</span>')+'</div>';
}
function processRow(id){
 const r=recipes[id],count=result.count[id],installed=Math.ceil(count-EPS),locked=result.locked[id]||own(plan.fixed,id);
 const usage=installed?Math.round(100*count/installed+EPS)+'%':'Idle';
 const tier=tierText(r,tierFor(plan,id));
 const machine=r.tiers.length>1?'<button class="machine '+(plan.tiers[id]?'override':'')+'"'+act('machine',id)+tip('Choose machine tier for '+r.name)+'><span>'+machines[r.m]+'</span>'+(tier?'<b>'+tier+'</b>':'')+down+'</button>':
  '<div class="machine"><span>'+machineName(r,tierFor(plan,id))+'</span></div>';
 const goals=plan.targets.filter(t=>plan.sources[t.p]===id).map(t=>products[t.p]);
 const disconnect='Disconnect '+r.name+(goals.length?' and remove '+(goals.length===1?'target ':'targets ')+goals.join(', '):'');
 const handle=result.rows.length<2?plant(id,40):
  '<button class="reorder" aria-label="Reorder '+esc(r.name)+'" aria-keyshortcuts="ArrowUp ArrowDown"'+tip('Drag to reorder · ↑ / ↓')+'>'+plant(id,40)+'</button>';
 return '<div class="gridrow" data-recipe="'+id+'"><div class="entry">'+handle+'<div>'+
 chooseButton('recipe',id,r.name,'Change recipe or disconnect')+
 machine+'</div></div>'+
 '<div class="count"><button'+act('fix',id)+' class="'+(locked?'locked':'')+'" aria-label="Set machine count for '+r.name+'"'+tip((locked?'Fixed':'Automatic')+' · '+installed+' built · '+usage+' average load')+'>'+esc(fmt(count))+(locked?ico('lock',13):'')+'</button>'+
 '<span class="util">'+(installed&&count<installed-EPS?installed+' at '+usage:locked?'Fixed':installed?'100%':'Idle')+'</span></div>'+
 parts(id,true)+'<span class="arrow">'+ico('next',16)+'</span>'+parts(id,false)+
 iconButton('disconnect',id,'close',disconnect,'disconnect danger')+'</div>';
}
function balanceRow(p,input){
 const b=result.balance[p],goal=b.goal;
 const total=input?b.input:Math.max(0,b.made-b.used);
 const hint=input?'Choose a recipe for '+products[p]:goal&&!b.need?'Net after internal consumption · '+fmt(b.used)+' used':goal?'Target '+fmt(b.need)+(b.excess?' · Extra '+fmt(b.excess):'')+' · Choose a use for surplus':'Use surplus '+products[p];
 return '<button data-material="'+p+'" class="balanceRow"'+act(input?'source':'sink',p)+tip(hint)+'>'+mat(p,23)+'<span>'+products[p]+'</span>'+
 (goal?'<small>'+(b.shortage?'Short':b.need&&b.excess?'+'+esc(fmt(b.excess)):'Target')+'</small>':'')+'<span class="num">'+esc(fmt(total))+'</span>'+ico('plus',15)+'</button>';
}
function group(keys,input){
 return '<div class="subhead '+(input?'':'output')+'"><h3>'+ico(input?'ins':'outs',18)+(input?'Inputs':'Outputs')+'</h3><small>'+keys.length+'</small></div><div class="balanceList">'+
 (keys.map(p=>balanceRow(p,input)).join('')||'<p>'+(input?'No external inputs':'No net outputs')+'</p>')+'</div>';
}
function calculate(){
 stopReorder();clearTrace();
 result=solve(plan);syncTargets();
 const {rows,issues,installed,machines:load}=result;
 $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;
 $('problem').innerHTML=issues.length?ico('alert')+'<b>Check balance</b>'+issues.map(k=>{
  const b=result.balance[k],id=plan[b.shortage?'sources':'sinks'][k];return '<button'+(result.locked[id]||own(plan.fixed,id)?act('fix',id):act(b.shortage?'source':'sink',k))+'>'+products[k]+' · '+esc(fmt(b.shortage||b.left))+(b.shortage?' short':' unhandled')+'</button>';
 }).join(''):'';
 const verified=rows.filter(id=>recipes[id].url).length;
 $('dataMode').textContent=!rows.length?'Recipe data':!verified?'Sample data':verified===rows.length?'Wiki rates':'Mixed rates';
 $('dataMode').classList.toggle('wiki',!!verified&&verified===rows.length);
 $('rowCount').textContent=rows.length;
 $('chain').innerHTML=rows.length?'<div class="gridrow labels"><span>Recipe &amp; machine</span><span>Machines</span><span>Inputs / 60 s</span><span></span><span>Outputs / 60 s</span></div>'+recipeRows(plan,rows).map(processRow).join(''):
 '<div class="empty"><b>No recipes yet</b>Add a product above to start a production chain.</div>';
 $('total').hidden=!rows.length;
 $('total').innerHTML=ico('factory',17)+'<span><b>'+installed+'</b> machines to build</span><span class="push"></span><span'+tip('Total machine equivalents before rounding each recipe up.')+'><b>'+esc(fmt(load))+'</b> at full load</span>';
 $('summary').innerHTML=group(result.imports,true)+group(result.outputs,false);
}
function render(){
 hideTip();
 document.title=plan.name+" · Captain's Desk";
 $('name').textContent=plan.name;
 $('default').innerHTML='Default <b>Tier '+roman[plan.tier]+'</b>'+down;
 $('targets').innerHTML=plan.targets.map(targetRow).join('')||'<div class="empty">Choose a product, then set its output rate or machine count.</div>';
 calculate();
 if(!$('layout').hidden)boardUI.refresh();
}
function finishEdit(){
 if(!edit)return;
 if(edit.recorded&&plan.layout&&result.installed<=layoutLimit){
  plan.layout=positions(layoutFor(plan,result));persist();
 }
 edit=null;syncTargets();
}
document.addEventListener('focusin',e=>{
 const input=e.target,p=input.dataset.amount;
 if(!p)return;
 edit={input,start:clone(plan),recorded:false};input.select();
});
document.addEventListener('focusout',e=>{if(e.target.dataset.amount)finishEdit()});
document.addEventListener('input',e=>{
 const input=e.target,p=input.dataset.amount;
 if(!p||!input.validity.valid||input.value==='')return;
 if(edit&&!edit.recorded){remember(edit.start);edit.recorded=true}
 setTarget(plan,p,input.dataset.mode,Number(input.value));
 calculate();persist();
});
// Reorder a view of the recipe list. Commit once on drop for a single undo step.
function reorderRecipe(from,to){
 const order=recipeRows(plan,result.rows).slice();
 if(from===to||to<0||to>=order.length)return;
 order.splice(to,0,order.splice(from,1)[0]);
 change(next=>{next.recipeOrder=order});
}
const chain=$('chain');
let dragRow=null;
chain.addEventListener('keydown',e=>{
 if(dragRow||!e.target.matches('.reorder')||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 const id=e.target.closest('.gridrow').dataset.recipe,from=recipeRows(plan,result.rows).indexOf(id);
 reorderRecipe(from,from+(e.key==='ArrowUp'?-1:1));
 const handle=chain.querySelector('[data-recipe="'+id+'"] .reorder');
 handle.focus({preventScroll:true});handle.scrollIntoView({block:'nearest'});
});
chain.addEventListener('pointerdown',e=>{
 const handle=e.target.closest('.reorder');
 if(!handle||e.button!==0||dragRow)return;
 e.preventDefault();finishEdit();hideTip();clearTrace();
 const row=handle.closest('.gridrow'),rows=[...chain.querySelectorAll('.gridrow[data-recipe]')];
 const from=rows.indexOf(row),boxes=rows.map(n=>n.getBoundingClientRect());
 dragRow={row,rows,from,to:from,boxes,start:e.clientY,y:e.clientY,scroll:window.scrollY,pointer:e.pointerId};
 chain.setPointerCapture(e.pointerId);
});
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
 const edge=56,delta=Math.min(0,d.y-edge)||Math.max(0,d.y-innerHeight+edge);
 if(!delta)return;
 const before=window.scrollY;
 window.scrollBy(0,Math.sign(delta)*Math.min(18,Math.ceil(Math.abs(delta)/3)));
 if(window.scrollY!==before){previewOrder();d.frame=requestAnimationFrame(scrollOrder)}
}
chain.addEventListener('pointermove',e=>{
 const d=dragRow;
 if(!d||d.pointer!==e.pointerId)return;
 d.y=e.clientY;
 if(!d.active){
  if(Math.abs(d.y-d.start)<4)return;
  d.active=true;chain.classList.add('sorting');d.row.classList.add('lifted');
 }
 previewOrder();
 if(!d.frame)d.frame=requestAnimationFrame(scrollOrder);
});
function stopReorder(drop=false){
 const d=dragRow;if(!d)return;
 dragRow=null;
 if(d.frame)cancelAnimationFrame(d.frame);
 if(chain.hasPointerCapture(d.pointer))chain.releasePointerCapture(d.pointer);
 chain.classList.remove('sorting');d.row.classList.remove('lifted');
 for(const n of d.rows)n.style.transform='';
 if(drop&&d.active)reorderRecipe(d.from,d.to);
}
chain.addEventListener('pointerup',e=>{
 if(dragRow?.pointer!==e.pointerId)return;
 if(dragRow.active){dragRow.y=e.clientY;previewOrder()}
 stopReorder(true);
});
for(const type of ['pointercancel','lostpointercapture'])chain.addEventListener(type,e=>{
 if(dragRow?.pointer===e.pointerId)stopReorder();
});
window.addEventListener('blur',()=>stopReorder());
window.addEventListener('resize',()=>stopReorder());
function showTip(el){
 hideTip();
 const div=document.createElement('div');div.id='tip';div.textContent=el.dataset.tip;
 document.body.append(div);const b=el.getBoundingClientRect();
 div.style.left=Math.max(6,Math.min(innerWidth-div.offsetWidth-6,b.left+b.width/2-div.offsetWidth/2))+'px';
 div.style.top=(b.top>div.offsetHeight+12?b.top-div.offsetHeight-7:b.bottom+7)+'px';
}
function hideTip(){$('tip')?.remove()}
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
  else if(r&&own(r.o,p))n.classList.add('trace-out');
 });
}
document.addEventListener('pointerover',e=>{
 if(e.pointerType!=='mouse'||dragRow)return;
 traceAt(e.target);
 const el=e.target.closest('[data-tip]');
 if(el&&!el.contains(e.relatedTarget))showTip(el);
});
document.addEventListener('pointerout',e=>{
 if(e.pointerType==='mouse'&&!dragRow)traceAt(e.relatedTarget);
 const el=e.target.closest('[data-tip]');if(el&&!el.contains(e.relatedTarget))hideTip();
});
document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))traceAt(e.target)});
document.addEventListener('focusout',clearTrace);
window.addEventListener('blur',()=>{clearTrace();hideTip()});
window.addEventListener('scroll',hideTip,true);
const layer=$('layer');
let focusReturn;
function dismiss(restore=true){
 layer.hidden=true;layer.innerHTML='';anchor=null;modalSubmit=null;searchHandler=null;hideTip();
 if(restore&&focusReturn?.isConnected)focusReturn.focus({preventScroll:true});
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
function openBox(title,body,button=null,slim=false){
 hideTip();clearTrace();
 if(layer.hidden)focusReturn=button||document.activeElement;
 if(button&&layer.contains(button))button=anchor;
 anchor=innerWidth>=650&&innerHeight>=490&&button?.isConnected?button:null;
 searchHandler=null;modalSubmit=null;
 layer.className=anchor?'':'modal';layer.hidden=false;
 layer.innerHTML='<div class="dialog '+(anchor?'pop ':'')+(slim?'slim':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="dialogHead"><strong>'+esc(title)+'</strong>'+iconButton('dismiss','','close','Close')+'</div>'+body+'</div>';
 place();
 const initial=layer.querySelector('[autofocus]')||layer.querySelector('.checked')||layer.querySelector('.option,.dialogHead button');
 initial?.focus({preventScroll:true});if(initial?.tagName==='INPUT')initial.select();
}
const menu=html=>'<div class="menu">'+html+'</div>';
function option(a,k,leading,title,detail='',checked=false,more=''){
 return '<button class="option '+(checked?'checked':'')+'"'+act(a,k)+'>'+leading+'<span>'+esc(title)+(detail?'<div class="hint">'+esc(detail)+'</div>':'')+'</span>'+more+(checked?ico('check',16):'')+'</button>';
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
 openBox('Your plans',menu(db.plans.map((p,i)=>option('switch',i,ico('folder'),p.name,p.targets.length+' target'+(p.targets.length===1?'':'s'),i===db.index)).join(''))+
 menu(option('new','',ico('plus'),'New plan')+option('rename','',ico('edit'),'Rename current plan')+option('duplicate','',ico('copy'),'Duplicate current plan')+
 option('delete','',ico('trash'),'Delete current plan')),button);
}
function files(button){
 openBox('File',menu(option('export','',ico('save'),'Export plan','Editable JSON file')+option('import','',ico('load'),'Import plan','Open a saved JSON file')+
 option('csv','',ico('layers'),'Export balance','Spreadsheet-ready CSV'))+menu(option('starter','steel',ico('factory'),'Steelworks','Wiki · 96 steel / 60 s')+
 option('starter','hub',ico('network'),'Assembly hub','Wiki · parts, labs and maintenance')+
 option('demo','',ico('reset'),'Advanced diesel','Sample recipes')+
 option('help','',ico('help'),'How it works')),button,true);
}
function add(){
 openBox('Add product','<label class="search">'+ico('search',19)+'<input autofocus type="search" autocomplete="off" placeholder="Find a product or recipe" aria-label="Search products"></label><div class="results" id="results"></div>');
 const selected=new Set(plan.targets.map(t=>t.p));
 const existing=Object.keys(result.balance);
 const items=Object.keys(products).filter(k=>makers[k].length&&!selected.has(k)).sort((a,b)=>{
  const tier=k=>result.imports.includes(k)?0:result.outputs.includes(k)?1:existing.includes(k)?2:3;
  return tier(a)-tier(b)||products[a].localeCompare(products[b]);
 });
 function list(q=''){
  const text=productQuery(q);
  const tokens=text.split(/\s+/);
  const hits=items.filter(k=>tokens.every(t=>[products[k],k,...makers[k].map(id=>recipes[id].name)].join(' ').toLowerCase().includes(t)));
  const score=k=>k===text||products[k].toLowerCase()===text?0:products[k].toLowerCase().startsWith(text)?1:2;
  hits.sort((a,b)=>score(a)-score(b));
  $('results').innerHTML=hits.map(p=>{
   const id=preferred(p),choices=catalogIds(makers[p],result.rows).length;
   const quick=option('addTarget',p,mat(p,27),products[p],recipes[id].name+(recipes[id].url?'':' · Sample'),false,ico('plus',16));
   if(choices===1)return quick;
   return '<div class="addRow">'+quick+'<button class="alternatives"'+act('alternatives',p)+' aria-label="Choose recipe for '+products[p]+'" aria-expanded="false">'+choices+' recipes '+down+'</button></div><div class="variants" hidden></div>';
  }).join('')||'<div class="empty">No more matching products in the catalog.</div>';
  $('results').scrollTop=0;
 }
 list();const input=layer.querySelector('input');input.oninput=()=>list(input.value);
 searchHandler=e=>{
  const buttons=[...$('results').querySelectorAll('.option')].filter(n=>n.getClientRects().length),idx=buttons.indexOf(document.activeElement);
  if(e.key==='Enter'&&idx<0){e.preventDefault();buttons[0]?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();(buttons[idx+(e.key==='ArrowDown'?1:-1)]||input).focus();
  }
 };
}
function preferred(p){
 return plan.sources[p]||makers[p].find(id=>result.rows.includes(id))||primary[p]||makers[p][0];
}
function alternatives(p,button){
 const box=button.parentElement.nextElementSibling;
 const expand=box.hidden;
 layer.querySelectorAll('.variants').forEach(n=>n.hidden=true);
 layer.querySelectorAll('.alternatives').forEach(n=>n.setAttribute('aria-expanded','false'));
 if(!expand)return;
 box.innerHTML=catalogIds(makers[p],result.rows).map(id=>{
  const r=recipes[id],t=tierFor(plan,id);
  return '<button class="option"'+act('addTarget',p+':'+id)+'>'+plant(id,34)+'<span>'+r.name+'<div class="hint">'+machineName(r,t)+(r.url?' · Wiki':' · Sample')+'</div>'+formula(id,multiplier(id,t),true)+'</span>'+ico('plus')+'</button>';
 }).join('');
 box.hidden=false;button.setAttribute('aria-expanded','true');
 button.parentElement.scrollIntoView({block:'start'});
}
function addTarget(key){
 const [p,selected]=key.split(':');
 change(next=>{
  const id=selected||preferred(p);
  next.sources[p]=id;
  next.targets.push({p,mode:'rate',value:recipes[id].o[p]*factor(next,id)});
 });
 const box=$('target-'+p+':rate');box.focus();box.select();
}
function formula(id,scale,named=false){
 const r=recipes[id];
 const items=obj=>Object.entries(obj).map(([p,q])=>'<span title="'+products[p]+'">'+mat(p,18)+esc(fmt(q*scale))+(named?' '+products[p]:'')+'</span>').join('');
 if(named)return '<div class="flows"><div><b>In</b><div class="inout">'+(items(r.i)||'Extraction')+'</div></div><div><b>Out</b><div class="inout">'+(items(r.o)||'Disposal')+'</div></div></div>';
 return '<div class="inout">'+(items(r.i)||'Extract')+ico('next',14)+(items(r.o)||'Dispose')+'</div>';
}
function routePicker(side,p,button){
 const source=side==='sources',isTarget=plan.targets.some(t=>t.p===p),id=plan[side][p];
 const options=catalogIds(source?makers[p]:users[p],result.rows);
 const b=result.balance[p];
 const signature=b?'Made '+fmt(b.made)+'  ·  Used '+fmt(b.used)+(b.need?'  ·  Target '+fmt(b.need):'')+'  / 60 s':'';
 let content=explain(signature);
 if(!source&&b?.need)content+=explain('The target is reserved first. These recipes use any extra output.');
 if(!source||!isTarget)content+=menu(option('route',side+':'+p+':',ico(source?'ins':'outs',20),source?'Import as needed':'Keep as output',source?'Import the remaining demand':'Leave surplus available for export',!id));
 if(options.length){
  content+='<div class="line"><span class="eyebrow">One machine · per 60 s</span></div>'+menu(options.map(rid=>{
   const r=recipes[rid],t=tierFor(plan,rid);
   return '<button class="option '+(id===rid?'checked':'')+'"'+act('route',side+':'+p+':'+rid)+'>'+plant(rid,36)+'<span>'+r.name+'<div class="hint">'+machineName(r,t)+(r.url?' · Wiki':' · Sample')+'</div>'+formula(rid,multiplier(rid,t),true)+'</span>'+(id===rid?ico('check'):'')+'</button>';
  }).join(''));
 }else content+=explain('No '+(source?'producer':'consumer')+' in this catalog.');
 const uses=result.rows.filter(id=>recipes[id].i[p]||recipes[id].o[p]);
 if(uses.length){
  content+='<div class="line"><span class="eyebrow">In this plan</span></div><div class="formula">'+uses.map(id=>{
   const r=recipes[id],q=result.count[id]*factor(plan,id)*((r.o[p]||0)-(r.i[p]||0));
   return '<div class="tinyrow"><span>'+r.name+'</span><b>'+(q>EPS?'+':'')+esc(fmt(q))+'</b></div>';
  }).join('')+'</div>';
 }
 openBox((source?'Supply ':'Use ')+products[p].replace(/^./,c=>c.toLowerCase()),content,button);
}
function recipePicker(id,button){
 const links=result.links[id];
 if(links.length===1){const l=links[0];return routePicker(l.side,l.p,button)}
 openBox(recipes[id].name,explain('This recipe is shared. Choose which connection to change.')+menu(links.map(l=>option(l.side==='sources'?'source':'sink',l.p,mat(l.p),(l.side==='sources'?'Supply ':'Use ')+products[l.p].toLowerCase())).join('')),button);
}
function route(key){
 const [side,p,id]=key.split(':'),old=plan[side][p];
 if(old===id)return;
 change(next=>{
  if(id)next[side][p]=id;else delete next[side][p];
  if(side==='sources'&&id&&next.targets.some(t=>t.p===p&&t.mode==='count')){
   if(result.locked[id]&&result.locked[id]!==p)throw Error('Edit the rate for one of these shared targets first.');
   delete next.fixed[id];
  }
 });
}
function tierPicker(id,button){
 const r=recipes[id],allowed=r?r.tiers:[1,2,3,4,5],selected=r?plan.tiers[id]:plan.tier;
 let choices=r?option('tier',id+':0',ico('reset'),'Use default',machineName(r,tierFor({...plan,tiers:{}},id)),!selected):'';
 choices+=allowed.map(t=>option('tier',id+':'+t,r?plant(id,34):ico('factory',21),r?machineName(r,t):'Tier '+roman[t],r?(r.url?'Wiki · per 60 s':'Sample · per 60 s'):'',selected===t,r?formula(id,multiplier(id,t)):'')).join('');
 openBox(r?'Machine tier':'Default machine tier',explain(r?'Changing this machine overrides the plan default.':'Applies to all recipes without an override. The nearest available tier is used when necessary.')+menu(choices),button);
}
function fix(id,button){
 const locked=result.locked[id];
 formBox(recipes[id].name,'<label>Machines at full load'+quantityField(result.count[id])+'</label><p style="margin-top:10px">'+(locked?'This fixes gross production of '+products[locked]+' before internal use.':'Fixing a count overrides automatic sizing. Any shortfall will appear above the plan.')+'</p>',
 'Fix count',d=>change(next=>{
  const value=Number(d.get('value'));
  const count=value===Number(result.count[id].toPrecision(14))?result.count[id]:value;
  if(locked)next.targets.find(t=>t.p===locked).value=count;
  else next.fixed[id]=count;
 }),button,'<button type="button" class="plain" data-act="auto" data-key="'+id+'">Automatic</button>');
}
function sourceList(){
 const rows=recipeRows(plan,result.rows).map(id=>{
  const r=recipes[id];
  return '<div class="sourceRow"><span>'+r.name+'</span>'+(r.url?'<a href="'+r.url+'" target="_blank" rel="noopener noreferrer">Wiki ↗</a>':'<small>Sample</small>')+'</div>';
 }).join('');
 openBox('Recipe sources','<div class="block"><p>Wiki rates use Captain difficulty and show one machine at full load per 60 seconds. Sample recipes use illustrative values. Mining, crops, forestry and scrap can be supplied externally.</p><p>Choose a recipe name to change the process. File includes separate Steelworks and Assembly hub examples.</p>'+rows+'</div>');
}
function help(){
 openBox('How to plan', '<div class="block"><p><b>Recipe data.</b> The steel and assembly chains use Captain difficulty. Click the data label in the header to check wiki sources and identify sample recipes.</p>'+
 '<p><b>Start with a product.</b> Edit either field. Rate is net output per 60 seconds after internal use. Machines sets how many run at full load. Press / to find another product.</p>'+
 '<p><b>Build the chain.</b> Click an ingredient to choose its producer, or click an output to use its surplus. A check mark means a recipe has been assigned. Choose Import or Keep as output to disconnect it.</p>'+
 '<p><b>Share materials.</b> All rows draw from the same pool. The solver reserves target quantities, offsets inputs with available byproducts and balances loops. It prioritizes avoiding shortages, then handling assigned surpluses, then minimizing imports and machine use.</p>'+
 '<p><b>Size machines.</b> Decimal counts are full-load equivalents. Each recipe rounds up separately for the build total. Drag a recipe by its handle or machine icon to reorder the list. Use the up and down arrow keys on a focused handle for finer moves. Click a count to fix it or return to automatic sizing. Change the machine under a recipe to override the default tier.</p>'+
 '<p><b>Layout.</b> Drag a box or Shift-click to select several machines. Drag the selection to move it. Right-drag or hold Space and drag to pan. On Mac, slide two fingers to pan and pinch to zoom. Select the hand tool to pan over machines. Press R to rotate or F to fit. Auto-arrange restores the generated layout.</p>'+
 '<p><b>Keep your work.</b> Plans save in this browser when storage is available. Use File to export a backup or move a plan to another device. Click the plan name to switch, rename or duplicate.</p></div>');
}
function download(csv){
 let data;
 if(csv){
  const grid=[['Material','Made / 60 s','Used / 60 s','Target / 60 s','Imported / 60 s','Net output / 60 s','Shortfall','Unprocessed surplus']];
  for(const [k,b] of Object.entries(result.balance))grid.push([products[k],...[b.made,b.used,b.need,b.shortage?0:b.input,Math.max(0,b.made-b.used),b.shortage,b.left].map(plain)]);
  grid.push([],['Recipe','Machine','Tier','Full-load equivalents','Machines to build']);
  for(const id of recipeRows(plan,result.rows))grid.push([recipes[id].name,machines[recipes[id].m],tierText(recipes[id],tierFor(plan,id)),plain(result.count[id]),Math.ceil(result.count[id]-EPS)]);
  data=grid.map(row=>row.join(',')).join('\r\n');
 }else data=JSON.stringify({format:'coi-planner-sample-1',plan},null,2);
 const url=URL.createObjectURL(new Blob([data],{type:csv?'text/csv':'application/json'})),a=document.createElement('a');
 a.href=url;a.download=(plan.name.replace(/[^\p{L}\p{N} -]/gu,'')||'captains-desk')+(csv?'.csv':'.json');a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$('upload').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>500000)throw Error('File too large.');
  const saved=JSON.parse(await file.text());
  if(saved.format!=='coi-planner-sample-1')throw Error("Expected an exported Captain's Desk JSON file.");
  create(validate(saved.plan));toast('Imported as a new plan');
 }catch(err){toast('Import failed. '+err.message)}
};
function action(a,k,button){
 switch(a){
 case 'plans':return plans(button);
 case 'files':return files(button);
 case 'help':return help();
 case 'sources':return sourceList();
 case 'add':return add();
 case 'alternatives':return alternatives(k,button);
 case 'source':return routePicker('sources',k,button);
 case 'sink':return routePicker('sinks',k,button);
 case 'recipe':return recipePicker(k,button);
 case 'default':return tierPicker('',button);
 case 'machine':return tierPicker(k,button);
 case 'fix':return fix(k,button);
 }
 dismiss(false);
 switch(a){
 case 'undo':case 'redo':return travel(a==='undo');
 case 'new':return naming('New plan','',name=>{boardUI.show(false);create(blank(name,plan.tier));add()},'Create');
 case 'duplicate':return naming('Duplicate plan',(plan.name+' copy').slice(0,70),name=>create({...clone(plan),name}),'Duplicate');
 case 'rename':return naming('Rename plan',plan.name,name=>change(next=>next.name=name));
 case 'delete':return formBox('Delete plan?','<p>Delete <b>'+esc(plan.name)+'</b> from this browser? This cannot be undone.</p>','Delete',()=>{
  db.plans.splice(db.index,1);if(!db.plans.length)db.plans.push(blank());switchPlan(0);
 });
 case 'starter':return create(wikiStarter(k==='hub'));
 case 'demo':return create(example());
 case 'switch':return switchPlan(Number(k));
 case 'export':case 'csv':return download(a==='csv');
 case 'import':return $('upload').click();
 case 'addTarget':return addTarget(k);
 case 'route':return route(k);
 case 'disconnect':return change(next=>{
  next.targets=next.targets.filter(t=>next.sources[t.p]!==k);
  for(const {side,p} of result.links[k])delete next[side][p];
 });
 case 'remove':return change(next=>{next.targets=next.targets.filter(t=>t.p!==k)});
 case 'more':case 'less':return change(next=>{
  const [p,mode]=k.split(':'),t=next.targets.find(t=>t.p===p);
  const value=targetValue(t,mode)+(a==='more'?1:-1);
  setTarget(next,p,mode,plain(Math.min(1e9,Math.max(0,value))));
 });
 case 'tier':return change(next=>{
  const [id,v]=k.split(':'),t=Number(v);
  if(!id)next.tier=t;else if(!t)delete next.tiers[id];else next.tiers[id]=t;
  preserveTargetCounts(next);
 });
 case 'auto':return change(next=>{
  const t=next.targets.find(t=>t.p===result.locked[k]);
  if(t)setTarget(next,t.p,'rate',targetValue(t,'rate'));
  else delete next.fixed[k];
 });
 }
}
document.addEventListener('click',e=>{
 if(e.target===layer){dismiss();return}
 const btn=e.target.closest('button[data-act]');if(!btn)return;
 if(btn.dataset.act==='dismiss'){dismiss();return}
 action(btn.dataset.act,btn.dataset.key||'',btn);
});
document.addEventListener('keydown',e=>{
 if(dragRow){if(e.key==='Escape')stopReorder();return}
 if(!layer.hidden){
  if(e.key==='Escape'){e.preventDefault();dismiss();return}
  if(e.key==='Tab'){
   const list=[...layer.querySelectorAll('button:not(:disabled),input')],first=list[0],last=list.at(-1);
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
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(!e.shiftKey)}
 if(e.key==='/'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();boardUI.show(false);add()}
});
window.addEventListener('resize',()=>{hideTip();if(anchor)place()});
$('art').innerHTML=defs;
document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=ico(n.dataset.icon));
render();
