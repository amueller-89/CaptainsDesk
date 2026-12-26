// Exercise the actual embedded data model, import validation and file serializers.
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../docs/index.html','utf8');
const favicon=html.match(/<link rel="icon" [^>]*href="data:image\/svg\+xml;base64,([^"]+)"/);
assert(favicon,'Missing embedded SVG favicon');
const icon=Buffer.from(favicon[1],'base64').toString();
const header=html.match(/<div class="brand"><svg [^>]+>([\s\S]*?)<\/svg>/);
assert.equal(header[1],icon.match(/^<svg [^>]+>([\s\S]*?)<\/svg>$/)[1],'Favicon and header artwork differ');
assert(!/<(?:script|link|img)[^>]+(?:src|href)="(?:https?:|\/|\.\/)/.test(html));
const js=html.split('<script>')[1].split('</script>')[0];
new Function(js);
const checks=js.slice(0,js.indexOf('try{\n const saved='))+js.slice(js.indexOf('function download(csv)'),js.indexOf("$('upload').onchange="));
const run=new Function('document','URL','setTimeout',checks+`
plan=example();plan.tiers.hydro=3;plan.sinks.heavy='crack';plan.name='Diesel & water';
result=solve(plan);download(false);download(true);
return {plan,validate,solve,result};
`);
let files=[],links=[];
const link={click(){links.push(this.download)}};
const {plan,validate,solve,result}=run({createElement(){return link}},{createObjectURL(blob){files.push(blob);return 'blob:example'}},()=>{});
(async()=>{
 const obj=JSON.parse(await files[0].text());
 assert.deepEqual(obj.plan,plan);assert.deepEqual(validate(obj.plan),plan);
 assert.deepEqual(solve(validate(obj.plan)),result);
 assert.throws(()=>validate({...plan,tiers:{distill:19}}));
 assert.throws(()=>validate({...plan,targets:[{p:'xyz',mode:'rate',value:1}]}));
 const csv=await files[1].text();
 assert(csv.includes('Diesel,72,0,72,0,72,0,0'));
 assert(csv.includes('Heavy oil cracking,Refinery,II'));
 assert.equal(links.length,2);
 console.log('Standalone parse, JSON round-trip, bad input rejection and CSV contents passed.');
})()
