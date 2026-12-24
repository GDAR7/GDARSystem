// RR.HH. · Roster · Hoja de movimiento de personal (js/rosterMovimiento.js)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

// Las funciones del Roster se toman tal cual de js/personal.js
const per=lee('js/personal.js');
const trozo=(ini)=>{const i=per.indexOf(ini);if(i<0)throw new Error('no está: '+ini);let n=0,j=per.indexOf('{',i);for(;j<per.length;j++){if(per[j]==='{')n++;else if(per[j]==='}'&&--n===0)break;}return per.slice(i,j+1);};
const roster=[
  'const _ROSTER_CICLO_T=14, _ROSTER_CICLO_D=7, _ROSTER_CICLO=21;',
  "const _rFec=f=>String(f||'').slice(0,10);",
  trozo('function _rosterOvrDe('),trozo('function _rosterAddDays('),trozo('function _rosterTipoPersona('),
  trozo('function _rosterTipo('),trozo('function _rosterGetCfg(')
].join('\n');
es('constantes del ciclo iguales a personal.js',per.includes('const _ROSTER_CICLO_T=14, _ROSTER_CICLO_D=7, _ROSTER_CICLO=21;'),true);

// Guardia A empieza el 20/08/2026: 14 días TD (20/08–02/09) y 7 libres (03/09–09/09)
const P=[
  {id:1,ape:'FERNANDEZ AGUERO',nom:'ELY EMILIO',dni:'40000001',cargo:'Op. Volquete',tipo:'Obrero',guardia:'A',est:'Activo'},
  {id:2,ape:'RIOS',nom:'LUIS',dni:'40000002',cargo:'PEON',tipo:'Obrero',guardia:'A',est:'Activo'},      // DL a mano el 02/09
  {id:3,ape:'SOTO',nom:'EVA',dni:'40000003',cargo:'VIGIA',tipo:'Obrero',guardia:'A',est:'Activo'},      // trabaja el 03/09 a mano
  {id:4,ape:'CESADO',nom:'X',dni:'4',cargo:'PEON',guardia:'A',est:'Activo',fCese:'2026-09-01'},
  {id:5,ape:'INACTIVO',nom:'Y',dni:'5',cargo:'PEON',guardia:'A',est:'Cesado'},
  {id:6,ape:'SIN',nom:'GUARDIA',dni:'6',cargo:'PEON',guardia:'',est:'Activo'},
  {id:7,ape:'<b>NOCHE</b>',nom:'ANA',dni:'40000007',cargo:'ING. RESIDENTE',tipo:'Staff',guardia:'B',est:'Activo'},
  {id:8,ape:'NUEVO',nom:'PEPE',dni:'8',cargo:'PEON',guardia:'A',est:'Activo'}                          // se incorpora el 05/09
];
const DB={personal:P,
  rosterConfig:[{guardia:'A',fechaInicio:'2026-08-20',turno:'DIA',activo:true},{guardia:'B',fechaInicio:'2026-08-27',turno:'NOCHE',activo:true}],
  rosterOvr:[{id:1,personalId:2,fecha:'2026-09-02',tipo:'DL'},{id:2,personalId:3,fecha:'2026-09-03',tipo:'TD'}],
  personalRosterCfg:[{id:1,personalId:8,fechaInicio:'2026-09-05'}],
  firmas:[{id:11,nombre:'Noelia Palomino',imgUrl:'https://x.supabase.co/firmas/a.png'},{id:12,nombre:'Ing. Andrés Rodríguez',imgUrl:'https://x.supabase.co/firmas/b.png'}]};
const store={'gdar_rhm_firmas':JSON.stringify({adm:11,res:12})};
let insertados=[],falla=null,escrito='',aviso='';
const supa={from:t=>({
  select:()=>({order:()=>({range:async()=>({data:insertados.slice(),error:null})})}),
  insert:async filas=>{if(falla)return{error:{message:falla}};filas.forEach((f,i)=>insertados.push({id:insertados.length+1,...f}));return{error:null};}
})};
const ctx=vm.createContext({console,DB,supa,toast:x=>{aviso=x;},today:()=>'2026-09-01',
  EMPRESA:{nombre:'ECOSERMO',logo:'logo.png',hojaMov:{unidad:'UCHUCCHACUA - OYON',area:'PROYECTO R3',regimen:'ATIPICO'}},
  localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},
  window:{location:{href:'https://x.com/app/index.html#roster'}},
  document:{getElementById:()=>null}});
