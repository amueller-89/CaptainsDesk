// Hand-entered Captain difficulty, per 60 seconds. Each source is the wiki
// product page containing the recipe. No network access is needed at runtime.
Object.assign(products,{
 vp1:'Vehicle parts I',vp2:'Vehicle parts II',lab1:'Lab equipment I',lab2:'Lab equipment II',maint1:'Maintenance I',
 moltenIron:'Molten iron',moltenSteel:'Molten steel',moltenCopper:'Molten copper',impure:'Impure copper',
 ironCrushed:'Crushed iron ore',copperCrushed:'Crushed copper ore',ironScrap:'Iron scrap',copperScrap:'Copper scrap',
 graphite:'Graphite',nitrogen:'Nitrogen',co2:'Carbon dioxide',chlorine:'Chlorine',steamHigh:'Steam (high)',
 steamLow:'Steam (low)',steamSpent:'Steam (depleted)',medium:'Medium oil',glassMix:'Glass mix',
 moltenGlass:'Molten glass',brokenGlass:'Broken glass',slagCrushed:'Crushed slag',manufactured:'Manufactured sand',
 quartz:'Quartz',quartzCrushed:'Crushed quartz',ethanol:'Ethanol',corn:'Corn',cornMash:'Corn mash',feed:'Animal feed',
 cane:'Sugar cane',sugar:'Sugar',biomass:'Biomass',sludge:'Sludge',filter:'Filter media',
 titaniumOre:'Titanium ore',titaniumCrushed:'Crushed titanium ore',titaniumSlag:'Titanium slag'
});
Object.assign(machines,{
 blast:'Blast furnace',arc:'Arc furnace',oxygenFurnace:'Oxygen furnace',caster:'Metal caster',cooled:'Cooled caster',
 separator:'Air separator',copperCell:'Copper electrolysis',glassMaker:'Glass maker',concrete:'Concrete mixer',
 rotary:'Rotary kiln',gasKiln:'Rotary kiln (gas)',shredder:'Shredder',rubberMaker:'Rubber maker',evap:'Evaporation pond',
 ground:'Groundwater pump',seaPump:'Seawater pump',basicDist:'Basic distiller',thermal:'Thermal desalinator',
 stage1:'Distillation stage I',stage2:'Distillation stage II',stage3:'Distillation stage III',cracking:'Cracking unit',
 scrubber:'Exhaust scrubber',gasBoiler:'Boiler (gas)',electricBoiler:'Boiler (electric)',coalMaker:'Coal maker',
 depot:'Maintenance depot',basicDepot:'Maintenance depot (basic)',ferment:'Fermentation tank',food:'Food processor',
 treatment:'Wastewater treatment',cooling:'Cooling tower',polymer:'Polymerization plant'
});
for(const p of Object.keys(products)){makers[p]??=[];users[p]??=[]}
const wikiBase='https://coigame.com/Wiki/';
function wiki(page,id,name,m,i,o,scale={1:1}){
 recipe(id,name,m,i,o,Object.keys(scale).map(Number));
 Object.assign(recipes[id],{scale,url:wikiBase+page});
}
const doubleRate={1:1,2:2},crushing={1:1,2:6},assembly={1:.25,2:.5,3:1,4:2,5:4};
const fromII={2:.5,3:1,4:2,5:4},fromIII={3:1,4:2,5:4};
// Hub assembly rates are based on Assembly III. Earlier tiers only exist for some recipes.
wiki('457/Construction-Parts','wcp1','Construction I · steel','assembly',{steel:12,wood:12,slab:18},{cp1:24},fromIII);
wiki('457/Construction-Parts','wcpiron','Construction I · iron','assembly',{iron:18,wood:18,slab:24},{cp1:24},assembly);
wiki('458/Construction-Parts-II','wcp2','Construction parts II','assembly',{cp1:24,electronics:12},{cp2:12},assembly);
wiki('459/Construction-Parts-III','wcp3','Construction parts III','assembly',{cp2:12,steel:6},{cp3:6},fromII);
wiki('541/Mechanical-Parts','wparts','Mechanical parts · steel','assembly',{steel:12},{parts:24},fromIII);
wiki('541/Mechanical-Parts','wpartsiron','Mechanical parts · iron','assembly',{iron:30},{parts:24},assembly);
wiki('482/Electronics','welecs','Electronics','assembly',{rubber:4,copper:24},{electronics:24},assembly);
wiki('641/Vehicle-Parts','wvp1','Vehicle parts I','assembly',{parts:24,electronics:8},{vp1:16},assembly);
wiki('642/Vehicle-Parts-II','wvp2','Vehicle parts II','assembly',{vp1:8,steel:4,glass:2},{vp2:4},fromIII);
wiki('528/Lab-Equipment','wlab1','Lab equipment I','assembly',{parts:16,electronics:8},{lab1:24},fromII);
wiki('529/Lab-Equipment-II','wlab2','Lab equipment II','assembly',{lab1:12,paper:4,glass:4},{lab2:12},fromIII);
wiki('648/Maintenance-I','wmaint','Maintenance I','depot',{parts:24,electronics:12},{maint1:480});
wiki('648/Maintenance-I','wmaintbasic','Basic maintenance I','basicDepot',{parts:12,electronics:6},{maint1:220});

