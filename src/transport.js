// The wiki importer orders compatible transports by construction units per
// tile, breaking ties by tier. Compare unrounded rates per 60 seconds.
function pickTransport(product,rate,state=db?.research){
 const options=transportOptions[transportKinds[product]];
 if(!options)return {problem:'No compatible transport'};
 if(!Number.isFinite(rate)||rate<0)return {problem:'Ambiguous flow'};
 if(rate<=EPS)return {problem:'No flow on this section'};
 const unlocked=options.filter(t=>state?.all!==false||!t.unlock.length||t.unlock.some(id=>state.ids.includes(id)));
 const choice=unlocked.find(t=>t.capacity+EPS>=rate);
 if(choice)return choice;
 const locked=options.find(t=>t.capacity+EPS>=rate);
 if(locked)return {problem:'Research '+locked.unlock.map(id=>research[id].name).join(' or ')+' for '+locked.name};
 const max=Math.max(...options.map(t=>t.capacity));
 return {problem:'Exceeds '+max+' / 60 s per line. Split the flow.'};
}
function transportLabel(p,rate){
 const t=pickTransport(p,rate);
 return t.problem||t.name+' · '+fmt(rate)+' of '+t.capacity+' per 60 s';
}

// Resolve a schematic one product at a time. At each leaf the only edge
// carries its net imbalance. Remove it and pass that balance to the next
// junction. A cycle has no unique distribution, so leave it unresolved.
function segmentLoads(group,parts){
 if(parts.length===1&&!parts[0].key){
  parts[0].loads=parts[0].path.slice(1).map(()=>group.rate);
  return;
 }
 const nodes=new Map();
 function node(pt){
  const id=String(pt);
  if(!nodes.has(id))nodes.set(id,{balance:0,adj:new Map()});
  return nodes.get(id);
 }
 for(const part of parts){
  const path=part.path.map(node);
  part.loads=Array(path.length-1).fill(null);
  if(part.key){
   if(part.arrow)path.at(-1).balance-=part.rate;
   else path[0].balance+=part.rate;
  }
  for(let i=0;i<path.length-1;i++){
   const a=path[i],b=path[i+1];
   if(a===b)continue;
   if(!a.adj.has(b)){
    const refs=[];
    a.adj.set(b,refs);b.adj.set(a,refs);
   }
   a.adj.get(b).push([part,i]);
  }
 }
 const leaves=[...nodes.values()].filter(n=>n.adj.size===1);
 for(const a of leaves){
  if(!a.adj.size)continue;
  const [b,refs]=a.adj.entries().next().value;
  for(const [part,i] of refs)part.loads[i]=Math.abs(a.balance);
  b.balance+=a.balance;
  a.adj.clear();b.adj.delete(a);
  if(b.adj.size===1)leaves.push(b);
 }
}

// A single drawn run can cross multiple taps. Keep the editor's original
// path and pick the section under the pointer without splitting its pins.
function loadAt(parts,x,y){
 let best=Infinity,rate=null;
 for(const part of parts)for(let i=0;i<part.loads.length;i++){
  const [u,v]=part.path[i],[a,b]=part.path[i+1];
  const d=Math.hypot(Math.max(0,Math.min(u,a)-x,x-Math.max(u,a)),Math.max(0,Math.min(v,b)-y,y-Math.max(v,b)));
  if(d<best||(d===best&&part.loads[i]>rate)){best=d;rate=part.loads[i]}
 }
 return rate;
}