vm.runInContext(roster+'\n'+lee('js/rosterMovimiento.js'),ctx);
const ev=x=>vm.runInContext(x,ctx);
const lista=(d,h)=>ev(`_rhmBajadas('${d}','${h}').map(x=>x.p.id+':'+x.desde+'>'+x.hasta+'>'+x.retorno).join(' ')`);

console.log('\n== Quién baja de libres ==');
es('guardia A: sale el 03/09, vuelve el 10/09',ev(`_rhmBajadas('2026-09-03','2026-09-03').find(x=>x.p.id===1)`)?.desde,'2026-09-03');
es('rango 01–07/09',lista('2026-09-01','2026-09-07'),'2:2026-09-02>2026-09-09>2026-09-10 1:2026-09-03>2026-09-09>2026-09-10 3:2026-09-04>2026-09-09>2026-09-10');
es('  DL puesto a mano adelanta la salida (RIOS 02/09)',lista('2026-09-02','2026-09-02'),'2:2026-09-02>2026-09-09>2026-09-10');
es('  trabajó a mano el 03/09: sale el 04/09 (SOTO)',lista('2026-09-04','2026-09-04'),'3:2026-09-04>2026-09-09>2026-09-10');
es('ya en libres antes del rango: no se repite',lista('2026-09-05','2026-09-09'),'');
es('cesado, inactivo y sin guardia no figuran',ev(`_rhmBajadas('2026-08-01','2026-10-31').some(x=>[4,5,6].includes(x.p.id))`),false);
es('incorporado el 05/09: su primera salida es la del ciclo siguiente',ev(`_rhmBajadas('2026-08-01','2026-09-30').filter(x=>x.p.id===8).map(x=>x.desde).join()`),'2026-09-24');
es('guardia B de noche: TN→DL el 10/09',lista('2026-09-10','2026-09-10'),'7:2026-09-10>2026-09-16>2026-09-17');
es('dos salidas en un rango largo (ciclo 21 días)',ev(`_rhmBajadas('2026-09-01','2026-09-30').filter(x=>x.p.id===1).map(x=>x.desde).join()`),'2026-09-03,2026-09-24');
es('rango al revés: vacío',lista('2026-09-07','2026-09-01'),'');

console.log('\n== Fechas ==');
es('fecha larga como el modelo',ev(`_rhmFechaLarga('2026-09-03')`),'jueves, 3 de Setiembre de 2026');
es('  miércoles 9',ev(`_rhmFechaLarga('2026-09-09')`),'miércoles, 9 de Setiembre de 2026');
es('  fecha inválida',ev(`_rhmFechaLarga('x')`),'');

