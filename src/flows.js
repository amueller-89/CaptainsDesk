// The solver pools materials across recipes. Split each recipe's work evenly,
// then allocate real internal transfers once, with stable machine identities.
function materialFlows(plan,result,items){
 const rates=new Map(),edges=[],made={},used={};
 for(const a of items){
  if(a.kind)continue;
  const r=recipes[a.id],copies=Math.ceil(result.count[a.id]-EPS),load=result.count[a.id]/copies;
  const unit={load,copies,a,i:{},o:{}};
  for(const [side,pool] of [['i',used],['o',made]]){
   for(const [p,v] of Object.entries(side==='o'?result.yields[a.id]:r.i)){
    if(!v)continue;
    const rate=v*factor(plan,a.id)*load;
    unit[side][p]=rate;
    (pool[p]??=[]).push({key:a.key,id:a.id,left:rate});
   }
  }
  rates.set(a.key,unit);
 }
 for(const [p,supply] of Object.entries(made)){
  if(!used[p])continue;
  // Satisfy ordinary consumers before surplus handlers. Prefer intact loads
  // over splitting a producer across multiple consumers when possible.
  const sink=plan.sinks[p];
  used[p].sort((a,b)=>Number(a.id===sink)-Number(b.id===sink));
  for(const dest of used[p]){
   while(dest.left>EPS){
    let best=null;
    for(const src of supply){
     if(src.left<=EPS||src.key===dest.key)continue;
     if(!best||betterFit(src.left,best.left,dest.left))best=src;
     if(Math.abs(best.left-dest.left)<EPS)break;
    }
    if(!best)break;
    const rate=Math.min(best.left,dest.left);
    edges.push({from:best.key,to:dest.key,p,rate});
    best.left-=rate;dest.left-=rate;
   }
  }
 }
 // Connect only the remainder to the outside world. This preserves the
 // internal allocation even when a product is both made and imported.
 for(const a of items){
  if(!a.kind)continue;
  const {p,rate,copies,key}=a,source=a.kind==='source';
  rates.set(key,{a,copies,i:source?{}:{[p]:rate},o:source?{[p]:rate}:{}});
  let left=rate;
  for(const peer of (source?used:made)[p]){
   if(peer.left<=0)continue;
   const amount=Math.min(left,peer.left);
   edges.push({from:source?key:peer.key,to:source?peer.key:key,p,rate:amount});
   peer.left-=amount;left-=amount;
   if(left<=EPS)break;
  }
 }
 return {rates,edges};
}
function betterFit(a,b,need){
 if(a>=need-EPS)return b<need-EPS||a<b-EPS;
 return b<need-EPS&&a>b+EPS;
}
// A material has one shared network. Keep the actual contribution at each
// machine, including partial loads, without exposing arbitrary pair assignments.
function productFlows(graph){
 const groups=new Map();
 for(const {p,from,to,rate} of graph.edges){
  if(!groups.has(p))groups.set(p,{p,rate:0,from:new Map(),to:new Map()});
  const group=groups.get(p);
  group.rate+=rate;
  for(const [side,key] of [[group.from,from],[group.to,to]])side.set(key,(side.get(key)||0)+rate);
 }
 const size=g=>g.from.size+g.to.size;
 // Reserve the short, busy aisles before routing long connections.
 function distance(g){
  const b=bounds([...g.from.keys(),...g.to.keys()].map(k=>graph.rates.get(k).a));
  return b.w+b.h;
 }
 return [...groups.values()].sort((a,b)=>size(b)-size(a)||distance(a)-distance(b));
}

