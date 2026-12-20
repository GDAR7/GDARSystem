// Recrecimiento R3 · Corona 4416 · liberaciones parciales: tramos liberados por
// progresiva con su área (m²) y cota (tabla rec_corona_lib).
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const SRC=fs.readFileSync(path.join(__dirname,'..','js','recCorona.js'),'utf8');
const pg={innerHTML:''},nodos={};let toasts=[],ro=false,falta=false,insertado=null,borrado=null,resp=true,nid=50;
const TAB={rec_corona:[{dique:'DP',elem:'CAP:C-09',estado:'lib',fecha:'2026-12-08'},{dique:'DP',elem:'CAP:C-13',estado:'lib',fecha:'2026-12-15'}],
  rec_corona_lib:[{id:1,dique:'DP',elem:'CAP:C-12',prog_ini:672,prog_fin:797,area:1329.861,cota:4415.10,fecha:'2026-12-16',por:'QA'},
    {id:2,dique:'DP',elem:'CAP:C-13',prog_ini:0,prog_fin:100,area:500,cota:4415.4,fecha:'2026-12-10'}]};
const supa={from:t=>({
  select:async()=>falta&&t==='rec_corona_lib'?{data:null,error:{message:'relation "public.rec_corona_lib" does not exist'}}:{data:TAB[t].map(x=>({...x})),error:null},
  insert:r=>({select:()=>({single:async()=>{insertado=r;return falta?{data:null,error:{message:'relation "rec_corona_lib" does not exist'}}:{data:{...r,id:nid++},error:null};}})}),
  delete:()=>({eq:async(k,v)=>{borrado=v;return{error:null};}}),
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
es('lista el tramo',/0\+672\.00 → 0\+797\.00/.test(txt())&&/1,329\.86 m² · Cota 4415\.10/.test(txt()),true);
es('total y largo',/Total liberado 1,329\.86 m² · 1 tramo · 125\.00 m de progresiva/.test(txt()),true);
es('cota propuesta = tope de la capa',/id="rcoLibCota"[^>]*value="4415\.10"/.test(pg.innerHTML),true);

console.log('\n== Agregar ==');
llenar('0+797.00','0+900.00','1100.5','4415.10');toasts=[];ev('_rcoLibAgregar()');await espera();
es('guarda progresivas, área y cota',JSON.stringify([insertado.prog_ini,insertado.prog_fin,insertado.area,insertado.cota,insertado.fecha,insertado.elem]),'[797,900,1100.5,4415.1,"2026-12-18","CAP:C-12"]');
es('  suma al total',/Total liberado 2,430\.36 m² · 2 tramos · 228\.00 m/.test(txt()),true);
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

console.log('\n== Borrar ==');
ev('_rcoLibBorrar(1)');await espera();
es('borra el tramo pedido',borrado+'|'+ev("_rcoLibDe('DP','CAP:C-12').length"),'1|2');

console.log('\n== Solo lectura y tabla faltante ==');
ro=true;ev('rRecrecimiento()');
es('solo lectura: sin formulario ni papelera',/rcoLibIni|_rcoLibBorrar/.test(pg.innerHTML),false);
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