// Distinct ratios at higher tiers are separate choices, never a global speed factor.
wiki('619/Steel','wsteel','Steel casting','cooled',{moltenSteel:12,water:6},{steel:12},doubleRate);
wiki('567/Molten-steel','woxygen','Steelmaking I','oxygenFurnace',{moltenIron:24,oxygen:18},{moltenSteel:12,exhaust:24});
wiki('567/Molten-steel','woxygen2','Steelmaking II','oxygenFurnace',{moltenIron:48,oxygen:18},{moltenSteel:24,exhaust:36},{2:1});
wiki('575/Oxygen','wair','Air separation','separator',{},{oxygen:36,nitrogen:36});
wiki('575/Oxygen','wwatercell','Water electrolysis','cell',{water:2},{oxygen:8,hydrogen:4},{1:1,2:4});
wiki('522/Iron','wiron','Iron casting','caster',{moltenIron:12},{iron:12},doubleRate);
wiki('521/Impure-copper','wcastcu','Impure copper casting','caster',{moltenCopper:12},{impure:12},doubleRate);
wiki('464/Copper','wcopper','Copper refining · acid','copperCell',{impure:24,acid:6},{copper:24});
wiki('464/Copper','wcuwater','Copper refining · water','copperCell',{impure:24,water:6},{copper:19.5});
wiki('421/Acid','wacid','Acid mixing','mixer',{sulfur:6,water:30},{acid:36},doubleRate);
for(const [metal,page,ingot,flux] of [['iron','565/Molten-iron','moltenIron','limestone'],['copper','563/Molten-copper','moltenCopper','sand']]){
 const ore=metal+'Ore',crushed=metal+'Crushed',scrap=metal+'Scrap',id='w'+metal;
 wiki(page,id+'bf',products[ore]+' smelting','blast',{[ore]:30,coal:12},{[ingot]:24,slag:12,exhaust:24});
 wiki(page,id+'bf2',products[crushed]+' smelting','blast',{[crushed]:48,[flux]:6,coal:15},{[ingot]:48,slag:18,exhaust:36},{2:1});
 wiki(page,id+'arc',products[ore]+' · arc I','arc',{[crushed]:24,[flux]:3,graphite:3},{[ingot]:24,slag:9,exhaust:6});
 wiki(page,id+'arc2',products[ore]+' · arc II','arc',{[crushed]:48,[flux]:6,graphite:3,water:6},{[ingot]:48,slag:18,steamLow:6,exhaust:12},{2:1});
 wiki(page,id+'scrap',products[scrap]+' · blast I','blast',{[scrap]:24,coal:6},{[ingot]:24,exhaust:18});
 wiki(page,id+'scrap2',products[scrap]+' · blast II','blast',{[scrap]:48,coal:9},{[ingot]:48,exhaust:27},{2:1});
 wiki(page,id+'arcs',products[scrap]+' · arc I','arc',{[scrap]:24,graphite:3},{[ingot]:24,exhaust:3});
 wiki(page,id+'arcs2',products[scrap]+' · arc II','arc',{[scrap]:48,graphite:3,water:6},{[ingot]:48,steamLow:6,exhaust:6},{2:1});
}
wiki('565/Molten-iron','wtitanium','Titanium smelting','arc',{titaniumCrushed:48,graphite:3,water:6},{moltenIron:12,titaniumSlag:36,steamLow:6,exhaust:36},{2:1});
for(const [page,p,q,v] of [
 ['525/Iron-ore-crushed','ironOre','ironCrushed',32],['467/Copper-ore-crushed','copperOre','copperCrushed',32],
 ['627/Titanium-ore-crushed','titaniumOre','titaniumCrushed',16],['510/Gravel','stone','gravel',24],
 ['538/Manufactured-sand','gravel','manufactured',8],['603/Slag-crushed','slag','slagCrushed',24],
 ['584/Quartz-crushed','quartz','quartzCrushed',48],['594/Sand','quartzCrushed','sand',16]
])wiki(page,'wcrush'+q.toLowerCase(),products[p]+' crushing','crusher',{[p]:v},{[q]:v},crushing);
wiki('509/Graphite','wgraphite','Graphite from coal','reactor',{coal:4,chlorine:12},{graphite:12,sour:4},doubleRate);
wiki('509/Graphite','wgraphiteco','Graphite from CO₂','reactor',{co2:144},{graphite:6},{2:1});
wiki('447/Chlorine','wbrinecell','Brine electrolysis','cell',{brine:18},{chlorine:12},{1:1,2:4});

