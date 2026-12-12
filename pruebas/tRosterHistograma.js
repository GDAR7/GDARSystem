// RR.HH. · Roster de Guardias · pestaña 📶 Histograma.
// Personas en obra por día según lo programado (TD + DLT + A5 = turno día,
// TN = turno noche), con semanas de lunes a domingo, filtros de fecha, guardia
// y cargo, y Excel. Tiene que cuadrar con la fila TD + TN · TOTAL del Cronograma.
const fs=require('fs'),vm=require('vm');
const R='c:/Users/LENOVO/OneDrive/Documents/GitHub/GDARSystem/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};

// Ciclo 14 + 7. A de día y B de noche desde el 01/10 (trabajan del 01 al 14,
// descansan del 15 al 21); C de día desde el 08/10.
const personal=[];
let id=1;
const alta=(n,guardia,cargo,extra)=>{for(let i=0;i<n;i++)personal.push({id:id++,ape:'P'+id,nom:'X',est:'Activo',guardia,cargo,...(extra||{})});};
alta(3,'A','OP. EXCAVADORA');      // 1-3
alta(2,'B','OP. VOLQUETE');        // 4-5
alta(2,'C','ING. RESIDENTE');      // 6-7
alta(1,'A','PEON',{est:'Cesado'}); // 8: no cuenta
alta(1,null,'PEON');               // 9: sin guardia, no cuenta
const DB={personal,proyectos:[],
  rosterConfig:[{id:1,guardia:'A',fechaInicio:'2026-10-01',turno:'DIA',activo:true},
                {id:2,guardia:'B',fechaInicio:'2026-10-01',turno:'NOCHE',activo:true},
                {id:3,guardia:'C',fechaInicio:'2026-10-08',turno:'DIA',activo:true}],
  personalRosterCfg:[],
  rosterOvr:[
    {id:1,personalId:1,fecha:'2026-10-14',tipo:'A5'},
    {id:2,personalId:2,fecha:'2026-10-14',tipo:'DM'},
    {id:3,personalId:3,fecha:'2026-10-14T00:00:00+00:00',tipo:'F'},
    {id:4,personalId:4,fecha:'2026-10-14',tipo:'P'},
    {id:9,personalId:6,fecha:'2026-10-13',tipo:'DL'},   // repetido: vale el de id más alto
    {id:5,personalId:6,fecha:'2026-10-13',tipo:'TN'}
  ]};

const nodos={};
const Nodo=id=>({id,innerHTML:'',textContent:'',value:'',style:{},
  appendChild(){},remove(){},click(){},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}});
const nodo=id=>nodos[id]||(nodos[id]=Nodo(id));
let aviso='';
const ctx=vm.createContext({
  DB,console,Date,Math,Number,String,Object,Array,JSON,Set,Map,isFinite,parseInt,parseFloat,Promise,setTimeout,clearTimeout,
  document:{getElementById:nodo,createElement:()=>Nodo('tmp'),addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],body:{appendChild(){}}},
  window:{location:{href:'https://ecosermo.gdarei.com/index.html'},open:()=>null},
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
  toast:m=>{aviso=m;},today:()=>'2026-10-14',TextEncoder,Uint8Array,Uint32Array,Blob,URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},
  supa:{from(){return {select:async()=>({data:[]}),upsert:async()=>({})};}},
  EMPRESA:{nombre:'ECOSERMO'},nid:()=>1,syncSheet(){},supaUpsert:async()=>null,supaDelete:async()=>{},confirm:()=>true,
});
for(const f of ['personal.js','guardiasFbnv.js','rosterHistograma.js'])
  vm.runInContext(fs.readFileSync(R+'js/'+f,'utf8'),ctx,{filename:f});
const ev=x=>vm.runInContext(x,ctx);
const dia=f=>ev(`_rhgUlt.filas.find(x=>x.fecha==='${f}')`);
const txt=f=>{const x=dia(f);return`día ${x.dia} · noche ${x.noche} · libre ${x.libre} · aus ${x.aus}`;};

