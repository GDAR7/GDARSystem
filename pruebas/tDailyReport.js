// 📋 Daily Report (js/reporteD.js): cálculos de la hoja
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

const DB={
  equipos:[{id:1,codigo:'EXC ECOP-002',tipo:'Línea Amarilla',sub:'Excavadora',hrsMinVenta:300},
           {id:2,codigo:'VOL ECOP-003',tipo:'Línea Blanca',sub:'Volquete',capacidadM3:15,hrsMinVenta:300},
           {id:3,codigo:'VOL ECOP-004',tipo:'Línea Blanca',sub:'Volquete',hrsMinVenta:200},          // sin capacidad → 15
           {id:4,codigo:'LUM ECOP-001',tipo:'Equipos Menores',sub:'Luminaria'},
           {id:5,codigo:'CAM ECOP-001',tipo:'Vehículo Menor',sub:'Camioneta'},
           {id:6,codigo:'TOR ECOP-009',tipo:'Línea Amarilla',sub:'Tractor Oruga',hrsMinVenta:300,proyecto:'OTRO'},
           {id:7,codigo:'ROD ECOP-001',tipo:'Línea Amarilla',sub:'Rodillo',hrsMinVenta:200}],   // sin partes: igual sale en el acumulado
  partes:[
    {id:1,fecha:'2026-09-22',eqId:1,turno:'DIA',ef:5.6,condicion:'OPERATIVO (TRABAJADO)',act:'Corte'},
    {id:2,fecha:'2026-09-22',eqId:1,turno:'NOCHE',ef:7.4,condicion:'OPERATIVO (TRABAJADO)'},
    {id:3,fecha:'2026-09-22',eqId:2,turno:'DIA',ef:5,condicion:'OPERATIVO (TRABAJADO)',viajes:[{destino:'R3 - Lado oeste',cant:10,material:'MATERIAL DE CORTE'},{destino:'C. Huantajalla',cant:2,material:'SIN MATERIAL'}]},
    {id:4,fecha:'2026-09-22',eqId:3,turno:'DIA',ef:0,im:10,condicion:'INOPERATIVO (FALLA MECANICA)',observaciones:'Falla en la cámara',viajes:[{destino:'R3 - Lado oeste',cant:1,material:'MATERIAL INADECUADO'}]},
    {id:5,fecha:'2026-09-22',eqId:4,turno:'NOCHE',ef:0,hrIni:100,hrFin:109.5,condicion:'OPERATIVO (TRABAJADO)'},
    {id:6,fecha:'2026-09-22',eqId:5,turno:'DIA',condicion:'OPERATIVO (TRABAJADO)',act:'Transporte de personal'},
    {id:7,fecha:'2026-09-21',eqId:1,turno:'DIA',ef:10,condicion:'OPERATIVO (TRABAJADO)'},
    {id:8,fecha:'2026-09-21',eqId:3,turno:'DIA',ef:0,im:10,condicion:'INOPERATIVO (FALLA MECANICA)'},
    {id:9,fecha:'2026-09-20',eqId:1,turno:'DIA',ef:9,condicion:'OPERATIVO (TRABAJADO)'},          // corte anterior: no suma
    {id:10,fecha:'2026-09-22',eqId:2,turno:'NOCHE',ef:0,condicion:'OPERATIVO (STANDBY)',observaciones:'- Standby por falta de Op.'},
    {id:11,fecha:'2026-09-22',eqId:7,turno:'DIA',ef:0,condicion:'OPERATIVO (STANDBY)',observaciones:'Standby por falta de op.'},
    {id:12,fecha:'2026-09-22',eqId:6,turno:'DIA',ef:8,condicion:'OPERATIVO (TRABAJADO)'}],
  personal:[{id:1,cat:'Operador LA',cargo:'Op. Excavadora'},{id:2,cat:'Personal Piso',cargo:'Peon'},{id:3,cargo:'Ing. Residente'},{id:4,cargo:'Cond. de Camioneta'},{id:5,cat:'Personal Piso',cargo:'Peon'}],
  tareaje:[{fecha:'2026-09-22',personalId:1,tipo:'TD'},{fecha:'2026-09-22',personalId:2,tipo:'DL'},{fecha:'2026-09-22',personalId:3,tipo:'TD'},
           {fecha:'2026-09-22',personalId:4,tipo:'DM'},{fecha:'2026-09-22',personalId:5,tipo:'F'}],
  comentariosDia:[{id:1,fecha:'2026-09-22',ambito:'dr',texto:'Comentario del DR'},{id:2,fecha:'2026-09-22',ambito:'dia',texto:'del Panel de Horas'}],
  proyectos:[{codigo:'OTRO',nombre:'Otro proyecto'}],firmas:[]};
const ctx=vm.createContext({console,DB,EMPRESA:{nombre:'ECOSERMO',dailyReport:{inicio:'2026-06-01',cliente:'BUENAVENTURA',obra:'OBRA R3'}},
  localStorage:{getItem:()=>null,setItem(){}},window:{location:{href:'https://x/index.html'}},document:{getElementById:()=>null}});
vm.runInContext(lee('js/reporteD.js'),ctx);
const ev=x=>vm.runInContext(x,ctx);
ev("var D=_drDatos('2026-09-22','')");

