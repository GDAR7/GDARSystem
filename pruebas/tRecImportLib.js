// Recrecimiento R3 · Importar liberaciones (js/recImportLib.js) y secciones
// A, B, C y D del Dique Auxiliar. El archivo de prueba repite, con los mismos
// errores de escritura, filas del registro de calidad.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(66)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(__dirname,'..','js',f),'utf8');
const pg={innerHTML:''},nodos={};let toasts=[],ups=[],sinSql=false;
const TAB={rec_corona:[{dique:'DA',elem:'CAP:CC-01',estado:'lib',fecha:'2026-07-01'},{dique:'DA',elem:'CAP:C-57',estado:'ejec',fecha:'2026-11-25'},{dique:'DP',elem:'CAP:C-02',estado:'lib',fecha:'2026-12-01'},{dique:'DP',elem:'CAP:C-12',estado:'ejec',fecha:'2026-12-16'}],rec_corona_lib:[]};
const supa={from:t=>({
  select:c=>{const r=c==='codigo'&&sinSql?{data:null,error:{message:'column does not exist'}}:{data:TAB[t].map(x=>({...x})),error:null};const p=Promise.resolve(r);p.limit=async()=>r;return p;},
  delete:()=>({in:async(k,I)=>{TAB[t]=TAB[t].filter(x=>!I.includes(x[k]));return{error:null};}}),
  update:v=>({eq:async(k,i)=>{Object.assign(TAB[t].find(x=>x[k]===i),v);return{error:null};}}),
  upsert:async(f,o)=>{ups.push({t,f,o});f.forEach(x=>{const i=TAB[t].findIndex(y=>o.onConflict==='codigo'?y.codigo===x.codigo:y.dique===x.dique&&y.elem===x.elem);if(i>=0)Object.assign(TAB[t][i],x);else TAB[t].push({...x,id:TAB[t].length+1});});return{error:null};}})};
const ctx=vm.createContext({console,supa,TextDecoder,requestAnimationFrame(){},CU:{codigo:'X',nombre:'Prueba'},today:()=>'2026-12-19',confirm:()=>true,
  toast:(m,e)=>toasts.push((e?'ERR ':'')+m),isModuleReadOnly:()=>false,DB:{capas:[{id:68,dique:'DP',nombre:'C-01',cota:4407.75,pctAvance:86,volM3:2000,areaM2:2900},{id:69,dique:'DP',nombre:'C-02',cota:4408.5,pctAvance:50,volM3:2000,areaM2:2900},{id:79,dique:'DP',nombre:'C-12',cota:4416,pctAvance:30,volM3:1,areaM2:1}],recElementos:[]},
  window:{location:{href:'x/'},addEventListener(){},open:()=>({document:{open(){},write(h){ctx.hoja=h;},close(){}}})},
  document:{addEventListener(){},getElementById:id=>id==='page-recrecimiento'?pg:(nodos[id]||null),
    createElement:()=>({style:{},innerHTML:'',remove(){delete nodos.rilModal;}}),body:{appendChild:n=>{nodos[n.id]=n;}}}});
['recrecimiento.js','recCorona.js','recTalud.js','recImportLib.js'].forEach(f=>vm.runInContext(lee(f),ctx,{filename:f}));
const ev=x=>vm.runInContext(x,ctx), espera=()=>new Promise(r=>setTimeout(r,20));
const limpio=h=>h.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');

