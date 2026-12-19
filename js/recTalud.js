// ══ RECRECIMIENTO R3 · CAPEO DEL TALUD ═══════════════════════════════════════
// Sección completa del dique, del pie a la corona 4416, dibujada desde la
// lista de capas (como la vista Corona 4416). Cada capa tiene estado
// (Pendiente · En ejecución · Liberada), programación y liberaciones
// parciales por progresiva.
//
// Usa el mismo registro que la corona (tablas rec_corona y rec_corona_lib),
// con la clave CAP:<nombre>. Las capas C-08 … C-13 son las mismas de la vista
// Corona 4416 y comparten su estado. No usa ni toca la tabla "capas".
//
// La pantalla, el panel y la impresión son los de js/recCorona.js: cuando la
// vista es "talud", _rcoElementos() devuelve las capas de este archivo.

// ── Capas por dique ──────────────────────────────────────────────────────────
// SI TOPOGRAFÍA CAMBIA EL PLANO, EDITE SOLO ESTA LISTA:
//  · base   : cota inferior de la primera capa (la más baja).
//  · series : de abajo hacia arriba. "desde" → "hasta" en el orden en que se
//             apilan (CN-08 es la más baja y CN-01 la más alta de su serie).
//  · hitos  : las etiquetas de cota del plano = cota SUPERIOR de esa capa.
//             Las capas entre dos hitos se reparten en partes iguales; la
//             última capa de la lista debe tener hito.
//  · mat    : material, según los rótulos del plano.
//  · geo    : forma del pie (solo para el dibujo): "pie" = el talud se angosta
//             hasta ese ancho bajo la cota "quiebre"; "berma" = plataforma
//             horizontal a la cota z, de "largo" metros (esquemático).
//  · ramas  : otra pila de capas con su propia base, al costado de la principal
//             (la plataforma CC del contrafuerte del DA).
//  · secciones : cortes del plano. "prog" = progresiva donde corta la sección
//             (SI CAMBIA, EDITE ESE NÚMERO); "pie" = por debajo de la cota z la
//             sección va por otra progresiva (la A se quiebra hacia el estribo);
//             "capas" = qué capas aparecen en ella. Una capa sale verde en la
//             sección si un tramo liberado pasa por su progresiva.
//  · avanceAnt : la vista anterior ("Plano anterior") tiene avance en % de área
//             para estas capas, sin progresivas: se muestra como "En ejecución".
//  · limites : progresivas donde empieza y termina el dique en el eje. Al importar,
//             una capa solo se propone Liberada si sus tramos llegan a los dos.
//  · importar : el registro de calidad de este dique se puede importar.
//  · geo.previas : cota hasta la que se dibujan, rayadas, las capas construidas
//             antes de este plano (solo referencia).
const _RTA_PLANOS={
  DA:{
    plano:'Plan de capas Nv 4416 · Dique Auxiliar · secciones A, B, C y D',
    base:4371.00,
    series:[
      {pre:'C-', desde:1, hasta:56,mat:'Relleno común'},
      {pre:'C-', desde:57,hasta:62,mat:'Material común (corona 4416)'},
    ],
    hitos:{
      'C-01':4371.75,'C-04':4374.00,'C-08':4377.00,'C-12':4380.00,'C-16':4383.00,'C-20':4386.00,'C-24':4389.00,
      'C-25':4389.75,'C-28':4392.00,'C-32':4395.00,'C-36':4398.00,'C-40':4401.00,
      'C-44':4404.00,'C-48':4407.00,'C-52':4410.00,'C-56':4413.00,
      // C-57 … C-62: las capas de la corona (plano SKT-UR-2026-PR-PCC-001)
      'C-57':4413.30,'C-58':4414.05,'C-59':4414.35,'C-60':4415.10,'C-61':4415.40,'C-62':4416.00,
    },
    ramas:[{
      base:4386.00,
      series:[{pre:'CC-',desde:1,hasta:5,mat:'Relleno común (contrafuerte)'}],
      hitos:{'CC-01':4386.75,'CC-03':4388.25,'CC-05':4389.75},
    }],
    secciones:[
      {id:'A',prog:288,pie:{z:4376.25,prog:325},capas:{C:[1,62]},
        // Bordes leídos de la sección A: [cota, x] (exterior e interior)
        ext:[[4371,103],[4376.2,113],[4382.5,102.8],[4388.3,81.75]],
        int:[[4371,99.5],[4382.6,82],[4391,62.5]]},
      {id:'B',prog:233,capas:{CC:[1,5],C:[25,62]}},
      {id:'C',prog:145,capas:{CC:[1,5],C:[26,62]}},
      {id:'D',prog:78, capas:{CC:[1,5],C:[26,62]}},
    ],
    espNormal:0.75,
    importar:true,
    geo:{ancho:12.5,berma:{z:4389.75,largo:45}},
  },
  DP:{
    plano:'Plan de capas Nv 4416 · Dique Principal · secciones A y B',
    base:4407.00,
    series:[
      {pre:'C-',desde:1,hasta:8, mat:'Relleno común'},
      {pre:'C-',desde:9,hasta:14,mat:'Material común (corona 4416)'},
    ],
    hitos:{
      'C-01':4407.75,'C-05':4410.75,'C-08':4413.00,
      // C-09 … C-14: las capas de la corona (plano SKT-UR-2026-PR-PCC-001)
      'C-09':4413.30,'C-10':4414.05,'C-11':4414.35,'C-12':4415.10,'C-13':4415.40,'C-14':4416.00,
    },
    secciones:[
      {id:'A',prog:761.5,capas:{C:[1,14]}},
      {id:'B',prog:677,capas:{C:[1,14]}},
    ],
    espNormal:0.75,
    avanceAnt:true,
    importar:true,
    limites:[613,818.72],
    geo:{ancho:12,previas:4404.50},
  },
  DI:{
    plano:'SKT-UR-2026-DI-PC-001 · secciones A, B, C y D · 15/12/2026',
    base:4381.50,
    series:[
      {pre:'CN-', desde:8,hasta:1, mat:'Enrocado tipo 2'},
      {pre:'CR2-',desde:1,hasta:28,mat:'Enrocado tipo 2'},
      {pre:'C-',  desde:1,hasta:7, mat:'Relleno común'},
      {pre:'C-',  desde:8,hasta:13,mat:'Material común (corona 4416)'},
    ],
    hitos:{
      'CN-06':4383.75,'CN-03':4386.00,'CN-01':4387.50,
      'CR2-01':4388.25,'CR2-03':4389.75,'CR2-06':4392.00,'CR2-10':4395.00,
      'CR2-14':4398.00,'CR2-18':4401.00,'CR2-22':4404.00,'CR2-25':4406.25,
      'CR2-28':4408.00,'C-03':4410.00,'C-07':4413.00,
      // C-08 … C-13: las capas de la corona (plano SKT-UR-2026-PR-PCC-001)
      'C-08':4413.30,'C-09':4414.05,'C-10':4414.35,'C-11':4415.10,'C-12':4415.40,'C-13':4416.00,
    },
    // Capas cuyo espesor sale distinto de 0.75 m al repartir entre hitos:
    // se marcan "por confirmar con topografía" salvo las de la corona.
    espNormal:0.75,
    // A y B: del plano. C y D: progresiva de la planta, pero todavía sin su dibujo;
    // empiezan en la capa más baja que el registro de calidad tiene liberada ahí.
    secciones:[
      {id:'A',prog:612.9,capas:{CN:[1,8],CR2:[1,28],C:[1,13]},
        ext:[[4381.5,95],[4382.9,95.25]],
        int:[[4381.5,91.5],[4383,91],[4384.5,88.8],[4386,84.7],[4387.5,79],[4388.25,74.8],[4389,73],[4389.75,66],[4391.5,61.25]]},
      {id:'B',prog:528,capas:{CR2:[4,28],C:[1,13]},
        ext:[[4389.75,69],[4391.25,71],[4392.3,71.75]],
        int:[[4389.75,66.5],[4390.5,65],[4392,61.5],[4394.5,57],[4396,50]]},
      {id:'C',prog:460.5,capas:{CR2:[8,28],C:[1,13]}},
      {id:'D',prog:360,  capas:{CR2:[3,28],C:[1,13]}},
    ],
    importar:true,
    geo:{ancho:12.5,pie:1.5,quiebre:4389.00},
  },
};

