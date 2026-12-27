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
function autoLayout(plan,result){
 if(result.installed>layoutLimit)return [];
 const columns=stages(plan,result);
 const aisle=5,items=[];
 const groups=columns.map(column=>column.map(id=>{
   const type=machineId(plan,id),[w,h]=machines[type].size,n=Math.ceil(result.count[id]-EPS);
   const across=n>4&&n%2===0?n/2:n;
   return {id,type,n,w,h,across,width:across*(w+1)-1,height:Math.ceil(n/across)*(h+1)-1};
 }));
 // Fold long stages into adjacent lanes so independent production chains
 // and plans with many raw materials do not become one very tall stack.
 const area=groups.flat().reduce((s,b)=>s+(b.width+aisle)*(b.height+aisle),0);
 const maxHeight=Math.ceil(Math.sqrt(area/1.6)*1.15);
 const lanes=[];
 for(const group of groups){
  let lane=[],height=0;
  for(const block of group){
   if(lane.length&&height+block.height>maxHeight){lanes.push(lane);lane=[];height=0}
   lane.push(block);height+=block.height+aisle;
  }
  lanes.push(lane);
 }
 let x=0;
 for(const blocks of lanes){
  const width=Math.max(...blocks.map(b=>b.width));
  let y=-Math.floor((blocks.reduce((a,b)=>a+b.height+aisle,0)-aisle)/2);
  for(const b of blocks){
   const {id,type,n,w,h,across}=b;
   for(let i=0;i<n;i++)items.push({id,type,key:id+':'+i,w,h,r:0,
    x:x+Math.floor((width-b.width)/2)+(i%across)*(w+1),y:y+Math.floor(i/across)*(h+1)});
   y+=b.height+aisle;
  }
  x+=width+aisle;
 }
 const top=bounds(items).y;
 for(const a of items)a.y-=top;
 return items;
}
function checkPositions(data){
 const clean={};
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length>layoutLimit)throw Error('Invalid layout');
 for(const [key,pos] of Object.entries(data)){
  if(!/^[a-z0-9]+:\d{1,4}$/.test(key)||!own(recipes,key.split(':')[0])||!Array.isArray(pos)||pos.length!==3||
   !pos.every(n=>Number.isInteger(n)&&Math.abs(n)<=1000000)||pos[2]<0||pos[2]>3)throw Error('Invalid machine position');
  clean[key]=pos;
 }
 return clean;
}
function layoutFor(plan,result,refit=false,changed=new Set()){
 const items=autoLayout(plan,result);
 if(!plan.layout)return items;
 const placed=[],fresh=[];
 // Reserve unchanged neighbors first when a replacement has a larger footprint.
 const order=changed.size?[...items].sort((a,b)=>changed.has(a.id)-changed.has(b.id)):items;
 for(const a of order){
  const pos=plan.layout[a.key];
  if(!pos){fresh.push(a);continue}
  [a.x,a.y,a.r]=pos;
  if(a.r%2)[a.w,a.h]=[a.h,a.w];
  if(placed.some(b=>intersects(a,b))){
   if(!refit)throw Error('Saved machine positions overlap');
   fresh.push(a);continue;
  }
  placed.push(a);
 }
 // Preserve manual positions when changing rates. Fill vacant slots near peers first.
 for(const a of fresh){
  const fits=()=>!placed.some(b=>intersects(a,b,b.id===a.id?1:5));
  if(!fits()){
   const peer=placed.findLast(b=>b.id===a.id);
   let found=false;
   if(peer)for(const [x,y] of [[peer.x,peer.y+peer.h+1],[peer.x+peer.w+1,peer.y],[peer.x,peer.y-a.h-1],[peer.x-a.w-1,peer.y]]){
    a.x=x;a.y=y;if(fits()){found=true;break}
   }
   if(!found){const box=bounds(placed);a.x=box.x+box.w+5;a.y=box.y}
  }
  placed.push(a);
 }
 return items;
}
function positions(items){
 return Object.fromEntries(items.map(a=>[a.key,[a.x,a.y,a.r]]));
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
