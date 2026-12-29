// Reembolsables B.S. · un registro nuevo nunca reemplaza a otro ya guardado
// (js/reembolsables_otros.js · _viaInsertar, _viaSave · js/importCsv.js)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

// La BASE tiene 1..12; esta pestaña cargó solo 1..10 (otra pestaña agregó 11 y 12)
let base=new Map(Array.from({length:12},(_,i)=>[i+1,{id:i+1,descripcion:'ORIGINAL '+(i+1)}]));
let upserts=0,inserts=0,fallaInsert=null,carrera=0;
const supa={
  from:()=>({
    select:()=>({order:()=>({limit:async()=>({data:[{id:Math.max(...base.keys())}],error:null})})}),
    insert:async row=>{
      inserts++;
      if(fallaInsert)return{error:fallaInsert};
      if(carrera>0){carrera--;const otro=Math.max(...base.keys())+1;base.set(otro,{id:otro,descripcion:'DE OTRA PESTAÑA'});}  // alguien ganó el número
      if(base.has(row.id))return{error:{code:'23505',message:'duplicate key'}};
      base.set(row.id,row);return{error:null};
    },
    upsert:async row=>{upserts++;base.set(row.id,row);return{error:null};}
  }),
  storage:{from:()=>({remove:async()=>({}),upload:async()=>({}),getPublicUrl:()=>({data:{publicUrl:''}})})}
};
const val={viaDesc:'ALMUERZO',viaCant:'2',viaPunit:'15',viaSerie:'e001',viaCorrel:'50',viaCod:'r04',viaProy:'P',viaMoneda:'SOLES',viaFecha:'2026-12-29',viaTipoCp:'FE',viaRuc:'1',viaProv:'X',viaCodif:'Lav',viaItemFac:'',viaUnd:'UND',viaTc:'0',viaEdp:'7',viaObs:''};
let aviso='',cerrado=0;
const ctx=vm.createContext({console,supa,SUPA_TABLES:{viaticos:'reembolsables_bbss'},toSnake:o=>({...o}),
  toast:(m,e)=>{aviso=(e?'✗ ':'')+m;},closeM:()=>{cerrado++;},rViaticos:()=>{},syncSheet:(a,r)=>supa.from().upsert(r),
  document:{getElementById:id=>id==='viaPdf'?{files:[]}:{value:val[id]??'',textContent:''},querySelectorAll:()=>[]},
  DB:{viaticos:Array.from({length:10},(_,i)=>({id:i+1,serie:'',correlativo:''})),nx:{via:11}}});
vm.runInContext(lee('js/reembolsables_otros.js'),ctx);
const ev=x=>vm.runInContext(x,ctx);

(async()=>{
  console.log('\n== Nuevo registro con la pestaña desactualizada ==');
  await ev('_viaEditId=null;_viaSave()');
  es('toma el siguiente libre de la BASE, no de la pestaña',ev('DB.viaticos[DB.viaticos.length-1].id'),13);
  es('  los registros 11 y 12 siguen intactos',base.get(11).descripcion+'|'+base.get(12).descripcion,'ORIGINAL 11|ORIGINAL 12');
  es('  se insertó (no upsert)',inserts+'/'+upserts,'1/0');
  es('  ítem de factura 01 y cierra el formulario',ev('DB.viaticos[DB.viaticos.length-1].itemFac')+' '+cerrado,'01 1');

  console.log('\n== Otra pestaña gana el número justo antes ==');
  carrera=1;inserts=0;
  await ev('_viaSave()');
  es('la base rechaza el repetido y reintenta con el siguiente',ev('DB.viaticos[DB.viaticos.length-1].id')+' tras '+inserts+' intentos','15 tras 2 intentos');
  es('  el de la otra pestaña sigue intacto',base.get(14).descripcion,'DE OTRA PESTAÑA');

  console.log('\n== Error de la base ==');
  fallaInsert={code:'42501',message:'permiso denegado'};const n0=ev('DB.viaticos.length');cerrado=0;
  await ev('_viaSave()');
  es('no agrega nada, avisa y deja el formulario abierto',(ev('DB.viaticos.length')-n0)+' '+/No se guardó: permiso denegado/.test(aviso)+' '+cerrado,'0 true 0');
  fallaInsert=null;

  console.log('\n== Doble clic ==');
  inserts=0;await Promise.all([ev('_viaSave()'),ev('_viaSave()')]);
  es('un solo registro',inserts,1);

  console.log('\n== Editar sigue igual ==');
  upserts=0;inserts=0;ev('_viaEditId=13');await ev('_viaSave()');
  es('editar actualiza el mismo ID (upsert), sin insertar',upserts+'/'+inserts+' id '+base.get(13).id,'1/0 id 13');

  console.log('\n== Importar CSV usa el alta segura ==');
  const csv=lee('js/importCsv.js');
  es('sin nidSeguro ni upsert para filas nuevas',/nidSeguro\('via'/.test(csv)||/supaUpsert\('viaticos'/.test(csv),false);
  es('  llama a _viaInsertar',/await _viaInsertar\(r\)/.test(csv),true);
  const H=lee('index.html');
  es('index carga reembolsables_otros antes que importCsv',H.indexOf('reembolsables_otros.js?v=')<H.indexOf('importCsv.js?v=')&&H.indexOf('importCsv.js?v=')>0,true);

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exitCode=mal?1:0;
})();
