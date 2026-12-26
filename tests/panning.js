// Exercise the embedded layout handlers with mouse input from both platforms.
const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const source=program.slice(0,program.indexOf('try{\n const saved='))+
 program.slice(program.indexOf('const boardUI='),program.indexOf(" $('productionTab').onclick="));
function floor(platform){
 const listeners={},elements={};
 const board={focus(){},getBoundingClientRect:()=>({left:0,top:0}),
  setPointerCapture(id){this.id=id},hasPointerCapture(id){return this.id===id},releasePointerCapture(){this.id=null},
  addEventListener(type,fn){listeners[type]=fn},style:{setProperty(){}},
  classList:{toggle(){},add(){},remove(){}},setAttribute(){}};
 const doc={getElementById:id=>id==='board'?board:elements[id]??={setAttribute(){}}};
 const read=Function('document','window','navigator',source+`
  plan=example();items=layoutFor(plan,solve(plan));selected.add(items[0].key);
  return ()=>[gesture?.kind,tx,ty,selected.size];
 })();return boardUI;`)(doc,{addEventListener(){}},{platform});
 function send(type,button=0,machine=false,shiftKey=false){
  let prevented=false;
  listeners[type]({button,shiftKey,pointerId:1,pointerType:'mouse',preventDefault(){prevented=true},
   target:{closest:()=>machine?{dataset:{key:'hydro:0'}}:null},
   clientX:type==='pointerdown'?0:45,clientY:type==='pointerdown'?0:25});
  return prevented;
 }
 return {read,send,board};
}
for(const platform of ['Win32','MacIntel']){
 const {read,send,board}=floor(platform);
 assert(send('contextmenu',2));
 assert(!send('contextmenu',0));
 send('pointerdown',2,true);
 assert.deepEqual(read(),['pan',0,0,1]);
 send('pointermove',2);
 send('pointerup',2);
 assert.deepEqual(read(),[undefined,45,25,1]);
 assert.equal(board.id,null);
 send('pointerdown',0,true);
 assert.equal(read()[0],'move');
 send('pointercancel');
 send('pointerdown',0,false,true);
 assert.equal(read()[0],'box');
 send('pointercancel');
 send('pointerdown');
 if(platform==='MacIntel'){
  send('pointerup');
  assert.deepEqual(read(),[undefined,90,50,1]);
 }else assert.equal(read()[0],'box');
}
console.log('Mac background pan, PC box selection, right-drag, Shift-drag and machine presses passed.');
