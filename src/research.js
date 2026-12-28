// Research is a browser-wide preference for new choices. Never consult it
// inside the solver, file validation, placement or blueprint generation.
const researchIds=Object.keys(research); // Parents precede children.
// A checkpoint replaces the selection through that lab, in tree order.
// Unlock all remains a temporary bypass of the saved selection.
const labLabels=['Basic lab','Lab I','Lab II','Lab III','Lab IV'];
function labCheckpoint(level){
 return {all:false,ids:researchIds.filter(id=>research[id].lab<=level)};
}
function selectedLab(state){
 if(state.all)return -1;
 const selected=new Set(state.ids);
 return labLabels.findIndex((_,level)=>researchIds.every(id=>selected.has(id)===(research[id].lab<=level)));
}
function researchState(saved){
 const ids=new Set(Array.isArray(saved?.ids)?saved.ids:[]);
 const selected=new Set();
 for(const id of researchIds){
  const node=research[id];
  if(node.start||ids.has(id)&&parentsMet(node,selected))selected.add(id);
 }
 return {all:saved?.all!==false,ids:[...selected]};
}
function parentsMet(node,selected){
 return node.parents[node.any?'some':'every'](p=>selected.has(p));
}
function toggleResearch(state,id){
 if(research[id].start)return state;
 const selected=new Set(state.ids);
 function include(key){
  if(selected.has(key))return;
  const node=research[key];
  if(node.any){
   // Keep an existing alternative, or take the first listed route.
   if(!parentsMet(node,selected))include(node.parents[0]);
  }else node.parents.forEach(include);
  selected.add(key);
 }
 if(selected.has(id))selected.delete(id);else include(id);
 // A forward pass also removes dependents that lost their last route.
 return researchState({all:false,ids:[...selected]});
}
const researchHistory=[];
let refreshResearch;
function saveResearch(next){
 if(next===db.research)return;
 researchHistory.push(db.research);
 if(researchHistory.length>80)researchHistory.shift();
 db.research=next;persist();updateResearchButton();
}
function undoResearch(){
 if(!researchHistory.length)return;
 db.research=researchHistory.pop();persist();updateResearchButton();
}
function filtering(){return db?.research?.all===false}
function availableTiers(id){
 const r=recipes[id];
 if(!filtering())return r.tiers;
 return r.tiers.filter(t=>(r.variants[t].requires||[]).every(group=>group.some(k=>db.research.ids.includes(k))));
}
function availableDefault(p,id){
 const tiers=availableTiers(id);
 return tiers.length?tiers.reduce((a,b)=>Math.abs(a-p.tier)<=Math.abs(b-p.tier)?a:b):null;
}
function choiceTier(id){
 if(!filtering())return tierFor(plan,id);
 if(!result.rows.includes(id))return availableDefault(plan,id);
 // Reusing an existing row would keep its current machine.
 const t=tierFor(plan,id);
 return availableTiers(id).includes(t)?t:null;
}
function applyAvailableDefault(p,id){
 const t=availableDefault(p,id);
 if(t===null)return;
 delete p.tiers[id];
 if(tierFor(p,id)!==t)p.tiers[id]=t;
}
function attachChoice(p,id){
 if(!filtering()||result.rows.includes(id))return;
 applyAvailableDefault(p,id);
}