// ── Geometría (metros; x = 0 en el pie del muro reforzado a la 4413, como la
// corona). Talud exterior 2.5H:1V. Bajo la 4413 las capas van entre el dique
// existente y el talud exterior (ancho "geo.ancho"). Al pie, según el dique,
// el talud se angosta (DI) o sigue una plataforma horizontal (DA). Es un corte
// esquemático: las cotas son las del plano, los anchos son aproximados.
const _rtaXE=z=>12.5+(4416-z)*2.5;
const _rtaGeo=dq=>(_RTA_PLANOS[dq]&&_RTA_PLANOS[dq].geo)||{ancho:12.5};
function _rtaAncho(dq,z){
  const g=_rtaGeo(dq), b=_RTA_PLANOS[dq].base;
  if(g.pie==null||z>=g.quiebre)return g.ancho;
  return g.pie+(g.ancho-g.pie)*Math.max(0,(z-b))/(g.quiebre-b);
}
// Borde exterior: el talud, o bajo la berma el extremo de la plataforma
// (con el terreno subiendo hacia la cota de la berma)
function _rtaXR(dq,z){
  const B=_rtaGeo(dq).berma;
  if(!B||z>=B.z-1e-9)return _rtaXE(z);
  return _rtaXE(B.z)+B.largo-(B.z-z)*1.5;
}
function _rtaXI(dq,z){
  if(z>=4413-1e-9&&typeof _rcoXI==='function')return _rcoXI(z);
  return _rtaXE(z)-_rtaAncho(dq,z);
}
// Cara interior bajo la corona (borde del dique existente)
const _rtaXD=(dq,z)=>_rtaXE(z)-_rtaAncho(dq,z);

