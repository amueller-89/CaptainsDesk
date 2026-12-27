// Browse the full wiki independently of the plan's recipe and research choices.
function bookTier(id){
 if(result.rows.includes(id))return tierFor(plan,id);
 return availableDefault(plan,id)??tierFor(plan,id);
}
function bookIndex(){
 const list=[];
 function add(kind,id,name,extra=''){
  list.push({kind,id,name,key:kind+':'+id,title:researchTerms(name),terms:researchTerms(name+' '+id+' '+extra)});
 }
 for(const [p,name] of Object.entries(products))add('item',p,name);
 for(const id of researchIds)add('tech',id,research[id].name);
 for(const [id,r] of Object.entries(recipes)){
  const machinesUsed=r.tiers.map(t=>machineName(r,t));
  const materials=[...Object.keys(r.i),...Object.keys(r.o)].map(p=>products[p]);
  add('recipe',id,r.name,[...machinesUsed,...materials,r.proto].join(' '));
 }
 return list.sort((a,b)=>a.name.localeCompare(b.name)||a.kind.localeCompare(b.kind));
}
function bookMatches(index,query,filter){
 const text=researchTerms(query),words=text.split(' '),alias=productQuery(query);
 const rank=a=>a.title===text||a.kind==='item'&&a.id===alias?0:a.title.startsWith(text)?1:
  words.every(w=>a.title.includes(w))?2:3;
 return index.filter(a=>(filter==='all'||filter===a.kind)&&
  (a.kind==='item'&&a.id===alias||words.every(w=>a.terms.includes(w)))).sort((a,b)=>rank(a)-rank(b));
}
function bookDetail(name){
 const entry=bookNames.get(name);
 return entry?' data-book="'+entry+'"':'';
}
const bookNames=new Map([
 ...Object.values(recipes).map(r=>[r.name,'recipe:'+r.id]),
 ...Object.entries(products).map(([id,name])=>[name,'item:'+id])
]);
function bookHeading(icon,kind,name){
 return '<div class="bookHeading">'+icon+'<div><div class="eyebrow">'+kind+'</div><h2>'+esc(name)+'</h2></div></div>';
}
function bookRate(quantity,approx){
 const text=(approx?'≈':'')+esc(fmt(quantity));
 return '<b>'+text+'</b><span class="bookUnit"> per 60 seconds</span>';
}
function bookLock(id,t){
 return availableTiers(id).includes(t)?'':'<span class="bookLocked" title="Locked by research">'+ico('lock',14)+'Locked</span>';
}
function bookItem(p,uses=!makers[p].length){
 function routes(output,ids){
  const rows=ids.map(id=>{
   const r=recipes[id],t=bookTier(id),quantity=(output?outputsFor(r,result.rows):r.i)[p]*multiplier(id,t);
   const approx=output&&r.variable?.includes(p);
   return '<button class="bookRow" data-book="recipe:'+id+'">'+plant(id,34,t)+
    '<span>'+esc(r.name)+'<small>'+esc(machineName(r,t))+'</small></span>'+bookLock(id,t)+
    bookRate(quantity,approx)+ico('right',15)+'</button>';
  }).join('');
  return rows||'<p>'+(output?'No production recipe in the catalog.':'No consuming recipe in the catalog.')+'</p>';
 }
 return bookHeading(mat(p,51),'Item',products[p])+
  '<p>Amounts of '+esc(products[p])+' per 60 s for one machine at full load.</p>'+
  '<div class="bookRoutes seg">'+['Made by','Used by'].map((label,i)=>{
   const active=uses===!!i,n=(i?users:makers)[p].length;
   return '<button data-uses="'+i+'" class="'+(active?'on':'')+'" aria-pressed="'+active+'">'+label+' <small>'+n+'</small></button>';
  }).join('')+'</div>'+
  (uses?routes(false,users[p]):routes(true,makers[p]))+
  (!uses&&makers[p].some(id=>recipes[id].variable?.includes(p))?'<p>≈ Estimated yield. Open the recipe for assumptions.</p>':'');
}
function bookUnlock(id,t,canUndo){
 const state=db.research,next=researchForRecipe(state,id,t);
 const count=next.ids.length-state.ids.length;
 if(!count){
  if(!canUndo)return '';
  return '<div class="bookUnlock done"><span role="status">'+ico('check',16)+(filtering()?'Recipe unlocked':'Added to research')+'</span>'+
   '<button data-undo-unlock>'+ico('undo',15)+'Undo</button></div>';
 }
 const detail=count===1?'Adds one technology.':'Adds '+count+' technologies including prerequisites.';
 return '<div class="bookUnlock"><button data-unlock class="'+(filtering()?'primary':'neutral')+'">'+ico('flask',16)+
  (filtering()?'Unlock recipe':'Add to research')+'</button><span>'+detail+(filtering()?'':' Unlock all stays on.')+'</span></div>';
}
function bookRecipe(id,t,canUndo=false){
 const r=recipes[id],v=r.variants[t],machine=machines[v.machine];
 function materials(output){
  const rows=Object.entries(output?outputsFor(r,result.rows):r.i).filter(([,n])=>n).map(([p,n])=>{
   const approx=output&&r.variable?.includes(p);
   return '<button class="bookRow" data-book="item:'+p+'">'+mat(p,27)+'<span>'+esc(products[p])+'</span>'+
    bookRate(n*v.scale,approx)+ico('right',15)+'</button>';
  }).join('');
  return '<h3>'+ico(output?'outs':'ins',17)+(output?'Outputs':'Inputs')+'</h3>'+
   (rows||'<p>'+(output?'Disposal · No material output':'Extraction · No material input')+'</p>');
 }
 const variants=r.tiers.map(k=>'<button data-variant="'+k+'" aria-pressed="'+(k===t)+'" class="'+(k===t?'on':'')+'">'+
  esc(machineName(r,k))+'</button>').join('');
 const unlocks=(v.requires||[]).map(group=>group.map(techLink).join(' or ')).join(' · ');
 return bookHeading(plant(id,53,t),'Recipe',r.name)+
  '<div class="bookMachine">'+(r.tiers.length>1?'<div class="seg">'+variants+'</div>':'<b>'+esc(machineName(r,t))+'</b>')+bookLock(id,t)+'</div>'+
  '<div class="bookStats"><span>'+ico('power',16)+fmt(v.kw)+' kW</span><span>'+ico('workers',16)+machine.workers+
  (machine.workers===1?' worker':' workers')+'</span><span>'+ico('grid',15)+machine.size.join(' × ')+' tiles</span></div>'+
  (filtering()?bookUnlock(id,t,canUndo):'')+
  '<p>One machine at full load · Per 60 s</p>'+materials(false)+materials(true)+
  (r.variable?'<p>≈ '+esc(estimateNote(r,result.rows))+'</p>':'')+
  (unlocks?'<div class="bookResearch">'+ico('flask',17)+'<span><b>Research</b> '+unlocks+'</span></div>':'')+
  (filtering()?'':bookUnlock(id,t,canUndo));
}
function techLink(id){
 return '<button data-book="tech:'+id+'">'+esc(research[id].name)+'</button>';
}
function techIcon(id,size){
 const icon=research[id].icon;
 return icon?pic(icon,size):ico('flask',size);
}
function bookRecipeLink(id,t){
 const r=recipes[id];
 return '<button class="bookRow" data-book="recipe:'+id+':'+t+'">'+plant(id,34,t)+
  '<span>'+esc(r.name)+'<small>'+esc(machineName(r,t))+'</small></span>'+bookLock(id,t)+ico('right',15)+'</button>';
}
function bookTech(id){
 const n=research[id],buildings=n.buildings||[],direct=n.recipes||[];
 const prerequisites=n.parents.map(techLink).join(n.any?' or ':' · ');
 const children=researchIds.filter(key=>research[key].parents.includes(id)).map(techLink).join(' · ');
 const assets=buildings.map(key=>'<button class="bookRow" data-book="building:'+key+'">'+buildingIcon(key,30)+
  '<span>'+esc(researchBuildings[key])+'</span>'+ico('right',15)+'</button>').join('');
 const rows=direct.map(key=>bookRecipeLink(key,researchRecipeTier(id,key))).join('');
 return bookHeading(techIcon(id,50),'Technology',n.name)+
  (prerequisites?'<div class="bookResearch"><span><b>Requires</b> '+prerequisites+'</span></div>':'')+
  (n.conditions?.length?'<p>'+n.conditions.map(esc).join(' · ')+'</p>':'')+
  (rows?'<h3>Recipes</h3>'+rows:'')+(assets?'<h3>Buildings</h3>'+assets:'')+
  (!rows&&!assets?'<p>This technology unlocks no buildings or recipes in the catalog.</p>':'')+
  (children?'<div class="bookResearch"><span><b>Leads to</b> '+children+'</span></div>':'');
}
function bookBuilding(key){
 const tech=researchIds.filter(id=>research[id].buildings?.includes(key));
 const rows=Object.values(recipes).flatMap(r=>r.tiers.filter(t=>r.variants[t].machine===key)
  .map(t=>bookRecipeLink(r.id,t))).join('');
 return bookHeading(buildingIcon(key,50),'Building',researchBuildings[key])+
  '<div class="bookResearch"><span><b>Research</b> '+tech.map(techLink).join(' · ')+'</span></div>'+
  (rows?'<h3>Recipes</h3>'+rows:'<p>No recipes for this building in the catalog.</p>');
}
// The native dialog sits above pickers so their state and scroll survive a lookup.
const recipeBook=(()=>{
 const dialog=$('recipeBook'),page=$('bookPage'),list=$('bookList'),search=$('bookSearch'),back=$('bookBack');
 const filters=[...$('bookFilters').children],index=bookIndex();
 let current,history=[],filter,initialResearch,lastUnlock;
 function results(){
  const hits=bookMatches(index,search.value,filter);
  list.innerHTML=hits.map(({kind,id,key,name})=>{
   const t=kind==='recipe'?bookTier(id):null;
   const icon=kind==='item'?mat(id,25):kind==='tech'?techIcon(id,24):plant(id,27,t);
   const detail=kind==='item'?'Item':kind==='tech'?'Technology':recipes[id].tiers.length>1?buildingName(recipes[id],t):machineName(recipes[id],t);
   return '<button tabindex="-1" data-book="'+key+'">'+icon+'<span>'+esc(name)+'<small>'+esc(detail)+'</small></span></button>';
  }).join('')||'<p>No matching entries</p>';
  list.scrollTop=0;highlight(false);
 }
 function highlight(reveal){
  list.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const previous=list.querySelector('[tabindex="0"]');
  if(previous)previous.tabIndex=-1;
  const active=list.querySelector('[data-book="'+current.key+'"]');
  const stop=active||list.querySelector('button');
  if(stop)stop.tabIndex=0;
  if(active){
   active.setAttribute('aria-current','true');
   if(reveal)active.scrollIntoView({block:'center'});
  }
 }
 function paint(scroll=0){
  const {kind,id,t}=current;
  page.innerHTML=kind==='tech'?bookTech(id):kind==='building'?bookBuilding(id):
   kind==='item'?bookItem(id,current.uses):bookRecipe(id,t,lastUnlock===id+':'+t);
  page.scrollTop=scroll;
  back.disabled=!history.length;
  highlight(true);
 }
 function visit(ref){
  const [kind,id,variant]=ref.split(':'),key=kind+':'+id;
  if(current?.key===key){page.scrollTop=0;return}
  if(current)history.push({...current,scroll:page.scrollTop});
  current={kind,id,key,t:kind==='recipe'?Number(variant)||bookTier(id):null};
  paint();
  page.focus({preventScroll:true});
 }
 function open(ref){
  if(dialog.open){visit(ref);return}
  hideTip();clearTrace();
  const first=targetRows(plan)[0];
  initialResearch=db.research;lastUnlock=null;
  current=null;history=[];filter='all';search.value='';list.replaceChildren();
  if(layer.hidden)dialogOpener();
  dialog.showModal();
  visit(ref||'item:'+(first?.p||index.find(a=>a.kind==='item').id));
  updateFilter();highlight(true);
  if(!ref)search.focus();
 }
 function updateFilter(){
  for(const b of filters){
   b.classList.toggle('on',b.value===filter);
   b.setAttribute('aria-pressed',String(b.value===filter));
  }
  results();
 }
 for(const b of filters)b.onclick=()=>{filter=b.value;updateFilter()};
 back.onclick=()=>{
  if(!history.length)return;
  current=history.pop();paint(current.scroll);page.focus({preventScroll:true});
 };
 search.oninput=results;
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.target===search&&e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const down=e.key==='ArrowDown';
   if(e.target===search&&down){e.preventDefault();list.firstElementChild?.focus()}
   else if(list.contains(e.target)){
    e.preventDefault();(down?e.target.nextElementSibling:e.target.previousElementSibling||search)?.focus();
   }
  }
 });
 dialog.onclick=e=>{
  if(e.target===dialog){
   const b=dialog.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
   return;
  }
  const unlock=e.target.closest('[data-unlock],[data-undo-unlock]');
  if(unlock){
   const {id,t}=current,scroll=page.scrollTop,listScroll=list.scrollTop;
   if(unlock.hasAttribute('data-unlock')){
    saveResearch(researchForRecipe(db.research,id,t));lastUnlock=id+':'+t;
   }else{undoResearch();lastUnlock=null}
   results();paint(scroll);list.scrollTop=listScroll;
   page.querySelector('[data-unlock],[data-undo-unlock]')?.focus({preventScroll:true});
   return;
  }
  const link=e.target.closest('button[data-book]');
  if(link)visit(link.dataset.book);
  const direction=e.target.closest('[data-uses]');
  if(direction){
   current.uses=direction.dataset.uses==='1';paint();
   page.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  const variant=e.target.closest('[data-variant]');
  if(variant){
   current.t=Number(variant.dataset.variant);paint(page.scrollTop);
   page.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
 };
 dialog.onclose=()=>{
  list.replaceChildren();page.replaceChildren();history=[];
  if(db.research!==initialResearch&&refreshResearch){
   const scroll=layer.firstElementChild.scrollTop;
   refreshResearch();
   layer.firstElementChild.scrollTop=scroll;
  }
 };
 $('openBook').onclick=()=>open();
 $('closeBook').onclick=()=>dialog.close();
 return {open};
})();
function bookTarget(target){
 const el=target.closest('.unlocks button[data-book],.techNode button[data-book]')||target.closest('[data-book],[data-material],[data-recipe]');
 if(!el)return;
 const {book,material,recipe}=el.dataset;
 return book||(material?'item:'+material:'recipe:'+recipe);
}
document.addEventListener('contextmenu',e=>{
 if(e.defaultPrevented||e.target.closest('input,textarea,#board'))return;
 const ref=bookTarget(e.target);
 if(ref){e.preventDefault();recipeBook.open(ref)}
});