// The search index includes both game names and planner labels. Associate
// each machine-specific recipe with every group that can unlock it.
const researchIndex=Object.fromEntries(researchIds.map(id=>{
 const node=research[id],terms=new Set([...node.entities,...(node.conditions||[])]);
 for(const rid of node.recipes||[]){
  const r=recipes[rid];terms.add(r.name);
  for(const p of [...Object.keys(r.o),...Object.keys(r.i)])terms.add(products[p]);
 }
 return [id,terms];
}));
for(const r of Object.values(recipes))for(const t of r.tiers){
 const v=r.variants[t],labels=[machines[v.machine].name,machineName(r,t),r.name,
  ...[...Object.keys(r.o),...Object.keys(r.i)].map(p=>products[p])];
 for(const key of (v.requires||[]).flat())for(const label of labels)researchIndex[key].add(label);
}
function researchTerms(text){
 return text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
function researchMatches(q){
 const text=researchTerms(q),words=text.split(' '),matches=[];
 for(const id of researchIds){
  const name=researchTerms(research[id].name);
  const hits=s=>words.every(w=>s.includes(w));
  const terms=[...researchIndex[id]];
  const detail=text&&terms.find(label=>hits(researchTerms(label)));
  const direct=detail&&(research[id].entities.includes(detail)||research[id].recipes?.some(r=>recipes[r].name===detail));
  const rank=!text||name===text?0:name.startsWith(text)?1:hits(name)?2:direct?3:detail?4:5;
  if(rank===5&&!hits(name+' '+researchTerms(terms.join(' '))))continue;
  matches.push({id,rank,detail:rank>=3&&detail||''});
 }
 return matches.sort((a,b)=>a.rank-b.rank);
}

function recipeTerms(id,tiers=availableTiers(id)){
 const r=recipes[id],labels=[r.name];
 for(const t of tiers){
  const v=r.variants[t];
  labels.push(machineName(r,t),machines[v.machine].name);
  for(const key of (v.requires||[]).flat())labels.push(research[key].name);
 }
 return labels.join(' ');
}
function buildingIcon(key,size){
 if(machines[key])return pic('plant-'+key,size);
 return artwork['building-'+key]?'<img width="'+size+'" height="'+size+'" alt="" src="data:image/webp;base64,'+artwork['building-'+key]+'">':ico('factory',size);
}
// A technology can unlock a different machine tier from the current plan.
function researchRecipeTier(id,key){
 const r=recipes[key];
 return r.tiers.find(t=>r.variants[t].requires?.flat().includes(id))??r.tiers[0];
}
// Search covers related technologies too. A hover lists only direct unlocks.
function researchUnlocks(id){
 const node=research[id],items=new Map();
 for(const key of node.buildings||[]){
  items.set(researchBuildings[key],{icon:buildingIcon(key,21),ref:'building:'+key});
 }
 for(const key of node.recipes||[]){
  const r=recipes[key],product=Object.keys(r.o)[0]||Object.keys(r.i)[0];
  if(!items.has(r.name))items.set(r.name,{icon:product?mat(product,19):ico('factory',19),ref:'recipe:'+key+':'+researchRecipeTier(id,key)});
 }
 return [...items].map(([name,{icon,ref}])=>'<li><button data-book="'+ref+'">'+icon+esc(name)+'</button></li>').join('');
}
function updateResearchButton(){
 const button=$('researchButton');
 button.classList.toggle('filtered',filtering());
 if(filtering())button.title=db.research.ids.length+' technologies selected';
 else button.removeAttribute('title');
}
function paintResearchTree(cards,paths,selected,found,active){
 for(const card of cards){
  const id=card.dataset.node,unlocked=selected.has(id);
  card.classList.toggle('active',id===active);
  card.classList.toggle('dim',!unlocked&&id!==active&&!found.has(id));
  card.classList.toggle('unlocked',unlocked);
  card.querySelector('input').checked=unlocked;
 }
 for(const path of paths){
  const {from,to}=path.dataset,done=selected.has(from)&&selected.has(to);
  path.classList.toggle('done',done);
  path.classList.toggle('near',!done&&(from===active||to===active));
 }
}
function researchDialog(focusId){
 openBox('Research',
  '<div class="researchBar"><label class="search">'+ico('search',18)+'<input autofocus type="search" autocomplete="off" placeholder="Technology, building or recipe" aria-label="Search research"></label>'+
  '<label class="allTech"><input type="checkbox" id="unlockAll">Unlock all</label>'+
  '<div class="seg labChoices" role="group" aria-label="Research through lab">'+
  labLabels.map((label,level)=>'<button data-lab="'+level+'" aria-pressed="false">'+label+'</button>').join('')+'</div>'+
  '<div class="researchTools">'+
  '<button class="icon" id="undoTech" aria-label="Undo research change" title="Undo research change">'+ico('undo')+'</button>'+
  '<button class="icon" id="resetTech" aria-label="Reset research" title="Reset to starting technologies">'+ico('reset')+'</button>'+
  '<span id="techStatus" aria-live="polite"></span></div></div>'+
  '<div class="researchBody"><div id="techList"></div><div class="techMain">'+
  '<div class="treeWindow"><div id="treeScroll"><div id="treeSize"><div id="techMap"></div></div></div>'+
  '<div class="treeZoom"><button id="treeOut" class="icon" aria-label="Zoom out">'+ico('minus')+'</button><button id="treeScale" title="Reset zoom"></button><button id="treeIn" class="icon" aria-label="Zoom in">'+ico('plus')+'</button></div></div>'+
  '<ul id="techInfo" class="unlocks"></ul></div></div>');
 const box=layer.firstElementChild,search=box.querySelector('input'),list=$('techList'),map=$('techMap'),view=$('treeScroll');
 box.classList.add('researchDialog');
 const checkpoints=box.querySelectorAll('[data-lab]');
 const nodes=Object.values(research);
 const top=Math.min(...nodes.map(n=>n.y)),left=Math.min(...nodes.map(n=>n.x));
 const x=n=>24+(n.x-left)*54,y=n=>20+(n.y-top)*17;
 const w=170,h=52,width=Math.max(...nodes.map(x))+w+24,height=Math.max(...nodes.map(y))+h+20;
 const edges=researchIds.flatMap(id=>research[id].parents.map(p=>{
  const a=research[p],b=research[id],mid=(x(a)+w+x(b))/2;
  return '<path data-from="'+p+'" data-to="'+id+'" d="M'+(x(a)+w)+' '+(y(a)+h/2)+' C'+mid+' '+(y(a)+h/2)+' '+mid+' '+(y(b)+h/2)+' '+x(b)+' '+(y(b)+h/2)+'"/>';
 }));
 map.style.width=width+'px';map.style.height=height+'px';
 map.innerHTML='<svg aria-hidden="true" width="'+width+'" height="'+height+'">'+edges.join('')+'</svg>'+
  researchIds.map(id=>{
   const n=research[id];
   return '<div class="techNode" data-node="'+id+'" style="left:'+x(n)+'px;top:'+y(n)+'px;width:'+w+'px;height:'+h+'px" data-tip>'+
    '<button aria-haspopup="dialog" data-book="tech:'+id+'">'+(n.icon?pic(n.icon,25):ico('flask',19))+'<span>'+esc(n.name)+'</span></button>'+
    '<input type="checkbox" aria-label="Select '+esc(n.name)+'"'+(n.start?' disabled':'')+'></div>';
  }).join('');
 const cards=[...map.querySelectorAll('.techNode')],paths=[...map.querySelectorAll('path[data-to]')];
 // Keep the last location for centering and touch details. Only a search
 // or an explicit Locate action should draw a highlight around a technology.
 let highlight=null;
 let zoom=1,active=db.research.ids.findLast(k=>!research[k].start)||researchIds[0],matches=[];
 // Leave enough panning room to center even the first and last nodes.
 // Keep the usual opening view tight to the tree until an explicit lookup.
 let padX=0,padY=0;
 function sizeTree(){
  $('treeSize').style.cssText='width:'+(width*zoom+2*padX)+'px;height:'+(height*zoom+2*padY)+'px';
  map.style.transform='translate('+padX+'px,'+padY+'px) scale('+zoom+')';
 }
 function center(id,exact=false){
  if(exact){
   padX=view.clientWidth/2;padY=view.clientHeight/2;sizeTree();
  }
  const n=research[id];
  view.scrollLeft=padX+(x(n)+w/2)*zoom-view.clientWidth/2;
  view.scrollTop=padY+(y(n)+h/2)*zoom-view.clientHeight/2;
 }
 function scale(value){
  hideTip();
  const cx=(view.scrollLeft+view.clientWidth/2-padX)/zoom,cy=(view.scrollTop+view.clientHeight/2-padY)/zoom;
  zoom=Math.min(1.4,Math.max(.35,value));
  sizeTree();
  $('treeIn').disabled=zoom>=1.4;$('treeOut').disabled=zoom<=.35;
  $('treeScale').textContent=Math.round(zoom*100)+'%';
  view.scrollLeft=padX+cx*zoom-view.clientWidth/2;view.scrollTop=padY+cy*zoom-view.clientHeight/2;
 }
 $('treeIn').onclick=()=>scale(zoom+.15);
 $('treeOut').onclick=()=>scale(zoom-.15);
 $('treeScale').onclick=()=>scale(1);
 let drag;
 view.onpointerdown=e=>{
  if(e.button||e.pointerType==='touch'||e.target.closest('.techNode'))return;
  view.setPointerCapture(e.pointerId);
  drag=[view.scrollLeft+e.clientX,view.scrollTop+e.clientY];
 };
 view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};
 view.onlostpointercapture=()=>drag=null;
 function paint(){
  const {all,ids}=db.research,selected=new Set(ids),found=new Set(matches.map(item=>item.id));
  $('unlockAll').checked=all;
  const current=selectedLab(db.research);
  for(const button of checkpoints){
   const on=Number(button.dataset.lab)===current;
   button.classList.toggle('on',on);
   button.setAttribute('aria-pressed',String(on));
  }
  $('techStatus').textContent=(all?researchIds.length:selected.size)+' / '+researchIds.length;
  $('undoTech').disabled=!researchHistory.length;
  for(const label of list.children){
   if(!label.dataset.node)continue;
   label.classList.toggle('active',label.dataset.node===highlight);
   label.querySelector('input').checked=selected.has(label.dataset.node);
  }
  paintResearchTree(cards,paths,selected,found,highlight);
  // The selected list stays accessible on touch screens without hover.
  $('techInfo').innerHTML=researchUnlocks(active);
  $('techInfo').scrollTop=0;
  updateResearchButton();
 }
 function filter(){
  hideTip();
  matches=researchMatches(search.value);
  list.innerHTML=matches.map(({id,detail})=>{
   const n=research[id];
   return '<div class="techRow" data-tip data-node="'+id+'"><input type="checkbox" aria-label="'+esc(n.name)+'"'+(n.start?' disabled':'')+'>'+
    '<button data-book="tech:'+id+'" aria-haspopup="dialog"><span>'+esc(n.name)+(detail?'<span class="hint"'+bookDetail(detail)+'>'+esc(detail)+'</span>':'')+'</span></button><button class="locateTech" aria-label="Locate '+esc(n.name)+' in tree">'+ico('right',15)+'</button></div>';
  }).join('')||'<div class="empty">No matches</div>';
  list.scrollTop=0;
  highlight=search.value.trim()&&matches.length?matches[0].id:null;
  if(highlight){active=highlight;center(active)}
  paint();
 }
 function clearHighlight(){
  if(!highlight)return;
  highlight=null;
  // Do not replace touch targets between pointerdown and click.
  box.querySelectorAll('.techRow.active,.techNode.active,.near').forEach(el=>el.classList.remove('active','near'));
 }
 box.addEventListener('pointerdown',clearHighlight,true);
 box.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key==='Enter')clearHighlight()});
 refreshResearch=paint;
 function save(next){saveResearch(next);paint()}
 function toggle(id){
  active=id;
  if(!research[id].start)save(toggleResearch(db.research,id));else paint();
 }
 for(const button of checkpoints)button.onclick=()=>{
  if(button.getAttribute('aria-pressed')!=='true')save(labCheckpoint(Number(button.dataset.lab)));
 };
 $('unlockAll').onchange=e=>save({...db.research,all:e.target.checked});
 $('resetTech').onclick=()=>save(researchState({all:false}));
 $('undoTech').onclick=()=>{undoResearch();paint()};
 search.oninput=filter;
 search.onkeydown=e=>{
  if(e.key==='Enter'&&matches.length){e.preventDefault();recipeBook.open('tech:'+matches[0].id)}
 };
 list.onclick=e=>{
  const row=e.target.closest('[data-node]');if(!row)return;
  const link=e.target.closest('[data-book]');
  if(link){recipeBook.open(link.dataset.book);return}
  active=row.dataset.node;
  if(e.target.matches('input'))toggle(active);else{highlight=active;paint()}
  center(active,!!highlight);
 };
 map.onclick=e=>{
  const card=e.target.closest('.techNode');if(!card)return;
  if(e.target.matches('input')){
   toggle(card.dataset.node);
   list.querySelector('[data-node="'+active+'"]')?.scrollIntoView({block:'nearest'});
  }else recipeBook.open('tech:'+card.dataset.node);
 };
 box.locateTechnology=id=>{
  hideTip();
  if(!matches.some(m=>m.id===id)){search.value='';filter()}
  active=highlight=id;paint();center(id,true);
  list.querySelector('.active')?.scrollIntoView({block:'center'});
 };
 scale(.85);filter();
 if(focusId){box.locateTechnology(focusId);return}
 center(active);
 if(active===researchIds[0])view.scrollTop=Math.max(0,y(research[active])*zoom-24);
 list.querySelector('[data-node="'+active+'"]')?.scrollIntoView({block:'nearest'});
}
