// The export gives recovery modifiers and scrap equivalents but no per-recipe yields.
const recoveryPercent=recycling.base+recycling.edictIII;
const totalScrap=mix=>Object.values(mix).reduce((a,b)=>a+b,0);
const press=recipes.rpressingofrecyclables;
const compression=press.i.recyclables/press.o.recyclablesPressed;
// Placeholder shares for external or mixed recyclables. A known single feed
// uses its own material content instead. Both routes conserve total scrap.
const mixedScrap={ironScrap:.50,copperScrap:.25,aluminumScrap:.05,goldScrap:.02,brokenGlass:.18};
function sorterYield(r,mix){
 const total=recycling.scrapPerUnit*(r.i.recyclablesPressed?compression:1);
 return Object.fromEntries(r.variable.map(p=>[p,total*(mix[p]||0)/totalScrap(mix)]));
}
function sortingMix(r,rows){
 if(r.i.recyclablesPressed&&!rows.includes(press.id))return mixedScrap;
 const feeds=rows.filter(id=>recipes[id].scrap);
 return feeds.length===1?recipes[feeds[0]].scrap:mixedScrap;
}
function outputsFor(r,rows){
 return r.sorter?sorterYield(r,sortingMix(r,rows)):r.o;
}
function estimateNote(r,rows){
 if(r.sorter){
  const mixed=sortingMix(r,rows)===mixedScrap;
  return mixed?'Estimated mixed scrap split. Actual mix depends on the feed.':'Estimated split based on the input materials.';
 }
 return r.i.retiredWaste?'Assumes two glass per unit and '+recoveryPercent+'% recovery.':
  'Assumes '+recoveryPercent+'% recovery (base + Edict III).';
}
const makers={},users={};
for(const key of Object.keys(products)){makers[key]=[];users[key]=[]}
for(const [id,r] of Object.entries(recipes)){
 r.id=id;
 if(r.scrap)r.o.recyclables=totalScrap(r.scrap)*recoveryPercent/100/recycling.scrapPerUnit;
 else if(r.variable){
  r.sorter=true;r.o=sorterYield(r,mixedScrap);
 }
 r.tiers=Object.keys(r.variants).map(Number);
 for(const p of Object.keys(r.i))users[p].push(id);
 for(const p of Object.keys(r.o))makers[p].push(id);
}
function machineId(plan,id){return recipes[id].variants[tierFor(plan,id)].machine}
const namedMachines={CrusherLarge:'Large crusher',EvaporationPondHeated:'Heated evaporation pond',
 CoolingTowerT2:'Large cooling tower',SmokeStackLarge:'Large smoke stack',OceanWaterPumpLarge:'Tall seawater pump'};
function buildingName(r,t){
 const id=r.variants[t].machine;
 return namedMachines[id]||machines[id].name.replace(/ I{1,3}$| IV$| V$/,'');
}
function tierText(r,t){
 const id=r.variants[t].machine;
 if(namedMachines[id]||['Crusher','EvaporationPond','CoolingTowerT1','SmokeStack','OceanWaterPumpT1'].includes(id))return '';
 return / (I{1,3}|IV|V)$/.test(machines[id].name)||r.tiers.length>1||
  ['blast','arc','glassMaker','oxygenFurnace','MicrochipMachine'].includes(machines[id].style)?roman[t]:'';
}
function machineName(r,t,shortName){
 return ((shortName||buildingName(r,t))+' '+tierText(r,t)).trim();
}

// Some equipment changes also change the ingredients or the output ratio.
// Keep those recipes distinct and offer their real formulas in the row picker.
const machineFamilies=[
 ['wmaint','wmaintbasic'],['woxygen','woxygen2'],['wglass','wglass2'],
 ['roceanwaterpumping','roceanwaterpumpingt2'],['wsea','roceanwaterpumping2xt2'],
 ['rsteamhpcondensation','rsteamhpcondensationt2'],['rsteamdepletedcondensation','rsteamdepletedcondensationt2'],
 ['rsiliconsmeltingarc','rsiliconsmeltingarc2'],['raluminumsmeltingscraparct1','raluminumsmeltingscraparct2'],
 ...Object.keys(recipes).filter(id=>id.startsWith('rmicrochipmachinemicrochip')).map(id=>[id,id.replace('machine','machinet2')]),
 ['wsteam','rsteamgenerationelectrichalf','rsteamgenerationethanol','rsteamgenerationlightoil','rsteamgenerationmediumoil',
  'rsteamgenerationnaphtha','rsteamgenerationbiomass','rsteamgenerationanimalfeed','wsteamwood','wsteame','wsteamgas','wsteamheavy','wsteamh'],
 ['wcement','wcementgas','wcementh'],['wcool','wcool2'],
 ['wglassbf','wglassbf2','wglassarc','wglassarc2'],
 ['wcullet','wcullet2','wculletarc','wculletarc2'],
 ['wdesal','wthermal','wthermallow','wthermalspent','rdesalinationfromsp'],
 ['wkiln','wslabsandgravel','wslabsandslagcrushed','wslabmanufacturedgravel','wslabmanufacturedslagcrushed'],
 ...['wiron','wcopper'].flatMap(prefix=>[
  ['bf','bf2','arc','arc2'].map(s=>prefix+s),
  ['scrap','scrap2','arcs','arcs2'].map(s=>prefix+s)
 ])
];
function machineAlternatives(id,result){
 const family=machineFamilies.find(ids=>ids.includes(id))||[];
 // A row may be supplying several products or handling a specific input.
 // Never drop a connection or implicitly merge two existing rows.
 return family.filter(other=>!result.rows.includes(other)&&result.links[id].every(({side,p})=>
  own(side==='sources'?recipes[other].o:recipes[other].i,p)));
}

