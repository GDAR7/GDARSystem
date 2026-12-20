// Recrecimiento R3 · Corona 4416: geometría del plano SKT-UR-2026-PR-PCC-001,
// nombres de capa por dique, resumen (avance y cota alcanzada), guardado y
// solo lectura.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const SRC=fs.readFileSync(path.join(__dirname,'..','js','recCorona.js'),'utf8');
const pg={innerHTML:''},nodos={};let guardado=null,toasts=[],ro=false,renders=0;
const supa={from:t=>({select:async()=>({data:[{dique:'DP',elem:'CAP:C-09',estado:'lib',fecha:'2026-12-08'}],error:null}),
  upsert:async(r,o)=>{guardado={t,r,o};return{error:null};}})};
const ctx=vm.createContext({console,supa,CU:{codigo:'X',nombre:'Prueba'},today:()=>'2026-12-11',
  toast:(m,e)=>toasts.push((e?'ERR ':'')+m),isModuleReadOnly:k=>ro&&k==='recrecimiento',
  _recDique:'CA',rRecrecimiento:()=>{renders++;ctx._rcoRender(pg);},
  document:{getElementById:id=>id==='page-recrecimiento'?pg:(nodos[id]||null)}});
// La cabecera común vive en recrecimiento.js: se carga solo ese trozo
vm.runInContext((s=>s.match(/const _REC_DIQUES=\[[\s\S]*?\];/)[0]+'\n'+s.match(/const _REC_ICO=[\s\S]*?(?=\r?\nfunction rRecrecimiento)/)[0])(fs.readFileSync(path.join(__dirname,'..','js','recrecimiento.js'),'utf8')),ctx);
vm.runInContext(SRC,ctx,{filename:'recCorona.js'});
const ev=x=>vm.runInContext(x,ctx);

console.log('\n== Geometría del plano ==');
const E=dq=>ev(`_rcoElementos('${dq}')`);
const cap=dq=>E(dq).filter(e=>e.tipo==='CAP');
es('6 capas por dique',cap('DA').length,6);
es('espesores 0.30/0.75/0.30/0.75/0.30/0.60',cap('DA').map(e=>e.esp).join('/'),'0.3/0.75/0.3/0.75/0.3/0.6');
es('suman 3.00 m',cap('DA').reduce((s,e)=>s+e.esp,0).toFixed(2),'3.00');
es('niveles del plano',cap('DA').map(e=>e.z1.toFixed(2)).filter(z=>['4414.05','4415.10','4416.00'].includes(z)).join(','),'4414.05,4415.10,4416.00');
es('DA: C-57 … C-62',cap('DA').map(e=>e.nombre).join(' '),'C-57 C-58 C-59 C-60 C-61 C-62');
es('DI: C-08 … C-13',cap('DI').map(e=>e.nombre).join(' '),'C-08 C-09 C-10 C-11 C-12 C-13');
es('DP: C-09 … C-14',cap('DP').map(e=>e.nombre).join(' '),'C-09 C-10 C-11 C-12 C-13 C-14');
const sr=E('DA').filter(e=>e.tipo==='SR');
es('muro reforzado: 17 franjas',sr.length,17);
es('  C-1A … C-9',sr[0].nombre+' … '+sr[16].nombre,'C-1A … C-9');
es('  suman 3.00 m',sr.reduce((s,e)=>s+e.esp,0).toFixed(2),'3.00');
const cms=E('DA').filter(e=>e.tipo==='CMS');
es('CMS en las capas de 0.30 m',cms.map(e=>e.nombre+'@'+e.z0.toFixed(2)).join(' '),'CMS-1@4413.00 CMS-2@4414.05 CMS-3@4415.10');
es('  de 6.00 m de largo',cms.map(e=>(e.pts[1][0]-e.pts[0][0]).toFixed(2)).join(' '),'6.00 6.00 6.00');
es('corona de 8.00 m',(ev('_rcoXR(4416)')-ev('_rcoXL(4416)')).toFixed(2),'8.00');
es('zanja de anclaje 0.20 / 0.15 / 0.15',E('DA').filter(e=>e.tipo==='ZA').map(e=>e.esp).join(' / '),'0.2 / 0.15 / 0.15');
es('  de 4415.50 a la corona',E('DA').filter(e=>e.tipo==='ZA').map(e=>e.z0.toFixed(2)+'-'+e.z1.toFixed(2)).join(' '),'4415.50-4415.70 4415.70-4415.85 4415.85-4416.00');
const PT=E('DA').find(e=>e.tipo==='PT');
es('perfilado: del extremo de CMS-1 al de CMS-3',PT.pts.map(p=>p[0].toFixed(2)+'@'+p[1].toFixed(2)).join(' → '),'7.00@4413.00 → 10.15@4415.40');
es('30 elementos por dique (con el perfilado)',E('DP').length,30);
es('ninguna clave repetida',new Set(E('DP').map(e=>e.key)).size,30);
es('materiales',ev("_RCO_MAT.CAP+' | '+_RCO_MAT.SR+' | '+_RCO_MAT.CMS"),'Material común | Material selecto | Material selecto · geomalla uniaxial en la base');

