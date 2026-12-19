// Ficha del trabajador: fecha de cese (columna f_cese, sql/personal_fecha_cese.sql)
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+g+(b?'':'  (esperado '+e+')'));};
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
const campos={};let aviso='',enviado=null;
const ctx=vm.createContext({console,
  document:{getElementById:id=>/^w[A-Z]/.test(id)?(campos[id]=campos[id]||{value:'',style:{}}):null,
    querySelector:()=>({textContent:''}),querySelectorAll:()=>[]},
  localStorage:{getItem:()=>null,setItem(){}},toast:m=>{aviso=m;},openM(){},closeM(){},today:()=>'2026-12-19',
  nid:()=>99,syncSheet:(a,d)=>{enviado={...d};},DB:{personal:[],tareaje:[],proyectos:[]}});
vm.runInContext('let _editPersonalId=null;\n'+fs.readFileSync(path.join(R,'js/personal.js'),'utf8')
  +'\nrPersonal=function(){};_refrescarTareajeSiActivo=function(){};_poblarProyPersonal=function(){};perGoTab=function(){};',ctx);
const P=()=>ctx.DB.personal[0];
const carga=x=>{ctx.DB.personal=[{id:1,dni:'40123456',ape:'PEREZ',nom:'JUAN',ing:'2026-05-20',est:'Activo',...x}];enviado=null;aviso='';ctx.openPersonalEdit(1);};

console.log('\n== Formulario ==');
es('un solo input de fecha',(html.match(/id="wFCese" type="date"/g)||[]).length,1);
es('en la pestaña Datos',html.indexOf('id="wFCese"')<html.indexOf('id="perP1"'),true);

console.log('\n== Con la columna en Supabase ==');
carga({fCese:'2026-12-31'});
es('abre con la fecha guardada',campos.wFCese.value,'2026-12-31');
ctx.gPersonal();es('se envía',enviado.fCese,'2026-12-31');
es('cese futuro: sin aviso de estado',aviso,'Trabajador actualizado');
carga({fCese:''});campos.wFCese.value='2026-12-15';ctx.gPersonal();
es('se guarda en la ficha',P().fCese,'2026-12-15');
es('no cambia el estado solo',P().est,'Activo');
es('avisa que sigue Activo',aviso.includes('revise el Estado'),true);
carga({fCese:'2026-12-15'});campos.wFCese.value='';ctx.gPersonal();
es('se puede borrar (reingreso)',enviado.fCese,'');
carga({fCese:''});campos.wFCese.value='2026-05-19';ctx.gPersonal();
es('rechaza cese antes del ingreso',enviado===null&&aviso.includes('antes de la fecha de ingreso'),true);
ctx.openPersonalNew();es('trabajador nuevo: vacía',campos.wFCese.value,'');

console.log('\n== Sin la columna todavía ==');
carga({});ctx.gPersonal();
es('la ficha se guarda igual',!!enviado,true);
es('sin enviar fCese','fCese' in enviado,false);
carga({});campos.wFCese.value='2026-12-15';ctx.gPersonal();
es('con fecha: avisa del SQL y no guarda',enviado===null&&aviso.includes('personal_fecha_cese.sql'),true);

console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
