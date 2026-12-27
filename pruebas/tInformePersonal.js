// Administración · Informe de Personal semanal / mensual (js/informePersonal.js)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

// Hoy es lunes 21/12/2026
const P=[[1,'PEREZ','ANA','PEON','A'],[2,'RIOS','LUIS','PEON','A'],[3,'ZETA','JUAN','OP. RODILLO','B'],[4,'SOTO','EVA','VIGIA','B'],[5,'<b>X</b>','Y','PEON','']]
  .map(([id,ape,nom,cargo,guardia])=>({id,ape,nom,cargo,guardia,dni:'0000000'+id,est:'Activo',proc:'OYON'}));
let n=0;const T=[],m=(pid,fs_,tipo)=>fs_.forEach(f=>T.push({id:++n,personalId:pid,fecha:'2026-12-'+String(f).padStart(2,'0'),tipo}));
const d=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
m(1,d(7,20),'TD');                                   // siempre de día
m(2,d(7,13),'TN');m(2,[14,15],'TN');m(2,d(16,20),'F'); // 5 faltas seguidas
m(3,[12,13,14,15],'A5');m(3,d(16,20),'TD');          // su Anexo 5 empezó la semana anterior
m(4,d(17,20),'A5');m(4,[14],'R');                    // R y vuelve: reingreso
m(5,[14,15],'DM');m(5,[16],'P');m(5,d(17,18),'DL');m(5,[19,20],'R');
m(1,[21],'TD');m(1,d(22,27),'DL');                   // lo que sigue a hoy es programación
T.push({id:++n,personalId:1,fecha:'2026-12-14',tipo:'F'});    // doble marca distinta: vale la primera
T.push({id:++n,personalId:99,fecha:'2026-12-14',tipo:'TD'});  // persona que ya no existe
T.push({id:++n,personalId:4,fecha:'2026-06-01',tipo:'A5'});

let nodo={innerHTML:''},aviso='',libro=[],escrito='',cargado=true;
const store={};
const ctx=vm.createContext({console,today:()=>'2026-12-21',toast:x=>{aviso=x;},EMPRESA:{nombre:'EMPRESA & CIA',sede:'U.M. A & B',proyecto:'Proyecto N° 04: Dique',unidad:'U.M. Prueba',logo:'logo.png'},
  window:{location:{href:'https://x.com/app/index.html#a'},open:()=>({document:{write:h=>{escrito=h;},close(){}}})},
  navigator:{userAgent:'Mozilla/5.0 Chrome/140.0.0.0'},
  document:{getElementById:id=>id==='ifpBody'?nodo:null,createElement:()=>({}),head:{appendChild(){}}},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  tarHistorial:()=>cargado,XLSX:{utils:{book_new:()=>({}),aoa_to_sheet:A=>({A}),book_append_sheet:(w,s,nom)=>libro.push([nom,s.A])},writeFile(){}},
  DB:{personal:P,tareaje:T}});
vm.runInContext(lee('js/informePeriodo.js')+'\n'+lee('js/informePersonal.js'),ctx);
const ev=x=>vm.runInContext(x,ctx),J=x=>JSON.stringify(x);

