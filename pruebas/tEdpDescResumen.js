// EDP Proveedores · en la hoja del EDP los descuentos automáticos van
// resumidos por letra (A insumos, B atención mecánica); el detalle está en la
// hoja "Detalle de Descuentos". Los manuales siguen uno por uno.
const fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const SRC=fs.readFileSync(R+'js/edpProveedores.js','utf8');

es('las 3 armadas marcan los insumos como A',(SRC.match(/D\.insumos\.map\(i=>\(\{grupo:'A',/g)||[]).length,3);
es('las 3 armadas marcan la atención como B',(SRC.match(/return\{grupo:'B',desc:'Atención mecánica/g)||[]).length,3);

// La agrupación, tal cual está en el archivo
const ini=SRC.indexOf('const _descResumen=(()=>{'),fin=SRC.indexOf('})();',ini)+5;
const F={descRows:[
  {grupo:'A',desc:'Consumo 1',und:'Galón',cant:10,precio:12.7,total:127},
  {grupo:'A',desc:'Consumo 2',und:'Galón',cant:11,precio:12.7,total:139.7},
  {grupo:'B',desc:'Atención',und:'hh',cant:1.25,precio:135.53,total:169.41},
  {desc:'Descuento manual',und:'Glb',cant:1,precio:50,total:50}]};
const r=new Function('F','return '+SRC.slice(ini,fin).replace('const _descResumen=','')+';')(F);
es('3 líneas: A, B y el manual',r.map(x=>x.desc.slice(0,12)),['DESCUENTO A ','DESCUENTO B ','Descuento ma']);
es('  A suma sus insumos',[r[0].total,r[0].cant,r[0].und],[266.7,1,'Glb']);
es('  B con el monto calculado',r[1].total,169.41);
es('  el total de descuentos no cambia',+r.reduce((s,x)=>s+x.total,0).toFixed(2),+F.descRows.reduce((s,x)=>s+x.total,0).toFixed(2));
es('  la tabla del EDP usa el resumen',/const filasDesc=_descResumen\.length/.test(SRC),true);

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exitCode=mal?1:0;
