// Dev only. Local coordinates (u,v) follow the row and its inward normal.
// All emitted entities and the port audit use north-positive game coordinates.
const beltDirections=[[1,0],[0,1],[-1,0],[0,-1]];
const beltStep=([x,y,z],[dx,dy],n=1)=>[x+n*dx,y+n*dy,z];
const beltDelta=([x,y,z],[a,b,c])=>{
 if(z!==c||(x===a)===(y===b))throw Error('Expected a straight, level belt.');
 return [Math.sign(a-x),Math.sign(b-y)];
};
const flatLift='LiftIoPortShape_FlatConveyor_',flatZip='MiniZip_IoPortShape_FlatConveyor';
const beltOffsets=[[],[0],[-1,1],[-1,0,1]];
// Draw straight schematic drops on the same input slots as the blueprint.
// Return tile centers up to the pinned run, starting at the machine edge.
function beltTapPath(a,run,count){
 if(a.kind||machines[a.type].style!=='assembly'||count>3)return;
 const [x,y,u,v,z]=run,off=beltOffsets[count]?.[z];
 if(off===undefined)return;
 const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][a.r];
 const cx=a.x+a.w/2-dy*off,cy=a.y+a.h/2+dx*off;
 const gap=dx?(x+.5-cx)*dx-2.5:(y+.5-cy)*dy-2.5;
 if(![3,4].includes(gap)||(dx?(x!==u||cy<y||cy>v+1):(y!==v||cx<x||cx>u+1)))return;
 const path=[[cx+dx*3,cy+dy*3]];
 for(let i=1;i<=gap;i++)path.push([cx+dx*(i+2.5),cy+dy*(i+2.5)]);
 return path;
}
// Use the same offset outlet and inlet junction in the schematic and wire
// model. Otherwise the displayed split can change sides by one tile.
function beltFeed(su,taps){
 const distance=f=>Math.min(...taps.map(t=>Math.abs(f-t)));
 const outlet=[su-1,su+1].sort((a,b)=>distance(b)-distance(a))[0];
 // Move one tile sideways before the junction if a centered store would
 // otherwise put two splitters directly against one another.
 const feed=distance(outlet)<2?outlet+Math.sign(outlet-su):outlet;
 return {outlet,feed,clear:distance(feed)>=2};
}
function beltFeedPath(source,run,receivers,count){
 if(source.kind!=='source'||!receivers.length||!beltProducts[source.p])return;
 const r=receivers[0].r;
 if(receivers.some(a=>a.r!==r||!beltTapPath(a,run,count)))return;
 const [x,y,u,v,z]=run;
 const [dx,dy]=[[0,1],[-1,0],[0,-1],[1,0]][r];
 const along=([a,b])=>a*dy-b*dx,depth=([a,b])=>a*dx+b*dy;
 const center=a=>[a.x+(a.w-1)/2,a.y+(a.h-1)/2];
 const taps=receivers.map(a=>along(center(a))+beltOffsets[count][z]);
 const {outlet,feed,clear}=beltFeed(along(center(source)),taps);
 const face=depth(center(source))+2,spine=depth([x,y]);
 if(!clear||spine-face>4096||spine-face<(z?4:2))return;
 const point=(i,j)=>[i*dy+j*dx+.5,j*dy-i*dx+.5];
 const path=[point(outlet,face+.5)];
 for(let j=face+1;j<spine;j++)path.push(point(outlet,j));
 if(feed!==outlet)path.push(point(feed,spine-1));
 path.push(point(feed,spine));
 const ends=[along([x,y]),along([u,v])];
 const end=Math.min(Math.max(...ends),Math.max(Math.min(...ends),feed));
 if(Math.abs(end-feed)>4096)return;
 for(let i=1;i<=Math.abs(end-feed);i++)path.push(point(feed+i*Math.sign(end-feed),spine));
 return path;
}
function beltExample(){
 const p=blank('Belt workshop',3);
 p.targets=[{p:'cp1',mode:'rate',value:72}];
 p.sources.cp1='wcp1';
 p.layout={'sink:cp1:0':[8,21,0]};
 p.flowRoutes={};
 ['wood','slab','steel'].forEach((product,i)=>{
  p.layout['wcp1:'+i]=[8*i,12,0];
  p.layout['source:'+product+':0']=[8*i-5,0,0];
  p.flowRoutes[product]=[[1,9,19,9,i]];
 });
 return p;
}

