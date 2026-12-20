// Recrecimiento R3 · Corona 4416 · liberaciones parciales: tramos liberados por
// progresiva con su área (m²) y cota (tabla rec_corona_lib).
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const SRC=fs.readFileSync(path.join(__dirname,'..','js','recCorona.js'),'utf8');
const pg={innerHTML:''},nodos={};let toasts=[],ro=false,falta=false,insertado=null,borrado=null,resp=true,nid=50,editado=null,quitado=false;
const TAB={rec_corona:[{dique:'DP',elem:'CAP:C-09',estado:'lib',fecha:'2026-12-08'},{dique:'DP',elem:'CAP:C-13',estado:'lib',fecha:'2026-12-15'}],
  rec_corona_lib:[{id:1,dique:'DP',elem:'CAP:C-12',prog_ini:672,prog_fin:797,area:1329.861,cota:4415.10,fecha:'2026-12-16',por:'QA'},
    {id:2,dique:'DP',elem:'CAP:C-13',prog_ini:0,prog_fin:100,area:500,cota:4415.4,fecha:'2026-12-10'}]};
const supa={from:t=>({
  select:async()=>falta&&t==='rec_corona_lib'?{data:null,error:{message:'relation "public.rec_corona_lib" does not exist'}}:{data:TAB[t].map(x=>({...x})),error:null},
  insert:r=>({select:()=>({single:async()=>{insertado=r;return falta?{data:null,error:{message:'relation "rec_corona_lib" does not exist'}}:{data:{...r,id:nid++},error:null};}})}),
  delete:()=>({eq:async(k,v)=>{borrado=v;return{error:null};}}),
  update:d=>({eq:(k,v)=>({select:async()=>{editado=d;return{data:quitado?[]:[{id:v}],error:null};}})}),
  upsert:async()=>({error:null})})};
const ctx=vm.createContext({console,supa,CU:{codigo:'X',nombre:'Prueba'},today:()=>'2026-12-18',confirm:()=>resp,
  toast:(m,e)=>toasts.push((e?'ERR ':'')+m),isModuleReadOnly:k=>ro&&k==='recrecimiento',
  _recDique:'DP',rRecrecimiento:()=>ctx._rcoRender(pg),
  document:{getElementById:id=>id==='page-recrecimiento'?pg:(nodos[id]||null)}});
// La cabecera común vive en recrecimiento.js: se carga solo ese trozo
vm.runInContext((s=>s.match(/const _REC_DIQUES=\[[\s\S]*?\];/)[0]+'\n'+s.match(/const _REC_ICO=[\s\S]*?(?=\r?\nfunction rRecrecimiento)/)[0])(fs.readFileSync(path.join(__dirname,'..','js','recrecimiento.js'),'utf8')),ctx);
vm.runInContext(SRC,ctx,{filename:'recCorona.js'});
const ev=x=>vm.runInContext(x,ctx);
const espera=()=>new Promise(r=>setTimeout(r,20));
const txt=()=>pg.innerHTML.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
const llenar=(a,b,ar,c)=>{nodos.rcoLibIni={value:a};nodos.rcoLibFin={value:b};nodos.rcoLibArea={value:ar};nodos.rcoLibCota={value:c};};

