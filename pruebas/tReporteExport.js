// Reporte de Equipos · filtros por chips (Tipo → Subtipo → Equipo) y exportación
// de varios equipos (solo Línea Amarilla y Línea Blanca), una hoja por equipo.
const fs=require('fs'),path=require('path'),vm=require('vm');
const CE=fs.readFileSync(path.join(__dirname,'..','js','corteEquipos.js'),'utf8');
const RE=fs.readFileSync(path.join(__dirname,'..','js','reportesEquipos.js'),'utf8');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
// DOM mínimo
const els={reqFiltDesde:{value:'2026-12-21'},reqFiltHasta:{value:'2027-01-20'},reqHminMes:{value:'180'},reqChips:{innerHTML:''}};
let checks=[],modo='hojas',modal=null;
const document={
  getElementById:id=>id==='reqExportModal'?modal:(els[id]||null),
  createElement:()=>({style:{},set innerHTML(v){this._h=v;const r=/class="reqExpEq" value="(\d+)" (checked)?/g;let m;checks=[];while((m=r.exec(v)))checks.push({value:m[1],checked:!!m[2]});},get innerHTML(){return this._h;}}),
  body:{appendChild:n=>{modal=n;}},
  querySelectorAll:s=>s==='.reqExpEq'?checks:[],
  querySelector:()=>({value:modo}),
};
const libro={sheets:[],file:''};
const XLSX={utils:{book_new:()=>({SheetNames:[]}),aoa_to_sheet:a=>({aoa:a}),
  book_append_sheet:(wb,ws,n)=>{wb.SheetNames.push(n);libro.sheets.push({n,ws});}},
  writeFile:(wb,f)=>{libro.file=f;}};
const ctx={document,XLSX,toast:(m,e)=>{ctx._toast=m;},console,DB:{
  equipos:[
    {id:1,codigo:'EXC ECOP-001',tipo:'Línea Amarilla',sub:'Excavadora',hrsMinVenta:300},
    {id:2,codigo:'EXC ECOP-002',tipo:'Línea Amarilla',sub:'Excavadora',hrsMinVenta:300},
    {id:3,codigo:'TOR ECOP-001',tipo:'Línea Amarilla',sub:'Tractor Oruga',hrsMinVenta:300},
    {id:4,codigo:'VOL ECOP-001',tipo:'Línea Blanca',sub:'Volquete',hrsMinVenta:300},
    {id:5,codigo:'CAM ECOP-001',tipo:'Vehículo Menor',sub:'Camioneta'},
    {id:6,codigo:'TOR ECOP-002',tipo:'Línea Amarilla',sub:'Tractor Oruga',hrsMinVenta:300}],
  partes:[
    {id:1,eqId:1,fecha:'2026-12-22',turno:'NOCHE',ef:7,hrIni:10,hrFin:17},
    {id:2,eqId:1,fecha:'2026-12-22',turno:'DIA',ef:8,hrIni:2,hrFin:10},
    {id:3,eqId:2,fecha:'2026-12-23',turno:'DIA',ef:4,hrIni:0,hrFin:4},
    {id:4,eqId:3,fecha:'2026-12-23',turno:'DIA',ef:6,hrIni:0,hrFin:6},
    {id:5,eqId:4,fecha:'2026-12-24',turno:'DIA',ef:9,hrIni:0,hrFin:9},
    {id:6,eqId:5,fecha:'2026-12-24',turno:'DIA',ef:0,kmIni:0,kmFin:80},
    {id:7,eqId:6,fecha:'2026-11-30',turno:'DIA',ef:5,hrIni:0,hrFin:5}]}};
vm.createContext(ctx);
vm.runInContext(CE.slice(CE.indexOf('const _CE_RE_INOP'),CE.indexOf('// Período 21→20')),ctx);
const a=RE.indexOf('// Filtros en cascada por chips'),b=RE.indexOf('// Utilización: solo mide');
const c=RE.indexOf('function _reqDiasPeriodo'),d=RE.indexOf('function rReporteEquipos');
const e=RE.indexOf('// ══ EXPORTAR EXCEL'),f=RE.indexOf('function _renderDrillDown');
vm.runInContext(RE.slice(a,b)+RE.slice(c,d)+RE.slice(e,f),ctx);
const run=x=>vm.runInContext(x,ctx);
const rango=run(`DB.partes.filter(p=>p.fecha>='2026-12-21')`);

