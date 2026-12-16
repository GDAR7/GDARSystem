// Avance MT · Volumen por Área: filtro y desglose por Uso (a capa / a acopio).
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const V=(destino,cant,uso,material='Morrena')=>({destino,cant,uso,material});
const DB={tramos:[],partes:[
  {id:1,fecha:'2026-12-10',viajes:[V('Dique',10,'Capa'),V('Dique',4,'Acopio'),V('Dique',1)]},
  {id:2,fecha:'2026-12-11',viajes:[V('Dique',2,' capa '),V('Mesa',5,'ACOPIO'),V('Mesa',3,'Test Fill'),V('Mesa',2,'Capa','SIN MATERIAL')]},
  {id:3,fecha:'2026-01-01',viajes:[V('Viejo',99,'Capa')]}]};
const body={innerHTML:''};
const ctx=vm.createContext({DB,console,today:()=>'2026-12-16',localStorage:{getItem:()=>null,setItem(){}},
  document:{getElementById:id=>id==='amtBody'?body:null,querySelectorAll:()=>[]},window:{}});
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
ev("_amtSetUso('capa');_amtTabSwitch(1)");
es('en las otras pestañas no aparece',/_amtSetUso/.test(body.innerHTML),false);
es('  ni recorta sus viajes',ev("_amtSemViajes('2026-12-01','2026-12-16').reduce((s,v)=>s+v.cant,0)"),27);
ev("_amtTabSwitch(2);_amtFechaD='2025-01-01';_amtFechaH='2025-01-02';_amtRender()");
es('período sin datos no se rompe',/Sin datos en el período/.test(txt())&&!/NaN/.test(body.innerHTML),true);
console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