// ── Secciones ────────────────────────────────────────────────────────────────
const _rtaSecs=dq=>(_RTA_PLANOS[dq]&&_RTA_PLANOS[dq].secciones)||[];
const _rtaSecDe=(dq,id)=>_rtaSecs(dq).find(s=>s.id===id)||_rtaSecs(dq)[0]||null;
let _rtaSecAct='A';   // sección elegida en pantalla
function _rtaSetSec(id){_rtaSecAct=id;rRecrecimiento();}
// ¿La capa aparece en la sección?
const _rtaEnSec=(s,c)=>{const r=s.capas[c.serie],n=+c.nombre.split('-')[1];return!!r&&n>=r[0]&&n<=r[1];};
// Progresiva por la que la sección corta esa capa
const _rtaProgSec=(s,c)=>s.pie&&c.z0<s.pie.z-1e-9?s.pie.prog:s.prog;
// Cómo está una capa en la sección según los tramos L: 'lib' si un tramo
// liberado pasa por ahí, 'rev' si solo pasa uno en revisión, null si ninguno.
// Medio metro de holgura: los tramos vecinos a veces dejan unos centímetros.
function _rtaCubre(s,c,L){
  const p=_rtaProgSec(s,c), T=L.filter(x=>+x.prog_ini-0.5<=p&&+x.prog_fin+0.5>=p);
  return T.some(x=>!_rcoAbierto(x))?'lib':T.length?'rev':null;
}
// Estado de la capa en la sección. Liberada a mano = liberada en todas; si tiene
// tramos mandan sus progresivas; sin tramos vale el estado marcado a mano.
function _rtaEstadoSec(dq,s,c){
  const key=c.key||'CAP:'+c.nombre, st=_rcoEstado(dq,key);
  if(!s||st==='lib')return st;
  const L=_rcoLibDe(dq,key);
  return L.length?_rtaCubre(s,c,L)||'pend':st==='pend'&&_rtaAvanceAnt(dq,c)?'ejec':st;
}
// Avance de la capa en la vista anterior (tabla capas): {pct, area, vol} o null.
// Solo si es la misma capa: mismo nombre y misma cota superior.
function _rtaAvanceAnt(dq,c){
  if(!(_RTA_PLANOS[dq]||{}).avanceAnt||typeof DB==='undefined')return null;
  const x=(DB.capas||[]).find(k=>k.dique===dq&&k.nombre===c.nombre&&Math.abs(+k.cota-c.z1)<0.01), p=x?+x.pctAvance||0:0;
  return p>0?{pct:p,area:(+x.areaM2||0)*p/100,vol:(+x.volM3||0)*p/100}:null;
}
// Capas que todavía se siguen solo por ese avance (sin tramos ni marcadas Liberadas)
function _rtaConAvanceAnt(dq){
  return _rtaCapas(dq).map(c=>({c,a:_rcoEstado(dq,'CAP:'+c.nombre)==='lib'||_rcoLibDe(dq,'CAP:'+c.nombre).length?null:_rtaAvanceAnt(dq,c)})).filter(x=>x.a);
}
const _RTA_REV={label:'En revisión',fill:'#fed7aa',stroke:'#ea580c',txt:'#7c2d12',icon:'◔'};
const _rtaEst=k=>k==='rev'?_RTA_REV:_RCO_EST[k];
// Interpola x entre puntos [cota, x]; arriba del último punto sigue el talud
function _rtaInterp(pts,z,arriba){
  if(z>=pts[pts.length-1][0])return arriba(z);
  for(let i=1;i<pts.length;i++)if(z<=pts[i][0]){const [a,xa]=pts[i-1],[b,xb]=pts[i];return xa+(xb-xa)*Math.max(0,z-a)/(b-a);}
}
// Cara interior (dique existente) en la sección
const _rtaXDs=(dq,s,z)=>s&&s.int?_rtaInterp(s.int,z,q=>_rtaXD(dq,q)):_rtaXD(dq,z);
// Borde exterior de una capa: la plataforma (rama), o el talud de la sección
const _rtaXRs=(dq,s,c,z)=>c.rama?_rtaXR(dq,Math.min(z,_rtaGeo(dq).berma.z-1e-6)):s&&s.ext?_rtaInterp(s.ext,z,_rtaXE):_rtaSecs(dq).length?_rtaXE(z):_rtaXR(dq,z);

// Nombres en orden de abajo hacia arriba (de una pila de capas)
function _rtaNombres(P){
  const out=[];
  P.series.forEach(s=>{const paso=s.desde<=s.hasta?1:-1;
    for(let n=s.desde;paso>0?n<=s.hasta:n>=s.hasta;n+=paso)out.push({nombre:s.pre+String(n).padStart(2,'0'),serie:s.pre.replace(/-$/,''),mat:s.mat});});
  return out;
}

// Cotas de una pila: reparte entre hitos
function _rtaPila(P,espNormal,rama){
  const L=_rtaNombres(P);
  const top=new Array(L.length).fill(null);
  L.forEach((c,i)=>{if(P.hitos[c.nombre]!=null)top[i]=+P.hitos[c.nombre];});
  let iAnt=-1,zAnt=P.base;
  for(let i=0;i<L.length;i++){
    if(top[i]==null)continue;
    const n=i-iAnt, paso=(top[i]-zAnt)/n;
    for(let k=1;k<n;k++)top[iAnt+k]=zAnt+paso*k;
    iAnt=i;zAnt=top[i];
  }
  return L.map((c,i)=>{
    const z0=i?top[i-1]:P.base, z1=top[i];
    const esp=z1==null||z0==null?NaN:z1-z0;
    return{...c,rama,z0:+(+z0).toFixed(3),z1:z1==null?null:+(+z1).toFixed(3),esp:+esp.toFixed(3),
      hito:P.hitos[c.nombre]!=null,
      confirmar:z0<4413-1e-9&&Math.abs(esp-espNormal)>0.005};
  });
}
// Todas las capas del dique (pila principal y ramas). Se calcula una vez.
const _rtaCache={};
function _rtaCapas(dq){
  if(_rtaCache[dq])return _rtaCache[dq];
  const P=_RTA_PLANOS[dq];if(!P)return[];
  return _rtaCache[dq]=[P,...(P.ramas||[])].flatMap((p,i)=>_rtaPila(p,P.espNormal,i>0));
}
// Errores de la lista (para las pruebas y para avisar en pantalla)
function _rtaRevisar(dq){
  const C=_rtaCapas(dq),err=[];
  C.forEach(c=>{
    if(c.z1==null)err.push(c.nombre+' no tiene cota: agregue un hito al final de la lista');
    else if(!(c.esp>0))err.push(c.nombre+' queda con espesor '+c.esp+' m: revise los hitos');
  });
  return err;
}
// Cota más baja y más alta: del dique, o solo de una sección
function _rtaRango(dq,s){
  const C=_rtaCapas(dq).filter(c=>!s||_rtaEnSec(s,c));
  return C.length?[Math.min(...C.map(c=>c.z0)),Math.max(...C.map(c=>c.z1))]:[0,0];
}

// Elementos para el módulo de la corona: misma forma que _rcoElementos.
// Con "s" devuelve solo las capas de esa sección, con su forma.
function _rtaElementos(dq,s){
  const S=_rtaSecs(dq), todas=_rtaCapas(dq).filter(c=>c.z1!=null&&c.esp>0&&(!s||_rtaEnSec(s,c)));
  return todas.map(c=>{
    // En la corona la cara interior es el muro reforzado; abajo, el dique
    // existente. Una capa de la plataforma a la misma cota que una del talud
    // (CC-05 y C-25 en la sección B) empieza donde termina el talud.
    const junto=c.rama&&s&&todas.some(o=>!o.rama&&o.z0<c.z1-1e-6&&o.z1>c.z0+1e-6);
    const xd=c.z0>=4413-1e-9?_rcoXI:junto?_rtaXE:z=>_rtaXDs(dq,s,z), xr=z=>_rtaXRs(dq,s,c,z);
    const pts=[[xd(c.z0),c.z0],[xr(c.z0),c.z0],[xr(c.z1),c.z1],[xd(c.z1),c.z1]];
    const e={key:'CAP:'+c.nombre,tipo:'CAP',nombre:c.nombre,serie:c.serie,rama:c.rama,mat:c.mat,z0:c.z0,z1:c.z1,esp:c.esp,
      confirmar:c.confirmar,pts,xa:xd,xr};
    if(S.length)e.secs=S.filter(x=>_rtaEnSec(x,c)).map(x=>x.id);
    return e;
  });
}

