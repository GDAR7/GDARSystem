// Reembolsables B.S. · Importar CSV: cuándo una línea «ya existe»
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const ctx={console,Math,JSON,Object,Array,String,Number,Set,Map,Date,isFinite,parseInt,parseFloat,
  toast:()=>{},document:{getElementById:()=>null},
  DB:{proyectos:[],viaticos:[
    // octubre ya cargado: S.V. 1 y 2 (la numeración se reinicia cada mes)
    {id:546,fecha:'2026-10-31',serie:'S.V.',correlativo:'1',desc:'ALCANTARA CHAVEZ, ANGEL MIGUEL//OP. VOLQUETE',importe:200},
    {id:547,fecha:'2026-10-31',serie:'S.V.',correlativo:'2',desc:'ALCOCER HUNGARO, ROSSY//OP. RODILLO',importe:150},
    // noviembre: el S.V. 3 ya se cargó antes
    {id:700,fecha:'2026-11-30',serie:'S.V.',correlativo:'3',desc:'AMBROSIO PAJUELO, FREDY RAUL',importe:200}]}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(R+'js/importCsv.js','utf8'),ctx);

const csv=['FECHA;SERIE;CORRELATIVO;DESCRIPCION;CANTIDAD;PRECIO UNITARIO',
  '30/11/2026;S.V.;1;ALCANTARA CHAVEZ, ANGEL MIGUEL//OP. VOLQUETE;1;200',   // línea 2: mismo S.V. 1 pero de noviembre
  '30/11/2026;S.V.;2;Alcocer Húngaro, Rossy//Op. Rodillo;1;150',             // línea 3: idem, con tildes y minúsculas
  '30/11/2026;S.V.;3;AMBROSIO PAJUELO, FREDY RAUL;1;200',                    // línea 4: ya está (ID 700)
  '30/11/2026;S.V.;4;ARELLANO GALARZA, MOISES;1;150',                        // línea 5: nueva
  '30/11/2026;S.V.;4;ARELLANO GALARZA, MOISES;1;150'                         // línea 6: repetida en el archivo
].join('\n');
ctx.T=csv;
const D=vm.runInContext('_riAnalizar(T)',ctx);

console.log('\n== La fecha entra en la comparación ==');
es('otro mes con la misma numeración: se importa',D.listas.map(x=>x.linea),[2,3,5]);
es('se marcan solo las repetidas de verdad',D.duplicadas.map(x=>x.linea),[4,6]);

console.log('\n== Qué muestra la lista «ya existen» ==');
const d4=D.duplicadas.find(x=>x.linea===4),d6=D.duplicadas.find(x=>x.linea===6);
es('registro con el que coincide: ID y fecha',d4.motivo,'ya existe en el sistema: registro ID 700 del 30/11/2026');
es('  con la descripción',d4.desc,'AMBROSIO PAJUELO, FREDY RAUL');
es('repetida dentro del archivo: dice con qué línea',d6.motivo,'repetida dentro del archivo (igual a la línea 5)');
es('  se puede importar igual (trae el registro)',!!(d4.rec&&d6.rec),true);

console.log('\n== Mismo día: descripción e importe siguen contando ==');
ctx.T=['FECHA;SERIE;CORRELATIVO;DESCRIPCION;CANTIDAD;PRECIO UNITARIO',
  '30/11/2026;S.V.;3;AMBROSIO PAJUELO, FREDY RAUL;1;250',                    // otro importe
  '30/11/2026;S.V.;3;OTRA PERSONA;1;200'].join('\n');                       // otra descripción
const D2=vm.runInContext('_riAnalizar(T)',ctx);
es('otro importe u otra descripción: no es duplicado',D2.duplicadas.length,0);

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exit(mal?1:0);
