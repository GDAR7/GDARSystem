// Avance MT · Origen → Destino: filtro por destino (uno o varios). Totales,
// porcentajes y Excel deben salir solo de lo que queda a la vista.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const SRC=fs.readFileSync(path.join(__dirname,'..','js','avanceMT.js'),'utf8');
const V=(origen,destino,material,cant)=>({origen,destino,material,cant});
const DB={equipos:[],tramos:[],partes:[
  {fecha:'2026-12-04',turno:'Día',viajes:[V('C. Huantajalla','C. Huantajalla','MATERIAL SELECTO',21),V('C. Huantajalla','R3 - Dique intermedio','MATERIAL COMUN',100),V('Mesa de plata','Lavadero','MATERIAL TIPO 2',50)]},
  {fecha:'2026-12-05',turno:'Noche',viajes:[V('Mesa de plata','C. Huantajalla','MATERIAL COMUN',9),V('C. Huantajalla','C. Huantajalla 1A','MATERIAL COMUN',14),V('Mesa de plata','','MATERIAL COMUN',2)]},
  {fecha:'2026-12-20',turno:'Día',viajes:[V('Mesa de plata','Otro <b>','MATERIAL COMUN',3)]}]};
const cuerpo={innerHTML:''};
const ctx=vm.createContext({DB,console,localStorage:{getItem:()=>null,setItem(){}},today:()=>'2026-12-11',
  document:{getElementById:id=>id==='amtBody'?cuerpo:null}});
vm.runInContext(SRC,ctx,{filename:'avanceMT.js'});
const ev=x=>vm.runInContext(x,ctx);
ev("_amtSemIni='2026-12-04';_amtTab=8;_amtRender()");
const total=()=>{const a=ev('_amtSemExportData.aoa');return a[a.length-1][3]+' v / '+a[a.length-1][6]+' m³';};
const rutas=()=>ev('_amtOdRutas.length');

console.log('\n== Sin filtro ==');
es('aparece el botón Destino',/id="amtDstBtn"/.test(cuerpo.innerHTML),true);
es('todos los viajes',total(),'196 v / 2352 m³');
es('rutas',rutas(),6);
es('la lista trae los destinos de la semana',ev("_amtOdDstLista().map(x=>x.destino+':'+x.viajes).sort().join(' | ')"),
  '(sin destino):2 | C. Huantajalla 1A:14 | C. Huantajalla:30 | Lavadero:50 | R3 - Dique intermedio:100');

console.log('\n== Solo C. Huantajalla ==');
ev("_amtOdDstMarcar('C. Huantajalla')");
es('suma solo ese destino (no el 1A)',total(),'30 v / 360 m³');
es('desde sus dos orígenes',ev("_amtOdRutas.map(r=>r.ori).join(', ')"),'C. Huantajalla, Mesa de plata');
es('el % se recalcula sobre lo filtrado',/70% del total/.test(cuerpo.innerHTML)&&/30% del total/.test(cuerpo.innerHTML),true);
es('el pie dice que está filtrado',/TOTAL FILTRADO/.test(cuerpo.innerHTML),true);
es('el Excel dice el destino',/Destino: C\. Huantajalla$/.test(ev('_amtSemExportData.aoa[0][0]')),true);
es('el detalle por días cuadra con la fila',ev('_amtOdDias(_amtOdRutas[0]).reduce((s,d)=>s+d.vd+d.vn,0)'),21);

console.log('\n== Varios a la vez ==');
ev("_amtOdDstMarcar('C. Huantajalla 1A')");
es('suma los dos',total(),'44 v / 528 m³');
es('el botón dice cuántos',/2 frentes/.test(cuerpo.innerHTML),true);
ev("_amtMatFiltro.add('MATERIAL COMUN');_amtRender()");
es('se combina con Material',total(),'23 v / 276 m³');
ev("_amtMatFiltro.clear();_amtOdDstMarcar('C. Huantajalla')");
es('desmarcar quita solo ese',total(),'14 v / 168 m³');

console.log('\n== Otra semana y limpiar ==');
ev("_amtSemIni='2026-12-18';_amtRender()");
es('sin viajes, dice hacia dónde',/Sin viajes hacia C\. Huantajalla 1A/.test(cuerpo.innerHTML),true);
es('el marcado sigue en la lista para quitarlo',ev("_amtOdDstLista().some(x=>x.destino==='C. Huantajalla 1A'&&x.viajes===0)"),true);
ev("_amtOdDstMarcar('Otro <b>')");
es('textos raros no rompen el botón',ev("_amtOdDestinos.delete('C. Huantajalla 1A');_amtSemBar({destino:true})").includes('Otro &lt;b&gt;'),true);
ev("_amtSemIni='2026-12-04';_amtOdDstMarcar(null)");
es('Todos vuelve a mostrar todo',total(),'196 v / 2352 m³');

console.log('\n== El mismo filtro en las otras pestañas ==');
const filas=()=>ev('_amtSemExportData.aoa.slice(2,-1).map(r=>r[0]).join(" | ")');
ev('_amtTab=4;_amtRender()');
es('Viajes Semanal sin filtro: todos los frentes (sin destino no va)',filas().split(' | ').length,4);
es('el botón Frente aparece',/id="amtDstBtn"/.test(cuerpo.innerHTML),true);
ev('_amtOdDstMarcar("C. Huantajalla");_amtOdDstMarcar("Lavadero")');
es('Viajes Semanal: solo los frentes marcados',filas(),'Lavadero | C. Huantajalla');
es('el total del día cuadra',ev('_amtSemExportData.aoa.at(-1)[8]'),80);
es('la lista sigue mostrando todos los frentes',ev('_amtOdDstLista().length'),5);
ev('_amtTab=3;_amtRender()');
es('Volumen Semanal también filtra',ev('_amtSemExportData.aoa.at(-1)[8]'),960);
ev('_amtTab=7;_amtRender()');
es('Material→Destino también filtra',ev('[...new Set(_amtSemExportData.aoa.slice(2).map(r=>r[1]).filter(x=>x&&x!=="TOTAL"))].sort().join(" | ")'),'C. Huantajalla | Lavadero');
let titulo='';ctx.XLSX={utils:{aoa_to_sheet:a=>{titulo=a[0][0];return{};},book_new:()=>({}),book_append_sheet(){}},writeFile(){}};ev('_amtTab=4;_amtRender();_amtSemExport()');
es('el Excel dice qué frentes',/— Frentes: C\. Huantajalla, Lavadero$/.test(titulo),true);
ev('_amtOdDstMarcar(null)');
es('Todos vuelve a mostrar todo',filas().split(' | ').length,4);
es('sin la opción, no aparece el botón',/amtDstBtn/.test(ev('_amtSemBar({destino:false})')),false);

console.log('\n'+(mal?'✗ '+mal+' FALLAS':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