console.log('\n== Fechas ==');
es('días ejecutados desde el inicio',ev('D.diasEjec'),114);
es('corte 21 → 20 que contiene la fecha',ev("D.per.ini+' '+D.per.fin+' '+D.per.van+'/'+D.per.dias"),'2026-09-21 2026-10-20 2/30');
es('el 20 pertenece al corte anterior',ev("_drPeriodo('2026-09-20').ini"),'2026-08-21');
es('enero: el corte viene de diciembre',ev("_drPeriodo('2027-01-05').ini+' '+_drPeriodo('2027-01-05').fin"),'2026-12-21 2027-01-20');

console.log('\n== Horas del día ==');
es('equipos de línea: día primero, luego noche',ev("D.lineas.map(x=>x.e.codigo.slice(0,3)+x.p.turno[0]).join(',')"),'EXCD,RODD,TORD,VOLD,VOLD,EXCN,VOLN');
es('total y por turno',ev("D.total+' '+D.turno.DIA+' '+D.turno.NOCHE"),'26 18.6 7.4');
es('por código: de más a menos horas',ev("D.porCodigo.map(c=>c.l+'='+(c.a+c.b)).join(',')"),'EXC - 002=13,TOR - 009=8,VOL - 003=5,ROD - 001=0,VOL - 004=0');
es('promedio por tipo cuenta también los de 0 h',ev("D.porTipo.find(t=>t.l==='Volquete').a"),2.5);

console.log('\n== Acumulado del corte ==');
const acu=ev("JSON.stringify(D.acumulado.map(a=>[a.l,a.h,a.mes,+a.corte.toFixed(1)]))");
es('suma desde el 21; con su mínimo del mes y del corte',acu,'[["EXC - 002",23,300,20],["ROD - 001",0,200,13.3],["TOR - 009",8,300,20],["VOL - 003",5,300,20],["VOL - 004",0,200,13.3]]');
es('inoperatividad acumulada (horas im del corte)',ev("JSON.stringify(D.inoperatividad)"),'[{"l":"VOL - 004","v":20}]');

console.log('\n== Producción ==');
const P=ev("JSON.stringify(D.produccion.filas)");
es('m³ = viajes × capacidad × 0.80; sin material no suma',P,'[{"cod":"VOL ECOP-003","d":{"R3 - Lado oeste":{"v":10,"m3":120}}},{"cod":"VOL ECOP-004","d":{"R3 - Lado oeste":{"v":1,"m3":12}}}]');
es('por material',ev("JSON.stringify(D.produccion.porMat)"),'[{"l":"R3 - Lado oeste","seg":{"MATERIAL DE CORTE":120,"MATERIAL INADECUADO":12}}]');

console.log('\n== Personal ==');
es('grupos: operador, piso, indirecto, conductor',ev("[Object.keys(D.grupos.opLA),Object.keys(D.grupos.MOD),Object.keys(D.grupos.MOI),Object.keys(D.grupos.cond)].join('|')"),'OP. EXCAVADORA|PEON|ING. RESIDENTE|COND. DE CAMIONETA');
es('indicadores y total',ev("D.kpis.map(k=>k.v).join(',')+' · '+D.totalPers"),'1,2,0,1,1 · 5');

console.log('\n== Otros bloques ==');
es('inoperativos, luminarias, vehículos menores',ev("D.inoperativos.length+' '+D.lum.length+' '+D.vm.length"),'1 1 1');
es('comentarios: solo los del Daily Report',ev("D.comentarios.map(c=>c.texto).join()"),'Comentario del DR');
ev("var H=_drHoja(D,true)");
es('observaciones iguales se agrupan con sus equipos',/Standby por falta de op\.<\/td><td class="drh-cods">ROD - 001, VOL - 003/.test(ev('H')),true);
es('condición abreviada (OP / STBY / INOP)',/>OP \(TRAB\.\)</.test(ev('H'))&&/>INOP \(FALLA MECANICA\)</.test(ev('H')),true);
es('luminaria sin horas efectivas: hr fin − hr inicio',/9\.50<\/td><\/tr>/.test(ev('H')),true);
es('firmas con empresa y cliente; impreso sin controles',/C\. DE PROYECTOS - ECOSERMO[\s\S]*REPRESENTANTE SPONSOR - BUENAVENTURA/.test(ev('H'))&&!/<select|<textarea/.test(ev('H')),true);

console.log('\n== Proyecto ==');
ev("var D2=_drDatos('2026-09-22','OTRO')");
es('filtra equipos de otro proyecto (los sin proyecto quedan)',ev("D2.lineas.some(x=>x.e.id===6)+' '+D.lineas.some(x=>x.e.id===6)+' · '+D2.obra"),'true true · Otro proyecto');
ev("var D3=_drDatos('2026-09-22','R3')");
es('…y al elegir otro, el equipo de OTRO sale',ev("D3.lineas.some(x=>x.e.id===6)"),false);

console.log('\n== Conexión con la página ==');
const H2=lee('index.html');
es('la página solo tiene el contenedor y carga v3',/id="page-dailyReport"[\s\S]{0,900}id="drRoot"[\s\S]{0,80}id="druRoot"/.test(H2)&&/drUnirPdf\.js\?v=\d/.test(H2)&&/reporteD\.js\?v=\d/.test(H2)&&!/drMatchBody|tbDREquipos/.test(H2),true);

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exitCode=mal?1:0;
