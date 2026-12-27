// Tile coordinates grow right and down. Sizes depend on the exact machine.
const layoutLimit=2000;
function bounds(items){
 let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
 for(const a of items){
  x=Math.min(x,a.x);y=Math.min(y,a.y);x2=Math.max(x2,a.x+a.w);y2=Math.max(y2,a.y+a.h);
 }
 return items.length?{x,y,w:x2-x,h:y2-y}:{x:0,y:0,w:0,h:0};
}
function intersects(a,b,gap=0){
 return a.x<b.x+b.w+gap&&b.x<a.x+a.w+gap&&a.y<b.y+b.h+gap&&b.y<a.y+a.h+gap;
}
function stages(plan,result){
 // Rank producers before consumers and put surplus handlers after producers.
 // A back edge in a recycling loop does not require another physical stage.
 const active=result.rows.filter(id=>result.count[id]>EPS);
 const parents=new Map(active.map(id=>[id,new Set()]));
 for(const id of active){
  for(const p of Object.keys(recipes[id].i)){
   const src=plan.sources[p];
   if(parents.has(src)&&src!==id)parents.get(id).add(src);
  }
  for(const p of Object.keys(recipes[id].o)){
   const sink=plan.sinks[p];
   if(parents.has(sink)&&sink!==id)parents.get(sink).add(id);
  }
 }
 const ranks=new Map(),visiting=new Set();
 function visit(id){
  if(ranks.has(id))return ranks.get(id);
  visiting.add(id);
  let rank=0;
  for(const prev of parents.get(id))if(!visiting.has(prev))rank=Math.max(rank,visit(prev)+1);
  visiting.delete(id);ranks.set(id,rank);return rank;
 }
 const columns=[];
 for(const id of active)(columns[visit(id)]??=[]).push(id);
 return columns;
}
function autoMachines(plan,result){
 if(result.installed>layoutLimit)return [];
 const aisle=5,items=[];
 // One column per dependency level. Adjacent columns with matching
 // stacks share row heights so copies line up across production steps.
 const columns=stages(plan,result).map(ids=>{
  const groups=ids.map(id=>{
   const type=machineId(plan,id),[w,h]=machines[type].size,n=Math.ceil(result.count[id]-EPS);
   return {id,type,n,w,h};
  });
  return {groups,width:Math.max(...groups.map(b=>b.w))};
 });
 if(!columns.length)return [];
 let height=0,rows,pattern;
 for(const column of columns){
  const counts=column.groups.map(b=>b.n).join(',');
  if(counts!==pattern){
   rows=column.groups.map(b=>b.h);
   pattern=counts;
  }
  column.rows=rows;
  column.groups.forEach((b,i)=>rows[i]=Math.max(rows[i],b.h));
 }
 for(const column of columns){
  column.height=column.groups.reduce((sum,b,i)=>sum+b.n*(column.rows[i]+1)-1+aisle,-aisle);
  height=Math.max(height,column.height);
 }
 // Use a common center spacing without letting one oversized building
 // stretch every aisle in the factory.
 const widths=columns.map(c=>c.width).sort((a,b)=>a-b);
 const pitch=widths[Math.floor(widths.length/2)]+aisle;
 let center=0;
 for(const [i,column] of columns.entries()){
  const {groups,width}=column;
  if(i)center+=Math.max(pitch,Math.ceil((columns[i-1].width+width)/2)+aisle);
  const extra=(height-column.height)/groups.length;
  let top=extra/2;
  for(const [k,b] of groups.entries()){
   const {id,type,n,w,h}=b,row=column.rows[k];
   const x=Math.floor(center-w/2),y=Math.floor(top+(row-h)/2);
   for(let j=0;j<n;j++)items.push({id,type,key:id+':'+j,w,h,r:0,x,y:y+j*(row+1)});
   top+=n*(row+1)-1+aisle+extra;
  }
 }
 const left=bounds(items).x;
 for(const a of items)a.x-=left;
 return items;
}
// A source or sink marks a boundary of the plan. Only positions are saved.
// Copies are numbered within a product and share its current net rate.
const markerSize=5;
function withEndpoints(plan,result,items){
 if(!items.length)return items;
 const box=bounds(items),markers=[];
 for(const kind of ['source','sink']){
  const input=kind==='source',lane=[];
  for(const p of input?result.imports:result.outputs){
   const b=result.balance[p],total=input?b.input:b.made-b.used;
   if(total<=EPS)continue;
   const id=kind+':'+p;
   let copies=1;
   while(plan.layout?.[id+':'+copies])copies++;
   // Order each edge by the vertical centers of the connected machines.
   const peers=items.filter(a=>(input?recipes[a.id].i:result.yields[a.id])[p]);
   if(!peers.length)continue;
   const center=peers.reduce((sum,a)=>sum+a.y+a.h/2,0)/peers.length;
   for(let i=0;i<copies;i++)lane.push({id,kind,p,key:id+':'+i,copies,rate:total/copies,
    w:markerSize,h:markerSize,r:0,x:input?box.x-5-markerSize:box.x+box.w+5,y:center});
  }
  if(!lane.length)continue;
  markers.push(...lane);
  lane.sort((a,b)=>a.y-b.y);
  const step=Math.max(markerSize+2,box.h/lane.length);
  lane.forEach((a,i)=>a.y=box.y+Math.floor((box.h-markerSize+(2*i+1-lane.length)*step)/2));
 }
 return items.concat(markers);
}
function checkPositions(data){
 const clean={};
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid layout');
 let buildings=0,extras=0;
 for(const [key,pos] of Object.entries(data)){
  const marker=/^(source|sink):([a-zA-Z0-9]+):(0|[1-9]\d{0,3})$/.exec(key);
  if(marker){
   const [,kind,p,i]=marker;
   if(!own(products,p)||(+i&&!own(data,kind+':'+p+':'+(i-1))))throw Error('Invalid source or sink position');
   if(+i)extras++;
  }else{
   if(!/^[a-z0-9]+:\d{1,4}$/.test(key)||!own(recipes,key.split(':')[0]))throw Error('Invalid machine position');
   buildings++;
  }
  if(buildings>layoutLimit||extras>layoutLimit)throw Error('Invalid layout');
  if(!Array.isArray(pos)||pos.length!==3||!pos.every(n=>Number.isInteger(n)&&Math.abs(n)<=1000000)||
   pos[2]<0||pos[2]>3)throw Error('Invalid layout position');
  clean[key]=pos;
 }
 return clean;
}
function autoLayout(plan,result){
 return withEndpoints(plan,result,autoMachines(plan,result));
}
function layoutFor(plan,result,refit=false,changed=new Set()){
 if(!plan.layout)return autoLayout(plan,result);
 function restore(a){
  const pos=plan.layout[a.key];
  if(pos){
   [a.x,a.y,a.r]=pos;
   if(a.r%2)[a.w,a.h]=[a.h,a.w];
  }
  return a;
 }
 // Use the actual machine positions for new markers, including old plans
 // whose entire factory was moved away from its original coordinates.
 const buildings=autoMachines(plan,result).map(restore);
 const items=withEndpoints(plan,result,buildings);
 for(const a of items)if(a.kind)restore(a);
 const placed=[],fresh=[];
 // Reserve unchanged neighbors first when a replacement has a larger footprint.
 const order=changed.size?[...items].sort((a,b)=>changed.has(a.id)-changed.has(b.id)):items;
 for(const a of order){
  if(!plan.layout[a.key]){fresh.push(a);continue}
  if(placed.some(b=>intersects(a,b))){
   if(!refit)throw Error('Saved layout positions overlap');
   fresh.push(a);continue;
  }
  placed.push(a);
 }
 // Preserve manual positions when changing rates. Fill vacant slots near peers first.
 for(const a of fresh){
  const fits=()=>!placed.some(b=>intersects(a,b,a.kind&&b.kind?2:b.id===a.id?1:5));
  if(!fits()){
   const peer=placed.findLast(b=>b.id===a.id);
   let found=false;
   if(peer)for(const [x,y] of [[peer.x,peer.y+peer.h+1],[peer.x+peer.w+1,peer.y],[peer.x,peer.y-a.h-1],[peer.x-a.w-1,peer.y]]){
    a.x=x;a.y=y;if(fits()){found=true;break}
   }
   if(!found){const box=bounds(placed);a.x=a.kind==='source'?box.x-a.w-5:box.x+box.w+5;a.y=box.y}
  }
  placed.push(a);
 }
 return items;
}
function positions(items){
 return Object.fromEntries(items.map(a=>[a.key,[a.x,a.y,a.r]]));
}
function copyEndpoint(items,a){
 if(items.filter(b=>b.kind&&b.key!==b.id+':0').length>=layoutLimit)throw Error('Too many copies in this layout.');
 const copy={...a,key:a.id+':'+a.copies};
 // Pick a nearby free slot, favoring the outside edge of the factory.
 const dir=a.kind==='source'?-1:1;
 for(let d=markerSize+1;d<=1000000;d+=markerSize+1){
  for(const [dx,dy] of [[dir*d,0],[0,d],[0,-d],[-dir*d,0]]){
   copy.x=a.x+dx;copy.y=a.y+dy;
   if(Math.abs(copy.x)<=1000000&&Math.abs(copy.y)<=1000000&&!items.some(b=>intersects(copy,b,1)))return copy;
  }
 }
 throw Error('No room for another copy.');
}
function removeEndpoint(items,a){
 const layout=positions(items);
 if(a.copies>1){
  const last=a.id+':'+(a.copies-1);
  layout[a.key]=layout[last];delete layout[last];
 }
 return layout;
}
// Preserve copy positions across a machine change. Refit any that no longer fit.
function replacePositions(layout,id,rid){
 for(const [key,pos] of Object.entries(layout))if(key.startsWith(id+':')){
  layout[rid+key.slice(id.length)]=pos;delete layout[key];
 }
}
function moveGroup(items,keys,dx,dy,rotate=false){
 const moving=items.filter(a=>keys.has(a.key)),fixed=items.filter(a=>!keys.has(a.key));
 const box=bounds(moving);
 const changed=moving.map(a=>rotate?
  {...a,x:box.x+box.h-(a.y-box.y)-a.h,y:box.y+a.x-box.x,w:a.h,h:a.w,r:(a.r+1)%4}:
  {...a,x:a.x+dx,y:a.y+dy});
 const blocked=changed.some(a=>Math.abs(a.x)>1000000||Math.abs(a.y)>1000000||fixed.some(b=>intersects(a,b)));
 return {changed,blocked};
}