// Filas: fecha;turno;tipo;código;capa;espesor;ini;fin;cota;área;estatus;condición;detalle
const CAB='Fecha Lib;Turno;Liberaciones Recrecimiento DA;Código APP;N° Capa;Espesor;Prog. Inicial;Prog. Final;Cota  (msnm);"Área\n(m2)";Estatus General RE;Condición;Detalle';
const F=(n,fe,capa,esp,i,f,cota,area,est,con,det)=>[fe,'Día','Relleno común','MT-RCM-DA-02-16-'+String(n).padStart(4,'0'),capa,esp,i,f,cota,area,est||'CLOSED',con||'Aprobado',det||''].join(';');
const csv=(extra=[],cambio=x=>x)=>['LIBERACIONES EN CAMPO;;;',CAB,
  '4/07/2026;Día;Superficie de terreno nivelado;MT-STN-DA-02-16-0001;;;0+229.00;0+271.00;4386.200;1932.00;CLOSED;Aprobado;',
  F(1,'6/07/2026','Capa N° CC-01','0.75','0+233.00','0+273.00','4386.750','2000.00'),
  F(2,'15/07/2026','Capa  N°CC-01','0.75','0+101,00','0+273.90','4386.750','1000'),
  F(21,'8/08/2026','Capa  N° CC-06','Variable','0+048.050','0+184.200','Variable','2387.67'),
  F(26,'9/08/2026','"Capa\n N° 26"','0.75','0+037.42','0+127.6','4390.500','690,38'),
  F(27,'10/08/2026','Capa N° 26','0.75','0+127.6','0+259.40','4390.500','100'),
  F(28,'8/12/2026','Capa N° 26','0.75','0+259.40','0+323','4390.500','100'),
  F(87,'30/10/2026','Capa Niv. N° 02','','0+323.367','0+340.370','4372.500','241.55'),
  F(88,'30/10/2026','Capa Niv. N° 6','Variable','0+036.41','0+048.05','Variable','86.06'),
  F(92,'8/11/2026','Capa N° 04','0.75','0+294.750','0+339.730','4370.000','549.22'),
  F(96,'11/11/2026','Capa N° 56','0.75','0+002.40','0+117.60','4376.25','4413.00'),
  F(99,'13/11/2026','Capa N° 57','0.75','0+002.081','0+110.983','4413.300','1,274','','','Área: 1273.56 m²'),
  F(109,'20/11/2026','Capa N° 15','0.75','0+282.19','0+330.311','4382.250','100'),
  F(110,'21/11/2026','Capa N° 16','0.75','0+281.818','0+390.907','4383.000','809.15'),
  F(121,'10/12/2026','Capa N° 27','0.75','0+034.83','0+296','4391.250','400'),
  cambio(F(122,'12/12/2026','Capa N° 27','0.75','0+296.000','0+322.000','4391.250','275,28','OPEN','Observado')),
  cambio(F(125,'14/12/2026','Capa N° 30','0.75','0+253.000','0+320.230','4393.500','739,53','OPEN','Para revisión')),
  ...extra].join('\r\n');

