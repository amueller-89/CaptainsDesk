// Exercise the embedded layout handlers with mouse input from both platforms.
const assert=require('node:assert/strict'),fs=require('node:fs');
const program=fs.readFileSync(__dirname+'/../docs/index.html','utf8').split('<script>')[1].split('</script>')[0];
const source=program.slice(0,program.indexOf('try{\n const saved='))+
 program.slice(program.indexOf('function bookTarget('),program.indexOf("document.addEventListener('contextmenu'"))+
 program.slice(program.indexOf('const boardUI='),program.indexOf(" $('productionTab').onclick="));
function floor(platform){
 const listeners={},elements={},win={},lookups=[];
 const board={focus(){},getBoundingClientRect:()=>({left:0,top:0}),
  setPointerCapture(id){this.id=id},hasPointerCapture(id){return this.id===id},releasePointerCapture(){this.id=null},
  addEventListener(type,fn){listeners[type]=fn},style:{setProperty(){}},
  classList:{toggle(){},add(){},remove(){}},setAttribute(){}};
 const doc={getElementById:id=>id==='board'?board:elements[id]??={setAttribute(){}}};
 const read=Function('document','window','navigator','recipeBook',source+`
  plan=dieselPlan();items=layoutFor(plan,solve(plan));selected.add(items[0].key);
  return ()=>[gesture?.kind,tx,ty,selected.size,scale];
 })();return boardUI;`)(doc,{addEventListener(k,f){win[k]=f}},{platform},{open:key=>lookups.push(key)});
 function send(type,button=0,machine=false,shiftKey=false,options={}){
  let prevented=false;
  (listeners[type]||win[type])({button,shiftKey,pointerId:1,pointerType:'mouse',preventDefault(){prevented=true},
   target:{closest:()=>machine?{dataset:{key:'wstage2:0',book:'recipe:wstage2'}}:null},
   clientX:type==='pointerdown'?0:45,clientY:type==='pointerdown'?0:25,...options});
  return prevented;
 }
 return {read,send,board,lookups};
}
for(const platform of ['Win32','MacIntel']){
 const {read,send,board,lookups}=floor(platform);
 assert(send('contextmenu',2));
 assert(!send('contextmenu',0));
 send('pointerdown',2,true);
 assert.deepEqual(read(),['pan',0,0,1,20]);
 send('pointermove',2);
 send('pointerup',2);
 assert.deepEqual(read(),[undefined,45,25,1,20]);
 assert.equal(board.id,null);
 assert.deepEqual(lookups,[]);
 send('pointerdown',2,true);
 send('contextmenu',2,true);
 send('pointerup',2,true,false,{clientX:1,clientY:0});
 assert.deepEqual(lookups,['recipe:wstage2']);
 assert.deepEqual(read(),[undefined,45,25,1,20]);
 send('pointerdown',0,true);
 assert.equal(read()[0],'move');
 send('pointercancel');
 send('pointerdown',0,false,true);
 assert.equal(read()[0],'box');
 send('pointercancel');
 send('pointerdown');
 assert.equal(read()[0],'box');
 send('pointercancel');
 const wheel=(deltaX,deltaY,ctrlKey=false)=>assert(send('wheel',0,false,false,{deltaX,deltaY,ctrlKey,deltaMode:0}));
 wheel(10,-20);
 if(platform==='MacIntel'){
  assert.deepEqual(read(),[undefined,35,45,1,20]);
  // The world point under the pointer must stay put during zoom.
  wheel(0,-12,true);
  const [_,x,y,,scale]=read();
  assert(scale>20);
  assert(Math.abs((45-x)/scale-.5)<1e-8);
  assert(Math.abs((25-y)/scale+1)<1e-8);
  assert(send('gesturestart'));
  for(const amount of [1.1,1.3,0.8]){
   assert(send('gesturechange',0,false,false,{scale:amount}));
   assert.equal(read()[4],amount*scale);
  }
  assert(send('gestureend'));
  const left=read()[1];
  wheel(5,0);
  assert.equal(read()[1],left-5);
 }else{
  assert.deepEqual(read().slice(1,4),[45,25,1]);
  assert.equal(read()[4],20*Math.exp(.05));
 }
}
console.log('Mac pan and pinch, PC wheel zoom, box selection, right-drag and machine presses passed.');

// Tab uses the header actions, preserving the sheet position. Keyboard users
// can continue tabbing from an editor through adjacent buttons.
{
 const els={},$=id=>els[id]??={click(){this.onclick()}};
 const window={scrollY:640,scrollTo(x,y){this.scrollY=y}};
 const handlers={},document={addEventListener:(type,fn)=>handlers[type]=fn};
 const layer={hidden:true,querySelectorAll:()=>[{},{}]};
 const boardUI={busy:()=>false};
 const section=(a,b)=>program.slice(program.indexOf(a),program.indexOf(b,program.indexOf(a)));
 const setup=section('let keyboardFocus;', "window.addEventListener('blur'")+
  section('let productionScroll='," $('pointerMode').onclick")+
  section("document.addEventListener('keydown',e=>{\n if(dragRow)", "window.addEventListener('resize'");
 Function('$','window','document','layer','boardUI',`
  let dragRow,searchHandler;
  const show=on=>$('layout').hidden=!on,traceAt=()=>{},previewSelector='';
  ${setup}
 `)($,window,document,layer,boardUI);
 const element=tag=>({matches:q=>q===':focus-visible'||q.split(',').includes(tag),closest:()=>null});
 const body=element('body'),button=element('button'),floor=element('div');
 function tab(target=body,options={}){
  let prevented=false;
  handlers.keydown({target,key:'Tab',preventDefault(){prevented=true},...options});
  return prevented;
 }
 $('layout').hidden=true;
 for(const key of ['shiftKey','ctrlKey','altKey','metaKey','isComposing','defaultPrevented'])assert(!tab(body,{[key]:true}));
 assert(!tab(element('input')));
 handlers.focusin({target:button});assert(!tab(button));
 layer.hidden=false;assert(!tab());layer.hidden=true;
 assert($('layout').hidden);
 handlers.pointerdown();assert(tab(button));
 assert.equal(window.scrollY,0);
 assert(tab(body,{repeat:true}));
 assert(!$('layout').hidden);
 handlers.focusin({target:floor});assert(tab(floor));
 assert($('layout').hidden);
 assert.equal(window.scrollY,640);
 console.log('Tab view switching, keyboard navigation and production scroll restoration passed.');
}