// Resumen: avance por espesor liberado, cota alcanzada desde el pie y conteo
// por serie. Con "s", el de esa sección. Sin "s" en un dique con secciones, el
// avance es el promedio de ellas y la cota la de la más atrasada.
function _rtaResumen(dq,s){
  const C=_rtaElementos(dq,s).sort((a,b)=>a.z0-b.z0);
  let espLib=0,espTot=0;
  const series={}, est=C.map(c=>_rtaEstadoSec(dq,s,c));
  C.forEach((c,i)=>{
    espTot+=c.esp;if(est[i]==='lib')espLib+=c.esp;
    const q=series[c.serie]||(series[c.serie]={total:0,lib:0,ejec:0});
    q.total++;if(est[i]==='lib')q.lib++;if(est[i]==='ejec')q.ejec++;
  });
  // En una sección, hasta 2 capas del fondo sin registro no frenan la cota si
  // la siguiente ya está liberada (el plano tiene C-01 y el registro empieza en C-02)
  let i0=0;if(s){const k=est.indexOf('lib');if(k>0&&k<=2)i0=k;}
  let cota=C.length?C[0].z0:0;
  for(let i=i0;i<C.length&&est[i]==='lib';i++)cota=C[i].z1;
  const r={pct:espTot>0?Math.round(espLib/espTot*100):0,cota:+cota.toFixed(2),series,
    total:C.length,lib:est.filter(x=>x==='lib').length,
    faltan:C.filter((c,i)=>est[i]!=='lib').map(c=>c.nombre), rev:C.filter((c,i)=>est[i]==='rev').map(c=>c.nombre)};
  const S=s?[]:_rtaSecs(dq);
  if(S.length){
    r.secs=S.map(x=>({s:x,r:_rtaResumen(dq,x)}));
    r.pct=Math.round(r.secs.reduce((t,x)=>t+x.r.pct,0)/S.length);
    r.cota=Math.min(...r.secs.map(x=>x.r.cota));
  }
  return r;
}
// Área y volumen de todos los tramos del dique: cada tramo se suma una sola vez
function _rtaTotales(dq){
  const t={n:0,area:0,vol:0,revN:0,revArea:0,revVol:0};
  _rtaElementos(dq).forEach(e=>{const S=_rcoLibSum(_rcoLibDe(dq,e.key),e.esp);Object.keys(t).forEach(k=>t[k]+=S[k]);});
  return t;
}
// "C-30, C-31, C-32" → "C-30 a C-32"
function _rtaRangos(N){
  const g=[], num=n=>+n.split('-')[1];
  N.slice().sort((a,b)=>b.split('-')[0].localeCompare(a.split('-')[0])||num(a)-num(b)).forEach(n=>{const [p,x]=n.split('-'),u=g[g.length-1];if(u&&u.p===p&&+x===u.b+1)u.b=+x;else g.push({p,a:+x,b:+x});});
  const f=(p,x)=>p+'-'+String(x).padStart(2,'0');
  return g.map(x=>x.a===x.b?f(x.p,x.a):f(x.p,x.a)+' a '+f(x.p,x.b)).join(', ');
}

// ── Dibujo ───────────────────────────────────────────────────────────────────
// Escala vertical ×2, como en el plano.
const _RTA_K=10, _RTA_VE=2, _RTA_PADX=70, _RTA_PADY=30;
const _rtaX=x=>+(_RTA_PADX+(x+4)*_RTA_K).toFixed(1);
const _rtaY=(dq,z,zt)=>+(_RTA_PADY+((zt==null?_rtaRango(dq)[1]:zt)-z)*_RTA_K*_RTA_VE).toFixed(1);

