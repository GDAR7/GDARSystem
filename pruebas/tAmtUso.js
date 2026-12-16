// Avance MT · Uso (a capa / a acopio): filtro en todas las pestañas y desglose en Volumen por Área.
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const V=(destino,cant,uso,material='Morrena')=>({destino,cant,uso,material,origen:'Cantera',tramoId:1});
const DB={tramos:[{id:1,codigo:'T-01'}],equipos:[{id:5,codigo:'VOL-1'}],partes:[
  {id:1,eqId:5,op:'PEREZ',fecha:'2026-12-10',viajes:[V('Dique',10,'Capa'),V('Dique',4,'Acopio'),V('Dique',1)]},
  {id:2,eqId:5,op:'PEREZ',fecha:'2026-12-11',viajes:[V('Dique',2,' capa '),V('Mesa',5,'ACOPIO'),V('Mesa',3,'Test Fill'),V('Mesa',2,'Capa','SIN MATERIAL')]},
  {id:3,fecha:'2026-01-01',viajes:[V('Viejo',99,'Capa')]}]};
const body={innerHTML:''};let hoja=null;
const ctx=vm.createContext({DB,console,today:()=>'2026-12-16',localStorage:{getItem:()=>null,setItem(){}},
  document:{getElementById:id=>id==='amtBody'?body:null,querySelectorAll:()=>[]},window:{},toast(){},
  XLSX:{utils:{aoa_to_sheet:a=>{hoja=a;return{};},book_new:()=>({}),book_append_sheet(){}},writeFile(){}}});
vm.runInContext(fs.readFileSync(R+'js/avanceMT.js','utf8'),ctx);
const ev=x=>vm.runInContext(x,ctx);
const txt=()=>body.innerHTML.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
const kpi=l=>(txt().match(new RegExp(l+' ([\\d.,]+) m³ · ([\\d.,]+) viajes'))||[]).slice(1).join('|');

console.log('\n== Desglose ==');
ev('_amtTab=2;rAvanceMT()');
es('a capa: 12 viajes con material + 2 sin material',kpi('A Capa'),'144|14');
es('a acopio: 4 + 5 (sin importar mayúsculas)',kpi('A Acopio'),'108|9');
es('otro / sin indicar: vacío + Test Fill',kpi('Otro / sin indicar'),'48|4');
es('los tres suman el total',/m³ Transportado 300 Total Viajes 27 /.test(txt()),true);
es('barra partida con los m³ de cada uso',/title="Capa: 144 m³ · 12 viajes"/.test(body.innerHTML)&&/title="Acopio: 48 m³ · 4 viajes"/.test(body.innerHTML),true);
es('columnas en la tabla',/A Capa m³ A Acopio m³ Otro \/ sin indicar m³/.test(txt()),true);
console.log('\n== Filtro ==');
ev("_amtSetUso('acopio')");
es('solo acopio',/m³ Transportado 108 Total Viajes 9 /.test(txt()),true);
ev("_amtSetUso('capa')");
es('solo capa',/m³ Transportado 144 Total Viajes 14 /.test(txt()),true);
es('sin NaN ni undefined',/NaN|undefined/.test(body.innerHTML),false);
ev("_amtSetUso('capa')");
es('tocarlo de nuevo vuelve a Todos',ev('_amtUso')==='',true);
console.log('\n== Las demás pestañas ==');
const sem="_amtSemViajes('2026-12-07','2026-12-13').reduce((s,v)=>s+v.cant,0)";
ev("_amtSemIni='2026-12-07'");
es('semana sin filtro',ev(sem),27);
ev("_amtSetUso('acopio')");es('  solo acopio',ev(sem),9);
ev("_amtSetUso('otro')");es('  otro / sin indicar',ev(sem),4);
ev("_amtSetUso('capa')");es('  solo capa',ev(sem),14);
['Avance por Tramo','','Volumen Semanal','Viajes Semanal','Por Equipo','Por Operador','Material→Destino','Origen→Destino','Panel MT'].forEach((n,i)=>{
  if(!n)return;
  ev('_amtTabSwitch('+(i+1)+')');
  es(n+': filtro a la vista, una vez',(body.innerHTML.match(/_amtSetUso\('capa'\)/g)||[]).length+'|'+/NaN|undefined/.test(body.innerHTML),'1|false');
});
ev('_amtTabSwitch(1)');es('Avance por Tramo cuenta solo capa',/Total Viajes 14 /.test(txt()),true);
es('  y el detalle del tramo también',ev('_amtTramoDatos(1).vol[0].viajes'),14);
ev('_amtTabSwitch(3);_amtSemExport()');es('el Excel dice el uso elegido',/— Uso: Capa$/.test(hoja[0][0]),true);
ev("_amtSetUso('')");ev('_amtSemExport()');es('  y sin filtro no agrega nada',/Uso:/.test(hoja[0][0]),false);
ev("_amtTabSwitch(2);_amtFechaD='2025-01-01';_amtFechaH='2025-01-02';_amtRender()");
es('período sin datos no se rompe',/Sin datos en el período/.test(txt())&&!/NaN/.test(body.innerHTML),true);
console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
