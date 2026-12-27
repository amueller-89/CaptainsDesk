// Research is a browser-wide preference for new choices. Never consult it
// inside the solver, file validation, placement or blueprint generation.
const researchIds=Object.keys(research); // Parents precede children.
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

function recipeTerms(id){
 const r=recipes[id],labels=[r.name];
 for(const t of availableTiers(id)){
  const v=r.variants[t];
  labels.push(machineName(r,t),machines[v.machine].name);
  for(const key of (v.requires||[]).flat())labels.push(research[key].name);
 }
 return labels.join(' ');
}
// Search covers related technologies too. A hover lists only direct unlocks.
function researchUnlocks(id){
 const node=research[id],items=new Map();
 for(const key of node.buildings||[]){
  const name=researchBuildings[key];
  const icon=machines[key]?pic('plant-'+key,21):artwork['building-'+key]?
   '<img width="21" height="21" alt="" src="data:image/webp;base64,'+artwork['building-'+key]+'">':ico('factory',21);
  items.set(name,{icon});
 }
 for(const key of node.recipes||[]){
  const r=recipes[key],product=Object.keys(r.o)[0]||Object.keys(r.i)[0];
  if(!items.has(r.name))items.set(r.name,{icon:product?mat(product,19):ico('factory',19),key});
 }
 return [...items].map(([name,{icon,key}])=>'<li'+(key?' data-book="recipe:'+key+'"':'')+'>'+icon+esc(name)+'</li>').join('');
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
  card.setAttribute('aria-pressed',String(unlocked));
 }
 for(const path of paths){
  const {from,to}=path.dataset,done=selected.has(from)&&selected.has(to);
  path.classList.toggle('done',done);
  path.classList.toggle('near',!done&&(from===active||to===active));
 }
}
function researchDialog(){
 openBox('Research',
  '<div class="researchBar"><label class="search">'+ico('search',18)+'<input autofocus type="search" autocomplete="off" placeholder="Technology, building or recipe" aria-label="Search research"></label>'+
  '<label class="allTech"><input type="checkbox" id="unlockAll">Unlock all</label>'+
  '<span id="techStatus"></span><div class="push"></div>'+
  '<button class="icon" id="undoTech" aria-label="Undo research change" title="Undo research change">'+ico('undo')+'</button>'+
  '<button class="icon" id="resetTech" aria-label="Reset research" title="Reset to starting technologies">'+ico('reset')+'</button></div>'+
  '<div class="researchBody"><div id="techList"></div><div class="techMain">'+
  '<div class="treeWindow"><div id="treeScroll"><div id="treeSize"><div id="techMap"></div></div></div>'+
  '<div class="treeZoom"><button id="treeOut" class="icon" aria-label="Zoom out">'+ico('minus')+'</button><button id="treeScale" title="Reset zoom"></button><button id="treeIn" class="icon" aria-label="Zoom in">'+ico('plus')+'</button></div></div>'+
  '<ul id="techInfo" class="unlocks"></ul></div></div>');
 const box=layer.firstElementChild,search=box.querySelector('input'),list=$('techList'),map=$('techMap'),view=$('treeScroll');
 box.classList.add('researchDialog');
 const history=[],nodes=Object.values(research);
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
   return '<button class="techNode" data-node="'+id+'" style="left:'+x(n)+'px;top:'+y(n)+'px;width:'+w+'px;height:'+h+'px" data-tip>'+
    (n.icon?pic(n.icon,26):ico('flask',19))+'<span>'+esc(n.name)+'</span>'+ico('check',14)+'</button>';
  }).join('');
 const cards=[...map.querySelectorAll('button')],paths=[...map.querySelectorAll('path[data-to]')];
 let zoom=1,active=db.research.ids.findLast(k=>!research[k].start)||researchIds[0],matches=[];
 function center(id){
  const n=research[id];
  view.scrollLeft=(x(n)+w/2)*zoom-view.clientWidth/2;
  view.scrollTop=(y(n)+h/2)*zoom-view.clientHeight/2;
 }
 function scale(value){
  hideTip();
  const cx=(view.scrollLeft+view.clientWidth/2)/zoom,cy=(view.scrollTop+view.clientHeight/2)/zoom;
  zoom=Math.min(1.4,Math.max(.35,value));
  $('treeSize').style.cssText='width:'+width*zoom+'px;height:'+height*zoom+'px';
  map.style.transform='scale('+zoom+')';
  $('treeIn').disabled=zoom>=1.4;$('treeOut').disabled=zoom<=.35;
  $('treeScale').textContent=Math.round(zoom*100)+'%';
  view.scrollLeft=cx*zoom-view.clientWidth/2;view.scrollTop=cy*zoom-view.clientHeight/2;
 }
 $('treeIn').onclick=()=>scale(zoom+.15);
 $('treeOut').onclick=()=>scale(zoom-.15);
 $('treeScale').onclick=()=>scale(1);
 let drag;
 view.onpointerdown=e=>{
  if(e.button||e.pointerType==='touch'||e.target.closest('button'))return;
  view.setPointerCapture(e.pointerId);
  drag=[view.scrollLeft+e.clientX,view.scrollTop+e.clientY];
 };
 view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};
 view.onlostpointercapture=()=>drag=null;
 function paint(){
  const {all,ids}=db.research,selected=new Set(ids),found=new Set(matches.map(item=>item.id));
  $('unlockAll').checked=all;
  $('techStatus').textContent=all?'All recipes available. Checking a technology enables filtering.':
   selected.size+' of '+researchIds.length+' selected · Prerequisites included';
  $('undoTech').disabled=!history.length;
  for(const label of list.children){
   if(!label.dataset.node)continue;
   label.classList.toggle('active',label.dataset.node===active);
   label.querySelector('input').checked=selected.has(label.dataset.node);
  }
  paintResearchTree(cards,paths,selected,found,active);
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
    '<button><span>'+esc(n.name)+(detail?'<span class="hint"'+bookDetail(detail)+'>'+esc(detail)+'</span>':'')+'</span>'+ico('right',13)+'</button></div>';
  }).join('')||'<div class="empty">No matches</div>';
  list.scrollTop=0;
  if(search.value&&matches.length){active=matches[0].id;center(active)}
  paint();
 }
 function save(next){
  history.push(db.research);db.research=next;persist();paint();
 }
 function toggle(id){
  active=id;
  if(!research[id].start)save(toggleResearch(db.research,id));else paint();
 }
 $('unlockAll').onchange=e=>save({...db.research,all:e.target.checked});
 $('resetTech').onclick=()=>save(researchState({all:false}));
 $('undoTech').onclick=()=>{if(history.length){db.research=history.pop();persist();paint()}};
 search.oninput=filter;
 search.onkeydown=e=>{
  if(e.key==='Enter'&&matches.length){e.preventDefault();toggle(matches[0].id);center(active)}
 };
 list.onclick=e=>{
  const row=e.target.closest('[data-node]');if(!row)return;
  active=row.dataset.node;
  if(e.target.matches('input'))toggle(active);else paint();
  center(active);
 };
 map.onclick=e=>{
  const card=e.target.closest('button');if(!card)return;
  toggle(card.dataset.node);
  list.querySelector('[data-node="'+active+'"]')?.scrollIntoView({block:'nearest'});
 };
 scale(.85);filter();center(active);
 if(active===researchIds[0])view.scrollTop=Math.max(0,y(research[active])*zoom-24);
 list.querySelector('.active')?.scrollIntoView({block:'nearest'});
}
