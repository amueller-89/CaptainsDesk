const assert=require('node:assert/strict'),zlib=require('node:zlib');
// Read the wire format independently of the browser writer.
module.exports=function read(code,description=/Buildings only/){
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
 assert.match(note,description);
 const buildings=list(()=>({ints:fields(int),flags:fields(uint),tags:fields(str),
  lists:fields(()=>list(str)),vectors:fields(vector)}));
 assert.deepEqual(bytes.subarray(offset),Buffer.alloc(5));
 return {name,buildings};
};