function _rtaSvg(dq,opts){
  opts=opts||{};
  const s=_rtaSecDe(dq,opts.sec||_rtaSecAct);
  const els=_rtaElementos(dq,s);
  if(!els.length)return`<div style="padding:2rem;text-align:center;color:#64748b">Sin capeo cargado para este dique.</div>`;
  const [zb,zt]=_rtaRango(dq,s);
  const Y=z=>_rtaY(dq,z,zt), zf=_rtaGeo(dq).previas||zb;   // zf = fondo del dibujo
  const W=_rtaX(Math.max(...els.map(e=>Math.max(e.xr(e.z0),e.xr(e.z1))),zf<zb?_rtaXE(zf)-11:0))+190, H=Y(zf)+44;
  const rg=_rcoRangoPer();
  const marcaProg=r=>_rcoAtrasado(r)?_RCO_ATR:_rcoEnPeriodo(r,rg)?_RCO_PROG.stroke:null;
  const elegido=k=>!opts.imprimir&&(_rcoMulti?_rcoMulti.has(k):_rcoSel===k);

  // Dique existente (gris) bajo la 4413 y muro reforzado (gris rayado) en la corona
  const dqx=[[-4,4413],[_rtaXD(dq,4413),4413]];
  for(let z=4413;z>zf;z-=0.25)dqx.push([_rtaXDs(dq,s,z),z]);
  dqx.push([_rtaXDs(dq,s,zf),zf],[-4,zf]);
  const previas=zf<zb?`<polygon points="${[[_rtaXD(dq,zf),zf],[_rtaXE(zf),zf],[_rtaXE(zb),zb],[_rtaXD(dq,zb),zb]].map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ')}" fill="url(#rtaPrev)" stroke="#818cf8" stroke-width="1"/>
    <text x="${_rtaX((_rtaXE(zf)+_rtaXD(dq,zf))/2+(zb-zf)/2)}" y="${Y((zf+zb)/2)}" text-anchor="middle" dominant-baseline="central" font-size="8.5" font-weight="700" fill="#4338ca" stroke="#fff" stroke-width="3" paint-order="stroke" style="font-family:Arial,sans-serif">Capas anteriores</text>`:'';
  const alc=_rtaResumen(dq,s).cota, yDE=Y(zf+(4413-zf)*0.45);   // el rótulo se corre si la línea "Alcanzado" lo cruza
  const existente=`<polygon points="${dqx.map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ')}" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
    <text x="${_rtaX(6)}" y="${Math.abs(yDE-Y(alc))<20?Y(alc)+32:yDE}" font-size="13" font-weight="700" fill="#94a3b8" style="font-family:Arial,sans-serif">Dique existente</text>`;
  const sr=typeof _rcoXL==='function'?`<g><title>Muro reforzado, CMS y zanja de anclaje: ver la vista Corona 4416</title>
    <polygon points="${[[_rcoXL(4413),4413],[_rcoXI(4413),4413],[_rcoXI(zt),zt],[_rcoXL(zt),zt]].map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ')}" fill="url(#rtaSR)" stroke="#64748b" stroke-width="1"/>
    <text x="${_rtaX(_rcoXL(4413))-4}" y="${Y(4414.5)}" text-anchor="end" font-size="9" font-weight="700" fill="#475569" style="font-family:Arial,sans-serif">Muro S.R.</text></g>`:'';

  const formas=els.map(e=>{
    const ke=_rtaEstadoSec(dq,s,e), st=_rtaEst(ke), r=_rcoReg(dq,e.key), sel=elegido(e.key), mp=ke==='lib'?null:marcaProg(r);
    const p=e.pts.map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ');
    const cz=(e.z0+e.z1)/2, cx=(e.xa(cz)+e.xr(cz))/2;
    const L=_rcoLibDe(dq,e.key), pz=_rcoParcial(dq,e.key)?_rcoLibSum(L,e.esp):null;
    // Con secciones el color ya dice si ese corte está liberado: no se raya
    const par=s?null:pz, ant=s&&ke==='ejec'&&!L.length?_rtaAvanceAnt(dq,e):null, ojo=s&&ke==='lib'&&L.some(_rcoAbierto);
    const fino=e.esp<0.45;
    const tip=e.nombre+' · '+_rcoF(e.z0)+' → '+_rcoF(e.z1)+' · esp. '+e.esp+' m · '+e.mat+' · '+st.label
      +(e.confirmar?' · cotas repartidas entre hitos: confirmar con topografía':'')
      +(s?' · sección '+s.id+' en '+_rcoProgFmt(_rtaProgSec(s,e)):'')
      +(pz?' · liberado parcial '+_rcoM2(pz.area)+' m² en '+pz.n+' tramo'+(pz.n>1?'s':''):'')
      +(ant?' · '+ant.pct+' % del área en el registro anterior, sin progresivas':'')
      +(L.some(_rcoAbierto)?' · tiene un tramo en revisión':'')
      +(r&&r.prog_ini?' · programado '+_rcoProgTxt(r)+(_rcoAtrasado(r)?' (atrasado)':''):'');
    return`<g ${opts.imprimir?'':`onclick="_rcoElegir('${e.key}')" style="cursor:pointer"`}>
      <title>${_rcoH(tip)}</title>
      <polygon points="${p}" fill="${st.fill}" stroke="${sel?'#0284c7':st.stroke}" stroke-width="${sel?2.6:0.9}"/>
      ${par?`<polygon points="${p}" fill="url(#rcoRayas)" stroke="#16a34a" stroke-width="1.4" style="pointer-events:none"/>`:''}
      ${mp?`<polygon points="${p}" fill="${mp===_RCO_ATR?'rgba(220,38,38,.10)':_RCO_PROG.fill}" stroke="${mp}" stroke-width="2" stroke-dasharray="6 3" style="pointer-events:none"/>`:''}
      ${sel&&_rcoMulti?`<polygon points="${p}" fill="rgba(2,132,199,.28)" stroke="#0284c7" stroke-width="2.4" style="pointer-events:none"/>`:''}
      <text x="${_rtaX(cx)}" y="${Y(cz)}" text-anchor="middle" dominant-baseline="central" font-size="${fino?6.5:10.5}" font-weight="800" fill="${st.txt}" ${par?'stroke="#fff" stroke-width="3" paint-order="stroke" ':''}style="pointer-events:none;font-family:Arial,sans-serif">${par?'◑ ':''}${_rcoH(e.nombre)}${e.confirmar&&!fino?' *':''}${ojo?' ⚠':''}${ant?' · '+ant.pct+' %':''}</text>
    </g>`;
  }).join('');

  // Cotas del plano (hitos) a la derecha del borde exterior; se omiten las muy
  // juntas (en el talud y en la plataforma por separado) y las internas de la
  // corona (están en la vista Corona 4416)
  const zUlt={}, deN={};els.forEach(e=>{deN[e.nombre]=e;});
  const P=_RTA_PLANOS[dq], H0=[P,...(P.ramas||[])].flatMap(p=>Object.entries(p.hitos)).filter(([n])=>deN[n]);
  const hitos=H0.filter(([n,z])=>!(z>4413+1e-9&&z<zt-1e-9)).sort((a,b)=>b[1]-a[1]).filter(([n,z])=>{
    const lado=deN[n].rama?'b':'t';
    if(zUlt[lado]!=null&&zUlt[lado]-z<(lado==='b'?0.7:0.9))return false;zUlt[lado]=z;return true;}).map(([n,z])=>{
    const x=_rtaX(deN[n].xr(z))+8,y=Y(z);
    return`<line x1="${x}" y1="${y}" x2="${x+104}" y2="${y}" stroke="#dc2626" stroke-width="1"/>
      <path d="M${x+8},${y} l-5,-8 h10 z" fill="#dc2626"/>
      <text x="${x+18}" y="${y-4}" font-size="10.5" fill="#334155" style="font-family:Arial,sans-serif"><tspan font-weight="700">${_rcoF(z)}</tspan> · ${_rcoH(n)}</text>`;
  }).join('');

  const alcanzado=alc>zb?`<line x1="${_rtaX(-4)}" y1="${Y(alc)}" x2="${_rtaX(s&&alc<4413?_rtaXDs(dq,s,alc):_rtaXI(dq,alc))}" y2="${Y(alc)}" stroke="#16a34a" stroke-width="2" stroke-dasharray="6 3"/>
    <text x="${_rtaX(-4)}" y="${Y(alc)+(alc>4414&&alc<4414.9?13:-5)}" font-size="10.5" font-weight="700" fill="#16a34a" style="font-family:Arial,sans-serif">Alcanzado ${_rcoF(alc)}</text>`:'';

  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#f8fafc" role="img" aria-label="Capeo del talud ${dq}${s?' · sección '+s.id:''}">
    <defs><pattern id="rcoRayas" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="7" fill="#16a34a" fill-opacity=".6"/></pattern>
      <pattern id="rtaSR" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.2" height="5" fill="#64748b" fill-opacity=".55"/></pattern>
      <pattern id="rtaPrev" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#eef2ff"/><rect width="1.2" height="9" fill="#818cf8"/></pattern></defs>
    ${existente}${previas}${sr}${formas}${hitos}${alcanzado}
    ${s?`<text x="${W-14}" y="26" text-anchor="end" font-size="17" font-weight="800" fill="#334155" style="font-family:Arial,sans-serif">SECCIÓN ${s.id} · ${_rcoProgFmt(s.prog)}</text>`:''}
    <text x="${W/2}" y="${H-10}" text-anchor="middle" font-size="10" fill="#64748b" style="font-family:Arial,sans-serif">Talud exterior 2.5H:1V · escala vertical ×2 · corte esquemático: cotas del plano, anchos aproximados${s?' · ⚠ la capa tiene un tramo en revisión':''}${els.some(e=>e.confirmar)?' · * cotas por confirmar con topografía':''}</text>
  </svg>`;
}

// Tarjeta del dique para la pantalla
function _rtaTarjeta(d,act,progs){
  const r=_rtaResumen(d.key);
  const pd=progs.filter(x=>x.dq===d.key), nP=pd.filter(x=>x.en).length, nA=pd.filter(x=>x.atr).length;
  const nPar=_rtaElementos(d.key).filter(e=>_rcoParcial(d.key,e.key)).length;
  const ser=Object.entries(r.series).map(([s,c])=>`${s} <b style="color:var(--text)">${c.lib}/${c.total}</b>`).join(' · ');
  return`<div onclick="_rcoSetDique('${d.key}')" style="cursor:pointer;flex:1;min-width:260px;background:var(--panel2);border:2px solid ${d.color};border-radius:9px;padding:.5rem .75rem;${act?'box-shadow:0 0 0 3px '+d.color+'33':'opacity:.85'}">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <span style="font-size:.7rem;font-weight:800;color:${d.color};text-transform:uppercase;letter-spacing:.06em">${d.label} · capeo</span>
      <span style="font-size:1.25rem;font-weight:900;color:${d.color};font-family:monospace">${r.pct}%</span>
    </div>
    <div style="height:6px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden;margin:.3rem 0">
      <div style="height:100%;width:${r.pct}%;background:${d.color}"></div></div>
    <div style="display:flex;justify-content:space-between;font-size:.62rem;color:var(--muted2);gap:.4rem;flex-wrap:wrap">
      ${r.secs?r.secs.map(x=>`<span>Sección ${x.s.id} <b style="color:var(--text);font-family:monospace">${_rcoF(x.r.cota)}</b> · ${x.r.pct}%</span>`).join(''):`<span>Cota alcanzada <b style="color:var(--text);font-family:monospace">${_rcoF(r.cota)}</b></span>`}
      <span>Liberadas <b style="color:var(--text)">${r.lib}/${r.total}</b> · ${ser}</span>
    </div>
    ${nP||nA||nPar?`<div style="display:flex;gap:.6rem;font-size:.62rem;margin-top:.25rem;flex-wrap:wrap">
      ${nPar?`<span style="color:#4ade80;font-weight:700">◑ ${nPar} con liberación parcial</span>`:''}
      ${nP?`<span style="color:#60a5fa;font-weight:700">▭ ${nP} programado${nP>1?'s':''} · ${_rcoH(_RCO_PER.find(p=>p[0]===_rcoPer)[1].toLowerCase())}</span>`:''}
      ${nA?`<span style="color:#f87171;font-weight:700">⚠ ${nA} atrasado${nA>1?'s':''}</span>`:''}</div>`:''}
  </div>`;
}

// Pestañas de sección y totales (solo diques con secciones)
function _rtaBarraSecs(dq){
  const R=_rtaResumen(dq);if(!R.secs)return'';
  const col=_RCO_DIQUES.find(d=>d.key===dq).color, act=_rtaSecDe(dq,_rtaSecAct).id, T=_rtaTotales(dq), ant=_rtaConAvanceAnt(dq);
  const kpi=(l,v,c,sub)=>`<div style="flex:1;min-width:150px;border:2px solid ${c};border-radius:9px;background:var(--panel2);padding:.4rem .65rem">
    <div style="font-size:.6rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.05em">${l}</div>
    <div style="font-size:1.05rem;font-weight:900;color:${c};font-family:monospace">${v}</div><div style="font-size:.6rem;color:var(--muted2)">${sub}</div></div>`;
  return`<div style="display:flex;gap:.6rem;flex-wrap:wrap">
      ${kpi('Volumen liberado',_rcoM2(T.vol)+' m³','#10b981','área × espesor de cada tramo')}
      ${kpi('Área liberada',_rcoM2(T.area)+' m²','#06b6d4',T.n+' tramo'+(T.n===1?'':'s'))}
      ${kpi('En revisión',_rcoM2(T.revVol)+' m³','#ea580c',T.revN+' tramo'+(T.revN===1?'':'s')+' · no suma a lo liberado')}
      ${ant.length?kpi('Avance sin progresivas',_rcoM2(ant.reduce((t,x)=>t+x.a.vol,0))+' m³','#d97706',_rtaRangos(ant.map(x=>x.c.nombre))+' · % de área del plano anterior, no suma'):''}
    </div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap">${R.secs.map(({s,r})=>{const on=s.id===act;
      return`<button onclick="_rtaSetSec('${s.id}')" style="flex:1;min-width:190px;text-align:left;cursor:pointer;border:2px solid ${on?col:'var(--border)'};border-radius:9px;background:${on?col+'22':'var(--panel2)'};padding:.4rem .65rem;color:var(--text)">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:.78rem;color:${on?col:'var(--text)'}">Sección ${s.id} <span style="font-weight:400;color:var(--muted2);font-family:monospace;font-size:.62rem">${_rcoProgFmt(s.prog)}</span></b><b style="font-family:monospace;font-size:.85rem">${r.pct}%</b></div>
        <div style="font-size:.62rem;color:var(--muted2)">Cota <b style="color:var(--text);font-family:monospace">${_rcoF(r.cota)}</b> · ${r.faltan.length?'faltan '+r.faltan.length+': '+_rcoH(_rtaRangos(r.faltan)):'completa'}</div></button>`;}).join('')}</div>`;
}

// ── Impresión A3 ─────────────────────────────────────────────────────────────
function _rcoImprimirTalud(){
  const dk=_rcoDique, dq=_RCO_DIQUES.find(d=>d.key===dk), r=_rtaResumen(dk), rgI=_rcoRangoPer(), [zb,zt]=_rtaRango(dk);
  const perI=rgI?(_RCO_PER.find(p=>p[0]===_rcoPer)[1]+' ('+(rgI[0]===rgI[1]?_rcoDMY(rgI[0]):_rcoDMY(rgI[0])+' al '+_rcoDMY(rgI[1]))+')'):'';
  const filas=_rtaElementos(dk).sort((a,b)=>b.z0-a.z0).map(e=>{
    const s=_RCO_EST[_rcoEstado(dk,e.key)], g=_rcoReg(dk,e.key);
    return`<tr><td><b>${_rcoH(e.nombre)}</b>${e.confirmar?' *':''}</td><td>${_rcoH(e.mat)}</td><td class="n">${_rcoF(e.z0)} → ${_rcoF(e.z1)}</td><td class="n">${e.esp}</td>
      <td><span class="e" style="background:${s.fill};border-color:${s.stroke};color:${s.txt}">${s.label}</span></td><td class="n">${g&&g.fecha&&s!==_RCO_EST.pend?_rcoDMY(g.fecha):''}</td>
      <td class="n">${_rcoLibDe(dk,e.key).map(x=>_rcoProgFmt(x.prog_ini)+'–'+_rcoProgFmt(x.prog_fin)+' · '+_rcoM2(x.area)+' m² · '+_rcoF(x.cota)).join('<br>')}</td>
      <td class="n" style="${_rcoAtrasado(g)?'color:#dc2626;font-weight:700':_rcoEnPeriodo(g,rgI)?'color:#1d4ed8;font-weight:700':''}">${_rcoProgTxt(g)}${_rcoAtrasado(g)?' atrasado':''}</td><td>${_rcoH(g&&g.notas||'')}</td></tr>`;
  }).join('');
  if(r.secs)return _rtaImprimirSecs(dk,dq,r,perI,rgI);
  const ser=Object.entries(r.series).map(([s,c])=>`<div>Serie ${_rcoH(s)}<b>${c.lib} / ${c.total}</b></div>`).join('');
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Capeo del talud · ${dk}</title><style>
    @page{size:A3 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#0f172a;margin:0}
    h1{font-size:18px;margin:0}.sub{font-size:11px;color:#475569;margin:2px 0 10px}
    .k{display:flex;gap:10px;margin-bottom:10px}.k div{flex:1;border:2px solid ${dq.color};border-radius:6px;padding:6px 10px;font-size:11px;color:#475569}.k b{display:block;font-size:17px;color:#0f172a}
    .ley{display:flex;gap:14px;font-size:11px;margin:6px 0}.ley span{display:inline-flex;align-items:center;gap:5px}.ley i{width:14px;height:10px;border:1.5px solid;display:inline-block}
    .cols{display:grid;grid-template-columns:3fr 2fr;gap:14px;align-items:start}.dib{border:1px solid #cbd5e1}
    table{width:100%;border-collapse:collapse;font-size:8.5px}th,td{border:1px solid #cbd5e1;padding:1px 4px;text-align:left}th{background:#f1f5f9}
    .n{font-family:monospace;white-space:nowrap}.e{border:1px solid;border-radius:3px;padding:0 4px;white-space:nowrap}.nota{font-size:9px;color:#475569;margin-top:6px}
  </style></head><body>
    <h1>Recrecimiento R3 · Capeo del talud · ${_rcoH(dq.label)} (${dk})</h1>
    <div class="sub">Nv. ${_rcoF(zb)} → ${_rcoF(zt)} · plano ${_rcoH(_RTA_PLANOS[dk].plano)} · estado al ${_rcoDMY(_rcoHoy())}${perI?` · programación resaltada: ${_rcoH(perI)}`:''}</div>
    <div class="k"><div>Avance por espesor<b>${r.pct}%</b></div><div>Cota alcanzada<b>${_rcoF(r.cota)}</b></div><div>Capas liberadas<b>${r.lib} / ${r.total}</b></div>${ser}</div>
    <div class="ley">${Object.values(_RCO_EST).map(s=>`<span><i style="background:${s.fill};border-color:${s.stroke}"></i>${s.label}</span>`).join('')}<span><i style="background:${_RCO_RAYAS};border-color:#16a34a"></i>Liberación parcial</span>${rgI?'<span><i style="border:2px dashed #1d4ed8"></i>Programado</span>':''}<span><i style="border:2px dashed #dc2626"></i>Atrasado</span></div>
    <div class="cols"><div><div class="dib">${_rtaSvg(dk,{imprimir:true})}</div><div class="nota">* Cotas repartidas entre las etiquetas del plano: confirmar con topografía. El muro reforzado, las CMS y la zanja de anclaje se reportan en la impresión de la Corona 4416.</div></div>
      <table><thead><tr><th>Capa</th><th>Material</th><th>Cotas</th><th>Esp. (m)</th><th>Estado</th><th>Fecha</th><th>Liberado parcial (progresivas · área · cota)</th><th>Programado</th><th>Notas</th></tr></thead><tbody>${filas}</tbody></table></div>
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>
  </body></html>`;
  const w=window.open('','_blank');
  if(!w){toast('El navegador bloqueó la ventana de impresión',true);return;}
  w.document.open();w.document.write(html);w.document.close();
}