console.log('\n== Correlativo ==');
(async()=>{
  ev(`_rhmReg=[];_rhmFalta=false;`);
  const r1=await ev(`_rhmNumerar(_rhmBajadas('2026-09-01','2026-09-07'))`);
  es('numera las nuevas desde 1',r1+' '+insertados.map(x=>x.numero+':'+x.personal_id).join(' '),'true 1:2 2:1 3:3');
  es('  guarda desde, hasta, retorno y motivo',[insertados[1].desde,insertados[1].hasta,insertados[1].retorno,insertados[1].motivo].join(),'2026-09-03,2026-09-09,2026-09-10,DIAS LIBRES');
  await ev(`_rhmNumerar(_rhmBajadas('2026-09-01','2026-09-07'))`);
  es('reimprimir conserva el número (no inserta)',insertados.length,3);
  await ev(`_rhmNumerar(_rhmBajadas('2026-09-10','2026-09-10'))`);
  es('la siguiente sigue el correlativo',insertados.map(x=>x.numero).join(),'1,2,3,4');
  es('N° de FERNANDEZ',ev(`_rhmNumDe(1,'2026-09-03')`),2);
  // Primer N° cuando la tabla está vacía
  insertados=[];ev(`_rhmReg=[];document.getElementById=id=>id==='rhmPrimero'?{value:'12'}:null;`);
  await ev(`_rhmNumerar(_rhmBajadas('2026-09-03','2026-09-03'))`);
  es('tabla vacía: empieza en el Primer N° (12)',insertados.map(x=>x.numero).join(),'12');
  ev(`document.getElementById=()=>null;`);
  falla='permission denied';
  es('error al guardar: no imprime',await ev(`_rhmNumerar(_rhmBajadas('2026-09-24','2026-09-24'))`),false);
  es('  y avisa',/No se pudo guardar/.test(aviso),true);
  falla=null;
  ev(`_rhmFalta=true;`);
  es('sin la tabla: imprime igual (N° en blanco)',await ev(`_rhmNumerar(_rhmBajadas('2026-09-24','2026-09-24'))`),true);
  ev(`_rhmFalta=false;`);

  console.log('\n== Hoja impresa ==');
  ev(`_rhmDesde='2026-09-01';_rhmHasta='2026-09-07';`);
  const h=ev(`_rhmDocumento(_rhmBajadas('2026-09-03','2026-09-03'))`);
  es('título',h.includes('HOJA DE MOVIMIENTO DE PERSONAL'),true);
  es('unidad de producción',h.includes('UCHUCCHACUA - OYON'),true);
  es('N° 12',/>N°<\/td><td class="c">12</.test(h),true);
  es('nombre y DNI',h.includes('FERNANDEZ AGUERO, ELY EMILIO')&&h.includes('40000001'),true);
  es('cargo en mayúsculas',h.includes('OP. VOLQUETE'),true);
  es('área, sistema 14X7, régimen, categoría',['PROYECTO R3','14X7','ATIPICO','OBRERO'].every(t=>h.includes(t)),true);
  es('X en DIAS LIBRES (una por hoja, ninguna otra casilla)',(h.match(/<td class="x">X<\/td>/g)||[]).length+' '+(h.match(/<td class="x">X<\/td><td>DIAS LIBRES/g)||[]).length,'2 2');
  es('desde / hasta / empieza',['jueves, 3 de Setiembre de 2026','miércoles, 9 de Setiembre de 2026','jueves, 10 de Setiembre de 2026'].every(t=>h.includes(t)),true);
  es('guardia A',/GUARDIA:<\/td><td class="c">A</.test(h),true);
  es('firma y nombre de Administración',h.includes('firmas/a.png')&&h.includes('Noelia Palomino'),true);
  es('firma y nombre del Residente',h.includes('firmas/b.png')&&h.includes('Ing. Andrés Rodríguez'),true);
  es('nombre del trabajador bajo su firma',/FERNANDEZ AGUERO, ELY EMILIO<\/div><b>FIRMA DEL TRABAJADOR/.test(h),true);
  es('logo con ruta completa',h.includes('https://x.com/app/logo.png'),true);
  const h5=ev(`_rhmDocumento(_rhmBajadas('2026-09-01','2026-09-07'))`);
  es('una página por persona',(h5.match(/<section class="pag">/g)||[]).length,3);
  es('  con dos hojas cada una (trabajador y cargo)',(h5.match(/<div class="hoja">/g)||[]).length,6);
  es('  «CARGO» en rojo solo en la segunda',(h5.match(/class="cargo">CARGO</g)||[]).length+' '+/<section class="pag"><div class="hoja">(?:(?!class="cargo").)*?<div class="corte"><\/div><div class="hoja">(?:(?!<\/section>).)*?class="cargo">CARGO/s.test(h5),'3 true');
  es('  A4 vertical',h5.includes('size:A4 portrait'),true);
  ev(`_rhmElegirFirma('res','')`);
  const h2=ev(`_rhmDocumento(_rhmBajadas('2026-09-03','2026-09-03'))`);
  es('sin firma elegida: solo la línea',!h2.includes('firmas/b.png')&&!h2.includes('Andrés'),true);
  es('  la elección queda guardada',store['gdar_rhm_firmas'],'{"adm":11}');
  const h3=ev(`_rhmDocumento(_rhmBajadas('2026-09-10','2026-09-10'))`);
  es('nombres con HTML se escapan',h3.includes('&lt;b&gt;NOCHE&lt;/b&gt;')&&!h3.includes('<b>NOCHE</b>'),true);
  es('staff',h3.includes('STAFF'),true);
  es('sin "S.A.C."',/S\.A\.C/.test(h+h3),false);

  console.log('\n== Solo los que inician libres el día Desde ==');
  ev(`_rhmDesde='2026-09-02';_rhmHasta='2026-09-10';_rhmSoloDia=false;`);
  es('rango completo: cuatro salidas',ev('_rhmLista().length'),4);
  ev('_rhmSoloDia=true;');
  es('con el filtro: solo quien sale el 02/09',ev(`_rhmLista().map(x=>x.p.id+':'+x.desde).join()`),'2:2026-09-02');
  ev(`_rhmDesde='2026-09-03';`);
  es('  cambiando Desde al 03/09',ev(`_rhmLista().map(x=>x.p.id).join()`),'1');
  ev('_rhmSoloDia=false;');

  console.log('\n== Mixto 7N+7D (empieza de noche, termina de día) ==');
  const cic=t=>ev(`Array.from({length:21},(_,i)=>{const x=_rosterTipo(_rosterAddDays('2026-09-01',i),{fechaInicio:'2026-09-01',turno:'${t}'});return x==='D'?'L':x[1];}).join('')`);
  es('MIXTO_NT: 7 noches, 7 días, 7 libres',cic('MIXTO_NT'),'NNNNNNNDDDDDDDLLLLLLL');
  es('MIXTO sigue igual: 7 días, 7 noches, 7 libres',cic('MIXTO'),'DDDDDDDNNNNNNNLLLLLLL');
  es('  el ciclo se repite a los 21 días',ev(`_rosterTipo('2026-09-22',{fechaInicio:'2026-09-01',turno:'MIXTO_NT'})`),'TN');
  ev(`DB.personalRosterCfg.push({id:9,personalId:1,turno:'MIXTO_NT'});`);
  es('persona con MIXTO_NT baja de libres tras su último TD',lista('2026-09-03','2026-09-03'),'1:2026-09-03>2026-09-09>2026-09-10');
  es('  y el 02/09 trabajó de día',ev(`_rhmTipo(DB.personal[0],'2026-09-02')`),'TD');
  ev('DB.personalRosterCfg.pop();');

  console.log('\n== Firmas adicionales ==');
  ev(`_rhmElegirFirma('res',12);_rhmAgregarFirma=_rhmAgregarFirma;`);
  ev(`rRosterMovimiento=()=>{};`);
  ev('_rhmAgregarFirma();');
  es('se agrega una vacía',JSON.stringify(ev('_rhmExtras()')),'[{"pid":0,"fid":0}]');
  es('  vacía no sale en el pie',ev('_rhmPie().length'),2);
  ev(`_rhmSetExtra(0,'pid','7');`);
  es('con persona: nombre y cargo como título',ev(`(x=>x.nombre+' | '+x.titulo+' | '+x.f)(_rhmPie()[2])`),'<b>NOCHE</b>, ANA | ING. RESIDENTE | null');
  ev(`_rhmSetExtra(0,'fid','11');_rhmAgregarFirma();_rhmSetExtra(1,'pid','2');`);
  const h4=ev(`_rhmDocumento(_rhmBajadas('2026-09-03','2026-09-03'))`);
  es('cada hoja trae 5 firmas (2 + 2 adicionales + trabajador)',(h4.match(/class="fi"/g)||[]).length,10);
  es('  la adicional con su imagen y nombre escapado',h4.includes('&lt;b&gt;NOCHE&lt;/b&gt;, ANA</div><b>ING. RESIDENTE</b>')&&(h4.match(/firmas\/a\.png/g)||[]).length===4,true);
  es('  la del trabajador va al final',/FIRMA DEL TRABAJADOR<\/b><\/div><\/div>/.test(h4),true);
  ev('_rhmQuitarExtra(0);');
  es('quitar una deja la otra',JSON.stringify(ev('_rhmExtras()')),'[{"pid":2,"fid":0}]');
  ev('_rhmQuitarExtra(0);');
  es('quitar la última limpia la lista',store['gdar_rhm_firmas'],'{"adm":11,"res":12}');

  console.log('\n== Pantalla nueva: guardia, buscador, orden ==');
  ev(`_rhmDesde='2026-09-02';_rhmHasta='2026-09-10';_rhmSoloDia=false;_rhmG='';_rhmQ='';_rhmFuera=new Set();`);
  const ids=()=>ev('_rhmOrden(_rhmVisibles()).map(x=>x.p.id).join()');
  es('todas: por guardia, salida y apellido',ids(),'2,1,3,7');
  ev(`_rhmG='B';`);es('botón Guardia B: solo la B',ids(),'7');
  ev(`_rhmG='';_rhmQ='rios';`);es('buscar por apellido (sin mayúsculas)',ids(),'2');
  ev(`_rhmQ='40000003';`);es('buscar por DNI',ids(),'3');
  ev(`_rhmQ='op. vol';`);es('buscar por cargo',ids(),'1');
  ev(`_rhmQ='';_rhmFuera.add(_rhmClave(1,'2026-09-03'));`);
  es('desmarcado no se imprime',ev('_rhmElegidos().map(x=>x.p.id).join()'),'2,3,7');
  ev(`_rhmG='A';`);es('  con la guardia A solo salen las marcadas de la A',ev('_rhmElegidos().map(x=>x.p.id).join()'),'2,3');
  ev(`_rhmG='';_rhmFuera=new Set();`);
  es('días libres 03/09 al 09/09 = 7',ev(`_rhmDias(_rhmBajadas('2026-09-03','2026-09-03')[0])`),7);
  es('día de la semana del retorno (10/09/2026 = jue)',ev(`_rhmDiaSem('2026-09-10')`),'jue');

  console.log('\n== Lista consolidada y vista previa ==');
  const lc=ev('_rhmListaDoc(_rhmOrden(_rhmLista()),false)');
  es('una tabla por guardia',lc.includes('GUARDIA A <span>· 3 personas')&&lc.includes('GUARDIA B <span>· 1 persona<'),true);
  es('  con columna de firma y nombre escapado',lc.includes('<th>FIRMA</th>')&&lc.includes('&lt;b&gt;NOCHE&lt;/b&gt;, ANA')&&!lc.includes('<b>NOCHE</b>'),true);
  es('  firmas al pie sin la del trabajador',lc.includes('Noelia Palomino')&&!lc.includes('FIRMA DEL TRABAJADOR'),true);
  es('  se imprime sola',lc.includes('window.print'),true);
  const lv=ev('_rhmListaDoc(_rhmOrden(_rhmLista()),true)');
  es('lista en vista previa: aviso y sin imprimir',lv.includes('Vista previa')&&!lv.includes('window.print'),true);
  const hv=ev(`_rhmDocumento(_rhmBajadas('2026-09-03','2026-09-03'),true)`);
  es('hoja en vista previa: aviso y sin imprimir',hv.includes('class="vp"')&&!hv.includes('window.print'),true);
  es('hoja normal se sigue imprimiendo sola',ev(`_rhmDocumento(_rhmBajadas('2026-09-03','2026-09-03'))`).includes('window.print'),true);

  console.log('\n== Observaciones ==');
  ev(`_rhmObs={};_rhmObsGen='';_rhmSinObs=false;`);
  const it1=`_rhmBajadas('2026-09-03','2026-09-03').find(x=>x.p.id===1)`;
  es('sin texto: la hoja lleva la línea diagonal',(h=>h.includes('<line ')&&!h.includes('OBSERVACIONES:'))(ev(`_rhmDocumento([${it1}])`)),true);
  ev(`_rhmObsGenSet('Bus de las 6:00');`);
  es('la general sale en quien no tiene propia',ev(`_rhmObsDe(${it1})`),'Bus de las 6:00');
  ev(`_rhmObsSet(_rhmClave(1,'2026-09-03'),'Regresa <antes>');`);
  es('la propia manda sobre la general',ev(`_rhmObsDe(${it1})`),'Regresa <antes>');
  const ho=ev(`_rhmDocumento([${it1}])`);
  es('  sale en el recuadro, escapada y sin diagonal',ho.includes('<b>OBSERVACIONES:</b> Regresa &lt;antes&gt;')&&!ho.includes('<line '),true);
  es('  en el original y en el cargo',(ho.match(/OBSERVACIONES:/g)||[]).length,2);
  ev(`_rhmObsSet(_rhmClave(1,'2026-09-03'),'   ');`);
  es('propia en blanco: vuelve a la general',ev(`_rhmObsDe(${it1})`),'Bus de las 6:00');
  ev(`_rhmObsSet(_rhmClave(1,'2026-09-03'),'x'.repeat(300));`);
  es('se corta en 240 letras',ev(`_rhmObsDe(${it1}).length`),240);
  ev(`_rhmObsSet(_rhmClave(1,'2026-09-03'),'Con permiso');_rhmObsGen='';`);
  ev(`_rhmReg=[];`);insertados=[];
  await ev(`_rhmNumerar([${it1}])`);
  es('se guarda con el N° al numerar',insertados.length&&insertados[insertados.length-1].observacion,'Con permiso');
  ev(`_rhmObs={};`);
  es('  y al recargar se lee de la hoja guardada',ev(`_rhmObsDe(${it1})`),'Con permiso');
  ev(`_rhmSinObs=true;_rhmReg=[];`);insertados.length=0;
  await ev(`_rhmNumerar([${it1}])`);
  es('sin la columna en la base: numera igual, sin observación','observacion' in (insertados[0]||{}),false);
  ev(`_rhmSinObs=false;_rhmObs={};_rhmObsGen='';`);

  console.log('\n== Segunda presentación (diseño moderno) ==');
  delete store['gdar_rhm_fmt'];
  es('sin elegir: formato clásico',ev('_rhmFmt()'),'hoja');
  ev(`_rhmFmtSet('moderna')`);es('se recuerda el diseño moderno',ev('_rhmFmt()'),'moderna');
  ev(`localStorage.setItem('gdar_rhm_fmt','raro')`);es('valor desconocido: vuelve al clásico',ev('_rhmFmt()'),'hoja');
  ev(`_rhmObs={};_rhmObsGen='';_rhmReg=[{id:1,personal_id:1,desde:'2026-09-03',numero:139}];`);
  const hm=ev(`_rhmDocModerno([${it1}])`);
  es('dos copias por página, CARGO solo en la segunda',(hm.match(/class="hm"/g)||[]).length===2&&(hm.match(/class="cargo"/g)||[]).length===1,true);
  es('  N°, nombre, DNI y guardia',hm.includes('<b>139</b>')&&hm.includes('FERNANDEZ AGUERO, ELY EMILIO')&&hm.includes('40000001'),true);
  es('  cargo, área, sistema · régimen y categoría',hm.includes('OP. VOLQUETE')&&hm.includes('PROYECTO R3')&&hm.includes('14X7 · ATIPICO')&&hm.includes('OBRERO'),true);
  es('  desde, hasta y retorno con el día',hm.includes('03/09/2026')&&hm.includes('09/09/2026')&&hm.includes('<i>jueves</i><b>10/09/2026</b>'),true);
  es('  motivo con 7 días',hm.includes('<b>DÍAS LIBRES</b><i>7 días</i>'),true);
  es('  solo DÍAS LIBRES marcado (en las dos copias)',(hm.match(/class="tm on"/g)||[]).length,2);
  es('  10 tipos de movimiento por copia',(hm.match(/class="tm/g)||[]).length,20);
  es('  firmas y la del trabajador',hm.includes('Noelia Palomino')&&hm.includes('Ing. Andrés Rodríguez')&&(hm.match(/FIRMA DEL TRABAJADOR/g)||[]).length===2,true);
  es('  sin subtítulo en empresa: usa la unidad',hm.includes('<p>UCHUCCHACUA - OYON</p>'),true);
  es('  pie con empresa y GDAR',hm.includes('ECOSERMO · Generado por el sistema GDAR'),true);
  ev(`EMPRESA.hojaMov.subtitulo='Unidad Minera X · Lima';`);
  es('  con subtítulo en empresa: lo usa',ev(`_rhmDocModerno([${it1}])`).includes('<p>Unidad Minera X · Lima</p>'),true);
  ev(`delete EMPRESA.hojaMov.subtitulo;_rhmObsSet(_rhmClave(1,'2026-09-03'),'Regresa <antes>');`);
  es('  observación escapada en las dos copias',(ev(`_rhmDocModerno([${it1}])`).match(/Regresa &lt;antes&gt;/g)||[]).length,2);
  es('  se imprime sola; en vista previa no',hm.includes('window.print')&&!ev(`_rhmDocModerno([${it1}],true)`).includes('window.print'),true);
  const s7=ev(`_rhmDocModerno(_rhmOrden(_rhmLista()))`);
  es('  nombre con etiquetas sale escapado',s7.includes('&lt;b&gt;NOCHE&lt;/b&gt;, ANA')&&!s7.includes('<b>NOCHE</b>'),true);
  ev(`_rhmObs={};_rhmFmtSet('hoja');`);

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exit(mal?1:0);
})();
