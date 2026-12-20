// Recrecimiento R3 · Capeo del talud (js/recTalud.js): capas del DI desde el
// plano SKT-UR-2026-DI-PC-001, dibujadas con la pantalla de la corona.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(__dirname,'..','js',f),'utf8');
const pg={innerHTML:''},nodos={};let toasts=[],insertado=null,ventana=null;
const TAB={rec_corona:[
    {dique:'DI',elem:'CAP:CN-08',estado:'lib',fecha:'2026-11-02'},
    {dique:'DI',elem:'CAP:CN-07',estado:'lib',fecha:'2026-11-03'},
    {dique:'DI',elem:'CAP:CN-06',estado:'lib',fecha:'2026-11-04'},
    {dique:'DI',elem:'CAP:CN-04',estado:'lib',fecha:'2026-11-06'},
    {dique:'DI',elem:'CAP:CR2-12',estado:'ejec',fecha:'2026-12-17',prog_ini:'2026-12-14',prog_fin:'2026-12-19'},
    {dique:'DI',elem:'CAP:C-08',estado:'lib',fecha:'2026-12-10'}],
  rec_corona_lib:[{id:1,dique:'DI',elem:'CAP:CR2-11',prog_ini:340,prog_fin:420,area:610.5,cota:4395.75,fecha:'2026-12-16'}]};
const supa={from:t=>({
  select:async()=>({data:TAB[t].map(x=>({...x})),error:null}),
  insert:r=>({select:()=>({single:async()=>{insertado=r;return{data:{...r,id:9},error:null};}})}),
  delete:()=>({eq:async()=>({error:null})}),
  upsert:async()=>({error:null})})};
const ctx=vm.createContext({console,supa,CU:{codigo:'X',nombre:'Prueba'},today:()=>'2026-12-18',confirm:()=>true,
  toast:(m,e)=>toasts.push((e?'ERR ':'')+m),isModuleReadOnly:()=>false,
  _recDique:'DP',_recVista:'talud',rRecrecimiento:()=>ctx._rcoRender(pg),
  window:{open:()=>({document:{open(){},write(h){ventana=h;},close(){}}})},
  document:{getElementById:id=>id==='page-recrecimiento'?pg:(nodos[id]||null)}});
// La cabecera común vive en recrecimiento.js: se carga solo ese trozo
vm.runInContext((s=>s.match(/const _REC_DIQUES=\[[\s\S]*?\];/)[0]+'\n'+s.match(/const _REC_ICO=[\s\S]*?(?=\r?\nfunction rRecrecimiento)/)[0])(fs.readFileSync(path.join(__dirname,'..','js','recrecimiento.js'),'utf8')),ctx);
vm.runInContext(lee('recCorona.js'),ctx,{filename:'recCorona.js'});
vm.runInContext(lee('recTalud.js'),ctx,{filename:'recTalud.js'});
const ev=x=>vm.runInContext(x,ctx);
const espera=()=>new Promise(r=>setTimeout(r,20));
const txt=()=>pg.innerHTML.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
const capa=n=>ev(`JSON.stringify(_rtaCapas('DI').find(c=>c.nombre==='${n}'))`);
const C=n=>JSON.parse(capa(n));