function beltBlueprint(p,items,state=db?.research){
 const row=items.filter(a=>!a.kind),first=row[0];
 if(!first||row.some(a=>machines[a.type].style!=='assembly'))
  throw Error('Use a single row of assemblers. Other machine ports are unknown.');
 const r=first.r,rot=(3-r+4)%4,forward=beltDirections[rot],across=beltDirections[(rot+1)%4];
 const along=([x,y],axis)=>x*axis[0]+y*axis[1];
 const point=(u,v,z=0)=>[u*across[0]+v*forward[0],u*across[1]+v*forward[1],z];
 const center=a=>[a.x+(a.w-1)/2,-a.y-(a.h-1)/2];
 const face=a=>along(center(a),forward)-2.5;
 const front=face(first);
 if(row.some(a=>a.r!==r||face(a)!==front||a.w!==(r%2?6:5)||a.h!==(r%2?5:6)))
  throw Error('Align all 5 × 6 assemblers with their inputs facing the same aisle.');
 const needed=[...new Set(row.flatMap(a=>Object.keys(recipes[a.id].i)))];
 if(!needed.length||needed.length>3)throw Error('Use up to three different solid inputs per row.');
 const solved=solve(p);
 const lanes=needed.map(product=>{
  const label=products[product],fail=msg=>{throw Error(label+' · '+msg)};
  if(!own(beltProducts,product))fail('No verified unit storage and flat belt pairing.');
  if(row.some(a=>recipes[a.id].o[product]))fail('Internal supply is unsupported. Use external sources.');
  const sources=items.filter(a=>a.kind==='source'&&a.p===product);
  if(sources.length!==1)fail('Use one source marker per input.');
  const source=sources[0];
  if(solved.balance[product]?.shortage>EPS)fail('Resolve the ingredient shortage first.');
  const supply=pickTransport(product,source.rate,state);
  if(supply.problem)fail(supply.problem);
  const consumers=row.filter(a=>recipes[a.id].i[product]);
  const centers=consumers.map(a=>along(center(a),across));
  const lo=Math.min(...centers),hi=Math.max(...centers);
  const pins=p.flowRoutes?.[product]||[];
  if(pins.length!==1)fail('Pin one straight run along the input row.');
  const [x,y,a,b,z]=pins[0],start=[x,-y],end=[a,-b];
  const v=along(start,forward),s=along(start,across),t=along(end,across);
  if(v!==along(end,forward)||s===t)fail('Run parallel to the input faces.');
  if(![3,4].includes(front-v))fail('Place the stack three or four tiles from the input face.');
  if(Math.min(s,t)>hi+1||Math.max(s,t)<lo-1)fail('Move the run alongside the receiving row.');
  if(![0,1,2].includes(z))fail('Use levels 0, 1 or 2.');
  return {product,source,centers,v,z,start:Math.min(s,t),end:Math.max(s,t)};
 }).sort((a,b)=>a.z-b.z);
 if(new Set(lanes.map(l=>l.z)).size!==lanes.length)throw Error('Assign a different height to each input.');
 if(lanes.some(l=>l.v!==lanes[0].v)||Math.max(...lanes.map(l=>l.start))>=Math.min(...lanes.map(l=>l.end)))
  throw Error('Stack the parallel runs on the same tiles for at least two tiles.');
 const offsets=beltOffsets[lanes.length];
 const stores=[],parts=[];
 for(const [index,lane] of lanes.entries()){
  const {product,source,centers,v,z}=lane;
  const fail=msg=>{throw Error(products[product]+' · '+msg)};
  const taps=centers.map(u=>u+offsets[index]).sort((a,b)=>a-b);
  const su=along(center(source),across),sv=along(center(source),forward);
  // A unit store has two outlets, one tile either side of center. Leave
  // room for the ascending lift and a level tile before a possible fork.
  if(sv+2+(z?4:2)>v)fail('Move the source behind the stack. Leave at least three empty tiles for raised feeds.');
  const {outlet,feed,clear}=beltFeed(su,taps);
  if(!clear)fail('Shift the source sideways to clear the nearest split.');
  if(Math.max(taps.at(-1),feed)-Math.min(taps[0],feed)>4096||v-sv>4096)fail('Shorten the feed or row to 4,096 tiles.');
  stores.push({type:'StorageUnitT2',product,transform:[...point(su,sv),rot,0]});
  function lift(u,y,down){
   const [x,b]=point(u,y);
   parts.push({type:flatLift+(down?'_':'')+z,transform:[x+Math.max(0,forward[0]),b+Math.max(0,forward[1]),0,(rot+(down?2:0))%4,0]});
  }
  function fork(u){
   parts.push({type:flatZip,transform:[...point(u,v,z),0,0]});
   return point(u,v,z);
  }
  // Exclude the two connected tiles. A last elbow remains a conveyor,
  // never a two-sided junction. One tile may have distinct end directions.
  function run(...points){
   const back=beltDelta(points[1],points[0]),out=beltDelta(points.at(-2),points.at(-1));
   const a=beltStep(points[0],back,-1),b=beltStep(points.at(-1),out,-1);
   const path=[a];
   for(const q of [...points.slice(1,-1),b])if(String(q)!==String(path.at(-1)))path.push(q);
   parts.push({back,out,path,pillars:[]});
  }
  if(z)lift(outlet,sv+3,false);
  const inlet=[point(outlet,sv+(z?4:2),z)];
  if(outlet!==feed)inlet.push(point(outlet,v-1,z),point(feed,v-1,z));
  const branches=[taps.filter(t=>t<feed).reverse(),taps.filter(t=>t>feed)].filter(b=>b.length);
  if(branches.length===2)run(...inlet,fork(feed));
  for(const branch of branches){
   let start=branches.length===2?[point(feed,v,z)]:[...inlet,point(feed,v,z)];
   for(const u of branch){
    if(z)lift(u,front-2,true);
    const tap=point(u,v,z),dest=point(u,z?front-2:front,z);
    if(u===branch.at(-1))run(...start,tap,dest);
    else{
     run(...start,fork(u));
     // At pitch three the junction and lift are neighbors. At pitch
     // four there is one conveyor tile between them.
     if(!z||front-v===4)run(tap,dest);
     else lane.direct=true;
     start=[tap];
    }
   }
  }
 }
 const buildings=blueprintBuildings(row,false);
 // Use observed tiered IDs for the v4 compatibility header where known.
 // Unobserved assignments retain the current wiki prototype.
 const tiered={
  AssemblyElectrifiedT2:{wcp1:'CpAssemblySteelT3',wcp2:'Cp2AssemblyT3',wcp3:'Cp3AssemblyT2',
   welecs:'ElectronicsAssemblyT3',wparts:'MechPartsAssemblyT3',wvp2:'VehicleParts2AssemblyT1',wlab1:'LabEquipment1AssemblyT2'},
  AssemblyElectrified:{wvp1:'VehicleParts1AssemblyT2'}
 };
 for(const a of buildings)a.recipe=tiered[a.type]?.[a.id]||a.recipe;
 const {rates}=materialFlows(p,solved,items);
 for(const [i,b] of buildings.entries())b.demand=rates.get(row[i].key).i;
 const data={buildings,stores,parts,lanes,gap:front-lanes[0].v,state};
 auditBelts(data,true);
 return data;
}