// Concrete, paper and glass
for(const fine of ['sand','manufactured'])for(const coarse of ['gravel','slagCrushed']){
 const name=(fine==='sand'?'Sand':'M-sand')+' + '+(coarse==='gravel'?'gravel':'crushed slag');
 wiki('456/Concrete-slab','wslab'+fine+coarse.toLowerCase(),name+' slabs','concrete',{cement:1.5,[fine]:3,[coarse]:9,water:6},{slab:12},{1:1,2:2,3:4});
}
wiki('456/Concrete-slab','wkiln','Kiln-fired slabs','kiln',{limestone:18,coal:3,water:6},{slab:12,exhaust:12});
wiki('442/Cement','wcement','Cement · coal','rotary',{limestone:9,coal:1.5},{cement:3,exhaust:9});
wiki('442/Cement','wcementgas','Cement · fuel gas','gasKiln',{limestone:18,gas:6},{cement:6,co2:18});
wiki('442/Cement','wcementh','Cement · hydrogen','gasKiln',{limestone:18,hydrogen:6},{cement:6,steamSpent:4.5});
wiki('663/Woodchips','wchips','Wood shredding','shredder',{wood:24},{chips:24});
wiki('577/Paper','wpaper','Paper production','reactor',{chips:6,limestone:1.5,steamHigh:1.5},{paper:12},doubleRate);
wiki('499/Glass','wglass','Glass forming I','glassMaker',{moltenGlass:24},{glass:12,brokenGlass:12});
wiki('499/Glass','wglass2','Glass forming II','glassMaker',{moltenGlass:24},{glass:24},{2:1});
wiki('500/Glass-mix','wmix','Glass mix','mixer',{sand:60,limestone:15,salt:6},{glassMix:60},doubleRate);
wiki('500/Glass-mix','wmixacid','Glass mix · acid','mixer',{sand:48,limestone:12,salt:6,acid:12},{glassMix:60},doubleRate);
wiki('564/Molten-glass','wglassbf','Glass melting · blast I','blast',{glassMix:30,coal:12},{moltenGlass:24,slag:12,exhaust:24});
wiki('564/Molten-glass','wglassbf2','Glass melting · blast II','blast',{glassMix:60,coal:15},{moltenGlass:48,slag:24,exhaust:36},{2:1});
wiki('564/Molten-glass','wglassarc','Glass melting · arc I','arc',{glassMix:30,graphite:3},{moltenGlass:24,slag:12,exhaust:6});
wiki('564/Molten-glass','wglassarc2','Glass melting · arc II','arc',{glassMix:60,graphite:3,water:6},{moltenGlass:48,slag:24,steamLow:6,exhaust:12},{2:1});
wiki('564/Molten-glass','wcullet','Broken glass · blast I','blast',{brokenGlass:36,coal:6},{moltenGlass:24,exhaust:18});
wiki('564/Molten-glass','wcullet2','Broken glass · blast II','blast',{brokenGlass:72,coal:9},{moltenGlass:48,exhaust:27},{2:1});
wiki('564/Molten-glass','wculletarc','Broken glass · arc I','arc',{brokenGlass:36,graphite:3},{moltenGlass:24,exhaust:3});
wiki('564/Molten-glass','wculletarc2','Broken glass · arc II','arc',{brokenGlass:72,graphite:3,water:6},{moltenGlass:48,steamLow:6,exhaust:6},{2:1});

