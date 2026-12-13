// Panel de Horas Máquina · Proyección de horas mínimas al cierre del corte.
// Escenario: corte 21/11 al 20/12/2026 (30 días) · hoy 08/12 · semana 07 al 13/12.
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const f1=v=>(+v).toFixed(1);

const partes=[];
const P=(eqId,fecha,ef)=>partes.push({id:partes.length+1,eqId,fecha,ef,im:0});
const dias=(a,b,fn)=>{for(let d=new Date(a+'T12:00:00Z');d<=new Date(b+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1))fn(d.toISOString().slice(0,10));};
// 1 · flojo al inicio (2 h/día × 10), fuerte los últimos 7 (15 h/día): 125 h
dias('2026-11-21','2026-11-30',f=>P(1,f,2));dias('2026-12-01','2026-12-07',f=>P(1,f,15));
P(1,'2026-12-08',6);            // hoy, turno día: cargado pero el día no cerró
P(1,'2026-11-20',50);           // corte anterior
dias('2026-11-21','2026-12-07',f=>P(2,f,7));   // 119 h · meta 300 → necesita 13.9
dias('2026-11-21','2026-12-07',f=>P(3,f,5.5)); // 93.5 h · necesita 15.9
dias('2026-11-21','2026-12-07',f=>P(4,f,2));   // 34 h · necesita 20.5
dias('2026-11-21','2026-12-07',f=>P(5,f,12));  // 204 h · meta 200
dias('2026-12-05','2026-12-07',f=>P(6,f,10));  // llegó hace 3 días
P(8,'2026-12-07',9);P(9,'2026-12-07',9);       // desmovilizado y menor
const E=(id,codigo,sub,meta,tipo='Línea Amarilla',est='Operativo')=>({id,codigo,sub,tipo,est,hrsMinVenta:meta});
const DB={partes,equipos:[E(1,'EXC-1','EXCAVADORA',300),E(2,'EXC-2','EXCAVADORA',300),E(3,'RET-1','RETRO',300),
  E(4,'RET-2','RETRO',300),E(5,'MOT-1','MOTONIVELADORA',200),E(6,'VOL-1','VOLQUETE',null,'Línea Blanca'),
  E(7,'VOL-2','VOLQUETE',300,'Línea Blanca'),E(8,'VIEJO','VOLQUETE',300,'Línea Blanca','Desmovilizado'),E(9,'CAM','CAMIONETA',300,'Vehículo Menor')]};
const nodos={},nodo=id=>nodos[id]||(nodos[id]={innerHTML:''});
let charts=[],xls=null,ventana='',avisos=[],resp=null;
const ctx=vm.createContext({DB,console,URL,
  Chart:function(c,cfg){charts.push(cfg);this.destroy=()=>{};},
  XLSX:{utils:{aoa_to_sheet:aoa=>({aoa}),book_new:()=>({}),book_append_sheet:(w,s)=>{xls=s.aoa;}},writeFile(){}},
  localStorage:{getItem:k=>k==='gdar_ph_hsprog'?'8.5':null,setItem(){}},
  document:{getElementById:nodo,createElement:()=>({getContext:()=>({}),toDataURL:()=>'data:image/png;base64,X'})},
  window:{open:()=>({document:{write(h){ventana+=h;},close(){}}})},
  location:{href:'https://x.com/'},EMPRESA:{logo:'img/l.png'},prompt:()=>resp,
  toast:m=>avisos.push(m),today:()=>'2026-12-08',CU:{}});
['panelHoras.js','panelHorasDia.js','panelHorasMes.js','panelHorasProy.js'].forEach(f=>vm.runInContext(fs.readFileSync(R+'js/'+f,'utf8'),ctx,{filename:f}));
const ev=x=>vm.runInContext(x,ctx);
ev('_phpHoy=()=>"2026-12-08";_phSemIni="2026-12-07"');
let D;const leer=()=>D=ev('_phpDatos()');const q=c=>D.filas.find(r=>r.eq.codigo===c);leer();

