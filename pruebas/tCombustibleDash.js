// ALMACÉN · COMBUSTIBLE · Dashboard «Despacho por equipo» (js/combustibleDash.js)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

const DB={
  equipos:[
    {id:1,codigo:'GEN ECOP-001',nombre:'Generador CATERPILLAR',tipo:'Equipos Menores',sub:'Generador'},
    {id:2,codigo:'GEN TER-001',nombre:'Generador Perkins',tipo:'Equipos Menores',sub:'Generador'},
    {id:3,codigo:'LUM-01',nombre:'Torre de luz',tipo:'Equipos Menores',sub:'Luminaria'},
    {id:4,codigo:'EXC-01',nombre:'Excavadora 336',tipo:'Línea Amarilla',sub:"Excavadora 'X'"},
  ],
  combustible:[
    {id:1,tipoMov:'Despacho',fecha:'2026-12-08',eqId:1,gal:24,precio:22},
    {id:2,tipoMov:'Despacho',fecha:'2026-12-10',eqId:1,gal:18,precio:22},
    {id:3,tipoMov:'Despacho',fecha:'2026-12-10',eqId:2,gal:40,precio:22},
    {id:4,tipoMov:'Despacho',fecha:'2026-12-19',eqId:1,gal:35,precio:22},
    {id:5,tipoMov:'Despacho',fecha:'2026-12-12',eqId:3,gal:10,precio:20},
    {id:6,tipoMov:'Despacho',fecha:'2026-12-01',eqId:4,gal:100,precio:21},
    {id:7,tipoMov:'Ingreso',fecha:'2026-12-02',gal:5000,precio:20},
    {id:8,tipoMov:'Despacho',fecha:'2026-11-20',eqId:1,gal:999,precio:22},   // fuera del período
    {id:9,tipoMov:'Despacho',fecha:'2026-12-20',eqId:null,gal:5,precio:22},  // sin equipo
  ],
  partes:[{fecha:'2026-12-08',eqId:1,ef:10},{fecha:'2026-12-10',eqId:1,ef:20},{fecha:'2026-12-10',eqId:2,ef:-3},{fecha:'2026-12-01',eqId:4,ef:50}]
};
const ctx=vm.createContext({console,DB,document:{getElementById:()=>null},window:{},
  _combDashTipo:null,_combDashSub:null,_combDashEqId:null});
vm.runInContext('var _combDashTipo=null,_combDashSub=null,_combDashEqId=null;'+lee('js/combustibleDash.js'),ctx);
const ev=x=>vm.runInContext(x,ctx);
ev(`var PER={desde:'2026-11-21',hasta:'2026-12-20',dias:30};`);

console.log('\n== Despachos y árbol ==');
es('solo despachos del período (sin ingresos)',ev('_cdDespachos(PER).map(c=>c.id).join()'),'1,2,3,4,5,6,9');
ev('var A=_cdArbol(_cdDespachos(PER));');
es('total del árbol',ev('A.gal'),232);
es('por tipo',ev(`Object.entries(A.tipos).map(([t,d])=>t+':'+d.gal).join(' | ')`),'Equipos Menores:127 | Línea Amarilla:100 | Otros:5');
es('por subtipo',ev(`A.tipos['Equipos Menores'].subs.Generador.gal`),117);
es('por equipo',ev(`A.tipos['Equipos Menores'].subs.Generador.eqs[1].gal`),77);