(async()=>{
console.log('\n== Progresivas ==');
es('0+672.00 → 672',ev("_rcoProgLee('0+672.00')"),672);
es('1+005.5 → 1005.5',ev("_rcoProgLee(' 1+005,5 ')"),1005.5);
es('672 a secas',ev("_rcoProgLee('672')"),672);
es('texto inválido',isNaN(ev("_rcoProgLee('abc')")),true);
es('672 → 0+672.00',ev('_rcoProgFmt(672)'),'0+672.00');
es('1005.5 → 1+005.50',ev('_rcoProgFmt(1005.5)'),'1+005.50');

console.log('\n== Carga y dibujo ==');
ev('rRecrecimiento()');await espera();
es('lee los tramos',ev('_rcoLib.length'),2);
es('C-12 DP tiene liberación parcial',ev("_rcoParcial('DP','CAP:C-12')"),true);
es('  una capa ya Liberada no cuenta como parcial',ev("_rcoParcial('DP','CAP:C-13')"),false);
es('rayado en el dibujo',(pg.innerHTML.match(/fill="url\(#rcoRayas\)"/g)||[]).length,1);
es('  con los m² en la capa',/◑ 1,329\.86 m² liberados/.test(pg.innerHTML),true);
es('leyenda',/Liberación parcial/.test(txt()),true);
es('tarjeta del dique',/◑ 1 con liberación parcial/.test(txt()),true);
es('lista de capas',/◑ 1,329\.86 m²/.test(txt()),true);

console.log('\n== Panel del elemento ==');
ev("_rcoElegir('CAP:C-12')");
es('lista el tramo',/0\+672\.00 → 0\+797\.00/.test(txt())&&/Cota 4415\.10 · .*1,329\.86 m²/.test(txt()),true);
es('total y largo',/1 tramo .*Área 1,329\.86 m² .*Progresiva 125\.00 m/.test(txt()),true);
es('cota propuesta = tope de la capa',/id="rcoLibCota"[^>]*value="4415\.10"/.test(pg.innerHTML),true);

console.log('\n== Agregar ==');
llenar('0+797.00','0+900.00','1100.5','4415.10');toasts=[];ev('_rcoLibAgregar()');await espera();
es('guarda progresivas, área y cota',JSON.stringify([insertado.prog_ini,insertado.prog_fin,insertado.area,insertado.cota,insertado.fecha,insertado.elem]),'[797,900,1100.5,4415.1,"2026-12-18","CAP:C-12"]');
es('  suma al total',/2 tramos .*Área 2,430\.36 m² .*Progresiva 228\.00 m/.test(txt()),true);
es('  el panel sigue abierto',ev('_rcoSel'),'CAP:C-12');
insertado=null;llenar('0+900','0+850','10','4415.1');ev('_rcoLibAgregar()');await espera();
es('hasta menor que desde: no guarda',insertado,null);
llenar('x','0+850','10','4415.1');ev('_rcoLibAgregar()');await espera();
es('progresiva inválida: no guarda',insertado,null);
llenar('0+950','0+990','','4415.1');ev('_rcoLibAgregar()');await espera();
es('sin área: no guarda',insertado,null);
llenar('0+950','0+990','5','3000');ev('_rcoLibAgregar()');await espera();
es('cota fuera de rango: no guarda',insertado,null);
resp=false;llenar('0+880','0+950','50','4415.1');ev('_rcoLibAgregar()');await espera();
es('se cruza con otro tramo y dice que no: no guarda',insertado,null);
resp=true;ev('_rcoLibAgregar()');await espera();
es('  si confirma, guarda',insertado&&insertado.prog_ini,880);

console.log('\n== Editar un tramo ==');
const edita=o=>{const x=ev('_rcoLib.find(t=>+t.id===_rcoLibEd)');const b={Ini:ev('_rcoProgFmt')(x.prog_ini),Fin:ev('_rcoProgFmt')(x.prog_fin),Area:x.area,Cota:x.cota,Esp:x.espesor||0.75,Fecha:x.fecha,Sit:x.condicion||'Aprobado',...o};Object.keys(b).forEach(k=>nodos['rcoEd'+k]={value:String(b[k])});editado=null;toasts=[];ev('_rcoLibGuardarEd()');return espera();};
ev("_rcoLib.push({id:90,dique:'DP',elem:'CAP:C-12',prog_ini:100,prog_fin:200,area:1000,cota:4415.1,fecha:'2026-12-17',codigo:'MT-9',espesor:0.75,volumen:760,estatus:'OPEN',condicion:'Pendiente'});_rcoLibEditar(90)");
es('el lápiz abre sus datos en el mismo lugar',['id="rcoEdIni" class="rd-inp rd-mono" value="0+100.00"','<option selected>Pendiente</option>'].every(x=>pg.innerHTML.includes(x))&&!pg.innerHTML.includes('rcoLibIni'),true);
await edita({});es('sin cambios: no escribe y cierra',editado+' '+ev('_rcoLibEd'),'null null');
ev('_rcoLibEditar(90)');await edita({Sit:'Aprobado'});
es('aprobar: pasa a liberado y respeta el volumen',JSON.stringify([editado.estatus,editado.condicion,'volumen' in editado])+ev("_rcoLibSum(_rcoLibDe('DP','CAP:C-12'),0.75).revN"),'["CLOSED","Aprobado",false]0');
ev('_rcoLibEditar(90)');await edita({Area:'1200,5',Fin:'210'});
es('área con coma: recalcula el volumen',[editado.area,editado.prog_fin,editado.volumen,'estatus' in editado].join(),'1200.5,210,900.375,false');
ev('_rcoLibEditar(90)');
await edita({Fin:'0+090'});es('progresiva al revés: no guarda',editado,null);
await edita({Fecha:'2026-12-25'});es('fecha futura: no guarda',editado,null);
await edita({Esp:'0'});es('espesor cero: no guarda',editado,null);
resp=false;await edita({Fin:'0+700'});es('se cruza y dice que no: no guarda',editado,null);resp=true;
quitado=true;await edita({Area:5});es('si otro usuario lo borró, avisa',toasts[0],'ERR Ese tramo ya no existe: pulse Actualizar');quitado=false;
ev("_rcoElegir('CAP:C-12')");es('al elegir otra capa se cierra la edición',ev('_rcoLibEd'),null);
ev('_rcoLib=_rcoLib.filter(x=>x.id!==90)');

console.log('\n== Borrar ==');
ev('_rcoLibBorrar(1)');await espera();
es('borra el tramo pedido',borrado+'|'+ev("_rcoLibDe('DP','CAP:C-12').length"),'1|2');

console.log('\n== Solo lectura y tabla faltante ==');
ro=true;ev('rRecrecimiento()');
es('solo lectura: sin formulario ni papelera',/rcoLibIni|_rcoLibBorrar|_rcoLibEditar/.test(pg.innerHTML),false);
es('  pero ve los tramos',/0\+797\.00 → 0\+900\.00/.test(txt()),true);
ro=false;falta=true;ev('_rcoDatos=null;rRecrecimiento()');await espera();
es('sin la tabla la corona funciona y avisa',/Falta ejecutar sql\/rec_corona_lib\.sql/.test(txt())&&/C-12 DP/.test(txt()),true);
es('sin NaN ni undefined',/NaN|undefined/.test(pg.innerHTML),false);

console.log('\n== Impresión ==');
falta=false;ev('_rcoDatos=null;rRecrecimiento()');await espera();
let w='';ctx.window={open:()=>({document:{open(){},write(h){w+=h;},close(){}}})};
ev('_rcoImprimir()');
es('A3 con la columna y el tramo',/Liberado parcial \(progresivas/.test(w)&&/0\+672\.00–0\+797\.00 · 1,329\.86 m² · 4415\.10/.test(w),true);

const sql=fs.readFileSync(path.join(__dirname,'..','sql','rec_corona_lib.sql'),'utf8');
es('SQL con progresivas, área y cota',/prog_ini\s+numeric/.test(sql)&&/area\s+numeric/.test(sql)&&/cota\s+numeric/.test(sql),true);
console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
})();