// Schematic paths use the open tile centers. These are visual guides only.
// Prefer short paths with few corners and discourage sharing a lane.
function flowRouter(items,routes){
 const box=bounds([...items,...routePins(routes).map(t=>runBox(t.s))]),width=box.w+6,height=box.h+6,x0=box.x-3,y0=box.y-3;
 const point=(x,y)=>(y-y0)*width+x-x0;
 const xy=k=>[k%width+x0+.5,Math.floor(k/width)+y0+.5];
 const steps=[1,width,-1,-width],occupied=new Set(),taken=new Map();
 for(const a of items)for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++)occupied.add(point(x,y));
 function exits(a){
  const slots=[];
  function add(x,y,d,off){
   const k=point(x,y);
   if(!occupied.has(k))slots.push({k,d,off:Math.abs(off)*.48});
  }
  for(let i=0;i<a.h;i++){
   add(a.x+a.w,a.y+i,0,i-(a.h-1)/2);add(a.x-1,a.y+i,2,i-(a.h-1)/2);
  }
  for(let i=0;i<a.w;i++){
   add(a.x+i,a.y+a.h,1,i-(a.w-1)/2);add(a.x+i,a.y-1,3,i-(a.w-1)/2);
  }
  return slots;
 }
 function anchor(slot){
  const [x,y]=xy(slot.k);
  return [x-[.5,0,-.5,0][slot.d],y-[0,.5,0,-.5][slot.d]];
 }
 function route(a,b,tree,starts){
  const goals=tree||new Map(exits(b).map(end=>[end.k,end]));
  if(!goals.size)return directFlow(a,b);
  const heap=[],cost=new Map();
  function push(k,d,g,prev,origin){
   if(g>=(cost.get(k)??Infinity))return;
   cost.set(k,g);
   const [x,y]=xy(k);
   const f=tree?g:g+Math.max(0,b.x-x-.5,x-b.x-b.w-.5)+Math.max(0,b.y-y-.5,y-b.y-b.h-.5);
   const node={k,d,g,f,prev,origin};
   let i=heap.length;
   while(i>0){
    const j=(i-1)>>1;
    if(heap[j].f<=f)break;
    heap[i]=heap[j];i=j;
   }
   heap[i]=node;
  }
  function pop(){
   const top=heap[0],last=heap.pop();
   if(heap.length){
    let i=0;
    while(2*i+1<heap.length){
     let j=2*i+1;
     if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;
     if(heap[j].f>=last.f)break;
     heap[i]=heap[j];i=j;
    }
    heap[i]=last;
   }
   return top;
  }
  for(const start of starts||exits(a))push(start.k,start.d,start.off+(taken.has(start.k)&&!tree?.has(start.k)?6:0),null,start);
  let winner,endCost=Infinity;
  // Bound work for very large maps or completely enclosed machines.
  const budget=items.length>300?450:items.length<=100?18000:tree?9000:2600;
  while(heap.length&&cost.size<budget){
   const n=pop();
   if(n.f>=endCost)break;
   if(n.g>cost.get(n.k))continue;
   const goal=goals.get(n.k);
   if(goal){
    const score=tree?n.g:n.g+goal.off+((goal.d+2)%4===n.d?0:1.6);
    if(score<endCost){winner=n;endCost=score}
   }
   for(let d=0;d<4;d++){
    const k=n.k+steps[d];
    if(k<0||k>=width*height||(!d&&k%width===0)||(d===2&&n.k%width===0)||occupied.has(k))continue;
    const old=taken.get(k),penalty=old===undefined||tree?.has(k)?0:old%2===d%2?7:2;
    const side=steps[(d+1)%4];
    const near=occupied.has(k+side)||occupied.has(k-side);
    push(k,d,n.g+1+(n.d===d?0:1.6)+penalty+(near ? .48 : 0),n,n.origin);
   }
  }
  if(!winner){
   if(!tree)return directFlow(a,b);
   const center=[a.x+a.w/2,a.y+a.h/2];
   let best=Infinity,dest;
   for(const k of tree.keys()){
    const [x,y]=xy(k),dist=(x-center[0])**2+(y-center[1])**2;
    if(dist<best){best=dist;dest={x,y,w:0,h:0}}
   }
   return directFlow(a,dest);
  }
  const path=tree?[]:[anchor(goals.get(winner.k))];
  for(let n=winner;n;n=n.prev){
   taken.set(n.k,n.d);
   path.push(xy(n.k));
  }
  if(!starts)path.push(anchor(winner.origin));
  return path.reverse();
 }
 // Find an open aisle parallel to a row. Favor lanes with short straight
 // taps on both sides, then join outlying machines to the growing network.
 function aisle(terminals){
  let best=0,choice;
  for(const vertical of [true,false]){
   const cell=(u,v)=>vertical?point(u,v):point(v,u);
   const rows=terminals.map(t=>{
    const {x,y,w,h}=t.a;
    return {...t,lo:vertical?x:y,hi:vertical?x+w:y+h,v:vertical?y+Math.floor(h/2):x+Math.floor(w/2)};
   });
   const lanes=new Map();
   for(const row of rows)for(const d of [-1,1]){
    const edge=d===1?row.hi:row.lo-1;
    const v=[row.v,row.v-1,row.v+1].find(v=>!taken.has(cell(edge,v)))??row.v;
    for(let i=0;i<5;i++){
     const u=edge+i*d,k=cell(u,v);
     if(occupied.has(k))break;
     if(!lanes.has(u))lanes.set(u,[]);
     lanes.get(u).push({...row,v,d,dist:i,edge});
    }
   }
   for(const [u,taps] of lanes){
    if(taps.length<2)continue;
    taps.sort((a,b)=>a.v-b.v);
    let run=[],start;
    function consider(){
     if(run.length<2||run.at(-1).v===start)return;
     const line=[];
     let score=-.16*(run.at(-1).v-start);
     for(let v=start;v<=run.at(-1).v;v++){
      const k=cell(u,v);line.push(xy(k));
      if(taken.has(k))score-=2;
     }
     for(const t of run){
      score+=5-Math.abs(t.dist-2)*.75;
      for(let j=0;j<t.dist;j++){
       if(taken.get(cell(t.edge+t.d*j,t.v))===(vertical?0:1))score-=5;
      }
     }
     if(run.some(t=>t.input)&&run.some(t=>!t.input))score+=3;
     if(score>best){best=score;choice={line,run,cell,u,vertical}}
    }
    for(const t of taps){
     const prev=run.at(-1);
     if(prev){
      let blocked=t.v-prev.v>200;
      for(let v=prev.v+1;!blocked&&v<t.v;v++)blocked=occupied.has(cell(u,v));
      if(blocked){consider();run=[]}
     }
     if(!run.length)start=t.v;
     run.push(t);
    }
    consider();
   }
  }
  return choice;
 }
 route.network=(group,rates)=>{
  const terminals=[];
  for(const side of ['from','to'])for(const [key,rate] of group[side]){
   terminals.push({key,rate,input:side==='to',a:rates.get(key).a});
  }
  const pins=routes?.[group.p];
  if(!pins&&terminals.length===2){
   const [src,dest]=terminals;
   return {parts:[{path:route(src.a,dest.a),arrow:true}],dots:[]};
  }
  const parts=[],dots=new Map(),tree=new Map(),joined=new Set();
  function remember(path){
   for(let i=0;i<path.length;i++){
    const [x,y]=path[i];
    if(Number.isInteger(x)||Number.isInteger(y))continue;
    const k=point(Math.floor(x),Math.floor(y));
    tree.set(k,true);
    const other=path[i+1]||path[i-1];
    if(other)taken.set(k,other[0]===x?1:0);
   }
  }
  function attach(t,path){
   const joint=path.at(-1);
   dots.set(String(joint),joint);
   joined.add(t.key);remember(path);
   parts.push({key:t.key,rate:t.rate,arrow:t.input,path});
  }
  const spine=!pins&&aisle(terminals);
  if(pins){
   // Grow a connected tree from the pinned runs before attaching machines.
   // Only the pinned sections share a height. The taps remain schematic.
   for(const [pin,run] of pins.entries()){
    const [x,y,u,v]=run,vertical=x===u,path=[],starts=[];
    for(let i=0;i<=u-x+v-y;i++){
     const k=point(vertical?x:x+i,vertical?y+i:y);
     path.push(xy(k));starts.push({k,d:vertical?1:0,off:0});
    }
    if(tree.size&&!starts.some(s=>tree.has(s.k))){
     const join=route(runBox(run),null,tree,starts);
     parts.push({path:join});remember(join);
     for(const pt of [join[0],join.at(-1)])dots.set(String(pt),pt);
    }
    parts.push({path,pin,run});remember(path);
   }
   if(pins.length===1){
    const stack=stackAt(routePins(routes),pins[0]);
    const inputs=terminals.filter(t=>t.input),sources=terminals.filter(t=>!t.input);
    for(const t of terminals){
     const path=t.input?beltTapPath(t.a,pins[0],stack.length):
      sources.length===1&&beltFeedPath(t.a,pins[0],inputs.map(a=>a.a),stack.length);
     if(path&&!path.slice(1).some(([x,y])=>occupied.has(point(x-.5,y-.5))))attach(t,path);
    }
   }
   if(!joined.size&&pins.length===1&&terminals.length===2){
    // Feed opposite ends of a moved two-terminal section, including when
    // both machines are on the same side of the line.
    const [a,b]=terminals,ends=runPoints(pins[0]);
    const dist=(t,[x,y])=>Math.abs(x-t.a.x-t.a.w/2)+Math.abs(y-t.a.y-t.a.h/2);
    if(dist(a,ends[1])+dist(b,ends[0])<dist(a,ends[0])+dist(b,ends[1]))ends.reverse();
    for(const [i,t] of terminals.entries()){
     const [x,y]=ends[i];
     attach(t,route(t.a,null,new Map([[point(x-.5,y-.5),true]])));
    }
   }
  }else if(spine){
   const {line,run,cell,u,vertical}=spine;
   parts.push({path:line});remember(line);
   for(const t of run){
    const path=[];
    for(let j=0;j<=t.dist;j++)path.push(xy(cell(t.edge+t.d*j,t.v)));
    const anchor=[...path[0]];anchor[vertical?0:1]-=t.d*.5;
    path.unshift(anchor);attach(t,path);
   }
  }else{
   const src=terminals[0],dest=terminals.find(t=>t.input);
   const path=route(src.a,dest.a);
   if(path.length>2){
    const mid=Math.floor(path.length/2);
    attach(src,path.slice(0,mid+1));attach(dest,path.slice(mid).reverse());
   }else{
    const joint=path[0].map((n,i)=>Math.floor((n+path[1][i])/2)+.5);
    attach(src,[path[0],joint]);attach(dest,[path[1],joint]);
   }
  }
  for(const t of terminals)if(!joined.has(t.key)){
   const path=route(t.a,null,tree),joint=path.at(-1);
   // A previous feed becomes a shared section beyond the new junction.
   for(const part of parts)if(part.key){
    const idx=part.path.findIndex(([x,y])=>x===joint[0]&&y===joint[1]);
    if(idx>0&&idx<part.path.length-1){
     parts.push({path:part.path.slice(idx)});part.path.length=idx+1;break;
    }
   }
   attach(t,path);
  }
  for(const part of parts)if(part.arrow)part.path.reverse();
  return {parts,dots:[...dots.values()]};
 };
 return route;
}
// Cheap preview for a moving machine, also used if no clear path exists.
function directFlow(a,b){
 const ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2;
 const dx=bx-ax,dy=by-ay;
 function extent(r){return .5/Math.max(Math.abs(dx)/r.w,Math.abs(dy)/r.h,1e-8)}
 return [[ax+dx*extent(a),ay+dy*extent(a)],[bx-dx*extent(b),by-dy*extent(b)]];
}
function flowShape(path){
 // Collapse collinear runs, then soften the remaining bends.
 const pts=[];
 for(const p of path){
  const a=pts.at(-2),b=pts.at(-1);
  if(a&&((a[0]===b[0]&&b[0]===p[0])||(a[1]===b[1]&&b[1]===p[1])))pts.pop();
  pts.push(p);
 }
 const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
 const toward=(a,b,n)=>a.map((v,i)=>v+(b[i]-v)*n/(length(a,b)||1));
 let d='M'+pts[0];
 const spans=[];
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],c=pts[i+1],len=length(a,b);
  if(len>=2.6)spans.push({a,b,len});
  if(c){
   const r=Math.min(.65,len/2,length(b,c)/2);
   d+='L'+toward(b,a,r)+'Q'+b+' '+toward(b,c,r);
  }else d+='L'+b;
 }
 const last=pts.at(-1),prev=pts.at(-2);
 const angle=Math.atan2(last[1]-prev[1],last[0]-prev[0])*180/Math.PI;
 const badges=[];
 for(const {a,b,len} of spans.sort((u,v)=>v.len-u.len)){
  for(const t of len>5?[.5,.25,.75,.17,.83,.33,.67]:[.5])badges.push(toward(a,b,len*t));
 }
 return {d,arrow:'translate('+last+') rotate('+angle+')',badges,pts};
}

