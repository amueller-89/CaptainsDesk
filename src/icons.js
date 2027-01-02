const paths={
 boost:'M8 6.7a8.3 8.3 0 1 1-1.6 8.1M14 7.5V12l3 2M1 9h7m-5.5 3H7m-3 3h2',
 external:'M6 18 18 6M7 6h11v11',
 sync:'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
 book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
 power:'M13.5 2 4 14h6.5L10 22l10-12h-7z',
 workers:'M15 20v-1.6A4.4 4.4 0 0 0 10.6 14H6.4A4.4 4.4 0 0 0 2 18.4V20M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4.2a3.5 3.5 0 0 1 0 6.6M18 14a4.4 4.4 0 0 1 4 4.4V20',
 grid:'M3 3h7v7H3zM14 3h7v11h-7zM3 14h7v7H3zM14 18h7v3h-7z',
 fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8z',
 select:'M4 3l16 9-7 1 4 7-3 1-4-7-5 5z',
 hand:'M7 12V6a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v6a7 7 0 0 1-7 7c-3 0-5-1-7-4l-3-5c-1-2 1-3 2-2l2.2 2',
 rotate:'M20 10a8 8 0 1 0-2 8M20 4v6h-6',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 back:'M20 12H4m6-6-6 6 6 6',next:'M4 12h16m-6-6 6 6-6 6',undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12h-2',
 redo:'m16 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12h2',check:'m4 12 5 5L20 6',
 trash:'M3 6h18m-15 0 1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',load:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 copy:'M9 8h11v13H9zM5 16H3V3h11v2',search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0m-2 6 5 5',
 tune:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 0 1 6 0c0 3-3 2-3 5m0 3v.2',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 16v-5h-1m1-3v.1',
 flask:'M9 3h6m-5 0v7l-6 9q-.6 2 2 2h12q2.6 0 2-2l-6-9V3M8 14h8',
 edit:'m4 16 13-13 4 4L8 20l-5 1ZM14 6l4 4',
 ins:'M3 12h13m-5-5 5 5-5 5M15 4h6v16h-6',
 outs:'M8 12h13m-5-5 5 5-5 5M9 4H3v16h6',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 lock:'M6 10h12v10H6zm2 0V7a4 4 0 1 1 8 0v3M12 14v2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 factory:'M3 20V9l6-3v5l6-3v3l3-1V3h3v17ZM7 15v1m4-1v1m4-1v1',
 file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h6',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 network:'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4',
 alert:'M12 3 2 21h20ZM12 10v4m0 3v.1',
 layers:'M3 7 12 3l9 4-9 4Zm0 5 9 4 9-4m-18 5 9 4 9-4',
 folder:'M2 6h8l2 2h10v12H2zM2 6V4h7l2 2'
};
const ico=(k,size=17)=>'<svg width="'+size+'" height="'+size+'" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const palette={
 diesel:'#ec9814',light:'#d47922',crude:'#454954',heavy:'#694436',naphtha:'#9f70ce',gas:'#d75c32',
 steam:'#94a7b6',water:'#3098dd',sour:'#759949',hydrogen:'#44afbd',oxygen:'#db4141',exhaust:'#687582',
 sulfur:'#eab624',ammonia:'#48ac8a',coal:'#414958',rubber:'#414753',plastic:'#e2dad1',fert:'#9aa75e',
 wood:'#ba733e',chips:'#cc9642',paper:'#c9b698',sand:'#e0bd79',gravel:'#90928f',limestone:'#c1b09c',
 stone:'#797d85',brine:'#5688a5',sea:'#328aab',salt:'#d2d7de',glass:'#6bc2c6',cement:'#908572',slab:'#9b9da7',
 ironOre:'#a35842',copperOre:'#c87140',iron:'#777d89',copper:'#cf7244',steel:'#5e8098',slag:'#845749',
 scrap:'#9e7764',parts:'#517d9a',electronics:'#469470',cp1:'#8c99a3',cp2:'#dc9b3b',cp3:'#c15a48',
 acid:'#8fb829',waste:'#917854',air:'#99bcc9',
 vp1:'#448eaa',vp2:'#d78431',lab1:'#3ba186',lab2:'#9262ba',maint1:'#687d91',
 moltenIron:'#fa7026',moltenSteel:'#ffa326',moltenCopper:'#d84a25',moltenGlass:'#52c5c7',impure:'#906854',
 ironCrushed:'#99502d',copperCrushed:'#b7773c',ironScrap:'#7b8892',copperScrap:'#ac693c',graphite:'#42484e',
 nitrogen:'#7099c3',chlorine:'#80b752',co2:'#758595',steamHigh:'#d88963',steamLow:'#72a9c2',steamSpent:'#879498',
 medium:'#925137',glassMix:'#9bb8a4',brokenGlass:'#5db6cc',slagCrushed:'#967964',manufactured:'#cfae87',
 quartz:'#b5aada',quartzCrushed:'#aea0ba',ethanol:'#6dbca5',corn:'#e4ae2e',cornMash:'#d4ac51',feed:'#a88946',
 cane:'#7da164',sugar:'#b8b4a0',biomass:'#7b9b4e',sludge:'#80613f',filter:'#6f7875',titaniumOre:'#7b768e',
 titaniumCrushed:'#615b72',titaniumSlag:'#514869'
};
function materialSymbol(k){
 const c=palette[k]||'#6b859e',fill='url(#g-'+k+')';
 let art;
 if(k==='lab1'||k==='lab2'){
  art='<path d="M11 3h10m-8 0v9L4 25q-2 4 3 4h18q5 0 3-4l-9-13V3" stroke="#435667" stroke-width="2.4" fill="#e1eff0" stroke-linejoin="round"/><path d="M11 17h10l6 10H5Z" fill="'+fill+'"/><circle cx="14" cy="21" r="1.7" fill="white"/><circle cx="18" cy="24" r="1.1" fill="white"/>';
 }else if(k==='vp1'||k==='vp2'){
  art='<path d="M3 19 6 8h14l4 7 5 2v8H3Z" fill="'+fill+'" stroke="#384650" stroke-width="1.6"/><path d="M9 10h8v6H8Zm10 0 3 6h-3Z" fill="#def1f6"/><path d="M9 24h14" stroke="#333f45" stroke-width="10" stroke-linecap="round"/><path d="M9 24h14" stroke="#aab7bf" stroke-width="5" stroke-dasharray="0 7" stroke-linecap="round"/>';
 }else if(k==='maint1'){
  art='<path d="M21 3a8 8 0 0 0-9 10L3 23a4 4 0 0 0 6 6l10-10A8 8 0 0 0 29 9l-6 6-7-6Z" fill="'+fill+'" stroke="#455560" stroke-width="1.5"/><circle cx="7" cy="25" r="1.7" fill="white"/>';
 }else if(k.startsWith('molten')){
  art='<path d="M3 11h26l-4 17H7Z" fill="url(#metal)" stroke="#4f5c64" stroke-width="1.6"/><ellipse cx="16" cy="11" rx="13" ry="5" fill="'+fill+'" stroke="#48565a" stroke-width="1.5"/><path d="M8 11q6-5 15-1m-4 1v10" fill="none" stroke="#fff195" stroke-linecap="round" stroke-width="2.5"/>';
 }else if(['diesel','light','heavy','medium','water','sour','brine','sea','waste','acid','ethanol','sludge'].includes(k)){
  art='<path d="M16 1.5C12 8 5 14 5 20a11 10.4 0 1 0 22 0C27 14 20 8 16 1.5Z" fill="'+fill+'"/><path d="M14 11Q7 20 11 23" stroke="white" opacity=".8" fill="none" stroke-width="2.3" stroke-linecap="round"/><path d="M13 28Q25 23 22 12Q30 26 17 29Z" fill="#19263c" opacity=".14"/>';
 }else if(['crude','naphtha'].includes(k)){
  art='<rect x="6" y="5" width="20" height="22" rx="3" fill="'+fill+'"/><ellipse cx="16" cy="27" rx="10" ry="3" fill="'+c+'"/><ellipse cx="16" cy="5" rx="10" ry="3.3" fill="'+c+'"/><ellipse cx="20" cy="5" rx="2" ry="1" fill="#fff" opacity=".6"/><path d="M5 11Q16 15 27 11M5 21Q16 25 27 21" stroke="#181e2a" stroke-width="2" fill="none"/><path d="M15 14q-6 9 0 7 6 2 0-7" fill="#fff"/>';
 }else if(['hydrogen','oxygen','ammonia','air','nitrogen','chlorine','co2'].includes(k)){
  art='<rect x="12" y="1" width="8" height="5" rx="1" fill="#4a5964"/><rect x="8" y="5" width="16" height="26" rx="6" fill="'+fill+'"/><path d="M8 13h16v10H8z" fill="#fff" opacity=".92"/><text x="16" y="21.4" text-anchor="middle" font-family="Arial" font-size="9" font-weight="bold" fill="#253b46">'+({hydrogen:'H₂',oxygen:'O₂',ammonia:'N',air:'A',nitrogen:'N₂',chlorine:'Cl₂',co2:'CO₂'})[k]+'</text>';
 }else if(k==='exhaust'||k.startsWith('steam')){
  art='<g fill="'+fill+'"><circle cx="19" cy="10" r="8"/><circle cx="9" cy="15" r="7"/><circle cx="23" cy="17" r="7"/><circle cx="15" cy="21" r="6"/><circle cx="9" cy="28" r="2.8"/></g>';
 }else if(k==='gas'){
  art='<path d="M14 1Q25 7 22 16L26 11C36 33 4 37 4 20Q5 13 10 10L11 15Q17 10 14 1Z" fill="'+fill+'"/><path d="M16 16Q10 22 12 26Q19 33 21 24Z" fill="#ffd367"/>';
 }else if(/Crushed$|Scrap$|Ore$/.test(k)||['coal','sulfur','gravel','sand','chips','limestone','stone','salt','slag','scrap','cement','fert','manufactured','graphite','quartz','glassMix','brokenGlass','corn','sugar','biomass','titaniumSlag'].includes(k)){
  art=[[10,2,1],[0,11,.99],[15,14,.91],[9,20,.62]].map(([x,y,s])=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path fill="'+fill+'" d="M1 7 8 1 14 3 17 12 10 16 1 13Z"/><path fill="#fff" opacity=".25" d="M1 7 8 1 14 3 9 9Z"/><path fill="#000" opacity=".21" d="M9 9 14 3 17 12 10 16Z"/></g>').join('');
 }else if(k==='rubber'||k==='parts'){
  art='<circle cx="16" cy="16" r="11" fill="none" stroke="'+fill+'" stroke-width="8"/><circle cx="16" cy="16" r="13" fill="none" stroke="'+c+'" stroke-width="5" stroke-dasharray="4 3"/>';
 }else if(k==='electronics'){
  art='<rect x="2" y="5" width="28" height="22" fill="'+fill+'" rx="3"/><path stroke="#e9b55b" stroke-width="3" d="M6 10h20M6 16h20M6 22h20"/><rect x="10" y="8" width="12" height="16" rx="2" fill="#26353d"/>';
 }else{
  art=[0,7,14].map(y=>'<g transform="translate(0 '+y+')"><path fill="'+fill+'" d="M2 9 17 1 30 5 30 10 15 17 2 13Z"/><path fill="#fff" opacity=".3" d="M2 9 17 1 30 5 15 12Z"/><path opacity=".2" d="M15 12 30 5 30 10 15 17Z"/></g>').join('');
 }
 return '<linearGradient id="g-'+k+'" x2=".95" y2=".45"><stop stop-color="'+c+'"/><stop offset=".34" stop-color="'+c+'" style="stop-color:color-mix(in srgb,'+c+' 68%,white)"/><stop offset=".6" stop-color="'+c+'"/><stop offset="1" stop-color="'+c+'" style="stop-color:color-mix(in srgb,'+c+' 68%,#142333)"/></linearGradient><symbol id="mat-'+k+'" viewBox="0 0 32 32">'+art+'</symbol>';
}
function plantSymbol(id){
 const k=machines[id].style;
 const cylinder=(x,y,w,c)=>'<g transform="translate('+x+' '+y+')"><rect width="'+w+'" height="'+(36-y)+'" rx="2" fill="url(#metal)"/><ellipse cx="'+w/2+'" rx="'+w/2+'" ry="2.3" fill="#bdcbd0"/><path d="M0 5h'+w+'M0 '+(30-y)+'h'+w+'" stroke="'+c+'" stroke-width="3"/><path d="M2 1v'+(33-y)+'" stroke="#eaf1f3" opacity=".5"/></g>';
 let art='';
 if(['blast','arc','oxygenFurnace','rotary','gasKiln'].includes(k)){
  art=cylinder(4,3,7,'#ad5934')+cylinder(14,7,20,'#b36333')+'<rect x="11" y="21" width="26" height="16" rx="2" fill="#475662"/><path d="M16 33v-5q8-10 16 0v5Z" fill="#f98331"/><path d="M19 33q4-11 10 0" fill="#ffe175"/><path d="M12 20h24" stroke="#dc9232" stroke-width="3"/>';
 }else if(['refinery','tower','stripper','reactor','stage1','stage2','stage3','cracking','basicDist','scrubber'].includes(k)){
  const c={refinery:'#e89129',tower:'#ac6143',stripper:'#6c925b',reactor:'#7793bc'}[k]||'#73958f';
  art=cylinder(5,k==='tower'?4:12,10,c)+cylinder(26,9,10,c)+cylinder(15,k==='refinery'?4:15,10,c)+'<path d="M8 35V19h10v10h14V14" fill="none" stroke="#40515a" stroke-width="3"/><path d="M8 35V19h10v10h14V14" fill="none" stroke="#e8b663" stroke-width="1.7"/><path fill="#384650" d="M3 35h35v3H3z"/>';
 }else if(['cell','waterworks','pump','oil','ground','seaPump','separator','copperCell','treatment','thermal'].includes(k)){
  art=cylinder(4,11,14,'#5aa5bc')+cylinder(21,8,14,'#4e8eaf')+'<rect x="9" y="19" width="21" height="18" rx="2" fill="#465f6d"/><path d="M19 21 14 29h5l-1 6 7-9h-5l2-5Z" fill="#ffc65f"/><path d="M11 9V5h15v3" fill="none" stroke="#78868a" stroke-width="3"/>';
 }else{
  art=cylinder(26,5,8,'#ca6e3b')+'<path d="M3 36V17l10-6v7l11-6v7h11v17" fill="#657985"/><rect x="4" y="20" width="31" height="16" fill="url(#metal)"/><path d="M3 20h33" stroke="#e6a438" stroke-width="3"/><rect x="8" y="25" width="14" height="11" rx="2" fill="#354553"/><path d="M10 28h10m-10 3h10" stroke="'+(['boiler','kiln','furnace'].includes(k)?'#ff9551':'#9badb4')+'" stroke-width="2"/><path d="M26 26h6m-6 3h6" stroke="#334751" stroke-width="2"/>';
 }
 return '<symbol id="plant-'+id+'" viewBox="0 0 40 40">'+art+'</symbol>';
}
// Keep the vector symbols usable without the exported artwork, including
// when a browser cannot decode an embedded WebP.
function gameIcon(id,fallback){
 const data=artwork[id];
 if(!data)return fallback;
 return '<symbol id="'+id+'" viewBox="0 0 96 96"><image width="96" height="96" href="data:image/webp;base64,'+data+'"/></symbol>';
}
function installArt(){
 const host=$('art');
 host.addEventListener('error',event=>{
  const symbol=event.target.closest('symbol');
  if(!symbol)return;
  const [type,id]=symbol.id.split('-');
  symbol.outerHTML=type==='mat'?materialSymbol(id):plantSymbol(id);
 },true);
 host.innerHTML=defs;
}
const defs='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="metal"><stop stop-color="#63737b"/><stop offset=".3" stop-color="#a8b7bb"/><stop offset=".75" stop-color="#768690"/><stop offset="1" stop-color="#425660"/></linearGradient>'+Object.keys(products).map(id=>gameIcon('mat-'+id,materialSymbol(id))).join('')+Object.keys(machines).map(id=>gameIcon('plant-'+id,plantSymbol(id))).join('')+'</defs></svg>';
const pic=(id,s=22)=>'<svg class="pic"'+(id.startsWith('mat-')?' data-book="item:'+id.slice(4)+'"':'')+' width="'+s+'" height="'+s+'" aria-hidden="true"><use href="#'+id+'"/></svg>';
const mat=(p,s=22)=>pic('mat-'+p,s),plant=(id,s=38,t=tierFor(plan,id))=>pic('plant-'+recipes[id].variants[t].machine,s);