console.log('\n== Filtro y totales ==');
ev(`_combDashTipo='Equipos Menores';_combDashSub='Generador';_combDashEqId=1;`);
ev('var D=_cdFiltrar(_cdDespachos(PER)),F=_cdPorEquipo(D,_cdHoras(PER)),RS=_cdResumen(D,F);');
es('equipo elegido: sus despachos',ev('D.map(c=>c.id).join()'),'1,2,4');
es('  galones y despachos',ev('RS.gal+" gal / "+RS.n'),'77 gal / 3');
es('  costo',ev('RS.costo'),1694);
es('  horas efectivas',ev('RS.hrs'),30);
es('  ratio gal/h',ev('RS.ratio.toFixed(3)'),'2.567');
es('  días, primero y último',ev('RS.dias+" "+RS.primero+" "+RS.ultimo'),'3 2026-12-08 2026-12-19');
ev(`_combDashEqId=null;`);
ev('D=_cdFiltrar(_cdDespachos(PER));F=_cdPorEquipo(D,_cdHoras(PER));RS=_cdResumen(D,F);');
es('subtipo Generador: dos equipos',ev('F.map(r=>r.eq.codigo+":"+r.gal).join()'),'GEN TER-001:40,GEN ECOP-001:77'.split(',').reverse().join(','));
es('  horas negativas no cuentan (s/horas)',ev('F.find(r=>r.eqId===2).ratio'),null);
es('  ratio del grupo solo con equipos con partes',ev('RS.ratio.toFixed(3)+" parcial="+RS.parcial'),'2.567 parcial=true');
ev(`_combDashTipo=null;_combDashSub=null;`);
es('todos: incluye el despacho sin equipo',ev('_cdFiltrar(_cdDespachos(PER)).length'),7);

console.log('\n== Serie diaria ==');
ev(`_combDashTipo='Equipos Menores';_combDashSub='Generador';_combDashEqId=1;`);
ev('var S=_cdSerie(_cdFiltrar(_cdDespachos(PER)),PER);');
es('un punto por día del período',ev('S.length'),30);
es('  empieza el 21/11 y termina el 20/12',ev('S[0].f+" "+S[29].f'),'2026-11-21 2026-12-20');
es('  el 10/12 suma 18 gal en 1 despacho',ev(`(d=>d.gal+"/"+d.n)(S.find(d=>d.f==='2026-12-10'))`),'18/1');
es('  días sin despacho en cero',ev('S.filter(d=>d.gal===0).length'),27);

console.log('\n== Comparación dentro del grupo ==');
ev('var G=_cdGrupo(A,_cdHoras(PER),_cdDespachos(PER));');
es('equipo: compara con su subtipo',ev('G.titulo+" "+G.gal'),'Generador 117');
es('  el elegido va marcado',ev('G.items.filter(i=>i.on).map(i=>i.txt).join()'),'GEN ECOP-001');
ev(`_combDashEqId=null;_combDashSub=null;G=_cdGrupo(A,_cdHoras(PER),_cdDespachos(PER));`);
es('tipo: compara sus subtipos',ev('G.items.map(i=>i.txt+":"+i.gal).join()'),'Generador:117,Luminaria:10');
ev(`_combDashTipo=null;G=_cdGrupo(A,_cdHoras(PER),_cdDespachos(PER));`);
es('todos: compara los tipos',ev('G.items.map(i=>i.txt).join()'),'Equipos Menores,Línea Amarilla,Otros');

console.log('\n== Árbol en pantalla ==');
ev(`_cdAbiertos=new Set(['t|Línea Amarilla']);_cdQ='';`);
const h=ev('_cdArbolHtml(A)');
es('nombres con comilla escapados',h.includes('Excavadora &#39;X&#39;')&&!h.includes("Excavadora 'X'"),true);
es('  y seguros dentro del onclick',h.includes('_cdSel(&quot;Línea Amarilla&quot;,&quot;Excavadora &#39;X&#39;&quot;)'),true);
es('plegado: no muestra los equipos del tipo',h.includes('GEN ECOP-001'),false);
ev(`_cdQ='ecop';`);
const hq=ev('_cdArbolHtml(A)');
es('buscar código despliega y filtra',hq.includes('GEN ECOP-001')&&!hq.includes('GEN TER-001')&&!hq.includes('EXC-01'),true);
ev(`_cdQ='zzz';`);
es('  sin coincidencias avisa',ev('_cdArbolHtml(A)').includes('Ningún código coincide'),true);
es('escala del eje: 35 → 40',ev('_cdNice(35*1.12)'),40);

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exit(mal?1:0);