console.log('\n== Resumen ==');
ev("_rcoDatos=[]");
es('sin registros: 0 % y cota 4413.00',ev("JSON.stringify(_rcoResumen('DP'))").includes('"pct":0,"cota":4413'),true);
ev("_rcoDatos=[{dique:'DP',elem:'CAP:C-09',estado:'lib'},{dique:'DP',elem:'CAP:C-10',estado:'lib'},{dique:'DP',elem:'CAP:C-11',estado:'lib'},{dique:'DP',elem:'CAP:C-13',estado:'lib'},{dique:'DP',elem:'CAP:C-12',estado:'ejec'},{dique:'DA',elem:'SR:C-1A',estado:'lib'}]");
const R=ev("_rcoResumen('DP')");
es('avance por espesor liberado (1.35+0.30)/3',R.pct,55);
es('cota alcanzada: se corta en la capa no liberada',R.cota,4414.35);
es('conteo de capas',R.cuenta.CAP.lib+'/'+R.cuenta.CAP.ejec+'/'+R.cuenta.CAP.total,'4/1/6');
es('los diques no se mezclan',ev("_rcoResumen('DA').cuenta.SR.lib+'/'+_rcoResumen('DA').cuenta.CAP.lib"),'1/0');

console.log('\n== Pantalla ==');
ev("_rcoDatos=null");ev("_rcoRender(page=document.getElementById('page-recrecimiento'))".replace('page=',''));
es('primero carga desde la tabla',/Cargando la corona/.test(pg.innerHTML),true);
setTimeout(async()=>{
  es('y luego dibuja',pg.innerHTML.includes('rd-tit">Corona 4416<'),true);
  es('el dique CA no tiene corona: abre en DA',ev('_rcoDique'),'DA');
  es('tarjetas de los 3 diques con borde de color',(pg.innerHTML.match(/border:2px solid #(06b6d4|f59e0b|10b981);border-radius:9px;padding/g)||[]).length,3);
  ev("_rcoSetDique('DP')");
  es('30 elementos que se pueden elegir',new Set((pg.innerHTML.match(/_rcoElegir\('[^']+'\)/g)||[])).size,30);
  es('el perfilado se dibuja como línea',/Perfilado de talud<\/text>/.test(pg.innerHTML),true);
  es('la capa liberada sale en verde',/C-09 DP<\/text>/.test(pg.innerHTML)&&pg.innerHTML.includes('fill="#bbf7d0"'),true);
  es('geomalla bajo las 3 CMS',(pg.innerHTML.match(/stroke="#1d4ed8"/g)||[]).length,3);

  console.log('\n== Guardar ==');
  ev("_rcoElegir('CAP:C-12')");
  es('abre el panel de la capa',pg.innerHTML.includes('rd-ptit">C-12 DP<'),true);
  es('  con su material',/Material común/.test(pg.innerHTML),true);
  ev("_rcoElegirEstado('lib')");
  nodos.rcoFecha={value:''};nodos.rcoNotas={value:' Protocolo 123 '};
  await ev('_rcoGuardar()');
  es('liberar sin fecha no se permite',toasts.pop(),'ERR Indique la fecha de liberación');
  nodos.rcoFecha.value='2026-12-10';
  await ev('_rcoGuardar()');
  es('guarda en rec_corona',guardado.t,'rec_corona');
  es('  una fila por dique y elemento',guardado.o.onConflict,'dique,elem');
  es('  con estado, fecha, notas y quién',[guardado.r.dique,guardado.r.elem,guardado.r.estado,guardado.r.fecha,guardado.r.notas,guardado.r.por].join('|'),'DP|CAP:C-12|lib|2026-12-10|Protocolo 123|Prueba');
  es('el resumen se actualiza al momento',ev("_rcoEstado('DP','CAP:C-12')+' · '+_rcoResumen('DP').cuenta.CAP.lib"),'lib · 2');
es('  la cota sigue cortada en C-10 (no liberada)',ev("_rcoResumen('DP').cota"),4413.3);
  ev("_rcoElegir('SR:C-1A')");ev("_rcoElegirEstado('pend')");nodos.rcoFecha={value:'2026-12-10'};nodos.rcoNotas={value:''};
  await ev('_rcoGuardar()');
  es('volver a pendiente borra la fecha',guardado.r.estado+'/'+guardado.r.fecha,'pend/null');

  ev("_rcoElegir('PT:perfilado')");ev("_rcoElegirEstado('ejec')");nodos.rcoFecha={value:'2026-12-11'};nodos.rcoNotas={value:''};
  await ev('_rcoGuardar()');
  es('el perfilado se marca como actividad',guardado.r.elem+'/'+guardado.r.estado,'PT:perfilado/ejec');
  es('  la línea toma el color de su estado',/stroke="#d97706" stroke-width="4.5"/.test(pg.innerHTML),true);

  console.log('\n== Programación ==');
  // hoy = vie 11/12/2026 → esta semana 07/12–13/12, próxima 14/12–20/12
  es('períodos',ev("_rcoPer='hoy';JSON.stringify(_rcoRangoPer())")+' '+ev("_rcoPer='sem';JSON.stringify(_rcoRangoPer())")+' '+ev("_rcoPer='prox';JSON.stringify(_rcoRangoPer())"),
    '["2026-12-11","2026-12-11"] ["2026-12-07","2026-12-13"] ["2026-12-14","2026-12-20"]');
  ev("_rcoSetPer('sem')");
  es('selector de período y botón Programar varios',/_rcoSetPer\('prox'\)/.test(pg.innerHTML)&&/Programar varios/.test(pg.innerHTML),true);
  ev("_rcoElegir('CAP:C-13')");
  es('el panel trae las fechas programadas',/id="rcoProgIni"/.test(pg.innerHTML)&&/id="rcoProgFin"/.test(pg.innerHTML),true);
  nodos.rcoFecha={value:''};nodos.rcoNotas={value:''};nodos.rcoProgIni={value:'2026-12-10'};nodos.rcoProgFin={value:'2026-12-09'};
  await ev('_rcoGuardar()');
  es('"hasta" antes de "desde" no se permite',toasts.pop(),'ERR La fecha "hasta" no puede ser antes de "desde"');
  nodos.rcoProgFin.value='';
  await ev('_rcoGuardar()');
  es('un solo día: hasta = desde',[guardado.r.prog_ini,guardado.r.prog_fin,guardado.r.prog_por,guardado.r.estado].join('|'),'2026-12-10|2026-12-10|Prueba|pend');
  es('pasó la fecha y no está liberada: atrasada',ev("_rcoAtrasado(_rcoReg('DP','CAP:C-13'))"),true);
  es('  se marca en rojo punteado',/stroke="#dc2626" stroke-width="2.2" stroke-dasharray="6 3"/.test(pg.innerHTML),true);
  es('  y figura en la lista con ⚠',/C-13 DP<\/b>[\s\S]{0,200}10\/12 ⚠/.test(pg.innerHTML),true);
  ev("_rcoElegir('CAP:C-13')");ev("_rcoElegirEstado('lib')");nodos.rcoFecha={value:'2026-12-11'};nodos.rcoProgIni={value:'2026-12-10'};nodos.rcoProgFin={value:'2026-12-10'};
  await ev('_rcoGuardar()');
  es('liberar sin cambiar la programación no la reenvía',('prog_ini' in guardado.r)+' · '+ev("_rcoReg('DP','CAP:C-13').prog_ini"),'false · 2026-12-10');
  es('  liberada ya no está atrasada, pero cuenta en el período',ev("_rcoAtrasado(_rcoReg('DP','CAP:C-13'))")+' · '+/liberado 1\/1/.test(pg.innerHTML),'false · true');

  console.log('\n== Programar varios ==');
  ev("_rcoSetPer('prox');_rcoMultiIniciar()");
  es('entra en modo marcar',/Marcando… \(0\)/.test(pg.innerHTML)&&/Programar varios · DP/.test(pg.innerHTML),true);
  ev("_rcoElegir('SR:C-1A');_rcoElegir('SR:C-1B');_rcoElegir('PT:perfilado');_rcoElegir('SR:C-1B')");
  es('clic marca y desmarca',ev('[..._rcoMulti].join()'),'SR:C-1A,PT:perfilado');
  es('  las fechas vienen con el período elegido',/value="2026-12-14"[\s\S]*value="2026-12-20"/.test(pg.innerHTML),true);
  nodos.rcoProgIni={value:'2026-12-14'};nodos.rcoProgFin={value:'2026-12-16'};
  await ev('_rcoGuardarProgVarios(false)');
  es('guarda todos de una vez',Array.isArray(guardado.r)&&guardado.r.map(r=>r.elem+':'+r.prog_ini+'→'+r.prog_fin).join(' '),'SR:C-1A:2026-12-14→2026-12-16 PT:perfilado:2026-12-14→2026-12-16');
  es('  sin cambiar el estado de cada uno',guardado.r.map(r=>r.estado).join(),'pend,ejec');
  es('  y sale del modo marcar',ev('_rcoMulti'),null);
  es('próxima semana: los dos programados',ev("_rcoProgramados(_rcoRangoPer()).filter(x=>x.en).map(x=>x.e.key).sort().join()"),'PT:perfilado,SR:C-1A');
  es('  con borde azul punteado',/stroke="#1d4ed8" stroke-width="1.6" stroke-dasharray="6 3"/.test(pg.innerHTML)&&/stroke="#1d4ed8" stroke-width="11"/.test(pg.innerHTML),true);
  ev("_rcoSetPer('sem')");
  es('esta semana: ya no aparecen',ev("_rcoProgramados(_rcoRangoPer()).some(x=>x.e.key==='SR:C-1A')"),false);
  ev("_rcoMultiIniciar();_rcoElegir('SR:C-1A')");
  await ev('_rcoGuardarProgVarios(true)');
  es('Quitar borra la programación',guardado.r[0].prog_ini+'/'+ev("_rcoReg('DP','SR:C-1A').prog_ini"),'null/null');
  // Sin el SQL nuevo, el aviso dice qué ejecutar
  const supaBien=ctx.supa;
  ctx.supa={from:()=>({upsert:async()=>({error:{message:'Could not find the \'prog_ini\' column of \'rec_corona\''}})})};
  ev("_rcoMultiIniciar();_rcoElegir('ZA:ZA-C1')");nodos.rcoProgIni={value:'2026-12-12'};nodos.rcoProgFin={value:''};
  await ev('_rcoGuardarProgVarios(false)');
  es('si falta la columna, avisa qué SQL correr',toasts.pop(),'ERR Falta ejecutar sql/rec_corona_prog.sql en Supabase para guardar la programación.');
  ctx.supa=supaBien;ev('_rcoMultiIniciar()');
  es('la impresión trae la columna Programado',/<th>Programado<\/th>/.test(SRC.replace(/\n/g,'')),true);
  es('el SQL agrega las 3 columnas sin borrar nada',(()=>{const q=fs.readFileSync(path.join(__dirname,'..','sql','rec_corona_prog.sql'),'utf8');
    return ['prog_ini date','prog_fin date','prog_por text'].every(c=>q.includes('add column if not exists '+c))&&!/drop |delete /i.test(q);})(),true);

  console.log('\n== Solo lectura ==');
  ro=true;guardado=null;ev("_rcoElegir('CAP:C-13')");
  es('sin botón Guardar',/_rcoGuardar\(\)/.test(pg.innerHTML),false);
  es('lo avisa',/Solo lectura/.test(pg.innerHTML),true);
  await ev('_rcoGuardar()');
  es('y no guarda aunque se fuerce',guardado,null);
  es('textos raros no rompen el HTML',ev(`_rcoH('<b>"x"')`),'&lt;b&gt;&quot;x&quot;');

  console.log('\n'+(mal?'✗ '+mal+' FALLAS':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
  process.exit(mal?1:0);
},30);
