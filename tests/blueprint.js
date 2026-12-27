const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const js=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const {encodeBlueprint,starters,blank,solve,layoutFor,positions,recipes,machines,layoutLimit}=
 Function(js.slice(0,js.indexOf('try{\n const saved='))+
 'return {encodeBlueprint,starters,blank,solve,layoutFor,positions,recipes,machines,layoutLimit}')();

// Read the wire format independently of the browser writer.
function read(code){
 const [,length,body]=code.match(/^B(\d+):([A-Za-z0-9+/]+=*)$/);
 assert.equal(+length,body.length);
 const bytes=zlib.gunzipSync(Buffer.from(body,'base64')),strings=[null];
 let offset=0;
 function uint(){
  let value=0;
  for(let shift=0;shift<=28;shift+=7){
   const byte=bytes.readUInt8(offset++);
   value+=(byte&127)*2**shift;
   if(byte<128)return value;
  }
  throw Error('Overflow');
 }
 function int(){const n=uint();return n%2?-(n+1)/2:n/2}
 function str(){
  const id=uint();
  if(id===strings.length){
   const size=uint();strings.push(bytes.toString('utf8',offset,offset+size));offset+=size;
  }
  assert(id<strings.length);return strings[id];
 }
 function vector(){
  const size=uint(),end=offset+size,values=[];
  while(offset<end)values.push(int());
  assert.equal(offset,end);return values;
 }
 const list=fn=>Array.from({length:uint()},()=>fn());
 const fields=fn=>Object.fromEntries(list(()=>[str(),fn()]));
 assert.deepEqual([uint(),str(),uint()],[4,'0.8.5',315]);
 const name=str(),note=str();
 assert.match(note,/Buildings only/);
 const buildings=list(()=>({ints:fields(int),flags:fields(uint),tags:fields(str),
  lists:fields(()=>list(str)),vectors:fields(vector)}));
 assert.deepEqual(bytes.subarray(offset),Buffer.alloc(5));
 return {name,buildings};
}

async function check(name,items){
 const copy=structuredClone(items);
 const decoded=read(await encodeBlueprint(name,items));
 assert.deepEqual(items,copy);
 assert.equal(decoded.name,name);
 items=items.filter(a=>!a.kind);
 assert.equal(decoded.buildings.length,items.length);
 const shifts=new Set();
 for(const [i,b] of decoded.buildings.entries()){
  const a=items[i],recipe=recipes[a.id];
  assert.deepEqual(b.ints,{OriginalEntityId:10001+i,LogisticsInputMode:0,LogisticsOutputMode:0,GeneralPriority:9});
  assert.deepEqual(b.flags,{});
  assert.deepEqual(b.tags,{Prototype:a.type});
  const auto=/^(ResearchLab\d+|OfficeBuildingT\d+|WasteSortingPlant)$/.test(a.type);
  assert.deepEqual(b.lists,auto?{}:{Recipes:[recipe.proto]});
  const [x,y,z,rotation,mirror]=b.vectors.Transform;
  const turns=machines[a.type].style==='assembly'?[3,2,1,0]:a.type.startsWith('ResearchLab')?[1,0,3,2]:[0,3,2,1];
  assert.deepEqual([z,rotation,mirror],[0,turns[a.r],0]);
  // Recover the top-left corner. Only a common translation is allowed.
  shifts.add([x-Math.trunc(a.w/2)-a.x,-y-Math.ceil(a.h/2)+1-a.y].join(','));
 }
 assert.equal(shifts.size,1);
 for(const axis of [0,1])assert.equal(Math.min(...decoded.buildings.map(b=>b.vectors.Transform[axis])),0);
}

(async()=>{
 for(const p of [...Object.values(starters).map(make=>make()),...Object.values(require('./plans')(blank))]){
  const result=solve(p),items=layoutFor(p,result);
  assert.equal(items.filter(a=>!a.kind).length,result.installed);
  await check(p.name,items);
  p.layout=positions(items);
  p.layout[items[0].key]=[-311,-125,1];
  await check('Stahl & Öl ⚙️',layoutFor(p,result));
 }
 const all=[];
 for(const [id,recipe] of Object.entries(recipes))for(const {machine:type} of Object.values(recipe.variants)){
  const [w,h]=machines[type].size,r=all.length%4;
  all.push({id,type,x:all.length*100,y:-100*r,r,w:r%2?h:w,h:r%2?w:h});
 }
 await check('All variants',all);
 await check('Prototype',Array.from({length:layoutLimit},(_,i)=>({...all[i%all.length],x:100*i})));
 await assert.rejects(encodeBlueprint('Empty',[]));
 console.log('Blueprint decoding passed for default and test plans, '+all.length+' recipe variants and '+layoutLimit+' buildings.');
})();
