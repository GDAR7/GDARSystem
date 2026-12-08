// Configuración · Revisión del sistema: reglas, «Está bien», fallas de lectura
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const lee=f=>fs.readFileSync(R+f,'utf8');
const F='2026-12-02';
const pt=(id,eq_id,fecha,turno,hr_ini,hr_fin,km_ini,km_fin)=>({id,eq_id,fecha,turno,op:'OP <b>'+id,hr_ini,hr_fin,km_ini,km_fin});
const T={
  personal:[{id:1,dni:'111',ape:'ROJAS',nom:'ANA',est:'Activo'},{id:2,dni:'222',ape:'DIAZ',nom:'LUZ',est:'Activo'},{id:3,dni:'111',ape:'ROJAS',nom:'A.',est:'Inactivo'},{id:4,dni:'',ape:'X',nom:'Y'},{id:5,dni:null,ape:'Z',nom:'W'}],
  tareaje:[{id:1,personal_id:1,fecha:F,tipo:'TD'},{id:2,personal_id:1,fecha:F,tipo:'DL'},{id:3,personal_id:2,fecha:F,tipo:'F'},
    {id:4,personal_id:4,fecha:F,tipo:'TN'},{id:5,personal_id:4,fecha:F,tipo:'TN'},{id:6,personal_id:5,fecha:'2026-01-01',tipo:'TN'},{id:7,personal_id:5,fecha:'2026-01-01',tipo:'TN'}],
  asistencia:[{id:1,personal_id:1,fecha:F,hora_entrada:'05:50'},{id:2,personal_id:2,fecha:F,hora_entrada:'05:51'},{id:3,personal_id:5,fecha:F,hora_entrada:'19:00'},{id:4,personal_id:5,fecha:F,hora_entrada:'19:05'},{id:5,personal_id:3,fecha:F,hora_entrada:null}],
  equipos:[{id:1,codigo:'VOL-1',tipo:'Línea Blanca'},{id:2,codigo:'GEN-1',tipo:'Equipos Menores'},{id:3,codigo:'CAM-1',tipo:'Vehículo Menor'},{id:4,codigo:'CAG-2',tipo:'Línea Blanca'},{id:5,codigo:'RET-1',tipo:'Línea Amarilla'}],
  partes:[pt(10,1,F,'DIA',3820,3821,100,117),pt(11,1,F,'DIA',3821,3828,117,185),                 // relevo normal
    pt(20,2,'2026-12-01','DIA',100,124),pt(21,2,F,'DIA',124,148),                                // generador de 24 h
    pt(30,3,'2026-12-01','NOCHE',26370,0,500,580),pt(31,3,F,'NOCHE',99999,0,580,650),            // menor: horómetro no cuenta
    pt(40,4,'2026-11-18','DIA',3780,3790.3,32700,32786),pt(41,4,F,'DIA',6345.5,0,36766.5+4000,0),// la cisterna
    pt(50,5,F,'DIA',3682.3,3689.1),pt(51,5,F,'DIA',3682.3,3689.1),pt(52,5,F,'NOCHE',3689.1,3705)],
  reembolsables_bbss:[{id:1,fecha:F,ruc:'20',proveedor:'P',serie:'F1',correlativo:'1',descripcion:'Examen',importe:10},{id:2,fecha:F,ruc:'20',proveedor:'P',serie:'F1',correlativo:'1',descripcion:'examen ',importe:10},{id:3,fecha:F,ruc:'20',proveedor:'P',serie:'F1',correlativo:'1',descripcion:'Otro',importe:10}],
  revision_ok:[]};
let caida='',rangos=[];const avisos=[],editados=[],paginas=[];
function q(t){let a=(T[t]||[]).slice(),op='',fila=null;
  const err=()=>caida===t?{message:'Failed to fetch'}:(t==='revision_ok'&&caida==='tabla'?{code:'PGRST205',message:'x'}:null);
  const o={select:()=>o,order:()=>o,gte:(c,v)=>{a=a.filter(r=>r[c]>=v);return o;},lte:(c,v)=>{a=a.filter(r=>r[c]<=v);return o;},
    range:async(d,h)=>{rangos.push(t+d);return err()?{data:null,error:err()}:{data:a.slice(d,h+1),error:null};},
    upsert:f=>{op='u';fila=f;return o;},delete:()=>{op='d';return o;},eq:(c,v)=>{a=a.filter(r=>r[c]===v);return o;},
    then:(si,no)=>{if(op==='u'){T[t].push(fila);a=[fila];}if(op==='d')T[t]=T[t].filter(r=>!a.includes(r));return Promise.resolve({data:a,error:err()}).then(si,no);}};
  return o;}
const pg={innerHTML:''},campos={};
const ctx={console:{...console,warn(){}},supa:{from:q},CU:{codigo:'EIBEL25',nombre:'Admin'},toast:m=>avisos.push(m),
  DB:{personal:T.personal,partes:[{id:41},{id:50}],tareaje:[]},toCamel:r=>({id:r.id,personalId:r.personal_id,fecha:r.fecha,tipo:r.tipo}),
  editParte:id=>editados.push(id),setPage:p=>paginas.push(p),tarDuplicados:()=>paginas.push('🧹'),fltTareaje(){},_tarModo:'rango',_tdupSoloMes:false,
  document:{getElementById:id=>id==='page-revisionSistema'?pg:(campos[id]=campos[id]||{value:''})}};