// Rubber, petroleum, water and heat
wiki('592/Rubber','wrubber','Rubber · naphtha and sulfur','rubberMaker',{naphtha:12,sulfur:3},{rubber:24});
wiki('592/Rubber','wrubberd','Rubber · diesel and sulfur','rubberMaker',{diesel:12,sulfur:3},{rubber:24});
wiki('592/Rubber','wrubbere','Rubber · ethanol and sulfur','rubberMaker',{ethanol:12,sulfur:3},{rubber:24});
wiki('592/Rubber','wrubberdc','Rubber · diesel and coal','rubberMaker',{diesel:8,coal:2},{rubber:16,waste:4});
wiki('592/Rubber','wrubbernc','Rubber · naphtha and coal','rubberMaker',{naphtha:8,coal:2},{rubber:16,waste:2});
wiki('474/Crude-oil','woil','Crude oil pumping','oil',{},{crude:20});
wiki('548/Medium-oil','wstage1','Crude oil distillation','stage1',{crude:60,steamHigh:6},{medium:48,heavy:12,sour:18});
wiki('477/Diesel','wstage2','Medium oil distillation','stage2',{medium:48,steamHigh:3},{diesel:36,light:30});
wiki('572/Naphtha','wstage3','Light oil distillation','stage3',{light:30,steamHigh:3},{naphtha:24,gas:12});
wiki('477/Diesel','wbasic','Basic diesel distillation','basicDist',{crude:60,coal:6},{diesel:27,waste:15,exhaust:36});
wiki('477/Diesel','wcrackd','Heavy oil to diesel','cracking',{heavy:24,hydrogen:9},{diesel:36,gas:6});
wiki('572/Naphtha','wcrackn','Heavy oil to naphtha','cracking',{heavy:24,hydrogen:9},{naphtha:36,gas:6});
wiki('572/Naphtha','wdton','Diesel to naphtha','cracking',{diesel:24,steamHigh:3},{naphtha:18,gas:6});
wiki('477/Diesel','wntod','Naphtha to diesel','cracking',{naphtha:24,hydrogen:9},{diesel:24,gas:6});
wiki('477/Diesel','wgtod','Fuel gas to diesel','cracking',{gas:36,oxygen:18},{diesel:24,water:6});
wiki('518/Hydrogen','wntoh','Naphtha cracking','cracking',{naphtha:24,steamHigh:2},{gas:24,hydrogen:8});
wiki('621/Sulfur','wstrip','Sour water stripping','stripper',{sour:36,steamHigh:3},{sulfur:9,ammonia:9,water:21});
wiki('621/Sulfur','wscrub','Exhaust scrubbing','scrubber',{exhaust:480,water:48,limestone:9},{sulfur:12,co2:192,steamLow:48,slag:9});
wiki('661/Water','wground','Groundwater pumping','ground',{},{water:48});
wiki('598/Seawater','wsea','Seawater pumping','seaPump',{},{sea:216});
wiki('593/Salt','wsalt','Salt from seawater','evap',{sea:48},{salt:3},doubleRate);
wiki('593/Salt','wsaltb','Salt from brine','evap',{brine:48},{salt:6},doubleRate);
wiki('438/Brine','wbrine','Brine evaporation','evap',{sea:48},{brine:24},doubleRate);
wiki('438/Brine','wbrinemix','Dissolve salt','mixer',{salt:6,water:42},{brine:48},doubleRate);
wiki('661/Water','wdesal','Seawater distillation','basicDist',{sea:60,coal:6},{water:36,brine:24,exhaust:12});
wiki('661/Water','wthermal','Desalination · high steam','thermal',{sea:108,steamHigh:12},{water:78,brine:42});
wiki('661/Water','wthermallow','Desalination · low steam','thermal',{sea:72,steamLow:24},{water:72,brine:24});
wiki('661/Water','wthermalspent','Desalination · depleted steam','thermal',{sea:15,steamSpent:24},{water:33,brine:6});
wiki('448/Coal','wcoal','Coal from wood','coalMaker',{wood:18},{coal:7.5,exhaust:6});
wiki('616/Steam-high','wsteam','High steam · coal','boiler',{water:48,coal:30},{steamHigh:48,exhaust:60});
wiki('616/Steam-high','wsteame','High steam · electric','electricBoiler',{water:24},{steamHigh:24});
wiki('616/Steam-high','wsteamwood','High steam · wood chips','boiler',{water:48,chips:48},{steamHigh:48,exhaust:36});
wiki('616/Steam-high','wsteamgas','High steam · fuel gas','gasBoiler',{water:48,gas:72},{steamHigh:48,co2:72});
wiki('616/Steam-high','wsteamheavy','High steam · heavy oil','gasBoiler',{water:48,heavy:36},{steamHigh:48,exhaust:90});
wiki('616/Steam-high','wsteamh','High steam · hydrogen','gasBoiler',{water:48,hydrogen:72},{steamHigh:48,steamSpent:36});
wiki('487/Ethanol','wethanol','Sugar fermentation','ferment',{sugar:16,oxygen:16},{ethanol:12,co2:16});
wiki('487/Ethanol','wethanolcorn','Corn mash fermentation','ferment',{cornMash:12,oxygen:16},{ethanol:8,co2:12});
wiki('487/Ethanol','wethanolh','Ethanol synthesis','reactor',{hydrogen:36,co2:27},{ethanol:18,water:9},{2:1});
wiki('620/Sugar','wsugar','Sugar processing','food',{cane:15,water:3},{sugar:12,biomass:6});
wiki('472/Corn-mash','wcorn','Corn milling','mill',{corn:12,water:3},{cornMash:9,feed:3});
wiki('492/Filter-media','wfilter','Filter media','mixer',{gravel:24,sand:12,coal:3},{filter:36},doubleRate);
wiki('661/Water','wtreat','Wastewater treatment','treatment',{waste:160,filter:8,chlorine:16},{water:120,sludge:36});
wiki('661/Water','wtreatsand','Wastewater treatment · sand','treatment',{waste:160,sand:8,chlorine:8},{water:80,sludge:24});
wiki('661/Water','wcool','Low steam recovery','cooling',{steamLow:24},{water:12});
wiki('661/Water','wcool2','Large low steam recovery','cooling',{steamLow:96},{water:72},{2:1});
wiki('578/Plastic','wplastic','Plastic from naphtha','polymer',{naphtha:12,chlorine:8},{plastic:36,exhaust:24});