console.log('\n== La pestaña ==');
ev("_rhgDesde='2026-10-05';_rhgHasta='2026-10-25';_rosterTab('hist')");
const H=()=>nodos.rhgBody.innerHTML;
es('se muestra y oculta las otras',nodos.rhgBody.style.display+'|'+nodos.rosterBody.style.display+'|'+nodos.rtnBody.style.display,'|none|none');
es('filtros de fecha, guardia y cargo',/_rhgSet\('desde'/.test(H())&&/_rhgSet\('hasta'/.test(H())&&/_rhgSet\('guardia'/.test(H())&&/id="rhgCargoBtn"/.test(H()),true);
es('aclara que es lo programado',/Programado en el Roster/.test(H()),true);
es('KPI con borde en los 4 lados',(H().match(/border:1px solid #[0-9a-f]{6};border-top:3px/g)||[]).length,4);
es('21 días del rango',ev('_rhgUlt.filas.length'),21);

console.log('\n== Conteo por día ==');
es('14/10: A5 al día, DM/F/P ausencias, B noche, C día',txt('2026-10-14'),'día 3 · noche 1 · libre 0 · aus 3');
es('13/10: el cambio repetido toma el de id más alto (DL)',txt('2026-10-13'),'día 4 · noche 2 · libre 1 · aus 0');
es('18/10: A y B descansan, C trabaja',txt('2026-10-18'),'día 2 · noche 0 · libre 5 · aus 0');
es('cesados y sin guardia no cuentan',ev('_rhgUlt.personas'),7);
// Cuadra con la jornada programada que usan Guardias FBNV y Por turno
const obraFbnv=f=>ev(`Object.values(_gdTiposRoster('${f}')).filter(t=>_ROSTER_OBRA.includes(t)).length`);
es('cuadra con el programado del 14/10 y 18/10',[obraFbnv('2026-10-14'),obraFbnv('2026-10-18')].join(','),[dia('2026-10-14').obra,dia('2026-10-18').obra].join(','));

console.log('\n== Semanas de lunes a domingo ==');
es('3 semanas',ev('_rhgUlt.semanas.map(s=>s.sem+":"+s.desde+"→"+s.hasta).join(" | ")'),
  '41:2026-10-05→2026-10-11 | 42:2026-10-12→2026-10-18 | 43:2026-10-19→2026-10-25');
const s42=ev('_rhgUlt.semanas[1]');
es('sem 42: máximo, mínimo y promedio',s42.max+' / '+s42.min+' / '+s42.prom.toFixed(2),'7 / 2 / 3.57');
ev("_rhgDesde='2026-10-08';_rhgHasta='2026-10-14';rRosterHistograma()");
es('semana incompleta: se marca con sus días',ev('_rhgUlt.semanas.map(s=>s.n).join(",")'),'4,3');
es('y la tabla lo avisa',/\(4 d\)/.test(H()),true);

console.log('\n== Filtros ==');
ev("_rhgDesde='2026-10-05';_rhgHasta='2026-10-25';_rhgGuardia='B';rRosterHistograma()");
es('Guardia B: solo noche',txt('2026-10-13'),'día 0 · noche 2 · libre 0 · aus 0');
es('la lista de cargos sigue a la guardia',ev('_rhgUlt.cargos.join()'),'OP. VOLQUETE');
ev("_rhgGuardia='';_rhgMarcar('ING. RESIDENTE');_rhgMarcar('OP. VOLQUETE')");
es('dos cargos a la vez',ev('_rhgUlt.personas')+' · '+txt('2026-10-12'),'4 · día 2 · noche 2 · libre 0 · aus 0');
es('el botón dice cuántos',/2 cargos/.test(H()),true);
es('la lista muestra todos los cargos',ev('_rhgUlt.cargos.length'),3);
ev("_rhgMarcar('OP. VOLQUETE')");
es('desmarcar quita solo ese',ev('_rhgUlt.personas'),2);
ev("_rhgMarcar(null)");
es('Todos vuelve a todo',ev('_rhgUlt.personas'),7);

console.log('\n== Fechas ==');
ev("_rhgSet('hasta','2026-10-01')");
es('hasta antes de desde: se iguala',ev('_rhgHasta'),'2026-10-05');
ev("_rhgSet('desde','2026-10-20')");
es('desde después de hasta: 5 semanas',ev('_rhgDesde+"→"+_rhgHasta'),'2026-10-20→2026-11-23');
ev('_rhgSemanas(4)');
es('4 sem desde el lunes de hoy',ev('_rhgDesde+"→"+_rhgHasta'),'2026-10-12→2026-11-08');
ev('_rhgMover(7)');
es('▶ corre una semana',ev('_rhgDesde+"→"+_rhgHasta'),'2026-10-19→2026-11-15');
ev("_rhgDesde='2025-01-01';_rhgHasta='2027-12-31';rRosterHistograma()");
es('rango muy largo: se corta y avisa',ev('_rhgUlt.filas.length')+' · '+/primeros 370 días/.test(H()),'370 · true');

console.log('\n== Excel con fórmulas y gráficos ==');
ev("_rhgDesde='2026-10-12';_rhgHasta='2026-10-18';_rhgGuardia='A';rRosterHistograma()");
// Lee el zip sin comprimir que arma el sistema
const bytes=Buffer.from(ev('_rhgXlsxBytes(_rhgUlt)'));
const zip={};let p=0;
while(bytes.readUInt32LE(p)===0x04034b50){
  const met=bytes.readUInt16LE(p+8),tam=bytes.readUInt32LE(p+18),nl=bytes.readUInt16LE(p+26),xl=bytes.readUInt16LE(p+28);
  const nom=bytes.slice(p+30,p+30+nl).toString('utf8');
  zip[nom]={met,txt:bytes.slice(p+30+nl+xl,p+30+nl+xl+tam).toString('utf8'),crc:bytes.readUInt32LE(p+14)};
  p+=30+nl+xl+tam;
}
es('el zip termina en el directorio central',bytes.readUInt32LE(p),0x02014b50);
es('partes del libro',['xl/workbook.xml','xl/worksheets/sheet1.xml','xl/worksheets/sheet2.xml','xl/styles.xml','xl/charts/chart1.xml','xl/charts/chart2.xml','xl/drawings/drawing1.xml','xl/drawings/drawing2.xml','[Content_Types].xml'].every(k=>zip[k]),true);
const zlib=require('zlib');
es('CRC correcto en todas las partes',Object.values(zip).every(z=>zlib.crc32(Buffer.from(z.txt,'utf8'))===z.crc),true);
es('XML bien cerrado (sin "undefined")',Object.values(zip).every(z=>!/undefined|NaN/.test(z.txt)),true);
const w=zip['xl/workbook.xml'].txt,s1=zip['xl/worksheets/sheet1.xml'].txt,s2=zip['xl/worksheets/sheet2.xml'].txt;
es('hojas Por día y Por semana',/name="Por día".*name="Por semana"/.test(w),true);
es('recalcula al abrir',/fullCalcOnLoad="1"/.test(w),true);
es('el título dice el filtro',/Guardia A · Todos los cargos/.test(s1),true);
es('fecha como fecha de Excel (14/10/2026)',/<c r="A6" s="2"><v>46309<\/v>/.test(s1),true);
es('En obra = Turno día + Turno noche (fórmula)',/<c r="F6" s="9"><f>D6\+E6<\/f><v>1<\/v>/.test(s1),true);
es('pie con Promedio, Máximo y Mínimo',/<f>AVERAGE\(F4:F10\)<\/f>/.test(s1)&&/<f>MAX\(F4:F10\)<\/f>/.test(s1)&&/<f>MIN\(F4:F10\)<\/f>/.test(s1),true);
es('semana con fórmulas sobre Por día',/<f>COUNT\('Por día'!A4:A10\)<\/f><v>7<\/v>/.test(s2)&&/<f>AVERAGE\('Por día'!F4:F10\)<\/f>/.test(s2),true);
const c1=zip['xl/charts/chart1.xml'].txt;
es('gráfico por día lee las celdas',/<c:f>'Por día'!\$D\$4:\$D\$10<\/c:f>/.test(c1)&&/<c:f>'Por día'!\$E\$4:\$E\$10<\/c:f>/.test(c1)&&/<c:f>'Por día'!\$A\$4:\$A\$10<\/c:f>/.test(c1),true);
es('barras apiladas + total encima',/<c:grouping val="stacked"\/>/.test(c1)&&/<c:f>'Por día'!\$F\$4:\$F\$10<\/c:f>/.test(c1)&&/<c:dLblPos val="t"\/>/.test(c1),true);
es('fondo blanco',/<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"\/>/.test(c1),true);
es('gráfico semanal lee Por semana',/<c:f>'Por semana'!\$G\$4:\$G\$4<\/c:f>/.test(zip['xl/charts/chart2.xml'].txt),true);
ev('_rhgExcel()');
es('descarga con nombre de las fechas',aviso,'✓ Excel descargado: histograma_personal_2026-10-12_2026-10-18.xlsx');
es('PDF: fondo del gráfico blanco',/\.graf\{background:#fff/.test(fs.readFileSync(R+'js/rosterHistograma.js','utf8')),true);

console.log('\n== Vista Por cargo ==');
ev("_rhgDesde='2026-10-12';_rhgHasta='2026-10-18';_rhgGuardia='';_rhgCargos.clear();_rhgSetVista('cargo')");
es('selector Total / Por cargo',/_rhgSetVista\('total'\)/.test(H())&&/_rhgSetVista\('cargo'\)/.test(H()),true);
es('cargos ordenados por personal en obra',ev('_rhgUlt.grupos.join()'),'ING. RESIDENTE,OP. EXCAVADORA,OP. VOLQUETE');
es('13/10 por cargo (el DL a mano no cuenta)',ev("JSON.stringify(_rhgUlt.filas[1].g)"),
  '{"ING. RESIDENTE":{"dia":1,"noche":0},"OP. EXCAVADORA":{"dia":3,"noche":0},"OP. VOLQUETE":{"dia":0,"noche":2}}');
es('la suma por cargo cuadra con el total de cada día',ev("_rhgUlt.filas.every(f=>Object.values(f.g).reduce((s,v)=>s+v.dia+v.noche,0)===f.obra)"),true);
es('tabla Promedio por cargo',/Promedio por cargo en el rango/.test(H())&&/Máximo en un día/.test(H()),true);
es('aclara los colores',/color fuerte = turno día, claro = turno noche/.test(H()),true);
// Más de 10 cargos: los 10 con más personal y el resto en OTROS
const extra=[];for(let i=0;i<11;i++)extra.push({id:100+i,ape:'Q'+i,nom:'Y',est:'Activo',guardia:'C',cargo:'CARGO '+String.fromCharCode(65+i)});
ev('DB.personal.push(...'+JSON.stringify(extra)+');rRosterHistograma()');
es('con 14 cargos: 10 aparte + OTROS',ev('_rhgUlt.grupos.length+" · "+_rhgUlt.grupos.at(-1)'),'11 · OTROS');
es('OTROS junta los 4 restantes',ev('_rhgUlt.resGrupos.at(-1).cargos.length'),4);
es('y no se pierde gente',ev("_rhgUlt.filas.every(f=>Object.values(f.g).reduce((s,v)=>s+v.dia+v.noche,0)===f.obra)"),true);
es('el color claro de la noche',ev("_rhgClaro('#2563eb',.55)"),'#9db9f6');
// Excel en esta vista: tercera hoja con su gráfico
const z2=Buffer.from(ev('_rhgXlsxBytes(_rhgUlt)'));
const zip2={};p=0;
while(z2.readUInt32LE(p)===0x04034b50){const tam=z2.readUInt32LE(p+18),nl=z2.readUInt16LE(p+26);zip2[z2.slice(p+30,p+30+nl).toString()]=z2.slice(p+30+nl,p+30+nl+tam).toString();p+=30+nl+tam;}
es('Excel: hoja Por cargo con gráfico',/name="Por cargo"/.test(zip2['xl/workbook.xml'])&&!!zip2['xl/charts/chart3.xml']&&/sheet3\.xml/.test(zip2['[Content_Types].xml']),true);
es('Excel: Total en obra = suma de la fila',/<f>SUM\(C4:X4\)<\/f>/.test(zip2['xl/worksheets/sheet3.xml']),true);
es('Excel: barras lado a lado, 2 series por cargo',/<c:grouping val="clustered"\/>/.test(zip2['xl/charts/chart3.xml'])&&(zip2['xl/charts/chart3.xml'].match(/<c:ser>/g)||[]).length,22);
es('Excel: dice qué cargos van en OTROS',/OTROS = CARGO/.test(zip2['xl/worksheets/sheet3.xml']),true);
ev("DB.personal=DB.personal.filter(p=>p.id<100);_rhgSetVista('total')");
es('vista Total: sin hoja Por cargo',!/Por cargo/.test(Buffer.from(ev('_rhgXlsxBytes(_rhgUlt)')).toString('latin1').match(/<sheets>.*<\/sheets>/)[0]),true);

console.log('\n== index.html ==');
const IX=fs.readFileSync(R+'index.html','utf8');
es('botón de la pestaña',/id="rosterTabBtn-hist"/.test(IX),true);
es('contenedor',/id="rhgBody"/.test(IX),true);
es('el script carga después de personal.js',IX.indexOf('<script src="js/rosterHistograma.js')>IX.indexOf('<script src="js/personal.js'),true);

console.log('\n'+(mal?'✗ '+mal+' FALLAS':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
