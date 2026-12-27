// Test-only plans. Return fresh objects so edits in one check never leak into another.
module.exports=function regressionPlans(blank){
 return {
  glass:{...blank('Glass with cullet return',1),
   targets:[{p:'glass',mode:'rate',value:36}],
   sources:{glass:'wglass',moltenGlass:'wglassbf'},sinks:{brokenGlass:'wcullet'}},
  steam:{...blank('Sour water and electrolysis',1),
   targets:[{p:'sour',mode:'rate',value:-36}],
   sources:{steamHigh:'wsteame'},sinks:{sour:'wstrip',water:'wwatercell'}},
  brine:{...blank('Split brine',1),
   targets:[{p:'water',mode:'rate',value:108},{p:'glassMix',mode:'rate',value:60}],
   sources:{water:'wdesal',glassMix:'wmix',salt:'wsaltb'},sinks:{brine:'wbrinecell'}},
  scrap:{...blank('Iron from pressed scrap'),
   targets:[{p:'ironScrapPressed',mode:'rate',value:-24}],
   sinks:{ironScrapPressed:'rshreddingironscrap',ironScrap:'wironscrap2',moltenIron:'wiron',exhaust:'rsmokestackexhaust'}},
  maintenance:{...blank('Maintenance recovery'),
   targets:[{p:'maint1',mode:'rate',value:480}],sources:{maint1:'rmaintenancet1recycling'},
   sinks:{recyclables:'sortrecyclables'}},
  pressed:{...blank('Compressed maintenance recovery'),
   targets:[{p:'maint1',mode:'rate',value:480}],sources:{maint1:'rmaintenancet1recycling'},
   sinks:{recyclables:'rpressingofrecyclables',recyclablesPressed:'sortrecyclablespressed'}},
  retired:{...blank('Retired waste recycling'),
   targets:[{p:'retiredWaste',mode:'rate',value:-12}],
   sinks:{retiredWaste:'rshreddingretiredwaste'}}
 };
};