(async()=>{
console.log('\n== Números, fechas y progresivas ==');
es('coma decimal',ev("_rilNum('690,38')"),690.38);
es('coma de miles',ev("_rilNum('1,274')"),1274);
es('miles y decimal, en los dos estilos',ev("_rilNum('1,273.56')+' '+_rilNum('1.273,56')"),'1273.56 1273.56');
es('punto final sobrante',ev("_rilNum('1,20.')"),1.2);
es('0,750 no es setecientos',ev("_rilNum('0,750')"),0.75);
es('"Variable" no es número',ev("isNaN(_rilNum('Variable'))"),true);
es('fechas: texto y Excel',ev("_rilFecha('6/07/2026')+' '+_rilFecha(46209)"),'2026-07-06 2026-07-06');
es('progresivas con coma',ev("_rilProg('0+101,00')+' '+_rilProg('0+048.050')+' '+_rilProg(233)"),'101 48.05 233');

console.log('\n== Vista Sección ==');
ev("_recDique='DA';_recVista='seccion';rRecrecimiento()");await espera();
const T=()=>limpio(pg.innerHTML);
es('Sección del DA abre las secciones nuevas',T().includes('📐 Sección · Recrecimiento R3')&&T().includes('SECCIÓN A'),true);
es('  con los cuatro diques y las cuatro secciones',(pg.innerHTML.match(/_recSetDique\('/g)||[]).length+' '+(pg.innerHTML.match(/_rtaSetSec\('/g)||[]).length,'4 4');
es('  y el botón de importar',T().includes('Importar liberaciones'),true);
ev("_recVerPlanoAnt(true)");
es('el plano anterior sigue disponible',T().includes('Total Capas')&&T().includes('Ver secciones nuevas'),true);
ev("_recVerPlanoAnt(false);_recSetDique('CA')");
es('Contrafuerte DA abre en la sección B',ev('_recSecNueva()')&&T().includes('SECCIÓN B'),true);
ev("_recSetDique('DI')");
es('Dique Intermedio abre sus cuatro secciones',/SECCIÓN [ABCD] · 0\+/.test(T())&&(pg.innerHTML.match(/_rtaSetSec\('/g)||[]).length===4&&T().includes('Importar liberaciones'),true);
ev("_recSetDique('DA');_rtaSetSec('A')");

console.log('\n== Dique Principal: secciones A y B ==');
ev("_recSetDique('DP');_rtaSetSec('A')");
const dp=(s,c)=>ev(`_rtaEstadoSec('DP',_rtaSecDe('DP','${s}'),_rtaCapas('DP').find(c=>c.nombre==='${c}'))`);
es('14 capas de 4407.00 a 4416.00, sin errores',ev("_rtaCapas('DP').length+' '+_rtaRango('DP').join('-')+' '+_rtaRevisar('DP').length"),'14 4407-4416 0');
es('cotas del plano: C-05 4410.75 y C-08 4413.00',ev("_rtaCapas('DP').filter(c=>/05|08/.test(c.nombre)).map(c=>c.z1).join()"),'4410.75,4413');
es('C-01 … C-08 de 0.75 m',ev("_rtaCapas('DP').slice(0,8).every(c=>c.esp===0.75&&!c.confirmar)"),true);
es('C-09 … C-14 con las cotas de la corona',ev("JSON.stringify(_rtaCapas('DP').slice(8).map(c=>[c.nombre,c.z0,c.esp]))===JSON.stringify(_RCO_CAPAS.map(c=>[_rcoNombreCapa('DP',c.i),c.z0,c.esp]))"),true);
es('abre con sus dos secciones',T().includes('SECCIÓN A · 0+761.50')&&(pg.innerHTML.match(/_rtaSetSec\('/g)||[]).length===2,true);
es('con el botón de importar',T().includes('Importar liberaciones'),true);
es('avance anterior: C-01 en ejecución con su %',dp('A','C-01')+' '+T().includes('C-01 · 86 %'),'ejec true');
es('  Liberada a mano manda sobre ese %',dp('A','C-02'),'lib');
es('  C-12 anterior tiene otra cota: no se usa',ev("_rtaAvanceAnt('DP',_rtaCapas('DP')[11])"),null);
es('  su volumen va aparte, sin sumar',ev("_rtaConAvanceAnt('DP').map(x=>x.a.vol).join()+' '+_rtaTotales('DP').vol"),'1720 0');
ev("_rcoLib.push({id:99,dique:'DP',elem:'CAP:C-12',prog_ini:700,prog_fin:797,area:1000,cota:4415.1,fecha:'2026-12-18'})");
es('C-12 liberada de 0+700 a 0+797: A sí, B no',dp('A','C-12')+' '+dp('B','C-12'),'lib pend');
ev("_rcoElegir('CAP:C-01')");
es('panel: avance del plano anterior',T().includes('86 % · 2,494.00 m² · registrado en el plano anterior'),true);
ev("_rcoElegir(null);_recVerPlanoAnt(true)");
es('el plano anterior conserva sus capas',T().includes('Total Capas'),true);
ev("_recVerPlanoAnt(false);_rcoImprimir()");
es('impresión con 14 capas y sin NaN',(ctx.hoja.match(/<tr><td><b>/g)||[]).length+' '+/NaN|undefined/.test(ctx.hoja),'14 false');
const regDP=[CAB.replace('Recrecimiento DA','Recrecimiento DP'),
  F(1,'1/11/2026','Capa N° 03','0.75','0+605','0+700','4409.250','1000'),F(2,'2/11/2026','Capa N° 03','0.75','0+700','0+805','4409.250','1000'),
  F(3,'3/11/2026','Capa N° 04','0.75','0+660','0+805','4410.000','1000'),F(4,'1/06/2026','Capa N° 05','0.75','0+605','0+805','4390.000','1000')].join('\n').replace(/-DA-/g,'-DP-');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(regDP)}),'dp.csv')`);
es('registro del DP: 3 filas, y fuera la capa anterior (4390)',ev("_rilDatos.filas.length+' '+_rilDatos.fuera.map(f=>f.motivo).join()"),'3 Cota 4390.00, por debajo de este plano (4407.00): capa anterior');
es('C-03 completa; C-04 no, le falta hasta 0+613',ev("_rilDatos.marcas.map(m=>m.capa).join()"),'C-03');
const raro=[CAB.replace('Recrecimiento DA','Recrecimiento DP'),F(1,'30/06/2026','Capa N° 03','0.75','0+628.00','0+810.00','4409.25','1059.46'),F(2,'1/07/2026','Capa N° 03','0.75','0+623.00','0+728.00','4409.25','1265.83'),
  F(3,'12/07/2026','Capa N° 05','0.75','0+721.00','0+624.00',' 4410.75','1172.370'),F(4,'6/08/2026','Capa N° 06','0.75','0+807.000','0+0.816.000','4411,500','84.69'),
  F(5,'17/12/2026','Capa N° 12','0.75','0+672','0+797','4415.1','1329.77','OPEN','Pendiente')].join('\n').replace(/-DA-/g,'-DP-');
const selecto=[CAB.replace('Recrecimiento DA','Recrecimiento DP'),F(1,'28/08/2026','Capa N° CMS-1','0.30','0+646.28','0+763.53','4413.3','694.66'),F(2,'28/11/2026','Capa N° C-1A','0.175','0+664','0+733.47','4413.175','83.67'),
  F(3,'15/12/2026','Capa N° CMS-2','0.30','0+670','0+801','4414.35','780.35','OPEN','Para revisión'),F(4,'4/12/2026','Capa N° C-3B','0.175','0+613','0+802.1','4414.05','60.95')].join('\n').replace(/-DA-/g,'-DP-')
  .replace(/Relleno común;([^;]*;Capa N° CMS)/g,'Relleno selecto;$1').replace(/Relleno común;/g,'Relleno selecto-talud;');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(selecto)}),'dp.csv')`);
es('muro y CMS van a la corona',ev("_rilDatos.filas.map(f=>f.key+' '+f.esp+' '+f.avisos.length).join(' | ')"),'CMS:CMS-1 0.3 0 | SR:C-1A 0.175 0 | CMS:CMS-2 0.3 0 | SR:C-3B 0.175 0');
es('  completa solo la que cubre todo el dique',ev("_rilDatos.marcas.map(m=>m.key).join()"),'SR:C-3B');
es('  su volumen va aparte del de capas',limpio(nodos.rilModal.innerHTML).includes('Volumen liberado 0.00 m³')&&limpio(nodos.rilModal.innerHTML).includes('Muro y CMS 233.71 m³'),true);
await ev('_rilGuardar()');await espera();
ctx.vista0=ev('_recVista');ev("_recVista='corona';_rcoDique='DP';rRecrecimiento()");await espera();
es('  la corona los dibuja: rayado parcial en CMS-1 y C-1A',(ev("_rcoSvg('DP')").match(/url\(#rcoRayas\)/g)||[]).length+' '+ev("['CMS:CMS-1','SR:C-1A'].every(k=>_rcoParcial('DP',k))"),'2 true');
es('  con botón de importar también en la corona',T().includes('Importar liberaciones'),true);
es('  el total de capas del talud no los suma',ev("_rtaTotales('DP').n"),0);
ev("_recVista=vista0;rRecrecimiento()");TAB.rec_corona_lib.length=0;
const mano={id:99,dique:'DP',elem:'CAP:C-12',prog_ini:672,prog_fin:797,area:1329.861,cota:4415.1,fecha:'2026-12-18'};
TAB.rec_corona_lib.push(mano);ev("_rcoLib=["+JSON.stringify(mano)+"]");
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(raro)}),'dp.csv')`);
const g=i=>ev('_rilDatos').filas[i];ev('_rilLimpiar(false)');
es('C-05 al revés: se ordena y avisa',g(2).pi+'-'+g(2).pf+' '+g(2).avisos.length,'624-721 1');
es('C-06 "0+0.816.000" es 816',g(3).pf,816);
es('C-03 cruzada: avisa solo en la sospechosa',[0,1].map(i=>g(i).avisos.filter(a=>a.startsWith('Se cruza')).length).join(' '),'1 0');
es('C-12 puesta a mano: la reconoce y lo dice',!!g(4).manual+' '+nodos.rilModal.innerHTML.includes('ya estaba puesto a mano (0+672.00 a 0+797.00, 1,329.86 m²)'),'true true');
await ev('_rilGuardar()');await espera();
es('  no la duplica y queda en revisión',JSON.stringify(TAB.rec_corona_lib.filter(x=>x.elem==='CAP:C-12').map(x=>[x.id,x.area,x.estatus])),'[[99,1329.77,"OPEN"]]');
TAB.rec_corona_lib.length=0;ups=[];ev("_rcoLib=[];_recSetDique('DA');_rtaSetSec('A')");

console.log('\n== Dique Intermedio: enrocado CN y CR2 ==');
TAB.rec_corona_lib.length=0;const manoDI={id:98,dique:'DI',elem:'CAP:CR2-12',prog_ini:596,prog_fin:620.75,area:899.751,cota:4396.5,fecha:'2026-12-18'};
TAB.rec_corona_lib.push({...manoDI});ev("_rcoLib=["+JSON.stringify(manoDI)+"];_recSetDique('DI')");
const regDI=[CAB.replace('Recrecimiento DA','Recrecimiento DI'),
  F(1,'3/10/2026','Capa N° CN-08','0.75','0+612.898','0+612.926','4382.250','59.47'),F(2,'2/10/2026','Capa N° CN-09','0.75','0+612.900','0+612.915','4381.548','15.24'),
  F(3,'2/12/2026','Capa N°  CR2-9 ','0.75','0+556.00','0+614.25','4394.25','883.604 '),F(4,'8/11/2026','Capa N° CR-15','0.75','0+354,24','0+424.00','4398.75',' 920,153'),
  F(5,'7/12/2026','Capa N°  CR2-16','0.75','0+421.000','0+460.900','4399.5O','675,496'),F(6,'17/12/2026','Capa N°  CR2-12','0.75','0+556.000','0+620.650','4396.500','904.078','OPEN','Pendiente'),
  F(7,'17/12/2026','Capa N°  CR2-12','0.75','0+475.000','0+556.000','4396.500','949.77','OPEN','Pendiente')].join('\n').replace(/-DA-/g,'-DI-').replace(/Relleno común;/g,'Enrocado Tipo 2;');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(regDI)}),'di.csv')`);ev('_rilLimpiar(false)');
es('nombres: CN-08, CR2-9 y CR-15',ev("_rilDatos.filas.map(f=>f.capa).join()"),'CN-08,CR2-09,CR2-15,CR2-16,CR2-12,CR2-12');
es('CN-09 no está en el plano: queda fuera',ev("_rilDatos.fuera.map(f=>f.capaTxt).join()"),'Capa N° CN-09');
es('"920,153" son 920 m², no 920 mil',g(2).area+' '+g(3).area+' '+ev("_rilArea('1,274')"),'920.153 675.496 1274');
es('cota con letra O por cero, sin aviso',g(3).cota+' '+g(3).avisos.some(a=>/cota/i.test(a)),'4399.5 false');
es('CR2-12 a mano con otro inicio: es la misma',!!g(4).manual+' '+!!g(5).manual,'true false');
await ev('_rilGuardar()');await espera();
es('  no la suma dos veces',TAB.rec_corona_lib.filter(x=>x.elem==='CAP:CR2-12').length,2);
const di=(s,c)=>ev(`_rtaEstadoSec('DI',_rtaSecDe('DI','${s}'),_rtaCapas('DI').find(c=>c.nombre==='${c}'))`);
es('CR2-15 (0+354 a 0+424): D sí; A, B y C no',['A','B','C','D'].map(s=>di(s,'CR2-15')).join(),'pend,pend,pend,lib');
es('CR2-12 en revisión en A y B',di('A','CR2-12')+' '+di('B','CR2-12'),'rev rev');
// Borrar lo puesto a mano: queda solo lo del registro
const otro={id:97,dique:'DP',elem:'CAP:C-12',prog_ini:672,prog_fin:797,area:1329,cota:4415.1,fecha:'2026-12-18'};
TAB.rec_corona_lib=[{...manoDI},{...manoDI,id:96,elem:'CAP:CR2-13',prog_ini:471,prog_fin:525,area:647.97},otro];const antes=TAB.rec_corona;
TAB.rec_corona=[{dique:'DI',elem:'CAP:CN-08',estado:'lib',fecha:'2026-12-18',prog_ini:'2026-12-17',prog_fin:'2026-12-17',notas:'n'},{dique:'DI',elem:'CAP:CR2-11',estado:'lib',fecha:'2026-12-18'},{dique:'DI',elem:'PT:perfilado',estado:'ejec',fecha:'2026-12-01'},{dique:'DP',elem:'CAP:C-09',estado:'lib',fecha:'2026-12-08'}];
await ev('_rcoActualizar()');await espera();
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(regDI)}),'di.csv')`);
es('primera vez: viene marcado y dice qué borra',ev('_rilDatos.limpiar')+' '+['CR2-13 0+471.00 a 0+525.00','Marcas que se quitan'].every(x=>limpio(nodos.rilModal.innerHTML).includes(x)),'true true');
await ev('_rilGuardar()');await espera();
es('  borra los dos tramos a mano del DI, no el del DP',TAB.rec_corona_lib.filter(x=>!x.codigo).map(x=>x.dique).join()+' '+TAB.rec_corona_lib.length,'DP 7');
const mk=(d,e)=>TAB.rec_corona.find(x=>x.dique===d&&x.elem===e);
es('  CN-08 con la fecha del registro, sin programación, con su nota',[mk('DI','CAP:CN-08').estado,mk('DI','CAP:CN-08').fecha,mk('DI','CAP:CN-08').prog_ini,mk('DI','CAP:CN-08').notas].join(),'lib,2026-10-03,,n');
es('  CR2-11 vuelve a Pendiente; perfilado y DP no se tocan',[mk('DI','CAP:CR2-11').estado,mk('DI','PT:perfilado').estado,mk('DP','CAP:C-09').estado].join(),'pend,ejec,lib');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(regDI)}),'di.csv')`);
es('  la siguiente vez viene desmarcado',ev('!!_rilDatos.limpiar'),false);
ev('_rilCerrar()');TAB.rec_corona=antes;await ev('_rcoActualizar()');await espera();
TAB.rec_corona_lib.length=0;ups=[];ev("_rcoLib=[];_recSetDique('DA');_rtaSetSec('A')");

console.log('\n== Lectura del archivo ==');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(csv())}),'prueba.csv')`);ev('_rilLimpiar(false)');
const D=()=>ev('_rilDatos'), f=n=>D().filas.find(x=>x.codigo.endsWith(String(n).padStart(4,'0')));
es('toma solo Relleno común con capa',D().filas.length,14);
es('CC-06 y Niv. 6 quedan fuera',D().fuera.map(x=>x.capaTxt).join(' | '),'Capa N° CC-06 | Capa Niv. N° 6');
es('nombres con saltos y espacios',f(2).capa+' '+f(26).capa,'CC-01 C-26');
es('Capa Niv. N° 02 es la C-02 por su cota',f(87).capa,'C-02');
es('C-04: cota corregida con la del plano',f(92).cota+' '+f(92).avisos.length,'4374 1');
es('C-57: 0.30 m y área exacta del detalle',f(99).esp+' '+f(99).area,'0.3 1273.56');
es('C-56: la cota en el área no se importa',ev('_rilError')(f(96)),'falta el área');
es('C-16: avisa la progresiva 0+390.91',f(110).avisos.some(a=>a.includes('0+390.91')),true);
es('C-26 no lleva avisos',f(26).avisos.length,0);
es('volumen = área × espesor',ev('_rilVol')(f(26)).toFixed(3),'517.785');
es('capas completas propuestas',D().marcas.map(m=>m.capa+(m.antes?'*':'')).join(' '),'C-02 C-04 C-15 C-16 C-26 CC-01*');
es('  con la última fecha de sus tramos',D().marcas.find(m=>m.capa==='C-26').fecha+' '+D().marcas.find(m=>m.capa==='CC-01').fecha,'2026-12-08 2026-07-15');
es('ventana sin NaN ni undefined',/NaN|undefined/.test(nodos.rilModal.innerHTML),false);

console.log('\n== Corregir y guardar ==');
ev(`_rilCambia(${D().filas.indexOf(f(96))},'area','1300,5')`);
ev(`_rilCambia(${D().filas.indexOf(f(110))},'pf','0+330.907')`);
es('área corregida',ev('_rilError')(f(96))+' '+f(96).area,'null 1300.5');
await ev('_rilGuardar()');await espera();
const L=ups.find(u=>u.t==='rec_corona_lib'), M=ups.find(u=>u.t==='rec_corona');
es('guarda 14 tramos por código',L.f.length+' '+L.o.onConflict,'14 codigo');
es('  todas las filas con las mismas columnas',new Set(L.f.map(x=>Object.keys(x).join())).size,1);
es('marca 6 capas sin tocar notas ni programación',M.f.length+' '+Object.keys(M.f[0]).join(),'6 dique,elem,estado,fecha,por,en');
es('cierra la ventana',!!nodos.rilModal,false);

console.log('\n== Secciones según la progresiva ==');
const st=(s,c)=>ev(`_rtaEstadoSec('DA',_rtaSecDe('DA','${s}'),_rtaCapas('DA').find(c=>c.nombre==='${c}'))`);
es('C-57 (0+002 a 0+111): D sí; A, B y C no',['A','B','C','D'].map(s=>st(s,'C-57')).join(),'pend,pend,pend,lib');
es('C-27: liberada en las cuatro',['A','B','C','D'].map(s=>st(s,'C-27')).join(),'lib,lib,lib,lib');
es('C-30: en revisión en A, pendiente en las demás',['A','B','C','D'].map(s=>st(s,'C-30')).join(),'rev,pend,pend,pend');
es('C-04 en A, por la progresiva del estribo',st('A','C-04'),'lib');
es('A tiene C-01 … C-62; B 43 capas; C y D 42',['A','B','C','D'].map(s=>ev(`_rtaElementos('DA',_rtaSecDe('DA','${s}')).length`)).join(),'62,43,42,42');
es('lo que está en revisión no suma',ev("(t=>[t.n,t.revN,t.revVol.toFixed(2)].join())(_rtaTotales('DA'))"),'12,2,761.11');
es('total = suma de tramos, una sola vez',ev("_rtaTotales('DA').vol.toFixed(2)"),TAB.rec_corona_lib.filter(x=>x.estatus==='CLOSED').reduce((t,x)=>t+x.volumen,0).toFixed(2));
es('aviso ⚠ en la C-27',limpio(ev("_rtaSvg('DA',{sec:'A'})")).includes('C-27 ⚠'),true);
es('rangos de capas que faltan',ev("_rtaRangos(['C-30','C-31','C-32','C-40'])"),'C-30 a C-32, C-40');
ev("_rcoElegir('CAP:C-27')");
es('panel: volumen, código y condición',T().includes('300.00 m³')&&T().includes('MT-RCM-DA-02-16-0122')&&T().includes('Observado'),true);
ev('_rcoElegir(null)');

console.log('\n== Volver a subir el archivo ==');
ups=[];await ev(`_rilPreparar(_rilCsv(${JSON.stringify(csv())}),'prueba.csv')`);
es('el mismo archivo: nada por guardar',D().filas.map(ev('_rilSituacion')).filter(x=>x!=='igual').length+' '+D().marcas.length,'0 0');
es('  conserva el área y la progresiva corregidas',f(96).area+' '+f(110).pf,'1300.5 330.91');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(csv([F(130,'20/12/2026','Capa N° 28','0.75','0+032','0+322','4392','500')],x=>x.replace('OPEN','CLOSED').replace(/Observado|Para revisión/,'Aprobado')))}),'prueba.csv')`);
es('archivo nuevo: 1 nueva y 2 cambian',D().filas.map(ev('_rilSituacion')).filter(x=>x!=='igual').sort().join(),'cambia,cambia,nueva');
es('  C-27 y C-28 pasan a completas',D().marcas.map(m=>m.capa).join(),'C-27,C-28');
await ev('_rilGuardar()');await espera();
es('  sin duplicar',TAB.rec_corona_lib.length,15);