const primary={sea:'roceanwaterpumping',diesel:'wstage2',crude:'woil',light:'wstage2',medium:'wstage1',iron:'wiron',copper:'wcopper',
 cp1:'wcpiron',cp2:'wcp2',cp3:'wcp3',parts:'wpartsiron',steel:'wsteel',moltenIron:'wironbf',moltenSteel:'woxygen',oxygen:'wair',nitrogen:'wair',water:'wground',
 steamHigh:'wsteam',sulfur:'wstrip',sour:'wstage1',hydrogen:'wwatercell',brine:'wbrine',moltenCopper:'wcopperbf',
 glass:'wglass',moltenGlass:'wglassbf',slag:'wironbf',chlorine:'wbrinecell',gas:'wstage3',naphtha:'wstage3'};
const disposal={recyclables:'sortrecyclables',recyclablesPressed:'sortrecyclablespressed',gas:'rflarefuelgas',sour:'wstrip',trash:'rincinerationofwaste',exhaust:'rsmokestackexhaust'};
function dieselPlan(){
 const p=blank('Advanced diesel');
 p.targets=[{p:'diesel',mode:'rate',value:72}];
 p.sources={diesel:'wstage2',medium:'wstage1',heavy:'wstage1',gas:'wstage3',light:'wstage2',steamHigh:'wsteamheavy',hydrogen:'rhydrogenreforming',oxygen:'wair'};
 p.sinks={sour:'wstrip',light:'wstage3',heavy:'wcrackd',gas:'wgtod',
  ammonia:'rfertilizerproduction',sulfur:'wacid',exhaust:'wscrub',steamLow:'wcool2',co2:'rcarbondioxideinjection',nitrogen:'rsmokestacknitrogen'};
 return p;
}
function wastePlan(){
 const p=blank('Waste recovery');
 p.targets=[{p:'trash',mode:'rate',value:-144}];
 p.sinks={trash:'rpressingofwaste',wastePressed:'rincinerationofwastepressed',exhaust:'wscrub',
  steamHigh:'rsteamhpcondensationt2',steamLow:'wcool2',co2:'rcarbondioxideinjection',sulfur:'wacid'};
 return p;
}
function wikiStarter(hub){
 const p=blank(hub?'Assembly hub':'Steelworks',hub?3:2);
 const targets=hub?{cp3:6,vp2:4,lab1:6,lab2:12,maint1:480}:{steel:72};
 p.targets=Object.entries(targets).map(([p,value])=>({p,mode:'rate',value}));
 p.sources={steel:'wsteel',moltenSteel:'woxygen2',moltenIron:'wironbf2',ironCrushed:'wcrushironcrushed',oxygen:'wair',water:'wground'};
 if(hub)Object.assign(p.sources,{
  cp3:'wcp3',cp2:'wcp2',cp1:'wcp1',vp2:'wvp2',vp1:'wvp1',lab1:'wlab1',lab2:'wlab2',maint1:'wmaint',
  parts:'wparts',electronics:'welecs',slab:'wslabsandgravel',cement:'wcement',gravel:'wcrushgravel',
  copper:'wcopper',impure:'wcastcu',moltenCopper:'wcopperbf',acid:'wacid',sulfur:'wstrip',sour:'wstage1',
  rubber:'wrubber',naphtha:'wstage3',light:'wstage2',medium:'wstage1',crude:'woil',steamHigh:'wsteam',
  glass:'wglass2',moltenGlass:'wglassbf',glassMix:'wmix',salt:'wsalt',sea:'wsea',paper:'wpaper',chips:'wchips'
 });
 return p;
}
const starters={diesel:dieselPlan,steel:()=>wikiStarter(false),waste:wastePlan,hub:()=>wikiStarter(true)};
function defaultPlans(){return [dieselPlan(),wikiStarter(false),wastePlan()]}
function productQuery(q){
 return q.toLowerCase().trim().replace(/^(cp|construction parts|vp|vehicle parts|le|lab(?: eq(?:uipment)?)?)\s*(iv|iii|ii|i|[1234])$/,
  (_,prefix,t)=>{
   const key=(prefix.startsWith('c')?'cp':prefix.startsWith('v')?'vp':'lab')+({i:1,ii:2,iii:3,iv:4}[t]||t);
   return ({cp4:'constructionparts4',vp3:'vehicleparts3',lab3:'labequipment3',lab4:'labequipment4'})[key]||key;
  });
}