// Each swatch pairs a line color with a lighter machine fill and border.
const layoutSwatches=[
 ['#db4141','#fbdedb','#c97470'],['#237cbd','#dceefa','#6093ae'],
 ['#008674','#d4efe7','#589c8c'],['#b27809','#ffebc5','#ba8a40'],
 ['#8551b0','#ece0fa','#9772b8'],['#55882a','#e3efcf','#86a35b'],
 ['#c04d86','#f9deed','#b87096'],['#374c69','#dce3ee','#7487a1'],
 ['#c45b1a','#ffe2d0','#bb7950'],['#009db4','#d4f2f6','#5b9da7'],
 ['#88513f','#f0ded5','#a37d69'],['#5761c5','#e2e4ff','#8187c0']
];
function layoutPalette(preferences){
 const nearby=new Map([...preferences.keys()].map(id=>[id,new Map()]));
 function near(a,b,weight=1){
  if(a===b)return;
  const left=nearby.get(a),right=nearby.get(b);
  if((left.get(b)||0)>=weight)return;
  left.set(b,weight);right.set(a,weight);
 }
 function assign(previous){
  const rgb=hex=>hex.slice(1).match(/../g).map(s=>parseInt(s,16));
  const colors=layoutSwatches.map(s=>rgb(s[0]));
  const distance=(a,b)=>Math.hypot(a[0]-b[0],1.3*(a[1]-b[1]),a[2]-b[2]);
  const chosen=new Map();
  // Give the most constrained groups first choice. Product resemblance is
  // a tie-breaker when neighboring colors would be hard to tell apart.
  const order=[...nearby.keys()].sort((a,b)=>nearby.get(b).size-nearby.get(a).size||a.localeCompare(b));
  if(preferences.has('oxygen'))chosen.set('oxygen',0);
  for(const id of order){
   if(chosen.has(id))continue;
   const prefer=rgb(preferences.get(id)||'#678594');
   let best=Infinity,index=0;
   for(const [i,c] of colors.entries()){
    // A drag should only recolor the parts that need more contrast.
    let score=distance(c,prefer)/220;
    if(previous?.get(id)===layoutSwatches[i])score-=7;
    for(const [other,weight] of nearby.get(id)){
     const j=chosen.get(other);
     if(j===undefined)continue;
     score+=weight*(i===j?100:Math.max(0,1-distance(c,colors[j])/155)**2*5);
    }
    if(score<best){best=score;index=i}
   }
   chosen.set(id,index);
  }
  return new Map([...chosen].map(([id,i])=>[id,layoutSwatches[i]]));
 }
 return {near,assign};
}
function machineColors(items,yields,previous){
 const units=items.filter(a=>!a.kind),prefs=new Map();
 for(const {id} of units)if(!prefs.has(id)){
  const p=Object.keys(yields[id]).find(p=>yields[id][p]);
  prefs.set(id,palette[p]);
 }
 const colors=layoutPalette(prefs);
 for(let i=0;i<units.length;i++){
  const a=units[i];
  for(let j=0;j<i;j++){
   const b=units[j];
   if(a.id!==b.id&&intersects(a,b,20))colors.near(a.id,b.id,intersects(a,b,10)?3:1);
  }
 }
 return colors.assign(previous);
}
function networkColors(networks,previous){
 const colors=layoutPalette(new Map(networks.map(({e})=>[e.p,palette[e.p]])));
 const terminals=new Map(),tiles=new Map();
 for(const {e,parts} of networks){
  for(const key of [...e.from.keys(),...e.to.keys()]){
   if(!terminals.has(key))terminals.set(key,new Set());
   const peers=terminals.get(key);
   for(const p of peers)colors.near(e.p,p,2);
   peers.add(e.p);
  }
  // Routed paths already contain a point for every tile. Compare to the
  // products up to two tiles away, prioritizing immediate neighbors.
  for(const {path} of parts)for(const [x,y] of path){
   const u=Math.floor(x),v=Math.floor(y),key=u+','+v;
   if(tiles.get(key)?.has(e.p))continue;
   for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
    const peers=tiles.get((u+dx)+','+(v+dy));
    if(peers)for(const p of peers)colors.near(e.p,p,4-Math.max(Math.abs(dx),Math.abs(dy)));
   }
   if(!tiles.has(key))tiles.set(key,new Set());
   tiles.get(key).add(e.p);
  }
 }
 return colors.assign(previous);
}