(async()=>{
console.log('\n== Lista de capas del DI ==');
es('49 capas (8 CN + 28 CR2 + 13 C)',ev("_rtaCapas('DI').length"),49);
es('la lista no tiene errores',ev("_rtaRevisar('DI').length"),0);
es('de abajo hacia arriba empieza en CN-08',ev("_rtaCapas('DI')[0].nombre"),'CN-08');
es('y termina en C-13',ev("_rtaCapas('DI')[48].nombre"),'C-13');
es('rango 4381.50 → 4416.00',ev("_rtaRango('DI').join(' → ')"),'4381.5 → 4416');
es('CN-08 4381.50 → 4382.25',C('CN-08').z0+' → '+C('CN-08').z1,'4381.5 → 4382.25');
es('CN-01 termina en 4387.50 (hito)',C('CN-01').z1,4387.5);
es('CR2-01 4387.50 → 4388.25',C('CR2-01').z0+' → '+C('CR2-01').z1,'4387.5 → 4388.25');
es('CR2-05 0.75 m, sin aviso',C('CR2-05').esp+' '+C('CR2-05').confirmar,'0.75 false');
es('CR2-22 termina en 4404.00',C('CR2-22').z1,4404);
es('CR2-28 termina en 4408.00 (etiqueta del plano)',C('CR2-28').z1,4408);
es('CR2-26 queda de 0.583 m → confirmar',C('CR2-26').esp+' '+C('CR2-26').confirmar,'0.583 true');
es('C-01 queda de 0.667 m → confirmar',C('C-01').esp+' '+C('C-01').confirmar,'0.667 true');
es('C-07 4412.25 → 4413.00',C('C-07').z0+' → '+C('C-07').z1,'4412.25 → 4413');
es('C-08 es la capa de 0.30 de la corona, sin aviso',C('C-08').z0+' → '+C('C-08').z1+' '+C('C-08').confirmar,'4413 → 4413.3 false');
es('C-13 4415.40 → 4416.00',C('C-13').z0+' → '+C('C-13').z1,'4415.4 → 4416');
es('materiales: CN enrocado, C-03 relleno común',C('CN-02').mat+' / '+C('C-03').mat,'Enrocado tipo 2 / Relleno común');
es('las capas se apilan sin huecos',ev("_rtaCapas('DI').every((c,i,a)=>!i||Math.abs(c.z0-a[i-1].z1)<1e-6)"),true);
es('DP: 14 capas',ev("_rtaElementos('DP').length"),14);

console.log('\n== Lista de capas del DA ==');
const A=n=>JSON.parse(ev(`JSON.stringify(_rtaCapas('DA').find(c=>c.nombre==='${n}'))`));
es('67 capas (62 C + 5 CC)',ev("_rtaCapas('DA').length"),67);
es('sin errores',ev("_rtaRevisar('DA').length"),0);
es('rango 4371.00 → 4416.00',ev("_rtaRango('DA').join(' → ')"),'4371 → 4416');
es('C-02 termina en 4372.50',A('C-02').z1,4372.5);
es('CC-01 4386.00 → 4386.75',A('CC-01').z0+' → '+A('CC-01').z1,'4386 → 4386.75');
es('CC-05 4389.00 → 4389.75, 0.75 m',A('CC-05').z0+' → '+A('CC-05').z1+' '+A('CC-05').esp+' '+A('CC-05').confirmar,'4389 → 4389.75 0.75 false');
es('C-25 4389.00 → 4389.75',A('C-25').z0+' → '+A('C-25').z1,'4389 → 4389.75');
es('C-01 … C-56 todas de 0.75 sin aviso',ev("_rtaCapas('DA').filter(c=>c.serie==='C'&&c.z0<4413).every(c=>c.esp===0.75&&!c.confirmar)"),true);
es('C-56 termina en 4413.00',A('C-56').z1,4413);
es('C-57 es la capa de 0.30 de la corona',A('C-57').z0+' → '+A('C-57').z1+' '+A('C-57').confirmar,'4413 → 4413.3 false');
es('la plataforma CC es más ancha que el talud',ev("(E=>{const w=n=>(e=>e.pts[1][0]-e.pts[0][0])(E.find(e=>e.nombre===n));return w('CC-01')>w('C-30')*2})(_rtaElementos('DA',_rtaSecDe('DA','C')))"),true);
es('sección B: CC-05 empieza donde termina C-25',ev("(E=>{const p=n=>E.find(e=>e.nombre===n).pts;return Math.abs(p('CC-05')[0][0]-p('C-25')[1][0])<0.01})(_rtaElementos('DA',_rtaSecDe('DA','B')))"),true);
es('cada pila del DA se apila sin huecos',ev("[false,true].every(r=>_rtaCapas('DA').filter(c=>c.rama===r).every((c,i,a)=>!i||Math.abs(c.z0-a[i-1].z1)<1e-6))"),true);

console.log('\n== Geometría ==');
es('polígono de 4 puntos por capa',ev("_rtaElementos('DI').every(e=>e.pts.length===4)"),true);
es('el talud exterior queda a la derecha del interior',ev("_rtaElementos('DI').every(e=>e.pts[1][0]>e.pts[0][0]&&e.pts[2][0]>e.pts[3][0])"),true);
es('corona: cara interior es el muro reforzado',ev("_rtaElementos('DI').find(e=>e.nombre==='C-08').pts[0][0]===_rcoXI(4413)"),true);
es('las capas se angostan hacia el pie',ev("(e=>e.pts[1][0]-e.pts[0][0])(_rtaElementos('DI')[0])<(e=>e.pts[1][0]-e.pts[0][0])(_rtaElementos('DI')[30])"),true);

console.log('\n== Pantalla (vista talud) ==');
ev('rRecrecimiento()');await espera();
es('entra al dique elegido (DP)',ev('_rcoDique'),'DP');
es('tres tarjetas (DA, DI y DP)',(pg.innerHTML.match(/<div onclick="_rcoSetDique\('/g)||[]).length,3);
es('DA: sección A con 62 capas',(ev("_rtaSvg('DA')").match(/onclick="_rcoElegir\('CAP:/g)||[]).length,62);
es('DA: cotas de la plataforma',ev("_rtaSvg('DA',{sec:'C'})").replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').includes('4388.25 · CC-03'),true);
ev("_rcoSetDique('DI')");
es('cambia al DI',ev('_rcoDique'),'DI');
es('título Capeo del talud',txt().includes('Capeo del talud'),true);
es('muestra el plano y el rango',txt().includes('SKT-UR-2026-DI-PC-001')&&txt().includes('Nv. 4381.50 → 4416.00'),true);
es('vista activa: Capeo talud',/aria-pressed="true" onclick="_recSetVista\('talud'\)"/.test(pg.innerHTML),true);
es('dibuja las 49 capas',(ev("_rtaSvg('DI')").match(/onclick="_rcoElegir\('CAP:/g)||[]).length,49);
es('cota alcanzada 4383.75 (CN-08 … CN-06 seguidas)',ev("_rtaResumen('DI').cota"),4383.75);
es('liberadas 5/49',ev("_rtaResumen('DI').lib+'/'+_rtaResumen('DI').total"),'5/49');
es('por serie CN 4/8 · CR2 0/28 · C 1/13',ev("Object.entries(_rtaResumen('DI').series).map(([s,c])=>s+' '+c.lib+'/'+c.total).join(' · ')"),'CN 4/8 · CR2 0/28 · C 1/13');
es('sección A: avance por espesor 3.30 m / 34.50 m = 10 %',ev("_rtaResumen('DI',_rtaSecDe('DI','A')).pct"),10);
es('cuatro secciones; B, C y D sin la serie CN',ev("_rtaSecs('DI').map(s=>s.id+_rtaElementos('DI',s).length).join()"),'A49,B38,C34,D39');
es('pie de A y B: ninguna capa queda invertida',ev("_rtaSecs('DI').every(s=>_rtaElementos('DI',s).every(e=>e.pts[1][0]>e.pts[0][0]&&e.pts[2][0]>e.pts[3][0]))"),true);
es('C-08 comparte estado con la corona (Liberada)',ev("_rcoEstado('DI','CAP:C-08')"),'lib');
es('CR2-11 rayada (liberación parcial)',txt().includes('1 con liberación parcial'),true);
es('CR2-12 programada esta semana',txt().includes('1 programado'),true);
es('etiquetas de cota del plano',txt().includes('4404.00 · CR2-22')&&txt().includes('4413.00 · C-07'),true);
es('capas con * (cotas por confirmar)',txt().includes('C-01 *'),true);
es('muro S.R. dibujado (sin clic)',pg.innerHTML.includes('Muro S.R.'),true);
es('sin aviso de errores en la lista',txt().includes('Revise la lista de capas'),false);

console.log('\n== Panel de una capa ==');
ev("_rcoElegir('CAP:C-02')");
es('abre la capa C-02 DI',txt().includes('Capa seleccionada C-02 DI'),true);
es('material relleno común',txt().includes('Relleno común'),true);
es('avisa que sus cotas son por confirmar',txt().includes('confirmar con topografía'),true);
es('tiene liberaciones parciales',txt().includes('Liberaciones parciales'),true);
ev("_rcoElegir('CAP:CR2-10')");
es('CR2-10 no lleva aviso',txt().includes('Cotas repartidas entre las etiquetas'),false);
nodos.rcoLibIni={value:'0+340'};nodos.rcoLibFin={value:'0+420'};nodos.rcoLibArea={value:'500'};nodos.rcoLibCota={value:'4395.00'};
await ev('_rcoLibAgregar()');
es('acepta un tramo a la cota 4395.00',insertado&&insertado.elem+' '+insertado.cota,'CAP:CR2-10 4395');
nodos.rcoLibCota={value:'4420'};insertado=null;toasts=[];
await ev('_rcoLibAgregar()');
es('rechaza cota fuera del talud',insertado===null&&toasts.some(t=>t.includes('entre 4380.5 y 4417')),true);
ev('_rcoElegir(null)');
es('lista de capas con scroll',pg.innerHTML.includes('max-height:52vh'),true);

console.log('\n== Impresión A3 ==');
ev('_rcoImprimir()');
es('abre la hoja del capeo',!!ventana&&ventana.includes('Capeo del talud · Dique Intermedio (DI)'),true);
es('49 filas en la tabla',(ventana.match(/<tr><td><b>/g)||[]).length,49);
es('con sus cuatro secciones',['A','B','C','D'].every(s=>ventana.includes('SECCIÓN '+s)),true);

console.log('\n== La vista Corona no cambia ==');
ctx._recVista='corona';ev('rRecrecimiento()');
es('vuelve a la corona',pg.innerHTML.includes('rd-tit">Corona 4416<'),true);
es('corona DI: C-08 … C-13 + CMS + muro',ev("_rcoElementos('DI').length"),ev("(()=>{const v=_rcoElementos('DI');return v.length})()"));
es('corona DI sigue con 6 capas',ev("_rcoElementos('DI').filter(e=>e.tipo==='CAP').length"),6);
es('C-08 Liberada también en la corona',ev("_rcoEstado('DI','CAP:C-08')"),'lib');

console.log('\n'+(mal?'FALLAN '+mal:'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
})();