// Reconstruct physical ports from the fields going to the writer. No routing
// coordinates, intended edges or product labels on transports are trusted.
function auditBelts({buildings,stores,parts,state},initialize=false){
 const occupied=new Map(),inputs=new Map(),outputs=new Map(),edges=new Map(),parents=new Map();
 const junctions=new Set(),columns=new Map(),lines=new Map();
 function reserve(a,q,axis=null){
  const key=String(q),xy=q.slice(0,2).join();
  if(occupied.has(key))throw Error('Collision at '+key+'. Move the source or change the stack.');
  occupied.set(key,a);
  if(!columns.has(xy))columns.set(xy,[]);
  columns.get(xy).push({a,axis,q});
 }
 function port(map,a,q,d){
  const key=q+'>'+beltStep(q,d);
  if(map.has(key))throw Error('Duplicate port at '+q);
  map.set(key,a);
 }
 for(const a of [...buildings,...stores,...parts]){
  edges.set(a,[]);parents.set(a,[]);
  if(a.path){
   let q=a.path[0];
   const cells=[q];
   for(const end of a.path.slice(1)){
    const d=beltDelta(q,end);
    while(String(q)!==String(end)){
     if(cells.length>10000)throw Error('Belt segment too long.');
     q=beltStep(q,d);cells.push(q);
    }
   }
   for(const d of [a.back,a.out])if(!beltDirections.some(v=>String(v)===String(d)))throw Error('Invalid conveyor direction.');
   port(inputs,a,cells[0],a.back);port(outputs,a,q,a.out);
   cells.forEach((c,i)=>{
    const from=i?beltDelta(c,cells[i-1]):a.back,to=i+1<cells.length?beltDelta(c,cells[i+1]):a.out;
    if(String(from)===String(to))throw Error('Conveyor reverses at '+c);
    reserve(a,c,Math.abs(from[0])===Math.abs(to[0])?(to[0]?'x':'y'):null);
   });
   lines.set(a,cells);
   continue;
  }
  const [x,y,z,rot]=a.transform||[a.x,a.y,0,a.rotation],q=[x,y,z];
  const d=beltDirections[rot],back=beltDirections[(rot+2)%4],side=beltDirections[(rot+1)%4];
  if(a.type===flatZip){
   reserve(a,q);junctions.add(a);
   for(const dir of beltDirections){port(inputs,a,q,dir);port(outputs,a,q,dir)}
  }else if(a.type.startsWith(flatLift)){
   const h=Number(a.type.at(-1)),down=a.type.includes('__');
   if(![1,2].includes(h)||z!==0)throw Error('Unknown lift height.');
   const dir=down?back:d;
   const start=[x-Math.max(dir[0],0),y-Math.max(dir[1],0),down?h:0];
   const end=beltStep(start,dir);end[2]=down?0:h;
   port(inputs,a,start,down?d:back);port(outputs,a,end,dir);
   for(const [u,v] of [start,end])for(let i=0;i<=h;i++)reserve(a,[u,v,i]);
  }else{
   const store=a.type==='StorageUnitT2';
   const w=store||d[1]?5:6,h=store||d[0]?5:6;
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)for(let k=0;k<3;k++)
    reserve(a,[x+i-Math.floor(w/2),y+j-Math.floor(h/2),k]);
   if(store){
    for(const i of [-1,1])port(outputs,a,beltStep(beltStep(q,d,2),side,i),d);
   }else{
    const face=beltStep(q,back,d[0]+d[1]>0?3:2);
    for(const i of [-1,0,1])port(inputs,a,beltStep(face,side,i),back);
   }
  }
 }
 for(const [key,a] of outputs){
  const b=inputs.get(key.split('>').reverse().join('>'));
  if(!b)continue;
  edges.get(a).push(b);parents.get(b).push(a);
 }
 for(const a of [...parts,...stores]){
  if(parents.get(a).length!==(a.type==='StorageUnitT2'?0:1)||edges.get(a).length!==(junctions.has(a)?2:1))
   throw Error('Unmatched or ambiguous connection at '+(a.path?.[0]||a.transform.slice(0,3))+'. Check direction and height.');
 }
 const flow=new Map(),queue=stores.slice();
 for(const a of stores)flow.set(a,a.product);
 for(const a of queue)for(const child of edges.get(a)){
  if(!child.transform&&!child.path)continue;
  if(flow.has(child))throw Error('Mixed feeds or loop.');
  flow.set(child,flow.get(a));queue.push(child);
 }
 if(parts.some(a=>!flow.has(a)))throw Error('Unreachable belt or loop.');
 for(const a of buildings){
  const got=parents.get(a).map(f=>flow.get(f)).sort();
  if(String(got)!==String(Object.keys(recipes[a.id].i).sort()))
   throw Error('Missing or incorrect ingredient at '+a.x+','+a.y+'.');
 }
 // Sum only the consumers downstream of this exact connector. A branch
 // heading the other way at the inlet has a separate capacity requirement.
 const demand=new Map();
 for(const a of queue.reverse()){
  const product=flow.get(a);
  const rate=edges.get(a).reduce((sum,b)=>sum+(b.demand?.[product]??demand.get(b)),0);
  demand.set(a,rate);
  if(!a.path)continue;
  const choice=pickTransport(product,rate,state);
  if(choice.problem)throw Error(products[product]+' · '+choice.problem);
  if(initialize){a.type=choice.id;a.rate=rate}
  if(a.type!==choice.id||Math.abs(a.rate-rate)>EPS)throw Error('Incorrect belt tier or flow at '+a.path[0]);
 }
 // Only share pillars on straight parallel tracks. Aim for four tiles
 // between supports, allowing up to seven near a turn or connector.
 const supported=new Set(),key=q=>q.slice(0,2).join();
 function clear(c){return c.every(e=>e.axis&&e.axis===c[0].axis)}
 if(initialize){
  for(const cells of lines.values()){
   if(!cells[0][2])continue;
   let last=-1;
   while(cells.length-last>4){
    let best=-1;
    for(let i=last+1;i<=Math.min(last+7,cells.length-1);i++){
     const xy=key(cells[i]);
     if(supported.has(xy)&&i-last<=5){best=i;break}
     if(clear(columns.get(xy))&&(best<0||Math.abs(i-last-4)<Math.abs(best-last-4)))best=i;
    }
    if(best<0)break;
    supported.add(key(cells[best]));last=best;
   }
  }
  for(const xy of supported)for(const {a,q} of columns.get(xy))a.pillars.push(q.slice(0,2));
 }
 for(const [a,cells] of lines){
  const marked=new Set(a.pillars.map(String));
  for(const xy of marked){
   const col=columns.get(xy);
   if(!col||!clear(col)||!col.some(e=>e.a===a)||!col.some(e=>e.q[2])||
    !col.every(e=>e.a.pillars.some(p=>String(p)===xy)))throw Error('Invalid shared support at '+xy);
  }
  let span=0;
  if(cells[0][2])for(const q of cells){
   span=marked.has(key(q))?0:span+1;
   if(span>6)throw Error('No safe support near '+q+'. Move the source sideways.');
  }
 }
 return flow;
}