console.log('\n== Días ==');
es('datos hasta ayer, no hasta el domingo 13',D.hasta,'2026-12-07');
es('17 días con datos, quedan 13',D.transc+'|'+D.rest,'17|13');
es('capacidad 2 × 8.5',D.cap,17);
console.log('\n== Cálculo ==');
es('horas actuales incluyen hoy, no el corte anterior',q('EXC-1').ef,131);
es('ritmo de los últimos 7 días',f1(q('EXC-1').ritmo),'15.0');
es('proyección 125 + 15×13, sin contar hoy dos veces',f1(q('EXC-1').proy),'320.0');
es('EXC-2 necesita por día',f1(q('EXC-2').nec),f1(181/13));
es('VOL-1 se promedia desde que llegó',f1(q('VOL-1').ritmo),'10.0');
es('  sin Hrs Mín. Venta usa 210',q('VOL-1').meta,210);
console.log('\n== Estado ==');
es('EXC-1',q('EXC-1').est,'llega');es('EXC-2',q('EXC-2').est,'posible');es('RET-1',q('RET-1').est,'ajustado');
es('RET-2',q('RET-2').est,'no');es('MOT-1',q('MOT-1').est,'cumplido');es('VOL-2',q('VOL-2').est,'sin');
es('sin desmovilizados ni menores',D.filas.length,7);
es('los sin partes no cuentan como activos',D.activos.length,6);
console.log('\n== Simulación ==');
ev('_phpSet("ritmo","corte")');leer();
es('con el promedio del corte EXC-1 ya no llega sola',f1(q('EXC-1').proy)+'|'+q('EXC-1').est,f1(125+125/17*13)+'|posible');
ev('_phpSet("ritmo","sim")');leer();
es('a capacidad completa RET-1 llega',f1(q('RET-1').proy)+'|'+q('RET-1').est,'314.5|llega');
ev('_phpSet("turnos","1")');leer();es('con 1 turno EXC-2 no llega',D.cap+'|'+q('EXC-2').est,'8.5|no');
ev('_phpSet("turnos","2");_phpSet("ritmo","7d");_phpSet("parada","3")');leer();
es('3 días de parada',D.rest+'|'+f1(q('EXC-1').proy),'10|275.0');
ev('_phpSet("parada","31")');leer();es('parada mayor a lo que queda',D.rest+'|'+q('EXC-2').est+'|'+q('EXC-2').proy,'0|no|119');
ev('_phpSet("parada","0")');
resp='16';ev('_phpEquipo(2)');leer();es('ritmo propio de EXC-2',q('EXC-2').ritmo+'|'+q('EXC-2').est,'16|llega');
es('  y solo de él',f1(q('RET-1').ritmo),'5.5');
resp='99';avisos=[];ev('_phpEquipo(2)');es('rechaza 99 h por día',avisos.length,1);
resp='';ev('_phpEquipo(2)');leer();es('vacío vuelve al automático',q('EXC-2').propio,false);
avisos=[];ev('_phpSet("hTurno","20")');leer();es('rechaza 20 h por turno',avisos.length+'|'+D.HT,'1|8.5');
ev('_phpSet("hasta","2026-12-06")');leer();es('datos hasta elegido a mano',D.transc+'|'+D.rest,'16|14');
// Con datos al 01/12: los 2 últimos días son 30/11 (2 h) y 01/12 (15 h)
ev('_phpSet("hasta","2026-12-01");_phpSet("ritmo","2d")');leer();
es('ritmo de los últimos 2 días',f1(q('EXC-1').ritmo)+'|'+f1(q('EXC-1').r2),'8.5|8.5');
es('  distinto al de 7 días',f1(q('EXC-1').r7),f1(27/7));
es('  proyección con ese ritmo',f1(q('EXC-1').proy),f1(35+8.5*D.rest));
es('  texto del ritmo usado',ev('_phpRitmoTxt()'),'promedio de los últimos 2 días');
// Los 3 últimos: 29/11 (2), 30/11 (2) y 01/12 (15)
ev('_phpSet("ritmo","3d")');leer();
es('ritmo de los últimos 3 días',f1(q('EXC-1').ritmo)+'|'+q('EXC-1').est,f1(19/3)+'|'+q('EXC-1').est);
es('  proyección con ese ritmo',f1(q('EXC-1').proy),f1(35+19/3*D.rest));
es('  texto del ritmo usado',ev('_phpRitmoTxt()'),'promedio de los últimos 3 días');
ev('_phpReset()');
console.log('\n== Otros momentos ==');
ev('_phSemIni="2026-12-14";_phpHoy=()=>"2026-12-25"');leer();
es('corte cerrado: no quedan días',D.rest,0);es('  y el que no pasó, no llegó',q('EXC-2').est,'no');
ev('_phSemIni="2026-12-21";_phpHoy=()=>"2026-12-21"');leer();
es('primer día del corte, sin datos',D.transc+'|'+D.rest+'|'+D.filas.every(r=>isFinite(r.proy)&&isFinite(r.nec)),'0|31|true');
ev('_phpHoy=()=>"2026-12-08";_phSemIni="2026-12-07"');
console.log('\n== Pestaña y salidas ==');
charts=[];ev('_phTab=8;rPanelHoras()');
es('el panel dibuja la pestaña',/PROYECCIÓN DE HORAS MÍNIMAS/.test(nodo('phTabBody').innerHTML),true);
es('botón en la barra',/🔮 Proyección/.test(nodo('phBody').innerHTML),true);
es('un gráfico por línea',charts.length,2);
es('sin NaN ni undefined',/NaN|undefined/.test(nodo('phTabBody').innerHTML),false);
ev('_phpExportXls()');es('Excel con una fila por equipo',xls.length,4+7);
es('  columna Ritmo 2 días',xls[3].includes('Ritmo 2 días')&&xls[3].includes('Ritmo 3 días')&&xls[4].length===xls[3].length,true);
es('opción Últimos 2 días en el selector',/value="2d"[^>]*>Últimos 2 días/.test(nodo('phTabBody').innerHTML)&&/value="3d"[^>]*>Últimos 3 días/.test(nodo('phTabBody').innerHTML),true);
ev('_phpPrint()');es('PDF',/PROYECCIÓN DE HORAS/.test(ventana)&&/window\.print/.test(ventana),true);
ev('CU.panelHorasTabs=[1,2];rPanelHoras()');es('respeta las pestañas permitidas',/🔮/.test(nodo('phBody').innerHTML),false);
const html=fs.readFileSync(R+'index.html','utf8');
es('index la carga después del mensual',html.indexOf('js/panelHorasProy.js')>html.indexOf('js/panelHorasMes.js')&&html.indexOf('js/panelHorasMes.js')>0,true);
console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