console.log('\n== Cortes ==');
es('semana cerrada: lunes a domingo',ev("_ifpCerrado('sem','2026-12-21')"),'2026-12-14,2026-12-20');
es('  si hoy es domingo, la de hoy',ev("_ifpCerrado('sem','2026-12-20')"),'2026-12-14,2026-12-20');
es('mes cerrado: 21 al 20',ev("_ifpCerrado('mes','2026-12-21')"),'2026-11-21,2026-12-20');
es('  a mitad de período, el anterior',ev("_ifpCerrado('mes','2026-01-10')"),'2025-11-21,2025-12-20');
es('correr una semana conserva el día de corte',ev("_ifpMover('sem','2026-12-10','2026-12-16',-1)"),'2026-12-03,2026-12-09');
es('correr un mes 21–20 cruza el año',ev("_ifpMover('mes','2026-12-21','2027-01-20',-1)"),'2026-11-21,2026-12-20');
es('correr un mes calendario',ev("_ifpMover('mes','2027-01-01','2027-01-31',1)"),'2027-02-01,2027-02-28');
ev("_ifpModo='sem';_ifpSetFecha('desde','2026-12-10')");
es('elegir el inicio propone 7 días',ev('_ifpDesde+","+_ifpHasta'),'2026-12-10,2026-12-16');
ev("_ifpSetFecha('hasta','2026-12-18')");es('  y el final se cambia aparte',ev('_ifpHasta'),'2026-12-18');
ev("_ifpSetFecha('hasta','2026-12-01')");es('  sin quedar antes del inicio',ev('_ifpHasta')+/anterior/.test(aviso),'2026-12-18true');
ev("_ifpModo='mes';_ifpSetFecha('desde','2026-11-21')");es('en mensual propone hasta el 20',ev('_ifpHasta'),'2026-12-20');
ev("_ifpSetFecha('desde','2026-11-01')");es('  o el mes completo si empieza el 1',ev('_ifpHasta'),'2026-11-30');

console.log('\n== Cuentas de la semana 14–20/12 ==');
ev("_ifpSetModo('sem');var D=_ifpDatos()");
es('trabajadores',ev('D.c.n'),5);
es('ingresos: personas, no días; el que ya venía no cuenta',ev('D.c.ingresos.map(x=>x.id+x.f+x.re)'),'42026-12-17true');
es('  y sigue su Anexo 5 anterior',ev('D.c.sigueA5'),1);
es('retiros: una vez aunque tenga varias R',ev('D.c.retiros.map(x=>x.id+x.f.slice(8))'),'414,519');
es('día y noche',ev('D.c.tot.TD+"/"+D.c.tot.TN'),'12/2');
es('la doble marca vale una y se avisa',ev('D.c.tot.F+"/"+D.c.dobles'),'5/1');
es('la marca sin persona no suma y se avisa',ev('D.c.sueltas'),1);
es('asistencia = 20 de 28',ev('D.c.pct.toFixed(2)'),(20/28*100).toFixed(2));
es('horas hombre',ev('D.c.hh'),200);
es('faltas: ranking y fechas',ev("_ifpRank(D.c,'F').map(x=>x.id+' '+x.o.F+' '+_ifpRangos(x.dd.F))"),'2 5 16–20/12');
es('alerta por faltas seguidas',ev('D.alertas.map(x=>x.id+":"+x.racha)'),'2:5');
es('compara con la semana anterior',ev('D.a.desde+" "+D.a.n+" "+D.a.ingresos.length'),'2026-12-07 3 1');
es('suma por guardia y por cargo = total',ev('[D.c.guardias,D.c.cargos].map(L=>L.reduce((s,g)=>s+_ifpObra(g.o),0)).concat(D.c.obra)'),'20,20,20');

console.log('\n== Semana en curso ==');
ev("_ifpNav(1);D=_ifpDatos()");
es('no cuenta lo programado después de hoy',ev('D.c.fechas.length+" "+D.c.tot.TD+" "+D.c.tot.DL'),'1 1 0');
es('  y compara el mismo número de días',ev('D.a.desde+" "+D.a.fin'),'2026-12-14 2026-12-14');
es('  lo dice en el documento',/En curso, datos al 21\/12\/2026/.test(nodo.innerHTML),true);