// A3 de un dique con secciones: primera hoja los cortes, segunda la tabla con
// el estado de cada capa en cada sección, su área y su volumen
function _rtaImprimirSecs(dk,dq,r,perI,rgI){
  const T=_rtaTotales(dk), S=_rtaSecs(dk);
  const filas=_rtaElementos(dk).sort((a,b)=>a.rama-b.rama||b.z0-a.z0).map(e=>{
    const L=_rcoLibDe(dk,e.key), q=_rcoLibSum(L,e.esp), g=_rcoReg(dk,e.key);
    const cel=S.map(s=>{if(!e.secs.includes(s.id))return'<td class="c">—</td>';
      const x=_rtaEst(_rtaEstadoSec(dk,s,e));return`<td class="c" style="background:${x.fill};color:${x.txt}">${x.label}</td>`;}).join('');
    return`<tr><td><b>${_rcoH(e.nombre)}</b></td><td class="n">${_rcoF(e.z0)} → ${_rcoF(e.z1)}</td>${cel}
      <td class="n">${L.map(x=>_rcoProgFmt(x.prog_ini)+'–'+_rcoProgFmt(x.prog_fin)+' ('+_rcoDMY(x.fecha)+')'+(_rcoAbierto(x)?' en revisión':'')).join('<br>')||(a=>a?a.pct+' % del área, sin progresivas':'')(_rcoEstado(dk,e.key)==='lib'?null:_rtaAvanceAnt(dk,e))}</td>
      <td class="n d">${q.n?_rcoM2(q.area):''}</td><td class="n d">${q.n?_rcoM2(q.vol):''}</td><td class="n d">${q.revN?_rcoM2(q.revVol):''}</td>
      <td class="n">${_rcoProgTxt(g)}${_rcoAtrasado(g)?' atrasado':''}</td><td>${_rcoH(g&&g.notas||'')}</td></tr>`;
  }).join('');
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Capeo del talud · ${dk}</title><style>
    @page{size:A3 landscape;margin:10mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,sans-serif;color:#0f172a;margin:0}
    h1{font-size:18px;margin:0}.sub{font-size:11px;color:#475569;margin:2px 0 8px}
    .k{display:flex;gap:8px;margin-bottom:8px}.k div{flex:1;border:2px solid ${dq.color};border-radius:6px;padding:5px 9px;font-size:10px;color:#475569}.k b{display:block;font-size:15px;color:#0f172a}
    .ley{display:flex;gap:14px;font-size:11px;margin:5px 0}.ley span{display:inline-flex;align-items:center;gap:5px}.ley i{width:14px;height:10px;border:1.5px solid;display:inline-block}
    .sec{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dib{border:1px solid #cbd5e1;break-inside:avoid;background:#f8fafc}.dib svg{height:103mm!important}
    table{width:100%;border-collapse:collapse;font-size:8.5px;break-before:page}thead{display:table-header-group}tr{break-inside:avoid}th,td{border:1px solid #cbd5e1;padding:1px 4px;text-align:left}th{background:#f1f5f9}
    .n{font-family:monospace;white-space:nowrap}.d{text-align:right}.c{text-align:center;white-space:nowrap}
  </style></head><body>
    <h1>Recrecimiento R3 · Capeo del talud · ${_rcoH(dq.label)} (${dk})</h1>
    <div class="sub">${_rcoH(_RTA_PLANOS[dk].plano)} · estado al ${_rcoDMY(_rcoHoy())}${perI?` · programación resaltada: ${_rcoH(perI)}`:''}</div>
    <div class="k"><div>Volumen liberado<b>${_rcoM2(T.vol)} m³</b></div><div>Área liberada<b>${_rcoM2(T.area)} m²</b></div><div>En revisión<b>${_rcoM2(T.revVol)} m³</b></div>${r.secs.map(x=>`<div>Sección ${x.s.id} · ${x.r.pct}%<b>${_rcoF(x.r.cota)}</b>${x.r.faltan.length?'faltan '+_rcoH(_rtaRangos(x.r.faltan)):'completa'}</div>`).join('')}</div>
    <div class="ley">${['pend','ejec','rev','lib'].map(_rtaEst).map(s=>`<span><i style="background:${s.fill};border-color:${s.stroke}"></i>${s.label}</span>`).join('')}${rgI?'<span><i style="border:2px dashed #1d4ed8"></i>Programado</span>':''}<span><i style="border:2px dashed #dc2626"></i>Atrasado</span></div>
    <div class="sec">${S.map(s=>`<div class="dib">${_rtaSvg(dk,{imprimir:true,sec:s.id})}</div>`).join('')}</div>
    <table><thead><tr><th>Capa</th><th>Cotas</th>${S.map(s=>`<th class="c">Sección ${s.id}</th>`).join('')}<th>Tramos (progresivas · fecha)</th><th>Área m²</th><th>Volumen m³</th><th>En revisión m³</th><th>Programado</th><th>Notas</th></tr></thead><tbody>${filas}
      <tr><th colspan="${3+S.length}">Total</th><th class="n d">${_rcoM2(T.area)}</th><th class="n d">${_rcoM2(T.vol)}</th><th class="n d">${_rcoM2(T.revVol)}</th><th colspan="2"></th></tr></tbody></table>
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>
  </body></html>`;
  const w=window.open('','_blank');
  if(!w){toast('El navegador bloqueó la ventana de impresión',true);return;}
  w.document.open();w.document.write(html);w.document.close();
}