// Some equipment changes also change the ingredients or the output ratio.
// Keep those recipes distinct and offer their real formulas in the row picker.
const machineFamilies=[
 ['wmaint','wmaintbasic'],['woxygen','woxygen2'],['wglass','wglass2'],
 ['wsteam','wsteamwood','wsteame','wsteamgas','wsteamheavy','wsteamh'],
 ['wcement','wcementgas','wcementh'],['wcool','wcool2'],
 ['wglassbf','wglassbf2','wglassarc','wglassarc2'],
 ['wcullet','wcullet2','wculletarc','wculletarc2'],
 ['wdesal','wthermal','wthermallow','wthermalspent'],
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

// Put wiki routes first, keeping all original IDs available for existing files.
for(const list of [...Object.values(makers),...Object.values(users)])list.sort((a,b)=>Number(!!recipes[b].url)-Number(!!recipes[a].url));
const primary={steel:'wsteel',moltenIron:'wironbf',moltenSteel:'woxygen',oxygen:'wair',nitrogen:'wair',water:'wground',
 steamHigh:'wsteam',sulfur:'wstrip',sour:'wstage1',hydrogen:'wwatercell',brine:'wbrine',moltenCopper:'wcopperbf',
 glass:'wglass',moltenGlass:'wglassbf',slag:'wironbf',chlorine:'wbrinecell',gas:'wstage3',naphtha:'wstage3'};
function wikiStarter(hub){
 const p=blank(hub?'Assembly hub':'Steelworks',hub?3:2);
 const targets=hub?{cp3:6,vp2:4,lab1:6,lab2:12,maint1:480}:{steel:96};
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
// These catalog variants have building names rather than numbered tiers.
const buildingNames={
 crusher:{2:'Large crusher'},evap:{2:'Heated evaporation pond'},cooling:{2:'Large cooling tower'}
};
function buildingName(r,t){
 return (r.url&&buildingNames[r.m]?.[t])||machines[r.m];
}
function tierText(r,t){
 if(r.url&&buildingNames[r.m])return '';
 if(r.url&&r.tiers.length===1&&t===1&&!['blast','arc','glassMaker','oxygenFurnace'].includes(r.m))return '';
 return roman[t];
}
function machineName(r,t,shortName){
 return ((shortName||buildingName(r,t))+' '+tierText(r,t)).trim();
}
function catalogIds(ids,rows){
 // Keep legacy alternatives available while editing a plan with sample recipes.
 if(rows.some(id=>!recipes[id].url))return ids;
 const wikiIds=ids.filter(id=>recipes[id].url);
 return wikiIds.length?wikiIds:ids;
}
function productQuery(q){
 return q.toLowerCase().trim().replace(/^(cp|construction parts|vp|vehicle parts|le|lab(?: eq(?:uipment)?)?)\s*(iii|ii|i|[123])$/,
  (_,prefix,t)=>(prefix.startsWith('c')?'cp':prefix.startsWith('v')?'vp':'lab')+({i:1,ii:2,iii:3}[t]||t));
}