console.log('\n== Archivos que no corresponden ==');
const error=async t=>{try{await ev(`_rilPreparar(_rilCsv(${JSON.stringify(t)}),'x.csv')`);return'sin error';}catch(e){return e.message;}};
es('de otro dique',await error(csv().replace(/-DA-/g,'-DI-')),'El archivo es del dique DI y está en DA.');
es('sin encabezados',(await error('a;b\n1;2')).startsWith('No encuentro los encabezados'),true);
sinSql=true;await ev(`_rilPreparar(_rilCsv(${JSON.stringify(csv())}),'prueba.csv')`);
es('sin el SQL: avisa y no deja guardar',nodos.rilModal.innerHTML.includes('rec_corona_lib_vol.sql')&&/id="rilGuardar"[^>]*disabled/.test(nodos.rilModal.innerHTML),true);

console.log('\n== Impresión ==');
ev('_rilCerrar();_rcoImprimir()');
es('A3 con las cuatro secciones y las 67 capas',['A','B','C','D'].every(s=>ctx.hoja.includes('SECCIÓN '+s))+' '+(ctx.hoja.match(/<tr><td><b>/g)||[]).length,'true 67');
es('  sin NaN ni undefined',/NaN|undefined/.test(ctx.hoja),false);

// Con el archivo real (no está en el repositorio): node pruebas/tRecImportLib.js <archivo.csv>
if(process.argv[2]){
  console.log('\n== Archivo real ==');
  sinSql=false;TAB.rec_corona_lib=[];TAB.rec_corona=[{dique:'DA',elem:'CAP:CC-01',estado:'lib',fecha:'2026-07-01'},{dique:'DA',elem:'CAP:CC-02',estado:'lib',fecha:'2026-12-02'},{dique:'DA',elem:'CAP:C-57',estado:'ejec',fecha:'2026-11-25'}];
  ev('_rcoDatos=null;rRecrecimiento()');await espera();
  let t=fs.readFileSync(process.argv[2]);t=t.toString('utf8').includes('\uFFFD')?t.toString('latin1'):t.toString('utf8');
  ctx.real=t;await ev("_rilPreparar(_rilCsv(real),'real.csv')");
  console.log(limpio(nodos.rilModal.innerHTML).split('Ver las')[0]);
  await ev('_rilGuardar()');await espera();
  console.log(ev("JSON.stringify(_rtaTotales('DA'))"));
  ['A','B','C','D'].forEach(s=>console.log(s,ev(`(r=>r.cota+' · '+r.pct+'% · faltan '+_rtaRangos(r.faltan)+' · rev '+r.rev)(_rtaResumen('DA',_rtaSecDe('DA','${s}')))`)));
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(TAB)),fs.writeFileSync(process.argv[3]+'.html',ctx.hoja);
}
console.log('\n'+(mal?'FALLAN '+mal:'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
})();
