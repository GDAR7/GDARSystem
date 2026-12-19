// Recrecimiento R3 · Importar liberaciones (js/recImportLib.js) y secciones
// A, B, C y D del Dique Auxiliar. El archivo de prueba repite, con los mismos
// errores de escritura, filas del registro de calidad.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(66)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(__dirname,'..','js',f),'utf8');
const pg={innerHTML:''},nodos={};let toasts=[],ups=[],sinSql=false;
const TAB={rec_corona:[{dique:'DA',elem:'CAP:CC-01',estado:'lib',fecha:'2026-07-01'},{dique:'DA',elem:'CAP:C-57',estado:'ejec',fecha:'2026-11-25'}],rec_corona_lib:[]};
const supa={from:t=>({
  select:c=>{const r=c==='codigo'&&sinSql?{data:null,error:{message:'column does not exist'}}:{data:TAB[t].map(x=>({...x})),error:null};const p=Promise.resolve(r);p.limit=async()=>r;return p;},
  upsert:async(f,o)=>{ups.push({t,f,o});f.forEach(x=>{const i=TAB[t].findIndex(y=>o.onConflict==='codigo'?y.codigo===x.codigo:y.dique===x.dique&&y.elem===x.elem);if(i>=0)Object.assign(TAB[t][i],x);else TAB[t].push({...x,id:TAB[t].length+1});});return{error:null};}})};
const ctx=vm.createContext({console,supa,TextDecoder,requestAnimationFrame(){},CU:{codigo:'X',nombre:'Prueba'},today:()=>'2026-12-19',confirm:()=>true,
  toast:(m,e)=>toasts.push((e?'ERR ':'')+m),isModuleReadOnly:()=>false,DB:{capas:[],recElementos:[]},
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
es('el plano anterior sigue disponible',T().includes('Total Capas')&&T().includes('Ver secciones A – D'),true);
ev("_recVerPlanoAnt(false);_recSetDique('CA')");
es('Contrafuerte DA abre en la sección B',ev('_recSecNueva()')&&T().includes('SECCIÓN B'),true);
ev("_recSetDique('DI')");
es('Dique Intermedio no cambia',T().includes('Total Capas')&&!T().includes('Ver secciones'),true);
ev("_recSetDique('DA');_rtaSetSec('A')");

console.log('\n== Lectura del archivo ==');
await ev(`_rilPreparar(_rilCsv(${JSON.stringify(csv())}),'prueba.csv')`);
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