vm.createContext(ctx);vm.runInContext(lee('js/revisionSistema.js'),ctx);
const ev=s=>vm.runInContext(s,ctx);
const n=()=>JSON.parse(ev('JSON.stringify(Object.fromEntries(Object.entries(_rvs.casos).map(([k,v])=>[k,v.length])))'));
const det=(k,i)=>ev(`_rvs.casos.${k}[${i||0}].det`);

(async()=>{
  ev('rRevisionSistema()');
  es('al abrir no revisa sola: espera el botón',[/Revisar/.test(pg.innerHTML),rangos.length],[true,0]);
  ev(`_rvs.desde='2026-12-01';_rvs.hasta='2026-12-05'`);
  await ev('_rvsRevisar()');
  es('casos por regla',n(),{tarDup:2,asiDup:1,sinTareo:1,noObra:1,parDup:1,salto:1,horas:1,dni:1,reemb:1});
  es('tareo con tipos distintos va primero',det('tarDup'),'TD y DL · tipos distintos: hay que elegir cuál vale');
  es('entrada con falta',det('noObra'),'Entrada 05:51 · tareo F');
  es('relevo normal no es duplicado; lecturas iguales sí',ev('_rvs.casos.parDup[0].quien'),'RET-1');
  es('cisterna: horómetro y km en un solo caso',[ev('_rvs.casos.salto[0].quien'),/6345\.5 h.*km/.test(det('salto'))],['CAG-2',true]);
  es('  el generador de 24 h y el vehículo menor no salen',ev("_rvs.casos.salto.concat(_rvs.casos.horas).some(c=>/GEN|CAM/.test(c.quien))"),false);
  es('15.9 h en un turno sí sale',/15\.9 h en un solo parte/.test(det('horas')),true);
  es('DNI vacíos no cuentan como repetidos',ev('_rvs.casos.dni[0].quien'),'DNI 111');

  console.log('\n== Pantalla y «Está bien» ==');
  ev("_rvsSet('sel','parDup')");
  es('escapa el texto de los registros',[/OP <b>/.test(pg.innerHTML),/OP &lt;b&gt;50/.test(pg.innerHTML)],[false,true]);
  await ev('_rvsMarcar(0,true)');
  es('se guarda y sale de pendientes',[T.revision_ok.length,/Sin casos pendientes/.test(pg.innerHTML)],[1,true]);
  await ev('_rvsRevisar()');
  es('al revisar de nuevo sigue fuera',/Sin casos pendientes/.test(pg.innerHTML),true);
  T.partes.find(p=>p.id===51).hr_fin=3690;await ev('_rvsRevisar()');
  es('si el parte cambia, vuelve a salir',/Sin casos pendientes/.test(pg.innerHTML),false);
  T.partes.find(p=>p.id===51).hr_fin=3689.1;await ev('_rvsRevisar()');
  ev("_rvsSet('verOk',true)");await ev('_rvsMarcar(0,false)');
  es('quitar la marca lo devuelve',T.revision_ok.length,0);

  console.log('\n== Ir al registro ==');
  ev('_rvsIr(0,0)');es('abre el parte',editados,[50]);
  ev('_rvsIr(0,1)');es('parte que no está cargado: avisa',[editados.length,/Actualizar/.test(avisos.pop())],[1,true]);
  ev("_rvsSet('sel','tarDup');_rvsIr(0)");await new Promise(r=>setTimeout(r,5));
  es('tareo duplicado: mes, persona y ventana 🧹',[paginas,campos.tareMes.value,campos.tareBuscar.value,ctx._tarModo],[['tareaje','🧹'],'2026-12','ROJAS','mes']);
  es('  con el día fresco de la base',ctx.DB.tareaje.length,5);

  console.log('\n== Cuando algo falla ==');
  caida='asistencia';await ev('_rvsRevisar()');
  es('lo no leído sale «?», nunca «✓ 0»',[(pg.innerHTML.match(/>\?</g)||[]).length,/No se pudo leer: <b>Asistencia/.test(pg.innerHTML)],[3,true]);
  caida='tareaje';await ev('_rvsRevisar()');
  es('sin tareaje no acusa a todos de «sin tareo»',(pg.innerHTML.match(/>\?</g)||[]).length,3);
  caida='tabla';await ev('_rvsRevisar()');
  es('sin el SQL revisa igual y lo avisa',[n().parDup,/revision_sistema\.sql/.test(pg.innerHTML)],[1,true]);
  caida='';T.tareaje=Array.from({length:1001},(_,i)=>({id:i+1,personal_id:i+1,fecha:F,tipo:'TD'}));rangos=[];await ev('_rvsRevisar()');
  es('lee más de 1000 filas',rangos.includes('tareaje1000'),true);
  ctx.CU.codigo='IVA_VE';rangos=[];ev('rRevisionSistema()');await ev('_rvsRevisar()');
  es('otro usuario: ni ve ni lee',[/solo para el administrador/.test(pg.innerHTML),rangos.length],[true,0]);

  console.log('\n== Conexión ==');
  const H=lee('index.html');
  es('página y script',[/id="page-revisionSistema"/.test(H),/js\/revisionSistema\.js\?v=\d+/.test(H)],[true,true]);
  es('ruta y menú',[/revisionSistema:rRevisionSistema/.test(lee('js/utils.js')),/configuracion:\{[^}]*\n\s*modules:\[[^\n]*key:'revisionSistema'/.test(lee('js/config.js'))],[true,true]);
  es('la pantalla solo escribe en revision_ok',(lee('js/revisionSistema.js').match(/\.(upsert|delete|insert|update)\(/g)||[]).length,2);
  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);process.exitCode=mal?1:0;
})();
