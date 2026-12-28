// SVG coordinates inside #world are tiles. The camera transform alone uses pixels.
const boardUI=(()=>{
 const board=$('board'),world=$('world'),marquee=$('marquee');
 const mac=/^Mac/i.test(navigator.userAgentData?.platform||navigator.platform);
 const navigation=mac?'Two fingers to pan · Pinch to zoom':'Right-drag to pan · Scroll to zoom';
 const selectionHint='Drag a box to select · '+navigation;
 board.setAttribute('aria-label','Factory floor. '+selectionHint+'. Shift-click to toggle, arrow keys to move.');
 let colors,wires,line,runs=[],pins=[];
 const routeMark=$('routeMark');
 const short={stripper:'Stripper',reactor:'Chemical plant',treatment:'Treatment'};
 let items=[],selected=new Set(),nodes=new Map(),gesture=null,pan=false,space=false;
 let scale=20,tx=0,ty=0,lastPlan=-1,signature='',autofit=true;
 function label(a){
  if(a.kind)return a.kind==='source'?'Source':'Sink';
  return machineName(recipes[a.id],tierFor(plan,a.id));
 }
 const flowLayer=$('flowLayer'),tip=$('flowTip'),toggle=$('flowToggle');
 let enabled=true,graph={rates:new Map(),edges:[]},links=[],hovered=null,hoverRate;
 try{enabled=(localStorage.getItem(storeKey+'.flowlines'))!=='off'}catch{}
 toggle.setAttribute('aria-pressed',String(enabled));
 function endpoint(key){
  const u=graph.rates.get(key);
  return label(u.a)+(u.copies>1?' #'+(Number(key.split(':').at(-1))+1):'');
 }
 function endLabel(side){
  if(side.size===1)return endpoint(side.keys().next().value);
  const counts=new Map();
  for(const key of side.keys()){
   const name=label(graph.rates.get(key).a);
   counts.set(name,(counts.get(name)||0)+1);
  }
  return [...counts].map(([name,n])=>(n>1?n+' × ':'')+name).join(', ');
 }
 function drawLinks(){
  links=[];runs=[];pins=[];flowLayer.replaceChildren();
  if(!enabled||!graph.edges.length)return;
  const route=flowRouter(items,plan.flowRoutes),spots=[];
  pins=routePins(plan.flowRoutes).filter(t=>graph.edges.some(e=>e.p===t.p));
  const networks=productFlows(graph).map(e=>{
   const {parts,dots}=route.network(e,graph.rates);
   segmentLoads(e,parts);
   for(const part of parts)part.shape=flowShape(part.path);
   return {e,parts,dots};
  });
  wires=networkColors(networks,wires);
  const html=networks.map(({e,parts,dots},i)=>{
   const [color]=wires.get(e.p);
   const description=endLabel(e.from)+' → '+endLabel(e.to);
   const name=products[e.p]+' · '+(result.balance[e.p].estimate?'≈':'')+fmt(e.rate)+' / 60 s · '+description;
   // Keep the product icon on the shared line and clear of crossings.
   const candidates=parts.flatMap(t=>t.key||t.run&&stackAt(pins,t.run).length>1?[]:t.shape.badges);
   const mid=candidates.find(([u,v])=>
    !spots.some(([x,y])=>Math.hypot(x-u,y-v)<1.6)&&
    !dots.some(([x,y])=>Math.hypot(x-u,y-v)<1.05)&&
    !networks.some(n=>n.e!==e&&n.parts.some(t=>t.path.some(([x,y])=>Math.abs(x-u)<.85&&Math.abs(y-v)<.85)))&&
    !items.some(m=>intersects({x:u-.74,y:v-.74,w:1.48,h:1.48},m)));
   let badge='';
   if(mid){
    spots.push(mid);
    badge='<g class="flowBadge" transform="translate('+mid+')"><circle r=".69"/><use href="#mat-'+e.p+'" x="-.55" y="-.55" width="1.1" height="1.1"/></g>';
   }
   links.push({e,parts,description});
   const d=parts.map(t=>t.shape.d).join('');
   return '<g class="flowLink" data-book="item:'+e.p+'" data-edge="'+i+'" role="img" aria-label="'+esc(name)+'" style="--wire:'+color+'">'+
    '<path class="halo" d="'+d+'"/><path class="wire" d="'+d+'"/>'+
    parts.map(({shape,arrow},j)=>'<g data-branch="'+j+'"><path class="hit" d="'+shape.d+'"/>'+
     (arrow?'<path class="flowHead" transform="'+shape.arrow+'" d="M.03 0L-.62 -.34L-.52 0L-.62 .34Z"/>':'')+'</g>').join('')+
    dots.map(([x,y])=>'<circle class="joint" cx="'+x+'" cy="'+y+'" r=".22"/>').join('')+badge+'</g>';
  });
  runs=flowRuns(links);
  flowLayer.innerHTML=html.join('')+stackMarks();
  links.forEach((link,i)=>link.el=flowLayer.children[i]);
 }
 // A stack stays one tile wide in the plan. Fan the colors out slightly
 // on screen and let the user pick any level from the selection bar.
 function stackMarks(){
  const marks=[];
  for(const pin of pins){
   const {p,s,i}=pin,group=stackAt(pins,s);
   if(group.length<2)continue;
   const edge=links.findIndex(l=>l.e.p===p);
   if(edge<0)continue;
   const [a,b]=runPoints(s),vertical=verticalRun(s),axis=vertical?0:1;
   const offset=(s[4]-(group.length-1)/2)*Math.min(.33,.9/(group.length-1));
   a[axis]+=offset;b[axis]+=offset;
   let badge='';
   if(s[4]===group.length-1){
    const x=(s[0]+s[2]+1)/2,y=(s[1]+s[3]+1)/2;
    badge='<g class="stackCount" transform="translate('+x+' '+y+')"><g><rect x="-12" y="-8" width="24" height="16" rx="6"/><text y="4">×'+group.length+'</text></g></g>';
   }
   marks.push('<g class="flowLink stackLine" data-edge="'+edge+'" data-pin="'+i+'" data-book="item:'+p+'" style="--wire:'+wires.get(p)[0]+'"><path class="wire" d="M'+a+'L'+b+'"/>'+badge+'</g>');
  }
  return marks.join('');
 }
 function runAt(e,x,y){
  const el=e.target.closest('.flowLink');
  if(!el)return;
  const link=links[Number(el.dataset.edge)];
  if(!link)return;
  const p=link.e.p,idx=el.dataset.pin;
  const run=idx!==undefined?pins.find(t=>t.p===p&&t.i===+idx):
   nearestRun(runs.filter(t=>t.p===p),(x-tx)/scale-.5,(y-ty)/scale-.5);
  if(!run)return;
  const active=line?.i!==undefined&&sameRun(line.s,run.s)?line:run;
  return {...active,probe:[(x-tx)/scale,(y-ty)/scale]};
 }
 function markRun(s,blocked=false){
  if(!s){routeMark.replaceChildren();return}
  const [a,b]=runPoints(s);
  routeMark.innerHTML='<g class="routeMark'+(blocked?' blocked':'')+'"><path d="M'+a+'L'+b+'"/>'+
   [a,b].map((pt,i)=>'<circle data-end="'+i+'" style="cursor:'+(verticalRun(s)?'ns':'ew')+'-resize" cx="'+pt[0]+'" cy="'+pt[1]+'" r=".36"/>').join('')+'</g>';
 }
 function lineDetails(){
  const stack=stackAt(pins,line.s);
  const link=links.find(l=>l.e.p===line.p);
  const mid=runPoints(line.s),probe=line.probe||mid[0].map((n,i)=>(n+mid[1][i])/2);
  const rate=sectionRate(link,line.i,...probe);
  const chip=({p,s})=>'<button data-level="'+s[4]+'" aria-pressed="'+(p===line.p)+'" style="--wire:'+wires.get(p)[0]+'">'+
   mat(p,16)+esc(products[p])+' <span>↑'+s[4]+'</span></button>';
  $('selection').innerHTML=(stack.length>1?stack.map(chip).join(''):'<b>'+esc(products[line.p])+'</b>')+
   '<span class="pos">'+esc(transportLabel(line.p,rate))+'</span>'+
   (line.i===undefined?'<button id="pinRun">Pin segment</button><span>Drag onto a parallel line to stack</span>':'<button id="resetRun">Reset segment</button>')+
   (stack.length>1?'<span>Drag badge to move stack</span>':'')+'<button id="clearSelection">Deselect</button>';
  markRun(line.s);
 }
 function chooseRun(run){
  select(new Set());
  if(run){line=run;lineDetails()}
 }
 function dropRun(run,drop){
  if(drop?.blocked){toast('Choose a clear stretch of tiles.');chooseRun(run);return}
  autofit=false;
  change(next=>editRun(next,run,drop,items,result));
  chooseRun(drop&&pins.find(t=>t.p===run.p&&sameRun(t.s,drop.s)));
 }
 function moveRun(g,dx,dy){
  const run=g.run,vertical=verticalRun(run.s);
  const delta=Math.round((vertical?dx:dy)/scale);
  const shift=Math.round((vertical?dy:dx)/scale);
  if(g.delta===delta&&g.shift===shift)return;
  g.delta=delta;g.shift=shift;
  const along=vertical?(g.y-ty)/scale-.5:(g.x-tx)/scale-.5;
  if(g.end!==undefined)g.drop=shift?resizeRun(run,g.end,shift,items):null;
  else{
   const slide=Math.abs(shift)>1?shift:0;
   g.drop=delta||slide?shiftRun(run,delta,along+slide,g.group?[]:runs,items,slide):null;
   if(g.drop&&g.group)g.drop.group=true;
  }
  const s=g.drop?.s||run.s;
  markRun(s,g.drop?.blocked);
  const text=g.drop?.blocked?'<strong>Move blocked</strong>':g.drop?.target?
   '<b>Stack over '+esc(products[g.drop.target.p])+' · Level '+s[4]+'</b>':
   '<span class="pos">'+(vertical?'X '+s[0]:'Y '+s[1])+' · '+(s[2]-s[0]+s[3]-s[1]+1)+' tiles</span>';
  $('selection').innerHTML=mat(run.p,18)+'<b>'+esc(products[run.p])+'</b>'+text;
 }
 function moveLinks(changed){
  if(!links.length)return;
  const moved=changed&&new Map(changed.map(a=>[a.key,a]));
  for(const link of links){
   const {el,e,parts}=link;
   if(moved&&!changed.some(a=>e.from.has(a.key)||e.to.has(a.key)))continue;
   if(!moved&&!link.moving)continue;
   link.moving=!!moved;
   el.classList.toggle('preview',!!moved);
   if(moved&&!parts.some(t=>t.run)&&[...e.from.keys(),...e.to.keys()].every(k=>moved.has(k))){
    const key=e.from.keys().next().value,a=graph.rates.get(key).a,b=moved.get(key);
    el.setAttribute('transform','translate('+(b.x-a.x)+' '+(b.y-a.y)+')');continue;
   }
   el.removeAttribute('transform');
   const d=parts.map(({shape,path,key,arrow},i)=>{
    if(moved&&key&&moved.has(key)){
     const a=graph.rates.get(key).a,b=moved.get(key);
     const [x,y]=arrow?path.at(-1):path[0];
     const end=[x+b.x-a.x,y+b.y-a.y];
     shape=flowShape(arrow?[path[0],end]:[end,path.at(-1)]);
    }else if(moved&&parts.length===1){
     const u=e.from.keys().next().value,v=e.to.keys().next().value;
     shape=flowShape(directFlow(moved.get(u)||graph.rates.get(u).a,moved.get(v)||graph.rates.get(v).a));
    }
    const branch=el.children[2+i];
    branch.firstElementChild.setAttribute('d',shape.d);
    if(arrow)branch.lastElementChild.setAttribute('transform',shape.arrow);
    return shape.d;
   }).join('');
   for(const path of el.querySelectorAll('.halo,.wire'))path.setAttribute('d',d);
  }
 }
 function rateRows(unit,side){
  const lines=Object.entries(unit[side]);
  if(!lines.length)return '';
  return '<section class="'+(side==='i'?'incoming':'outgoing')+'"><b>'+(side==='i'?'Inputs':'Outputs')+'</b>'+
   lines.map(([p,q])=>'<div>'+mat(p,18)+'<span>'+products[p]+'</span><strong>'+(side==='o'&&recipes[unit.a.id].variable?.includes(p)?'≈':'')+esc(fmt(q))+'</strong></div>').join('')+'</section>';
 }
 function markerRate(a,total=false){
  return (result.balance[a.p].estimate?'≈':'')+fmt(a.rate*(total?a.copies:1))+' / 60 s';
 }
 function machineTip(key){
  const u=graph.rates.get(key),a=u.a,r=recipes[a.id];
  if(a.kind){
   const estimate=result.balance[a.p].estimate;
   return '<div class="transfer">'+mat(a.p,22)+'<b>'+esc(products[a.p])+'</b><strong>'+esc(markerRate(a))+'</strong></div>'+
    '<div class="tipSub">'+endpoint(key)+(a.copies>1?' of '+a.copies+' · Total '+esc(markerRate(a,true)):' · '+(a.kind==='source'?'External input':'Net output'))+'</div>'+
    (estimate?'<div class="tipSub">≈ '+esc(estimate)+'</div>':'')+
    '<div class="tipSub">Select to copy · Drag to move</div>';
  }
  return '<div class="tipTitle">'+recipes[u.a.id].name+'</div><div class="tipSub">'+endpoint(key)+' · '+Math.round(100*u.load+EPS)+'% load</div>'+
   '<div class="tipUnit">Per 60 s</div>'+rateRows(u,'i')+rateRows(u,'o')+(r.variable?'<div class="tipSub">≈ '+estimateNote(r,result.rows)+'</div>':'');
 }
 function sectionRate(link,pin,x,y,part){
  if(pin!==undefined)part=link.parts.find(t=>t.pin===Number(pin));
  return loadAt(part?[part]:link.parts,x,y);
 }
 function transferTip(link,part,rate){
  const {e,description}=link;
  const branch=part?.key,estimate=result.balance[e.p].estimate,mark=estimate?'≈':'';
  const sub=branch?(part.arrow?'To ':'From ')+endpoint(branch):description;
  const choice=pickTransport(e.p,rate);
  return '<div class="transfer">'+mat(e.p,22)+'<b>'+products[e.p]+'</b><strong>'+mark+esc(fmt(rate??e.rate))+' / 60 s</strong></div>'+
   '<div class="tipSub"><b>'+esc(choice.problem||choice.name+' · Capacity '+choice.capacity+' / 60 s')+'</b></div>'+
   '<div class="tipSub">'+esc(sub)+'</div>'+
   (rate===null||Math.abs(rate-e.rate)>EPS?'<div class="tipSub">Total '+products[e.p].toLowerCase()+' flow · '+mark+esc(fmt(e.rate))+' / 60 s</div>':'')+
   (estimate?'<div class="tipSub">≈ '+estimate+'</div>':'');
 }
 function clearHover(){
  if(!hovered)return;
  hovered=null;tip.hidden=true;
  board.classList.remove('tracing');
  for(const el of board.querySelectorAll('.activeLink,.related,.inspected')){
   el.classList.remove('activeLink','related','inspected');
  }
 }
 function tipPosition(key,b,w,h){
  const floor=board.getBoundingClientRect();
  const related=new Set(),segments=[];
  for(const {e,parts} of links){
   if(!e.from.has(key)&&!e.to.has(key))continue;
   for(const k of [...e.from.keys(),...e.to.keys()])related.add(k);
   for(const {shape} of parts)for(let i=1;i<shape.pts.length;i++){
    const [x,y]=shape.pts[i-1],[u,v]=shape.pts[i];
    segments.push({x:Math.min(x,u)-.4,y:Math.min(y,v)-.4,w:Math.abs(u-x)+.8,h:Math.abs(v-y)+.8});
   }
  }
  const left=floor.left+8,right=floor.right-w-8;
  const xs=b.left-floor.left>floor.right-b.right?[left,right]:[right,left];
  const middle=Math.max(floor.top+8,Math.min(floor.bottom-h-8,(b.top+b.bottom-h)/2));
  const options=[];
  for(const y of [middle,floor.bottom-h-8,floor.top+8]){
   for(const x of xs)options.push([x,y]);
  }
  options.push([8,middle],[innerWidth-w-8,middle],[(b.left+b.right-w)/2,b.top-h-12],[(b.left+b.right-w)/2,b.bottom+12]);
  for(const x of xs)options.push([x,floor.top-h/2],[x,innerHeight-h-8]);
  let best=Infinity,position;
  for(const [x0,y0] of options){
   const x=Math.max(6,Math.min(innerWidth-w-6,x0)),y=Math.max(6,Math.min(innerHeight-h-6,y0));
   const area={x:(x-floor.left-tx)/scale,y:(y-floor.top-ty)/scale,w:w/scale,h:h/scale};
   let score=segments.some(s=>intersects(s,area))?1e5:0;
   for(const a of items){
    const ax=floor.left+tx+a.x*scale,ay=floor.top+ty+a.y*scale;
    const overlap=Math.max(0,Math.min(ax+a.w*scale,x+w)-Math.max(ax,x))*Math.max(0,Math.min(ay+a.h*scale,y+h)-Math.max(ay,y));
    if(overlap)score+=a.key===key?1e10:overlap*(related.has(a.key)?10:1);
   }
   if(score<best){best=score;position=[x,y]}
   if(!score)break;
  }
  return position;
 }
 function hover(e){
  if(gesture||e.pointerType==='touch'||!layer.hidden)return;
  const el=e.target.closest('.unitBlock,.flowLink');
  if(!el){clearHover();return}
  const key=el.dataset.key,branch=e.target.closest('[data-branch]');
  const target=branch||el;
  const link=!key&&links[Number(el.dataset.edge)];
  const part=branch&&link.parts[Number(branch.dataset.branch)];
  const {x:px,y:py}=locate(e);
  const rate=link&&sectionRate(link,el.dataset.pin,(px-tx)/scale,(py-ty)/scale,part);
  if(hovered!==target||rate!==hoverRate){
   clearHover();hovered=target;hoverRate=rate;
   if(key){
    tip.innerHTML=machineTip(key);
    el.classList.add('inspected');
    if(links.length){
     board.classList.add('tracing');
     for(const link of links){
      const {from,to}=link.e;
      if(!from.has(key)&&!to.has(key))continue;
      link.el.classList.add('activeLink');
      for(const k of [...from.keys(),...to.keys()])nodes.get(k).classList.add('related');
     }
    }
   }else{
    const edge=link.e;
    const run=part?.run||plan.flowRoutes?.[edge.p]?.[el.dataset.pin];
    const stack=run?stackAt(pins,run):[];
    tip.innerHTML=transferTip(link,part,rate)+(stack.length>1?
     '<div class="tipSub">'+stack.map(t=>'↑'+t.s[4]+' '+esc(products[t.p])).join(' · ')+'</div>':'');
    board.classList.add('tracing');el.classList.add('activeLink');
    for(const k of [...edge.from.keys(),...edge.to.keys()])nodes.get(k).classList.add('related');
   }
   for(const mark of flowLayer.querySelectorAll('.stackLine'))mark.classList.toggle('activeLink',links[+mark.dataset.edge].el.classList.contains('activeLink'));
   tip.hidden=false;
  }else if(key)return;
  const width=tip.offsetWidth,height=tip.offsetHeight;
  let x=e.clientX+16,y=e.clientY+16;
  if(key){
   [x,y]=tipPosition(key,el.getBoundingClientRect(),width,height);
  }else{
   if(x+width>innerWidth-8)x=e.clientX-width-16;
   if(y+height>innerHeight-8)y=e.clientY-height-16;
  }
  tip.style.left=Math.max(6,Math.min(innerWidth-width-6,x))+'px';
  tip.style.top=Math.max(6,Math.min(innerHeight-height-6,y))+'px';
 }
 toggle.onclick=()=>{
  clearHover();if(line)select(new Set());enabled=!enabled;toggle.setAttribute('aria-pressed',String(enabled));
  try{localStorage.setItem(storeKey+'.flowlines',enabled?'on':'off')}catch{}
  drawLinks();
 };
 board.addEventListener('pointerover',hover);
 board.addEventListener('pointermove',hover);
 board.addEventListener('pointerleave',clearHover);
 window.addEventListener('blur',clearHover);
 window.addEventListener('scroll',clearHover,true);
 function ports(a){
  if(machines[a.type].style!=='assembly')return '';
  // Reference orientation faces south. Mark physical openings, independent of recipe.
  const path='M-.38 -.23H.38L0 .26Z';
  return '<g transform="translate('+a.w/2+' '+a.h/2+') rotate('+90*a.r+')">'+
   [-1,0,1].map(x=>'<path transform="translate('+x+' -2.94)" fill="#2575bd" d="'+path+'"/>').join('')+
   '<path transform="translate(0 3)" fill="#dc6717" d="'+path+'"/></g>';
 }
 function symbol(a){
  if(a.kind)return markerSymbol(a);
  const r=recipes[a.id],w=a.w,h=a.h,cx=w/2;
  const [,fill,stroke]=colors.get(a.id);
  const name=machineName(r,tierFor(plan,a.id),short[machines[a.type].style]);
  const size=Math.min(.86,w*1.65/(name.length+1),h*.14);
  const icon=Math.min(h*.49,w*.58,3.8);
  const flow=o=>Object.keys(o).filter(p=>o[p]).map(p=>products[p]).join(', ')||'—';
  const title=label(a)+' · '+r.name+' · '+w+' × '+h+' tiles\nInputs: '+flow(r.i)+'\nOutputs: '+flow(result.yields[a.id]);
  const badge=Object.keys(result.yields[a.id]).find(p=>result.yields[a.id][p]);
  return block(a,title,fill,stroke,
   '<g fill="'+stroke+'" opacity=".65">'+[.35,w-.35].map(x=>[.35,h-.35].map(y=>'<circle cx="'+x+'" cy="'+y+'" r=".09"/>').join('')).join('')+'</g>'+
   '<g class="art"><use href="#plant-'+a.type+'" x="'+(cx-icon/2)+'" y="'+(h*.38-icon/2)+'" width="'+icon+'" height="'+icon+'"/>'+
   (badge?'<g class="outputBadge" data-book="item:'+badge+'" transform="translate('+(cx+icon*.36)+' '+(h*.38+icon*.29)+') scale('+Math.min(1,icon*.36)+')"><circle r=".79" fill="white" stroke="'+stroke+'" stroke-width=".06"/><use href="#mat-'+badge+'" x="-.62" y="-.62" width="1.24" height="1.24"/></g>':'')+'</g>'+
   '<g class="detail"><text x="'+cx+'" y="'+(h*.765)+'" font-size="'+size+'">'+name+'</text>'+
   '<text class="dimension" x="'+cx+'" y="'+(h*.905)+'" font-size="'+Math.min(.7,h*.115)+'">'+w+' × '+h+'</text></g>'+ports(a));
 }
 function markerSymbol(a){
  const source=a.kind==='source',name=products[a.p],role=label(a);
  const fill=source?'#e1f1ff':'#fff0dd',stroke=source?'#2675ad':'#c05b17';
  const size=Math.min(.83,7.8/(name.length+1));
  const title=role+' · '+name+' · '+markerRate(a);
  return block(a,title,fill,stroke,
   '<g class="art"><use href="#mat-'+a.p+'" x="1.16" y=".23" width="2.68" height="2.68"/>'+
   '<g transform="translate(3.95 2.2)"><circle r=".69" fill="'+stroke+'" stroke="white" stroke-width=".08"/>'+
   '<path transform="translate(-.48 -.48) scale(.04)" d="'+paths[source?'outs':'ins']+'" stroke="white" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none"/></g></g>'+
   '<text class="detail" x="2.5" y="3.62" font-size="'+size+'">'+esc(name)+'</text>'+
   '<text class="role" x="2.5" y="4.58" font-size=".76">'+role+'</text>');
 }
 function block(a,title,fill,stroke,content){
  const {w,h}=a;
  return '<g class="unitBlock'+(a.kind?' marker '+a.kind:'')+'" data-book="'+(a.kind?'item:'+a.p:'recipe:'+a.id)+'" data-key="'+a.key+'" transform="translate('+a.x+' '+a.y+')" role="img" aria-label="'+esc(title)+'">'+
   '<rect class="selectionRim" width="'+w+'" height="'+h+'" rx=".34"/>'+
   '<rect class="base" width="'+w+'" height="'+h+'" rx=".34" fill="'+fill+'" stroke="'+stroke+'"/>'+
   content+
   '<g transform="translate(.55 .55)" aria-hidden="true"><g class="selectionMark">'+
   '<circle r="9" stroke="white" stroke-width="1.5"/><path d="M-4 0l2.7 2.8L4-3" fill="none" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></g></g></g>';
 }
 function camera(){
  clearHover();
  const transform='translate('+tx+' '+ty+') scale('+scale+')';
  world.setAttribute('transform',transform);flowLayer.setAttribute('transform',transform);routeMark.setAttribute('transform',transform);
  board.style.backgroundPosition=tx+'px '+ty+'px';
  const step=scale<1?100:scale<5?10:1;
  board.style.setProperty('--countScale',1/scale);
  board.style.setProperty('--tile',scale*step+'px');
  board.style.setProperty('--major',scale*step*5+'px');
  board.style.setProperty('--markScale',Math.min(.083,1/scale));
  board.classList.toggle('far',scale<10);
  board.classList.toggle('tiny',scale<7);
  board.classList.toggle('distant',scale<2);
  $('zoomValue').textContent=Math.round(scale*5)+'%';
 }
 function fit(){
  const b=bounds([...items,...pins.map(t=>runBox(t.s))]);
  scale=items.length?Math.min(38,(board.clientWidth-48)/b.w,(board.clientHeight-48)/b.h):20;
  tx=(board.clientWidth-b.w*scale)/2-b.x*scale;
  ty=(board.clientHeight-b.h*scale)/2-b.y*scale;
  autofit=true;camera();
 }
 function zoom(next,x=board.clientWidth/2,y=board.clientHeight/2){
  if(gesture)return;
  next=Math.max(.08,Math.min(88,next));
  tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;
  scale=next;autofit=false;camera();
 }
 function details(preview){
  if(line)return lineDetails();
  const list=preview?.changed||items.filter(a=>selected.has(a.key)),b=bounds(list);
  let text='';
  if(list.length===1){
   const a=list[0];
   if(a.kind){
    text='<b data-book="item:'+a.p+'">'+endpoint(a.key)+' · '+esc(products[a.p])+'</b><span>'+esc(markerRate(a))+'</span>';
    if(!gesture)text+='<button id="copyMarker" title="Copy and split flow evenly (D)">'+ico('copy',15)+'Copy</button>'+
     (a.copies>1?'<button id="removeMarker" title="Remove this copy (Delete)">'+ico('trash',15)+'Remove</button>':'');
   }else text='<b data-book="recipe:'+a.id+'">'+label(a)+'</b><span data-book="recipe:'+a.id+'">'+recipes[a.id].name+'</span>';
  }else if(list.length)text='<b>'+list.length+' selected</b>';
  if(list.length){
   if(list.length!==1||!list[0].kind)text+='<span>'+b.w+' × '+b.h+' tiles</span>';
   text+='<span class="pos">X '+b.x+' &nbsp; Y '+b.y+'</span>';
   if(preview?.blocked)text+='<strong>Move blocked</strong>';
   else if(!gesture)text+='<button id="clearSelection">Deselect</button>';
  }else if(items.length)text=pan||space?'Drag to pan · '+(mac?'Pinch':'Scroll')+' to zoom':selectionHint;
  $('selection').innerHTML=text;
  $('rotate').disabled=!list.length;
 }
 function select(keys){
  if(line){line=null;markRun(null)}
  selected=keys;
  for(const [key,n] of nodes)n.classList.toggle('selected',keys.has(key));
  details();
 }
 function refresh(){
  cancel();clearHover();
  const next=layoutFor(plan,result);
  const sig=next.filter(a=>!a.kind).map(a=>a.key+':'+a.type).join('|'),reset=lastPlan!==db.index||signature!==sig;
  if(lastPlan!==db.index)selected.clear();
  lastPlan=db.index;signature=sig;items=next;
  if(reset||(!plan.layout&&!plan.flowRoutes))colors=wires=null;
  colors=machineColors(items,result.yields,colors);
  world.innerHTML=items.map(symbol).join('');
  nodes=new Map([...world.children].map(n=>[n.dataset.key,n]));
  graph=materialFlows(plan,result,items);drawLinks();
  select(new Set([...selected].filter(k=>nodes.has(k))));
  const b=bounds(items);
  $('mapStats').innerHTML='<b>'+result.installed+' machine'+(result.installed===1?'':'s')+'</b>'+(items.length?'<span>'+b.w+' × '+b.h+' tiles</span>':'');
  $('mapEmpty').hidden=!!items.length;
  $('emptyText').textContent=result.installed>layoutLimit?'Layout supports up to '+layoutLimit+' machines. Reduce production to continue.':'Add a production target to place machines.';
  $('arrange').disabled=$('generateBlueprint').disabled=!items.length;
  if(reset||autofit)fit();
 }
 function show(on){
  cancel();clearHover();finishEdit();hideTip();clearTrace();
  const history=$('historyControls');
  if(on)$('mapStats').before(history);
  else $('syncStatus').after(history);
  $('production').hidden=on;$('layout').hidden=!on;
  $('productionTab').setAttribute('aria-pressed',String(!on));$('layoutTab').setAttribute('aria-pressed',String(on));
  if(on)refresh();
 }
 function mode(value){
  pan=value;
  for(const [name,on] of [['pointerMode',!pan],['panMode',pan]]){
   $(name).classList.toggle('on',on);$(name).setAttribute('aria-pressed',String(on));
  }
  board.classList.toggle('pan',pan||space);details();
 }
 function commit(move){
  if(move.blocked){toast('Leave room for other machines and markers.');return}
  autofit=false;
  change(next=>{next.layout={...positions(items),...positions(move.changed)}});
 }
 function editMarker(remove){
  if(gesture||selected.size!==1)return;
  const a=items.find(a=>selected.has(a.key));
  if(!a?.kind||remove&&a.copies===1)return;
  const wasFit=autofit;
  let copy;
  change(next=>{
   if(remove)next.layout=removeEndpoint(items,a);
   else{
    copy=copyEndpoint(items,a);
    next.layout=positions([...items,copy]);
   }
  });
  if(remove)select(new Set());
  else if(copy&&nodes.has(copy.key)){
   select(new Set([copy.key]));
   if(!wasFit){
    // Keep the new selection visible without changing the user's zoom.
    const reveal=(px,size)=>Math.max(14-px,Math.min(size-14-px-markerSize*scale,0));
    tx+=reveal(tx+copy.x*scale,board.clientWidth);ty+=reveal(ty+copy.y*scale,board.clientHeight);camera();
   }
  }
  board.focus({preventScroll:true});
 }
 function rotate(){if(selected.size&&!gesture)commit(moveGroup(items,selected,0,0,true))}
 function box(x,y,w,h){
  for(const [k,v] of Object.entries({x,y,width:w,height:h}))marquee.setAttribute(k,v);
 }
 function locate(e){
  const rect=board.getBoundingClientRect();
  return {x:e.clientX-rect.left,y:e.clientY-rect.top};
 }
 function start(e){
  if(gesture||!items.length||e.button>2)return;
  clearHover();e.preventDefault();board.focus({preventScroll:true});
  const {x,y}=locate(e),key=e.target.closest('.unitBlock')?.dataset.key;
  const multi=e.shiftKey||e.ctrlKey||e.metaKey;
  const panning=pan||space||e.button===1||e.button===2;
  const end=line&&!panning?e.target.dataset?.end:undefined;
  const picked=!panning&&!key&&runAt(e,x,y);
  const group=picked&&picked.i!==undefined&&(e.shiftKey||!!e.target.closest('.stackCount'))&&stackAt(pins,picked.s).length>1;
  const run=end!==undefined?line:(!multi||group)&&picked;
  const kind=panning?'pan':key?'move':run?'line':'box';
  gesture={kind,x,y,tx,ty,key,multi,run,group,end,before:new Set(selected),pointer:e.pointerId};
  // Wait for release so a secondary drag can pan over any machine or line.
  if(e.button===2)gesture.lookup=e.target;
  board.setPointerCapture(e.pointerId);
  if(kind==='line'){
   chooseRun(run);
  }else if(kind==='move'){
   if(!selected.has(key))select(new Set([...(multi?selected:[]),key]));
  }else if(kind==='box'&&!multi)select(new Set());
  if(kind!=='box')board.classList.add('moving');
 }
 function preview(e){
  const g=gesture;
  if(!g||e.pointerId!==g.pointer)return;
  const {x,y}=locate(e),dx=x-g.x,dy=y-g.y;
  if(!g.dragged&&Math.hypot(dx,dy)<3)return;
  g.dragged=true;
  if(g.kind==='pan'){
   tx=g.tx+dx;ty=g.ty+dy;autofit=false;camera();return;
  }
  if(g.kind==='line'){moveRun(g,dx,dy);return}
  if(g.kind==='box'){
   const left=Math.min(x,g.x),top=Math.min(y,g.y),w=Math.abs(dx),h=Math.abs(dy);
   box(left,top,w,h);
   const area={x:(left-tx)/scale,y:(top-ty)/scale,w:w/scale,h:h/scale};
   const keys=new Set(g.multi?g.before:[]);
   for(const a of items)if(intersects(area,a))keys.add(a.key);
   select(keys);return;
  }
  const mx=Math.round(dx/scale),my=Math.round(dy/scale);
  if(g.mx===mx&&g.my===my)return;
  g.mx=mx;g.my=my;g.move=moveGroup(items,selected,mx,my);
  for(const a of g.move.changed){
   const n=nodes.get(a.key);
   n.setAttribute('transform','translate('+a.x+' '+a.y+')');n.classList.toggle('invalid',g.move.blocked);
  }
  moveLinks(g.move.changed);details(g.move);
 }
 function release(){
  const g=gesture;gesture=null;
  if(board.hasPointerCapture(g.pointer))board.releasePointerCapture(g.pointer);
  board.classList.remove('moving');box(0,0,0,0);
  if(g.move)for(const a of items)if(selected.has(a.key)){
   const n=nodes.get(a.key);n.setAttribute('transform','translate('+a.x+' '+a.y+')');n.classList.remove('invalid');
  }
  if(g.move)moveLinks(null);
  return g;
 }
 function cancel(){
  if(!gesture)return;
  const g=release();select(g.before);
 }
 function finish(e){
  if(!gesture||gesture.pointer!==e.pointerId)return;
  preview(e);
  const g=release();
  if(g.run){if(g.drop)dropRun(g.run,g.drop);else chooseRun(g.run);return}
  if(g.lookup&&!g.dragged){
   const ref=bookTarget(g.lookup);
   if(ref)recipeBook.open(ref);
  }
  if(g.kind==='move'&&!g.dragged&&g.before.has(g.key)){
   if(g.multi){g.before.delete(g.key);select(g.before)}
   else select(new Set([g.key]));
  }
  if(g.move&&(g.mx||g.my))commit(g.move);
  details();
 }
 board.addEventListener('contextmenu',e=>{
  if(!items.length)return;
  if(e.button===2)e.preventDefault();
  else if(!gesture){
   const ref=bookTarget(e.target);
   if(ref){e.preventDefault();clearHover();recipeBook.open(ref)}
  }
 });
 board.addEventListener('pointerdown',start);
 board.addEventListener('pointermove',preview);
 board.addEventListener('pointerup',finish);
 board.addEventListener('pointercancel',cancel);
 board.addEventListener('lostpointercapture',e=>{if(gesture?.pointer===e.pointerId)cancel()});
 // Mac scroll deltas are in screen pixels. Chromium and Firefox send
 // Ctrl-wheel for a pinch, while Safari provides cumulative gesture scales.
 let pinch=null;
 board.addEventListener('wheel',e=>{
  if(!items.length)return;
  e.preventDefault();
  if(gesture||pinch)return;
  if(mac&&!e.ctrlKey&&!e.metaKey){
   const unit=e.deltaMode===1?16:e.deltaMode===2?board.clientHeight:1;
   tx-=e.deltaX*unit;ty-=e.deltaY*unit;autofit=false;camera();return;
  }
  const p=locate(e),speed=e.deltaMode?0.12:mac?0.01:0.0025;
  zoom(scale*Math.exp(-Math.max(-1,Math.min(1,e.deltaY*speed))),p.x,p.y);
 },{passive:false});
 if(mac){
  board.addEventListener('gesturestart',e=>{
   if(!items.length)return;
   e.preventDefault();
   if(!gesture){
    const point=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)?locate(e):{};
    pinch={...point,scale};
   }
  },{passive:false});
  board.addEventListener('gesturechange',e=>{
   if(!pinch)return;
   e.preventDefault();
   if(e.scale>0)zoom(pinch.scale*e.scale,pinch.x,pinch.y);
  },{passive:false});
  window.addEventListener('gestureend',e=>{if(pinch){e.preventDefault();pinch=null}},{passive:false});
  window.addEventListener('blur',()=>{pinch=null});
 }
 // Keep the production row in view when returning from the floor.
 let productionScroll=0;
 $('productionTab').onclick=$('backProduction').onclick=()=>{
  if($('layout').hidden)return;
  show(false);window.scrollTo(0,productionScroll);
 };
 $('layoutTab').onclick=()=>{
  if(!$('layout').hidden)return;
  productionScroll=window.scrollY;
  show(true);window.scrollTo(0,0);
 };
 $('pointerMode').onclick=()=>mode(false);
 $('panMode').onclick=()=>mode(true);
 $('fit').onclick=fit;$('zoomValue').onclick=()=>zoom(20);
 $('zoomIn').onclick=()=>zoom(scale*1.25);$('zoomOut').onclick=()=>zoom(scale/1.25);
 $('rotate').onclick=rotate;
 $('generateBlueprint').onclick=()=>showBlueprint(plan.name,items);
 $('selection').onclick=e=>{
  const button=e.target.closest('button'),id=button?.id;
  if(line&&button?.dataset.level!==undefined)chooseRun({...stackAt(pins,line.s)[+button.dataset.level],probe:line.probe});
  if(id==='pinRun'&&line)dropRun(line,{s:line.s});
  if(id==='resetRun'&&line)dropRun(line);
  if(id==='clearSelection')select(new Set());
  if(id==='copyMarker'||id==='removeMarker')editMarker(id==='removeMarker');
 };
 $('arrange').onclick=()=>{
  colors=wires=null;
  select(new Set());change(next=>{
   delete next.flowRoutes;
   if(items.some(a=>a.copies>1))next.layout=positions(autoLayout(plan,result));
   else delete next.layout;
  });fit();
 };
 $('geometry').onclick=()=>openBox('Machine footprints','<div class="block">'+
  '<p>One small grid square is one tile at normal zoom. Auto-arrange puts each production step in a column, with at least five tiles between recipe groups and at least one between copies. You can move them closer by hand.</p>'+
  '<p>Drag a flowline sideways or drop it onto a parallel line to stack them. Click a stack to pick a product below. Drag the count badge or Shift-drag to move the stack together. Drag either end dot to resize. Level 0 is on the ground. Hover or select a section to see the cheapest researched transport for its flow. Delete resets the selected segment. For input belts, stack one run per ingredient three or four tiles from the input face. The export extends each run to the stores and taps.</p>'+
  '<p>Blue sources supply imports. Orange sinks collect net outputs. Select one and choose Copy (D) to split its flow equally. Delete removes a spare copy. Input belts replace each source with Unit storage II. Sinks stay out of blueprints.</p>'+
  '<p>Sizes come from the game export. Assemblies face south, with three blue inputs and one orange output from the reference layout. The export does not specify other port positions.</p>'+
  '<p>'+selectionHint+'. Shift-click to toggle machines. Drag the selection, use arrow keys to nudge, or press R to rotate. Press F to fit the full layout.</p></div>');
 document.addEventListener('keydown',e=>{
  if($('layout').hidden||!layer.hidden||e.target.matches('input,textarea'))return;
  const key=e.key.toLowerCase();
  if(key==='escape'){if(gesture)cancel();else select(new Set());return}
  if(gesture)return;
  if(e.ctrlKey||e.metaKey){
   if(key==='a'){e.preventDefault();select(new Set(nodes.keys()))}
   return;
  }
  if(key===' '&&!e.repeat&&!e.target.closest('button:focus-visible')){e.preventDefault();space=true;mode(pan)}
  if(key==='d'&&!e.repeat)editMarker(false);
  if(key==='delete'||key==='backspace'){e.preventDefault();if(!e.repeat){if(line?.i!==undefined)dropRun(line);else editMarker(true)}}
  if(key==='r')rotate();
  if(key==='f')fit();
  const arrow={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[key];
  if(arrow&&line){
   e.preventDefault();
   const k=verticalRun(line.s)?0:1,delta=arrow[k]*(e.shiftKey?5:1);
   if(delta)dropRun(line,shiftRun(line,delta,(line.s[1-k]+line.s[3-k])/2,runs,items));
  }else if(arrow&&selected.size){
   e.preventDefault();const d=e.shiftKey?5:1;commit(moveGroup(items,selected,arrow[0]*d,arrow[1]*d));
  }
 });
 function resetSpace(){if(space){space=false;mode(pan)}}
 window.addEventListener('keyup',e=>{if(e.key===' ')resetSpace()});
 window.addEventListener('blur',()=>{cancel();resetSpace()});
 new ResizeObserver(()=>{if(!$('layout').hidden&&autofit&&!gesture)fit()}).observe(board);
 return {refresh,show,busy:()=>!!gesture};
})();
if(plan.flowRoutes)boardUI.show(true);