// An explicit, undoable setup for a single recipe. Subsequent exports always
// use the edited positions and pins, including rotated layouts.
function arrangeBeltRow(p,items){
 const row=items.filter(a=>!a.kind),sources=items.filter(a=>a.kind==='source');
 const sinks=items.filter(a=>a.kind==='sink');
 if(!sources.length||sources.length>3||sources.length!==Object.keys(recipes[row[0].id].i).length)
  throw Error('Use one source per ingredient, up to three.');
 p.layout={};p.flowRoutes={};
 row.forEach((a,i)=>p.layout[a.key]=[8*i,12,0]);
 sources.forEach((a,i)=>{
  p.layout[a.key]=[8*i-5,0,0];
  p.flowRoutes[a.p]=[[1,9,8*(row.length-1)+3,9,i]];
 });
 sinks.forEach((a,i)=>p.layout[a.key]=[8*i,21,0]);
 beltBlueprint(p,layoutFor(p,solve(p)));
}

function beltPreview(info,data,items){
 const {parts,lanes,buildings,gap}=data;
 const flow=auditBelts(data);
 const {x,y,w,h}=bounds(items.filter(a=>a.kind!=='sink'));
 const colors=['#137569','#305faf','#9a4bb0'];
 const count=(n,label)=>n+' '+label+(n===1?'':'s');
 const direct=gap===3&&lanes.some(l=>l.direct);
 info.innerHTML='<p>'+[count(buildings.length,'assembler'),count(lanes.length,'store'),count(parts.filter(a=>a.path).length,'belt'),
  count(parts.filter(a=>a.type.startsWith(flatLift)).length,'lift'),count(parts.filter(a=>a.type===flatZip).length,'split')].join(' · ')+'</p>'+
  '<div class="beltLevels">'+lanes.map(({z,product})=>'<button style="--level:'+colors[z]+'">'+z+' · '+esc(products[product])+'</button>').join('')+'</div>'+
  '<svg class="beltMap" viewBox="'+[x-1,y-1,w+2,h+2].join(' ')+'" role="img" aria-label="Generated feed paths by level"></svg>'+
  '<div class="beltSizes"></div>'+
  '<p>Fill Unit storage II and collect outputs separately.</p>'+
  '<p class="beltWarning">Offline checks only · Test '+(direct?'splitter-to-lift connections, ':'')+'final taps and recipes in Sandbox.</p>';
 const buttons=info.querySelectorAll('button'),svg=info.querySelector('svg');
 function draw(active){
  const {product,z}=lanes[active],color=colors[z];
  const sizes=new Map();
  for(const a of parts)if(a.path&&flow.get(a)===product)sizes.set(a.type,(sizes.get(a.type)||0)+1);
  info.querySelector('.beltSizes').textContent=transportOptions.Unit.filter(t=>sizes.has(t.id))
   .map(t=>sizes.get(t.id)+' × '+t.name+' ('+t.capacity+' / 60 s)').join(' · ');
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
  const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx=".32" fill="'+c+'"/>';
  let html=items.filter(a=>a.kind!=='sink').map(a=>rect(a.x,a.y,a.w,a.h,a.p===product?color:'#d2dcde')+
   '<use href="#'+(a.kind?'mat-'+a.p:'plant-'+a.type)+'" x="'+(a.x+a.w/2-1.6)+'" y="'+(a.y+a.h/2-1.6)+'" width="3.2" height="3.2"/>').join('');
  for(const a of parts){
   if(flow.get(a)!==product)continue;
   if(a.path){
    const points=[beltStep(a.path[0],a.back,.5),...a.path,beltStep(a.path.at(-1),a.out,.5)];
    html+='<g><title>'+esc(transportLabel(product,a.rate))+'</title><polyline points="'+points.map(([u,v])=>(u+.5)+','+(.5-v)).join(' ')+'" fill="none" stroke="'+color+'" stroke-width=".58" stroke-linejoin="round"/>';
    const [u,v]=points.at(-1);
    html+='<path d="M.36 0L-.22 .47V-.47Z" fill="'+color+'" transform="translate('+(u+.5)+' '+(.5-v)+') rotate('+(-90*beltDirections.findIndex(d=>String(d)===String(a.out)))+')"/></g>';
   }else{
    const [u,v,,r]=a.transform;
    if(a.type===flatZip)html+=rect(u,-v,1,1,'#243137');
    else html+=rect(u-1+r%2,-v,2-r%2,1+r%2,'#ee8537');
   }
  }
  svg.innerHTML=html;
 }
 buttons.forEach((button,i)=>button.onclick=()=>draw(i));
 draw(lanes.length-1);
}