console.log('\n== Documento ==');
ev("_ifpSetModo('sem')");let h=nodo.innerHTML;
es('secciones pedidas',['Lo más importante','Nuevos ingresos','Asistencia de día y de noche','Faltas, descansos médicos y permisos','Retiros','Evolución de las últimas','Detalle de inasistencias'].map(x=>x==='Lo más importante'?'LO MÁS IMPORTANTE DE LA SEMANA':x).every(x=>h.includes(x)),true);
es('sin NaN, undefined ni null',/NaN|undefined|>null</.test(h),false);
es('los nombres no meten HTML',/<b>X<\/b>/i.test(h),false);
es('tarjetas con borde de color: 3 grupos y 4 de asistencia',(h.match(/class="ifp-[km]" style="border-color:#/g)||[]).length,7);
es('  12 indicadores',(h.match(/class="ifp-d"/g)||[]).length,12);
es('reingreso y falta reiterada llevan etiqueta',[/SOTO, EVA <span class="ifp-tag g">REINGRESO/,/RIOS, LUIS<\/b> <span class="ifp-tag">REVISAR/].every(x=>x.test(h)),true);
es('  y se listan para revisar',/5 días seguidos · Falta: 16–20\/12/.test(h),true);
es('máximo y mínimo en el gráfico',(h.match(/>MÁX</g)||[]).length+(h.match(/>MÍN</g)||[]).length,2);
es('div abiertos = cerrados',(h.match(/<div\b/g)||[]).length,(h.match(/<\/div>/g)||[]).length);
ev("_ifpSetNotas('Paro < 2 h')");ev('rInformePersonal()');
es('observaciones guardadas por corte',/id="ifpNotasDoc"><div class="ifp-obs"><b>Observaciones<\/b>Paro &lt; 2 h/.test(nodo.innerHTML)&&Object.keys(store)[0],'_ifpNotas_2026-12-14_2026-12-20');
ev('_ifpNav(-1)');es('  no pasan a otra semana',/Paro &lt;/.test(nodo.innerHTML.split('ifpNotasDoc')[1]||''),false);
ev("_ifpDesde='2026-01-05';_ifpHasta='2026-01-11';rInformePersonal()");
es('sin tareaje: lo dice',/No hay tareaje registrado/.test(nodo.innerHTML),true);
cargado=false;ev("_ifpSetModo('mes')");
es('espera a que cargue el historial',/Cargando el historial/.test(nodo.innerHTML)&&!/ifp-doc/.test(nodo.innerHTML),true);
cargado=true;ev("_ifpSetModo('mes')");es('mensual',/Informe mensual de administración/.test(nodo.innerHTML)&&/al mes anterior|IMPORTANTE DEL MES/.test(nodo.innerHTML)&&!/ a el /.test(nodo.innerHTML)&&/Diciembre 2026/.test(nodo.innerHTML),true);

console.log('\n== Resumen y número ==');
const num=(d,m)=>ev(`_ifpModo='${m||'sem'}';_ifpDesde='${d}';_ifpNumero()`);
es('semana del año; reinicia en enero; mensual sin número',[num('2025-12-29'),num('2026-01-05'),num('2026-12-14'),num('2026-12-20'),num('2026-12-28'),num('2027-01-04'),num('2026-11-21','mes')].join('|'),'N° 01|N° 02|N° 51|N° 51|N° 53|N° 01|');
es('fechas en texto',[ev("_ifpLargo('2026-12-14','2026-12-20')"),ev("_ifpLargo('2026-11-30','2026-12-06')"),ev("_ifpLargo('2026-12-28','2027-01-03')")].join('|'),'14 al 20 de diciembre de 2026|30 de noviembre al 6 de diciembre de 2026|28 de diciembre de 2026 al 3 de enero de 2027');
ev("_ifpSetModo('sem')");
es('resumen antes de lo importante',/RESUMEN<\/h4>.*informe semanal.*personal de <b>EMPRESA &amp; CIA<\/b> en el.*Proyecto N° 04: Dique.*U\.M\. Prueba, del 14 al 20 de diciembre de 2026 \(semana 51 del año\).*la semana anterior[\s\S]*LO MÁS IMPORTANTE/.test(nodo.innerHTML)&&/INFORME N° 51/.test(nodo.innerHTML),true);
es('  sin S.A.C. en el texto',/S\.A\.C/.test(nodo.innerHTML),false);

console.log('\n== Exportar ==');
ev("_ifpSetModo('sem');_ifpPrint();_ifpExcel()");
es('PDF: hoja A4 con el informe',/@page\{size:A4/.test(escrito)&&/Informe semanal de administración/.test(escrito),true);
es('Encabezado: empresa y sede de la configuración',/EMPRESA &amp; CIA - U\.M\. A &amp; B</.test(nodo.innerHTML)&&!/RECURSOS HUMANOS</.test(nodo.innerHTML),true);
es('  logo y número en cada hoja',/@top-left\{[^}]*app\/logo\.png/.test(escrito)&&/counter\(page\) " \/ " counter\(pages\)/.test(escrito),true);
ev("navigator.userAgent='Firefox/130'");ev('_ifpPrint()');es('  otro navegador: conserva el encabezado propio',/@top-left/.test(escrito)||!/class="ifp-cab"/.test(escrito),false);
es('Excel: hojas',libro.map(x=>x[0]).join('|'),'Resumen|Nuevos ingresos|Asistencia por día|Por guardia|Por cargo|Inasistencias|Retiros');
es('  todas las filas del ancho del encabezado',libro.every(([,A])=>A.slice(3).every(r=>r.length===A[2].length)),true);

console.log('\n== Filtro por proyecto ==');
// 3 (ZETA) es del proyecto B; el resto del A. Una falta de RIOS se marcó en el proyecto B.
P.forEach(p=>{p.proy=p.id===3?'EPY-B':'EPY-A';});
ctx.DB.proyectos=[{codigo:'EPY-A',nombre:'DIQUE <R3>',estado:'Activo'},{codigo:'EPY-B',nombre:'CERCO',estado:'Activo'},{codigo:'EPY-Z',nombre:'VIEJO',estado:'Completado'}];
const falta=T.find(r=>r.personalId===2&&r.fecha==='2026-12-20');falta.proy='EPY-B';
ev("_ifpSetModo('sem');_ifpSetProy('')");
es('lista: todos + proyectos usados o activos',(nodo.innerHTML.match(/<option value="[^"]*"/g)||[]).join('|'),'<option value=""|<option value="EPY-A"|<option value="EPY-B"');
es('  "Todos" no cambia las cuentas',ev('_ifpDatos().c.n+"/"+_ifpDatos().c.tot.F'),'5/5');
ev("_ifpSetProy('EPY-A');D=_ifpDatos()");
es('proyecto A: sin el trabajador de B',ev('D.c.gente.map(x=>x.id).sort().join()'),'1,2,4,5');
es('  y sin la falta marcada en B',ev('D.c.tot.F'),4);
es('  queda elegido en la lista',/<option value="EPY-A" selected>/.test(nodo.innerHTML),true);
es('  el resumen nombra el proyecto (escapado)',/en el proyecto <b>EPY-A · DIQUE &lt;R3&gt;<\/b>/.test(nodo.innerHTML)&&/<em>Proyecto EPY-A<\/em>/.test(nodo.innerHTML),true);
ev("_ifpSetProy('EPY-B');D=_ifpDatos()");
es('proyecto B: su trabajador y la falta marcada en B',ev('D.c.gente.map(x=>x.id+":"+_ifpObra(x.o)+":"+x.o.F).join()'),'2:0:1,3:7:0');
es('  la marca sin persona no se atribuye',ev('D.c.sueltas'),0);
ev("_ifpSetNotas('Solo B')");
es('  observaciones aparte por proyecto',Object.keys(store).includes('_ifpNotas_2026-12-14_2026-12-20_EPY-B')&&store['_ifpNotas_2026-12-14_2026-12-20']==='Paro < 2 h',true);
libro=[];ev('_ifpExcel()');
es('  Excel: el título dice el proyecto',/PROYECTO EPY-B · CERCO/.test(libro[0][1][0][0]),true);
ev("_ifpSetProy('EPY-Z')");es('proyecto sin tareaje: lo dice',/No hay tareaje registrado del proyecto EPY-Z/.test(nodo.innerHTML),true);
ev("_ifpSetProy('')");delete falta.proy;

console.log('\n== Conexión ==');
const H=lee('index.html');
es('página, archivo, menú y ruta',[/id="page-informePersonal"/.test(H),/informePeriodo\.js[^]*informePersonal\.js\?v=\d/.test(H),/administracion:\{[^]*?key:'informePersonal'[^]*?remuneraciones:/.test(lee('js/config.js')),/informePersonal:rInformePersonal/.test(lee('js/utils.js'))].join(),'true,true,true,true');

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exitCode=mal?1:0;