console.log('\n== Chips Tipo → Subtipo → Equipo ==');
ctx.R=rango;
let h=run('_reqChipsHtml(R)');
es('Muestra chip "Todos"',h.includes('>Todos</button>'),true);
es('Chip Línea Amarilla con sus horas (25 h)',/Línea Amarilla <span[^>]*>25 h/.test(h),true);
es('Sin tipo elegido no hay fila de subtipo',h.includes('↳ Subtipo:'),false);
run(`_reqTipo='Línea Amarilla'`);h=run('_reqChipsHtml(R)');
es('Con tipo elegido aparece ↳ Subtipo',h.includes('↳ Subtipo:'),true);
es('Subtipo EXCAVADORA 19 h',/EXCAVADORA <span[^>]*>19 h/.test(h),true);
run(`_reqSub='EXCAVADORA'`);h=run('_reqChipsHtml(R)');
es('Con subtipo aparecen los códigos',h.includes('EXC ECOP-001')&&h.includes('EXC ECOP-002'),true);
es('TOR no está entre los equipos de Excavadora',h.includes('TOR ECOP-001'),false);
es('Pasa EXC-002 con subtipo Excavadora',run('_reqPasaChips(DB.equipos[1])'),true);
es('No pasa TOR-001 con subtipo Excavadora',run('_reqPasaChips(DB.equipos[2])'),false);
run('_reqEqId=2');run('_reqChipsHtml(R)');
es('Con equipo elegido solo pasa ese',[1,2].map(i=>run(`_reqPasaChips(_reqEqDe(${i}))`)),[false,true]);
es('Equipo sin partes en el rango se deselecciona',(run('_reqEqId=6;_reqChipsHtml(R);_reqEqId')),null);

console.log('\n== Cuadro de exportación ==');
run(`_reqTipo='Línea Amarilla';_reqSub='EXCAVADORA';_reqEqId=null`);
run('exportReporteEquiposXLSX()');
es('Lista solo LA y LB con partes (sin camioneta ni TOR-002)',checks.map(x=>+x.value).sort(),[1,2,3,4]);
es('Preselecciona lo filtrado (las 2 excavadoras)',checks.filter(x=>x.checked).map(x=>+x.value).sort(),[1,2]);

console.log('\n== Una hoja por equipo ==');
checks.forEach(x=>x.checked=['1','3','4'].includes(x.value));modo='hojas';
run('_reqExpHacer()');
es('Tres hojas, nombradas por código',libro.sheets.map(s=>s.n),['EXC ECOP-001','TOR ECOP-001','VOL ECOP-001']);
es('Nombre del archivo',libro.file,'Horas_Maquina_3_equipos_2026-12-21_2027-01-20.xlsx');
const filas=libro.sheets[0].ws.aoa.filter(r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0]&&r[0].v));
es('Hoja EXC-001: Día antes que Noche',filas.map(r=>r[1].v),['DIA','NOCHE']);
es('Fecha en dd/mm/aaaa',filas[0][0].v,'22/12/2026');
es('Tipo de equipo = subtipo',filas[0][2].v,'Excavadora');
es('Horas mínimas SUP (8 h y 7 h ≥ 4.84)',filas.map(r=>r[8].v),['SUP','SUP']);
es('Encabezado con el mínimo del equipo',/300 h\/mes · 9\.68 h\/día · 4\.84 h\/turno/.test(libro.sheets[0].ws.aoa[3][0].v),true);

console.log('\n== Todos en una hoja ==');
libro.sheets=[];checks.forEach(x=>x.checked=['1','2'].includes(x.value));modo='una';
run('_reqExpHacer()');
es('Una sola hoja',libro.sheets.map(s=>s.n),['Equipos']);
const f2=libro.sheets[0].ws.aoa.filter(r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0]&&r[0].v));
es('Trae los partes de los 2 equipos',f2.map(r=>r[3].v),['EXC ECOP-001','EXC ECOP-001','EXC ECOP-002']);
es('EXC-002 4 h sin falla → SI',f2[2][8].v,'SI');

console.log('\n== Validaciones ==');
checks.forEach(x=>x.checked=false);ctx._toast='';run('_reqExpHacer()');
es('Sin equipos marcados avisa',ctx._toast,'Marca al menos un equipo');
es('El HTML ya no tiene los desplegables viejos',/reqFiltTipo|reqFiltCod/.test(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')),false);

console.log(`\n${ok} OK · ${mal} MAL — ${mal?'HAY FALLAS':'todo bien'}`);
process.exit(mal?1:0);
