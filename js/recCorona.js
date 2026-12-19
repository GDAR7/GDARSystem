// ══ RECRECIMIENTO R3 · CORONA 4416 ══════════════════════════════════════════
// Sección de la corona (Nv. 4413.00 → 4416.00) del plano UR
// SKT-UR-2026-PR-PCC-001, dibujada con sus medidas reales, con el estado de
// cada elemento por dique: Pendiente · En ejecución · Liberada, y sus tramos
// liberados por progresiva (liberaciones parciales, sql/rec_corona_lib.sql).
//
// Registro aparte (tabla rec_corona, ver sql/rec_corona.sql): no usa ni toca
// la tabla "capas" de Recrecimiento ni sus áreas dibujadas.
//
// La geometría vive aquí; la tabla solo guarda el estado. Un elemento sin
// fila en la tabla está pendiente.

// ── Geometría de la sección (metros) ─────────────────────────────────────────
// x = 0 en el pie del muro reforzado a la cota 4413.00.
// Talud del muro reforzado 1.5H:1V · ancho del muro reforzado 1.00 m ·
// corona de 8.00 m · talud exterior 2.5H:1V · CMS de 6.00 m.
const _RCO_Z0=4413, _RCO_Z1=4416;
const _rcoXL=z=>(z-_RCO_Z0)*1.5;            // cara exterior del muro reforzado
const _rcoXI=z=>_rcoXL(z)+1;                // cara interior del muro reforzado
const _rcoXR=z=>12.5+(_RCO_Z1-z)*2.5;       // talud exterior

// Las 6 capas de la corona. Las de 0.30 m llevan su CMS a la izquierda.
const _RCO_CAPAS=[
  {i:1,z0:4413.00,esp:0.30,cms:'CMS-1'},
  {i:2,z0:4413.30,esp:0.75},
  {i:3,z0:4414.05,esp:0.30,cms:'CMS-2'},
  {i:4,z0:4414.35,esp:0.75},
  {i:5,z0:4415.10,esp:0.30,cms:'CMS-3'},
  {i:6,z0:4415.40,esp:0.60},
];
// Primer número de capa de cada dique en la corona
const _RCO_DIQUES=[
  {key:'DA',label:'Dique Auxiliar',  color:'#06b6d4',n0:57},
  {key:'DI',label:'Dique Intermedio',color:'#f59e0b',n0:8},
  {key:'DP',label:'Dique Principal', color:'#10b981',n0:9},
];
// Muro reforzado: C-1A … C-8B de 0.175 m y C-9 de 0.20 m (total 3.00 m)
const _RCO_SR=(()=>{const a=[];let z=_RCO_Z0;
  for(let n=1;n<=8;n++)for(const l of ['A','B']){a.push({nombre:'C-'+n+l,z0:+z.toFixed(3),esp:0.175});z+=0.175;}
  a.push({nombre:'C-9',z0:+z.toFixed(3),esp:0.20});return a;})();
// Zanja de anclaje: tres capas (0.20, 0.15 y 0.15 m) dentro de la última capa,
// de 4415.50 a la corona 4416.00
const _RCO_ZA=[
  {nombre:'ZA-C1',z0:4415.50,esp:0.20},
  {nombre:'ZA-C2',z0:4415.70,esp:0.15},
  {nombre:'ZA-C3',z0:4415.85,esp:0.15},
];
// Perfilado de talud: límite del área de trabajo, del extremo de la CMS-1
// (4413.00) al extremo de la CMS-3 (4415.40). Es una actividad con estado.
const _RCO_PT=[[_RCO_Z0,4413.00],[4415.10,4415.40]];   // [cota de la CMS, cota del punto]
const _RCO_ZA_X=[6.0,7.0];
const _RCO_NIVELES=[4413.00,4414.05,4415.10,4416.00];

const _RCO_EST={
  pend:{label:'Pendiente',   fill:'#fecaca',stroke:'#ef4444',txt:'#7f1d1d',icon:'○'},
  ejec:{label:'En ejecución',fill:'#fde68a',stroke:'#d97706',txt:'#78350f',icon:'◐'},
  lib: {label:'Liberada',    fill:'#bbf7d0',stroke:'#16a34a',txt:'#14532d',icon:'●'},
};
// Las capas (gris en el plano) son de material común; el muro reforzado
// (C-1A … C-9) y las CMS son de material selecto. Las CMS llevan geomalla
// uniaxial en la base.
const _RCO_TIPOS={CAP:'Capa',SR:'Muro reforzado',CMS:'Capa de material selecto',ZA:'Zanja de anclaje',PT:'Actividad'};
const _RCO_MAT={CAP:'Material común',SR:'Material selecto',CMS:'Material selecto · geomalla uniaxial en la base',ZA:'—',PT:'Límite del área de trabajo'};

let _rcoDique=null, _rcoSel=null, _rcoDatos=null, _rcoError=null, _rcoCargando=false;
let _rcoEstadoForm=null;

// ── Programación (sql/rec_corona_prog.sql) ───────────────────────────────────
// Cada elemento puede tener un rango programado (prog_ini … prog_fin; un solo
// día = las dos fechas iguales). El dibujo resalta lo programado en el período
// elegido (borde azul punteado) y marca en rojo punteado lo atrasado: su fecha
// programada ya pasó y todavía no está liberado.
// "Programar varios": se marcan varios elementos en el dibujo y se les pone el
// mismo rango de una sola vez (útil para las franjas del muro reforzado).
const _RCO_PER=[['hoy','Hoy'],['sem','Esta semana'],['prox','Próxima semana'],['todo','Sin resaltar']];
const _RCO_PROG={stroke:'#1d4ed8',fill:'rgba(37,99,235,.10)'}, _RCO_ATR='#dc2626';
let _rcoPer='sem', _rcoMulti=null;
const _rcoMas=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
// Período elegido: [desde, hasta] (semanas de lunes a domingo) o null
function _rcoRangoPer(){
  const h=_rcoHoy();
  if(_rcoPer==='hoy')return[h,h];
  if(_rcoPer==='todo')return null;
  const lun=_rcoMas(h,-((new Date(h+'T12:00:00').getDay()+6)%7));
  const ini=_rcoPer==='prox'?_rcoMas(lun,7):lun;
  return[ini,_rcoMas(ini,6)];
}
const _rcoProgFin=r=>r&&(r.prog_fin||r.prog_ini)||null;
// ¿Está programado dentro del período? (los rangos se cruzan)
function _rcoEnPeriodo(r,rg){
  if(!r||!r.prog_ini||!rg)return false;
  return r.prog_ini<=rg[1]&&_rcoProgFin(r)>=rg[0];
}
// Atrasado: el último día programado ya pasó y no está liberado
function _rcoAtrasado(r){return!!(r&&r.prog_ini&&_rcoProgFin(r)<_rcoHoy()&&r.estado!=='lib');}
const _rcoProgTxt=r=>!r||!r.prog_ini?'':(_rcoProgFin(r)===r.prog_ini?_rcoDMY(r.prog_ini).slice(0,5):_rcoDMY(r.prog_ini).slice(0,5)+'–'+_rcoDMY(_rcoProgFin(r)).slice(0,5));
// Elementos programados en el período (o atrasados), de todos los diques
function _rcoProgramados(rg){
  const out=[];
  _RCO_DIQUES.forEach(d=>_rcoElementos(d.key).forEach(e=>{
    const r=_rcoReg(d.key,e.key);
    const en=_rcoEnPeriodo(r,rg),atr=_rcoAtrasado(r);
    if(en||atr)out.push({dq:d.key,e,r,en,atr,estado:_rcoEstado(d.key,e.key)});
  }));
  return out.sort((a,b)=>(a.r.prog_ini<b.r.prog_ini?-1:a.r.prog_ini>b.r.prog_ini?1:0)||a.dq.localeCompare(b.dq)||a.e.z0-b.e.z0);
}
// ── Liberaciones parciales (sql/rec_corona_lib.sql) ──────────────────────────
// QA/QC libera una capa por tramos: cada tramo guarda progresiva desde–hasta,
// área (m²) y cota. El dibujo raya en verde el elemento con tramos liberados
// (sin cambiar su estado); se marca Liberada a mano cuando se completa.
let _rcoLib=null, _rcoLibFalta=false;
// "0+672.00" o "672" → 672 (metros); NaN si no se entiende
function _rcoProgLee(t){
  t=String(t==null?'':t).replace(/\s/g,'').replace(',','.');
  const m=t.match(/^(\d+)\+(\d+(?:\.\d+)?)$/);
  if(m)return +m[1]*1000+ +m[2];
  return /^\d+(\.\d+)?$/.test(t)?+t:NaN;
}
// 672 → "0+672.00"
function _rcoProgFmt(v){v=+v;const k=Math.floor(v/1000+1e-9);return k+'+'+(v-k*1000).toFixed(2).padStart(6,'0');}
const _rcoM2=v=>(+v||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
function _rcoLibDe(dq,key){return(_rcoLib||[]).filter(x=>x.dique===dq&&x.elem===key).sort((a,b)=>a.prog_ini-b.prog_ini);}
// Tramo todavía no aceptado por calidad (estatus OPEN del registro importado).
// Los tramos puestos a mano no llevan estatus y cuentan como liberados.
const _rcoAbierto=x=>!!x.estatus&&!/^closed$/i.test(String(x.estatus).trim());
// Volumen (m³) del tramo: el guardado, o área × espesor (esp = el de la capa)
const _rcoVol=(x,esp)=>x.volumen!=null?+x.volumen:(+x.area||0)*(+(x.espesor!=null?x.espesor:esp)||0);
// Totales de lo liberado; lo que está en revisión va aparte (rev…)
function _rcoLibSum(L,esp){
  const A=L.filter(x=>!_rcoAbierto(x)), O=L.filter(_rcoAbierto), sum=(T,f)=>T.reduce((t,x)=>t+f(x),0);
  return{n:A.length,area:sum(A,x=>+x.area||0),largo:sum(A,x=>+x.prog_fin-x.prog_ini),vol:sum(A,x=>_rcoVol(x,esp)),
    revN:O.length,revArea:sum(O,x=>+x.area||0),revVol:sum(O,x=>_rcoVol(x,esp))};
}
// Elemento con tramos liberados que todavía no está Liberado del todo
const _rcoParcial=(dq,key)=>_rcoEstado(dq,key)!=='lib'&&_rcoLibDe(dq,key).some(x=>!_rcoAbierto(x));
const _RCO_RAYAS='repeating-linear-gradient(45deg,#16a34a 0 2px,transparent 2px 5px)';
const _rcoNomCorto=(dq,e)=>e.tipo==='CAP'?e.nombre+' '+dq:e.nombre;
function _rcoSetPer(p){_rcoPer=p;rRecrecimiento();}

const _rcoH=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const _rcoF=v=>(+v).toFixed(2);
const _rcoHoy=()=>{if(typeof today==='function')return today();const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const _rcoDMY=f=>{const p=String(f||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:'';};
const _rcoPuedeEditar=()=>!(typeof isModuleReadOnly==='function'&&isModuleReadOnly('recrecimiento'));

// Nombre de la capa i (1…6) en un dique: C-57 DA, C-08 DI, C-09 DP
function _rcoNombreCapa(dq,i){
  const d=_RCO_DIQUES.find(x=>x.key===dq);
  return 'C-'+String(d.n0+i-1).padStart(2,'0');
}

// Vista "Capeo talud" (js/recTalud.js): la misma pantalla con las capas del talud
// y la vista "Sección" de los diques con secciones (Auxiliar y Principal)
const _rcoEnSeccion=()=>typeof _recSecNueva==='function'&&_recSecNueva();
const _rcoEsTalud=()=>typeof _recVista!=='undefined'&&typeof _rtaElementos==='function'&&(_recVista==='talud'||_rcoEnSeccion());

// Todos los elementos de un dique, con su polígono en metros
function _rcoElementos(dq){
  if(_rcoEsTalud())return _rtaElementos(dq);
  const out=[];
  const poly=(z0,z1,xa,xb)=>[[xa(z0),z0],[xb(z0),z0],[xb(z1),z1],[xa(z1),z1]];
  _RCO_CAPAS.forEach(c=>{
    const z1=+(c.z0+c.esp).toFixed(3), nombre=_rcoNombreCapa(dq,c.i);
    if(c.cms){
      const xc=_rcoXI(c.z0)+6;
      out.push({key:'CMS:'+c.cms,tipo:'CMS',nombre:c.cms,z0:c.z0,z1,esp:c.esp,pts:poly(c.z0,z1,_rcoXI,()=>xc)});
      out.push({key:'CAP:'+nombre,tipo:'CAP',nombre,i:c.i,z0:c.z0,z1,esp:c.esp,pts:poly(c.z0,z1,()=>xc,_rcoXR)});
    }else{
      out.push({key:'CAP:'+nombre,tipo:'CAP',nombre,i:c.i,z0:c.z0,z1,esp:c.esp,pts:poly(c.z0,z1,_rcoXI,_rcoXR)});
    }
  });
  _RCO_SR.forEach(s=>{const z1=+(s.z0+s.esp).toFixed(3);
    out.push({key:'SR:'+s.nombre,tipo:'SR',nombre:s.nombre,z0:s.z0,z1,esp:s.esp,pts:poly(s.z0,z1,_rcoXL,_rcoXI)});});
  _RCO_ZA.forEach(s=>{const z1=+(s.z0+s.esp).toFixed(3);
    out.push({key:'ZA:'+s.nombre,tipo:'ZA',nombre:s.nombre,z0:s.z0,z1,esp:s.esp,pts:poly(s.z0,z1,()=>_RCO_ZA_X[0],()=>_RCO_ZA_X[1])});});
  // Línea (2 puntos), no polígono: x = extremo derecho de la CMS de esa cota
  const pt=_RCO_PT.map(([zc,z])=>[_rcoXI(zc)+6,z]);
  out.push({key:'PT:perfilado',tipo:'PT',nombre:'Perfilado de talud',z0:pt[0][1],z1:pt[1][1],esp:+(pt[1][1]-pt[0][1]).toFixed(2),pts:pt,linea:true});
  return out;
}

function _rcoReg(dq,key){return (_rcoDatos||[]).find(r=>r.dique===dq&&r.elem===key)||null;}
function _rcoEstado(dq,key){const r=_rcoReg(dq,key);return r&&_RCO_EST[r.estado]?r.estado:'pend';}

// Resumen de un dique: avance por espesor de capas liberadas, cota alcanzada
// (hasta donde todas las capas de abajo están liberadas) y conteos por tipo.
function _rcoResumen(dq){
  const els=_rcoElementos(dq);
  const capas=els.filter(e=>e.tipo==='CAP').sort((a,b)=>a.z0-b.z0);
  let espLib=0,cota=_RCO_Z0,seguido=true;
  capas.forEach(c=>{
    const lib=_rcoEstado(dq,c.key)==='lib';
    if(lib)espLib+=c.esp;
    if(seguido&&lib)cota=c.z1;else seguido=false;
  });
  const cuenta={};
  Object.keys(_RCO_TIPOS).forEach(t=>{
    const de=els.filter(e=>e.tipo===t);
    cuenta[t]={total:de.length,lib:de.filter(e=>_rcoEstado(dq,e.key)==='lib').length,
      ejec:de.filter(e=>_rcoEstado(dq,e.key)==='ejec').length};
  });
  return{pct:Math.round(espLib/(_RCO_Z1-_RCO_Z0)*100),cota:+cota.toFixed(2),cuenta};
}

// ── Carga ────────────────────────────────────────────────────────────────────
async function _rcoCargar(){
  if(typeof supa==='undefined'){_rcoDatos=[];return;}
  _rcoCargando=true;
  try{
    const{data,error}=await supa.from('rec_corona').select('*');
    if(error){
      _rcoError=/rec_corona|does not exist|schema cache/i.test(error.message||'')
        ?'Falta crear la tabla: ejecute sql/rec_corona.sql en Supabase.'
        :'No se pudo leer la corona: '+error.message;
      _rcoDatos=[];
    }else{_rcoError=null;_rcoDatos=data||[];}
  }catch(e){_rcoError='No se pudo conectar. Intente de nuevo.';_rcoDatos=[];}
  // Tramos liberados: si falta la tabla, la corona funciona igual y el panel avisa
  try{
    const{data,error}=await supa.from('rec_corona_lib').select('*');
    if(error){_rcoLib=[];_rcoLibFalta=/rec_corona_lib|does not exist|schema cache/i.test(error.message||'');}
    else{_rcoLib=data||[];_rcoLibFalta=false;}
  }catch(e){_rcoLib=[];}
  _rcoCargando=false;
}
async function _rcoActualizar(){_rcoDatos=null;rRecrecimiento();}

// ── Dibujo ───────────────────────────────────────────────────────────────────
// Escala vertical ×2, como en el plano, para que las franjas de 0.175 m se lean.
const _RCO_K=40, _RCO_VE=2, _RCO_PADX=60, _RCO_PADY=34;
const _rcoX=x=>+(_RCO_PADX+x*_RCO_K).toFixed(1);
const _rcoY=z=>+(_RCO_PADY+(_RCO_Z1-z)*_RCO_K*_RCO_VE).toFixed(1);

function _rcoSvg(dq,opts){
  opts=opts||{};
  const els=_rcoElementos(dq);
  const W=_rcoX(20)+150, H=_rcoY(_RCO_Z0)+30;
  const fsz={CAP:12,CMS:10,SR:6.5,ZA:6};
  const rg=_rcoRangoPer();
  // Marca de programación: azul punteado si cae en el período, rojo si está atrasado
  const marcaProg=r=>_rcoAtrasado(r)?_RCO_ATR:_rcoEnPeriodo(r,rg)?_RCO_PROG.stroke:null;
  const elegido=k=>!opts.imprimir&&(_rcoMulti?_rcoMulti.has(k):_rcoSel===k);
  const formas=els.filter(e=>!e.linea).map(e=>{
    const st=_RCO_EST[_rcoEstado(dq,e.key)], r=_rcoReg(dq,e.key);
    const sel=elegido(e.key);
    const p=e.pts.map(([x,z])=>_rcoX(x)+','+_rcoY(z)).join(' ');
    const cx=e.pts.reduce((s,q)=>s+q[0],0)/4, cz=(e.z0+e.z1)/2;
    const txt=e.tipo==='CAP'?e.nombre+' '+dq:e.nombre;
    const mp=marcaProg(r);
    const par=_rcoParcial(dq,e.key)?_rcoLibSum(_rcoLibDe(dq,e.key)):null;
    const ojo=_rcoEstado(dq,e.key)==='lib'&&_rcoLibDe(dq,e.key).some(_rcoAbierto);   // Liberada, pero calidad aún no la cierra
    const tip=_RCO_TIPOS[e.tipo]+' '+e.nombre+' · '+_rcoF(e.z0)+' → '+_rcoF(e.z1)+' · '+st.label+(ojo?' · tiene un tramo en revisión en el registro de calidad':'')
      +(par?' · liberado parcial '+_rcoM2(par.area)+' m² en '+par.n+' tramo'+(par.n>1?'s':''):'')
      +(r&&r.prog_ini?' · programado '+_rcoProgTxt(r)+(_rcoAtrasado(r)?' (atrasado)':''):'');
    return`<g ${opts.imprimir?'':`onclick="_rcoElegir('${e.key}')" style="cursor:pointer"`}>
      <title>${_rcoH(tip)}</title>
      <polygon points="${p}" fill="${st.fill}" stroke="${sel?'#0284c7':st.stroke}" stroke-width="${sel?2.6:e.tipo==='SR'?0.6:1}"/>
      ${par?`<polygon points="${p}" fill="url(#rcoRayas)" stroke="#16a34a" stroke-width="1.4" style="pointer-events:none"/>`:''}
      ${mp?`<polygon points="${p}" fill="${mp===_RCO_ATR?'rgba(220,38,38,.10)':_RCO_PROG.fill}" stroke="${mp}" stroke-width="${e.tipo==='SR'||e.tipo==='ZA'?1.6:2.2}" stroke-dasharray="6 3" style="pointer-events:none"/>`:''}
      ${sel&&_rcoMulti?`<polygon points="${p}" fill="rgba(2,132,199,.28)" stroke="#0284c7" stroke-width="2.6" style="pointer-events:none"/>`:''}
      <text x="${_rcoX(cx)}" y="${_rcoY(cz)}" text-anchor="middle" dominant-baseline="central" font-size="${fsz[e.tipo]}" font-weight="${e.tipo==='CAP'?800:700}" fill="${st.txt}" ${par?'stroke="#fff" stroke-width="3.5" paint-order="stroke" ':''}style="pointer-events:none;font-family:Arial,sans-serif">${_rcoH(txt)}${ojo?' ⚠':''}</text>
      ${par&&e.tipo==='CAP'&&e.esp>=0.6?`<text x="${_rcoX(cx)-40}" y="${_rcoY(cz)+15}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="800" fill="#15803d" stroke="#fff" stroke-width="3.5" paint-order="stroke" style="pointer-events:none;font-family:Arial,sans-serif">◑ ${_rcoM2(par.area)} m² liberados</text>`:''}
    </g>`;
  }).join('');
  // Geomalla uniaxial en la base de cada CMS (línea azul punteada, como en el plano)
  const geomallas=els.filter(e=>e.tipo==='CMS').map(e=>{const y=_rcoY(e.z0)-1.5;
    return`<line x1="${_rcoX(e.pts[0][0])}" y1="${y}" x2="${_rcoX(e.pts[1][0])}" y2="${y}" stroke="#1d4ed8" stroke-width="1.6" stroke-dasharray="5 3" style="pointer-events:none"/>`;}).join('');
  // Perfilado de talud: línea gruesa del color de su estado; un trazo ancho
  // transparente encima facilita el clic
  const lineas=els.filter(e=>e.linea).map(e=>{
    const st=_RCO_EST[_rcoEstado(dq,e.key)], sel=elegido(e.key), r=_rcoReg(dq,e.key), mp=marcaProg(r);
    const [a,b]=e.pts, x1=_rcoX(a[0]),y1=_rcoY(a[1]),x2=_rcoX(b[0]),y2=_rcoY(b[1]);
    const col=st===_RCO_EST.lib?'#15803d':st.stroke;
    return`<g ${opts.imprimir?'':`onclick="_rcoElegir('${e.key}')" style="cursor:pointer"`}>
      <title>${_rcoH(e.nombre+' · '+st.label+(r&&r.prog_ini?' · programado '+_rcoProgTxt(r)+(_rcoAtrasado(r)?' (atrasado)':''):''))}</title>
      ${mp?`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${mp}" stroke-width="11" stroke-dasharray="7 4" stroke-opacity=".55"/>`:''}
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${sel?'#0284c7':col}" stroke-width="${sel?6:4.5}" stroke-linecap="round"/>
      ${opts.imprimir?'':`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="16"/>`}
      <text x="${x2+6}" y="${y2-6}" font-size="9" font-weight="700" fill="${col}" style="pointer-events:none;font-family:Arial,sans-serif">Perfilado de talud</text>
    </g>`;
  }).join('');
  const niveles=_RCO_NIVELES.map(z=>{
    const x=_rcoX(_rcoXR(z))+6,y=_rcoY(z);
    return`<line x1="${x}" y1="${y}" x2="${x+96}" y2="${y}" stroke="#dc2626" stroke-width="1"/>
      <path d="M${x+8},${y} l-5,-8 h10 z" fill="#dc2626"/>
      <text x="${x+20}" y="${y-4}" font-size="11" fill="#334155" style="font-family:Arial,sans-serif">Nv. ${_rcoF(z)}</text>`;
  }).join('');
  const cotaAlc=_rcoResumen(dq).cota;
  const alc=cotaAlc>_RCO_Z0?`<line x1="${_rcoX(_rcoXL(cotaAlc))-30}" y1="${_rcoY(cotaAlc)}" x2="${_rcoX(_rcoXL(cotaAlc))-2}" y2="${_rcoY(cotaAlc)}" stroke="#16a34a" stroke-width="2"/>
      <text x="${_rcoX(_rcoXL(cotaAlc))-32}" y="${_rcoY(cotaAlc)-4}" text-anchor="end" font-size="10" font-weight="700" fill="#16a34a" style="font-family:Arial,sans-serif">Alcanzado ${_rcoF(cotaAlc)}</text>`:'';
  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#f8fafc" role="img" aria-label="Sección corona 4416 ${dq}">
    <defs><pattern id="rcoRayas" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="7" fill="#16a34a" fill-opacity=".6"/></pattern></defs>
    <line x1="${_rcoX(-1.5)}" y1="${_rcoY(_RCO_Z0)}" x2="${_rcoX(21.5)}" y2="${_rcoY(_RCO_Z0)}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 3"/>
    ${formas}${geomallas}${lineas}${niveles}${alc}
    <text x="${_rcoX(10)}" y="${H-8}" text-anchor="middle" font-size="9" fill="#64748b" style="font-family:Arial,sans-serif">Corona 8.00 m · talud exterior 2.5H:1V · muro reforzado 1.00 m · - - - geomalla uniaxial · escala vertical ×2</text>
  </svg>`;
}

function _rcoLeyenda(){
  const it=(bg,bd,l)=>`<span style="display:inline-flex;align-items:center;gap:.3rem;font-size:.68rem;color:var(--text)">
    <span style="width:14px;height:10px;border-radius:2px;background:${bg};border:${bd}"></span>${l}</span>`;
  return Object.values(_RCO_EST).map(s=>it(s.fill,'1.5px solid '+s.stroke,s.label)).join('')
    +(_rcoEsTalud()&&_rtaSecs(_rcoDique).length?it(_RTA_REV.fill,'1.5px solid '+_RTA_REV.stroke,_RTA_REV.label):it(_RCO_RAYAS,'1.5px solid #16a34a','Liberación parcial'))
    +(_rcoRangoPer()?it('transparent','2px dashed '+_RCO_PROG.stroke,'Programado'):'')
    +it('transparent','2px dashed '+_RCO_ATR,'Atrasado');
}

// ── Pantalla ─────────────────────────────────────────────────────────────────
function _rcoRender(pg){
  const T=_rcoEsTalud(), N=_rcoEnSeccion();
  if(N&&_rcoDique!==_recSecDique()){_rcoDique=_recSecDique();_rcoSel=null;_rcoEstadoForm=null;_rcoMulti=null;}
  if(!_rcoDique)_rcoDique=_RCO_DIQUES.some(d=>d.key===_recDique)?_recDique:'DA';
  if(T&&!_RTA_PLANOS[_rcoDique]){_rcoDique=Object.keys(_RTA_PLANOS)[0];_rcoSel=null;}
  if(_rcoDatos===null){
    pg.innerHTML=`<div style="padding:2rem;text-align:center;color:var(--muted2)">Cargando la corona…</div>`;
    if(!_rcoCargando)_rcoCargar().then(()=>{if(document.getElementById('page-recrecimiento')===pg)rRecrecimiento();});
    return;
  }
  const dq=_RCO_DIQUES.find(d=>d.key===_rcoDique);
  const editar=_rcoPuedeEditar();
  const vAct=N?'seccion':T?'talud':'corona';
  const btnVista=(v,l)=>`<button onclick="_recSetVista('${v}')" style="padding:.3rem .8rem;font-size:.7rem;border:none;${v!=='seccion'?'border-left:1px solid var(--border);':''}background:${v===vAct?'#a78bfa33':'transparent'};color:${v===vAct?'#a78bfa':'var(--muted2)'};cursor:pointer;font-weight:${v===vAct?700:400}">${l}</button>`;

  const rg=_rcoRangoPer(), progs=_rcoProgramados(rg);
  const tarjetas=T?_RCO_DIQUES.filter(d=>_RTA_PLANOS[d.key]).map(d=>_rtaTarjeta(d,d.key===_rcoDique,progs)).join(''):_RCO_DIQUES.map(d=>{
    const r=_rcoResumen(d.key), act=d.key===_rcoDique, c=r.cuenta;
    const pd=progs.filter(x=>x.dq===d.key), nP=pd.filter(x=>x.en).length, nA=pd.filter(x=>x.atr).length;
    const nPar=_rcoElementos(d.key).filter(e=>_rcoParcial(d.key,e.key)).length;
    return`<div onclick="_rcoSetDique('${d.key}')" style="cursor:pointer;flex:1;min-width:210px;background:var(--panel2);border:2px solid ${d.color};border-radius:9px;padding:.5rem .75rem;${act?'box-shadow:0 0 0 3px '+d.color+'33':'opacity:.85'}">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <span style="font-size:.7rem;font-weight:800;color:${d.color};text-transform:uppercase;letter-spacing:.06em">${d.label}</span>
        <span style="font-size:1.25rem;font-weight:900;color:${d.color};font-family:monospace">${r.pct}%</span>
      </div>
      <div style="height:6px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden;margin:.3rem 0">
        <div style="height:100%;width:${r.pct}%;background:${d.color}"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:.62rem;color:var(--muted2);gap:.4rem;flex-wrap:wrap">
        <span>Cota alcanzada <b style="color:var(--text);font-family:monospace">${_rcoF(r.cota)}</b></span>
        <span>Perfilado <b style="color:var(--text)">${_RCO_EST[_rcoEstado(d.key,'PT:perfilado')].icon}</b> · Capas <b style="color:var(--text)">${c.CAP.lib}/${c.CAP.total}</b> · Muro <b style="color:var(--text)">${c.SR.lib}/${c.SR.total}</b> · CMS <b style="color:var(--text)">${c.CMS.lib}/${c.CMS.total}</b> · ZA <b style="color:var(--text)">${c.ZA.lib}/${c.ZA.total}</b></span>
      </div>
      ${nP||nA||nPar?`<div style="display:flex;gap:.6rem;font-size:.62rem;margin-top:.25rem;flex-wrap:wrap">
        ${nPar?`<span style="color:#4ade80;font-weight:700">◑ ${nPar} con liberación parcial</span>`:''}
        ${nP?`<span style="color:#60a5fa;font-weight:700">▭ ${nP} programado${nP>1?'s':''} · ${_rcoH(_RCO_PER.find(p=>p[0]===_rcoPer)[1].toLowerCase())}</span>`:''}
        ${nA?`<span style="color:#f87171;font-weight:700">⚠ ${nA} atrasado${nA>1?'s':''}</span>`:''}</div>`:''}
    </div>`;
  }).join('');
  const perTxt=rg?(rg[0]===rg[1]?_rcoDMY(rg[0]):_rcoDMY(rg[0]).slice(0,5)+' – '+_rcoDMY(rg[1])):'';
  const barraPer=`<span style="display:flex;align-items:center;gap:.25rem;flex-wrap:wrap">
      <span style="font-size:.6rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.06em">Programación</span>
      ${_RCO_PER.map(([k,l])=>{const on=_rcoPer===k;return`<button onclick="_rcoSetPer('${k}')" style="font-size:.64rem;padding:.15rem .5rem;border-radius:5px;cursor:pointer;font-weight:700;border:1px solid ${on?'#3b82f6':'var(--border)'};background:${on?'rgba(59,130,246,.18)':'transparent'};color:${on?'#60a5fa':'var(--muted2)'}">${l}</button>`;}).join('')}
      ${perTxt?`<span style="font-size:.62rem;color:#60a5fa;font-family:monospace">${perTxt}</span>`:''}
      ${editar?`<button onclick="_rcoMultiIniciar()" title="Marque varios elementos en el dibujo y prográmelos juntos" style="font-size:.64rem;padding:.15rem .55rem;border-radius:5px;cursor:pointer;font-weight:700;border:1px solid ${_rcoMulti?'#0284c7':'#3b82f6'};background:${_rcoMulti?'#0284c7':'transparent'};color:${_rcoMulti?'#fff':'#60a5fa'}">${_rcoMulti?'☑ Marcando… ('+_rcoMulti.size+')':'☑ Programar varios'}</button>`:''}
    </span>`;

  pg.innerHTML=`
  <div style="padding:.8rem 1rem;display:flex;flex-direction:column;gap:.7rem">
    <div style="display:flex;align-items:center;gap:.8rem;flex-wrap:wrap">
      <div>
        <div style="font-size:1.1rem;font-weight:800;color:#a78bfa">${N?'📐 Sección':T?'🪜 Capeo del talud':'👑 Corona 4416'} · Recrecimiento R3</div>
        <div style="font-size:.68rem;color:var(--muted2)">${T?`Nv. ${_rcoF(_rtaRango(_rcoDique)[0])} → ${_rcoF(_rtaRango(_rcoDique)[1])} · plano ${_rcoH(_RTA_PLANOS[_rcoDique].plano)} · clic en una capa para ver o cambiar su estado y programarla`:'Nv. 4413.00 → 4416.00 · plano SKT-UR-2026-PR-PCC-001 · clic en un elemento para ver o cambiar su estado y programarlo'}</div>
      </div>
      ${N?`<div style="display:flex;gap:.3rem;margin-left:auto">${_REC_DIQUES.map(d=>`<button onclick="_recSetDique('${d.key}')" style="padding:.3rem .9rem;border-radius:8px;border:1px solid ${_recDique===d.key?d.color:'var(--border)'};background:${_recDique===d.key?d.color+'22':'transparent'};color:${_recDique===d.key?d.color:'var(--muted2)'};font-size:.72rem;font-weight:${_recDique===d.key?700:500};cursor:pointer">${d.label}</button>`).join('')}</div>
      <button onclick="_recVerPlanoAnt(true)" title="Vista anterior, con las capas y áreas dibujadas sobre la imagen" style="padding:.3rem .7rem;border-radius:7px;border:1px solid var(--border);background:transparent;color:var(--muted2);font-size:.7rem;cursor:pointer">Plano anterior</button>`:''}
      <div style="display:flex;border:1px solid var(--border);border-radius:8px;overflow:hidden;${N?'':'margin-left:auto'}">
        ${btnVista('seccion','📐 Sección')}${btnVista('planta','🗺️ Planta')}${btnVista('corona','👑 Corona 4416')}${typeof _rtaElementos==='function'?btnVista('talud','🪜 Capeo talud'):''}
      </div>
      ${editar&&typeof _rilAbrir==='function'&&typeof _RTA_PLANOS!=='undefined'&&(_RTA_PLANOS[_rcoDique]||{}).importar?`<button onclick="_rilAbrir()" title="Lee el registro de calidad (Excel o CSV) y llena las capas" style="padding:.3rem .7rem;border-radius:7px;border:1px solid #f59e0b;background:rgba(245,158,11,.12);color:#f59e0b;font-size:.7rem;cursor:pointer;font-weight:700">📥 Importar liberaciones</button>`:''}
      <button onclick="_rcoActualizar()" style="padding:.3rem .7rem;border-radius:7px;border:1px solid #10b98140;background:rgba(16,185,129,.1);color:#10b981;font-size:.7rem;cursor:pointer">🔄 Actualizar</button>
      <button onclick="_rcoImprimir()" style="padding:.3rem .7rem;border-radius:7px;border:1px solid #3b82f640;background:rgba(59,130,246,.1);color:#3b82f6;font-size:.7rem;cursor:pointer;font-weight:700">🖨️ Imprimir A3</button>
    </div>
    ${T&&_rtaRevisar(_rcoDique).length?`<div style="padding:.6rem .8rem;border:2px solid #f59e0b;border-radius:8px;background:rgba(245,158,11,.08);color:#fcd34d;font-size:.75rem">⚠ Revise la lista de capas en js/recTalud.js: ${_rcoH(_rtaRevisar(_rcoDique).join(' · '))}</div>`:''}
    ${_rcoError?`<div style="padding:.6rem .8rem;border:2px solid #ef4444;border-radius:8px;background:rgba(239,68,68,.08);color:#fca5a5;font-size:.75rem">⚠ ${_rcoH(_rcoError)}</div>`:''}
    ${N?'':`<div style="display:flex;gap:.6rem;flex-wrap:wrap">${tarjetas}</div>`}
    ${T?_rtaBarraSecs(_rcoDique):''}
    <div style="display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:.7rem;align-items:start">
      <div style="border:2px solid ${dq.color};border-radius:9px;overflow:hidden;background:#f8fafc">
        <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;padding:.45rem .7rem;background:var(--panel2);border-bottom:1px solid var(--border)">
          <b style="font-size:.75rem;color:${dq.color}">${dq.label} (${dq.key})</b>
          ${barraPer}
          <span style="display:flex;gap:.8rem;flex-wrap:wrap;margin-left:auto">${_rcoLeyenda()}</span>
        </div>
        <div style="overflow-x:auto">${T?_rtaSvg(_rcoDique):_rcoSvg(_rcoDique)}</div>
      </div>
      <div id="rcoPanel">${_rcoPanel(editar)}</div>
    </div>
  </div>`;
}

// Panel derecho: el elemento elegido, o la lista de capas del dique
function _rcoPanel(editar){
  const dq=_RCO_DIQUES.find(d=>d.key===_rcoDique);
  const card=(t,body)=>`<div style="border:2px solid ${dq.color};border-radius:9px;background:var(--panel2);padding:.65rem .75rem">
    <div style="font-size:.65rem;font-weight:800;color:${dq.color};text-transform:uppercase;letter-spacing:.07em;margin-bottom:.45rem">${t}</div>${body}</div>`;
  const inpP='width:100%;box-sizing:border-box;background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:.3rem .45rem;color:var(--text);font-size:.74rem;color-scheme:dark';
  const fechasProg=(r,dis)=>`<div style="display:grid;grid-template-columns:1fr 1fr;gap:.35rem;margin-bottom:.45rem">
      <label style="font-size:.62rem;color:var(--muted2)">Programado desde<input id="rcoProgIni" type="date" ${dis?'disabled':''} value="${_rcoH(r&&r.prog_ini||'')}" onchange="_rcoProgIniCambia(this.value)" style="${inpP}"></label>
      <label style="font-size:.62rem;color:var(--muted2)">hasta<input id="rcoProgFin" type="date" ${dis?'disabled':''} value="${_rcoH(r&&(r.prog_fin||r.prog_ini)||'')}" style="${inpP}"></label>
    </div>`;
  // ── Programar varios: lista de lo marcado y un solo rango para todos
  if(_rcoMulti){
    const els=_rcoElementos(_rcoDique).filter(x=>_rcoMulti.has(x.key)).sort((a,b)=>a.z0-b.z0);
    const rg0=_rcoRangoPer()||[_rcoHoy(),_rcoHoy()];
    return card('Programar varios · '+dq.key,`
      <div style="font-size:.68rem;color:var(--muted2);margin-bottom:.4rem">Haga clic en el dibujo para marcar o desmarcar elementos (${els.length} marcado${els.length===1?'':'s'}).</div>
      <div style="display:flex;flex-wrap:wrap;gap:.25rem;margin-bottom:.5rem;max-height:130px;overflow:auto">${els.map(x=>`<span onclick="_rcoElegir('${x.key}')" title="Quitar" style="cursor:pointer;font-size:.64rem;font-weight:700;padding:.1rem .4rem;border-radius:4px;background:rgba(2,132,199,.18);color:#38bdf8;border:1px solid #0284c7">${_rcoH(_rcoNomCorto(_rcoDique,x))} ✕</span>`).join('')||'<span style="font-size:.66rem;color:var(--muted)">Ninguno todavía</span>'}</div>
      ${fechasProg({prog_ini:rg0[0],prog_fin:rg0[1]},false)}
      <div style="display:flex;gap:.4rem;flex-wrap:wrap">
        <button onclick="_rcoGuardarProgVarios(false)" ${els.length?'':'disabled'} style="flex:1;background:#2563eb;border:none;border-radius:7px;color:#fff;padding:.4rem;font-size:.72rem;font-weight:700;cursor:pointer;opacity:${els.length?1:.5}">📅 Programar ${els.length||''}</button>
        <button onclick="_rcoGuardarProgVarios(true)" ${els.length?'':'disabled'} title="Borra la programación de los marcados" style="padding:.4rem .6rem;background:transparent;border:1px solid #ef444480;border-radius:7px;color:#f87171;font-size:.7rem;cursor:pointer">Quitar</button>
        <button onclick="_rcoMultiIniciar()" style="padding:.4rem .7rem;background:transparent;border:1px solid var(--border);border-radius:7px;color:var(--muted2);font-size:.72rem;cursor:pointer">Cancelar</button>
      </div>`);
  }
  const e=_rcoSel?_rcoElementos(_rcoDique).find(x=>x.key===_rcoSel):null;
  if(!e){
    // Lo programado en el período (todos los diques) y lo atrasado
    const rg=_rcoRangoPer(), progs=_rcoProgramados(rg);
    const perLbl=_RCO_PER.find(p=>p[0]===_rcoPer)[1];
    const filasP=progs.map(x=>{
      const s=_RCO_EST[x.estado], dc=_RCO_DIQUES.find(d=>d.key===x.dq).color;
      return`<div onclick="_rcoIrA('${x.dq}','${x.e.key}')" style="cursor:pointer;display:flex;align-items:center;gap:.4rem;padding:.28rem .4rem;border:1px solid ${x.atr?'#ef444466':'var(--border)'};border-left:4px solid ${x.atr?_RCO_ATR:_RCO_PROG.stroke};border-radius:6px;margin-bottom:.22rem;font-size:.68rem">
        <span style="font-size:.58rem;font-weight:800;color:${dc};min-width:20px">${x.dq}</span>
        <b style="color:var(--text)">${_rcoH(_rcoNomCorto(x.dq,x.e))}</b>
        <span style="color:${x.atr?'#f87171':'#60a5fa'};font-family:monospace;font-size:.6rem">${_rcoProgTxt(x.r)}${x.atr?' ⚠':''}</span>
        <span style="margin-left:auto;color:${s.stroke};font-weight:700;white-space:nowrap">${s.icon} ${s.label}</span></div>`;
    }).join('');
    const nLib=progs.filter(x=>x.en&&x.estado==='lib').length, nEn=progs.filter(x=>x.en).length;
    const plan=card('Programado · '+_rcoH(perLbl)+(nEn?` <span style="color:var(--muted2);font-weight:400;text-transform:none;letter-spacing:0">· liberado ${nLib}/${nEn}</span>`:''),
      (filasP||`<div style="font-size:.68rem;color:var(--muted2)">${rg?'Nada programado en este período.':'Elija Hoy, Esta semana o Próxima semana.'}</div>`)
      +`<div style="font-size:.6rem;color:var(--muted2);margin-top:.35rem">Para programar: clic en un elemento del dibujo, o <b>☑ Programar varios</b>. Los atrasados aparecen aunque sean de otro período.</div>`);
    const filas=_rcoElementos(_rcoDique).filter(x=>x.tipo==='CAP'||x.tipo==='CMS'||x.tipo==='PT').sort((a,b)=>b.z0-a.z0||(a.tipo==='CAP'?-1:1)).map(x=>{
      const r=_rcoReg(_rcoDique,x.key), k0=_rcoEstado(_rcoDique,x.key);
      const ant=x.secs&&k0==='pend'&&!_rcoLibDe(_rcoDique,x.key).length?_rtaAvanceAnt(_rcoDique,x):null, s=_RCO_EST[ant?'ejec':k0];
      return`<div onclick="_rcoElegir('${x.key}')" style="cursor:pointer;display:flex;align-items:center;gap:.45rem;padding:.3rem .4rem;border:1px solid var(--border);border-left:4px solid ${s.stroke};border-radius:6px;margin-bottom:.25rem;font-size:.7rem">
        <b style="color:var(--text);min-width:58px">${_rcoH(x.nombre)}</b>
        <span style="color:var(--muted2);font-family:monospace;font-size:.62rem">${_rcoF(x.z0)}–${_rcoF(x.z1)}</span>
        ${_rcoParcial(_rcoDique,x.key)?`<span title="Liberación parcial" style="color:#4ade80;font-size:.6rem;font-weight:700;white-space:nowrap">◑ ${_rcoM2(_rcoLibSum(_rcoLibDe(_rcoDique,x.key)).area)} m²</span>`:''}
        <span style="margin-left:auto;color:${s.stroke};font-weight:700">${x.secs&&s===_RCO_EST.pend&&_rcoParcial(_rcoDique,x.key)?'<span style="color:#4ade80">Parcial</span>':s.icon+' '+(ant?ant.pct+' % del área':s.label)}${r&&r.fecha&&r.estado==='lib'?' '+_rcoDMY(r.fecha).slice(0,5):''}</span></div>`;
    }).join('');
    if(_rcoEsTalud())return plan+'<div style="height:.6rem"></div>'+card('Capas · '+dq.key,`<div style="max-height:52vh;overflow:auto">${filas}</div><div style="font-size:.62rem;color:var(--muted2);margin-top:.4rem">El muro reforzado, las CMS y la zanja de anclaje están en la vista 👑 Corona 4416.</div>`);
    return plan+'<div style="height:.6rem"></div>'+card('Capas · '+dq.key,filas+`<div style="font-size:.62rem;color:var(--muted2);margin-top:.4rem">Las franjas del muro reforzado (C-1A … C-9) y las ZA se marcan haciendo clic en el dibujo.</div>`);
  }
  const r=_rcoReg(_rcoDique,e.key), est=_rcoEstadoForm||_rcoEstado(_rcoDique,e.key);
  const titulo=e.linea?e.nombre+' · '+_rcoDique:_RCO_TIPOS[e.tipo]+' '+e.nombre+(e.tipo==='CAP'?' '+_rcoDique:'');
  const datos=`<div style="display:grid;grid-template-columns:auto 1fr;gap:.2rem .6rem;font-size:.7rem;margin-bottom:.55rem">
      <span style="color:var(--muted2)">Cotas</span><b style="font-family:monospace;color:var(--text)">${_rcoF(e.z0)} → ${_rcoF(e.z1)}</b>
      <span style="color:var(--muted2)">Material</span><span style="color:var(--text)">${_rcoH(e.mat||_RCO_MAT[e.tipo])}</span>
      ${e.confirmar?`<span style="color:#fbbf24">⚠</span><span style="color:#fbbf24;font-size:.64rem">Cotas repartidas entre las etiquetas del plano: confirmar con topografía</span>`:''}
      ${e.linea?'':`<span style="color:var(--muted2)">Espesor</span><b style="font-family:monospace;color:var(--text)">${e.esp.toFixed(3).replace(/0$/,'')} m</b>`}
      ${e.secs?`<span style="color:var(--muted2)">Secciones</span><span style="display:flex;gap:.25rem;flex-wrap:wrap">${e.secs.map(id=>{const x=_rtaEst(_rtaEstadoSec(_rcoDique,_rtaSecDe(_rcoDique,id),e));return`<b title="${x.label}" style="font-size:.64rem;padding:.05rem .4rem;border-radius:4px;border:1px solid ${x.stroke};background:${x.fill};color:${x.txt}">${id} ${x.icon}</b>`;}).join('')}</span>`:''}
      ${(a=>a?`<span style="color:var(--muted2)">Avance</span><span style="color:#f59e0b"><b>${a.pct} %</b> · ${_rcoM2(a.area)} m² · registrado en el plano anterior, sin progresivas</span>`:'')(e.secs?_rtaAvanceAnt(_rcoDique,e):null)}
      ${r&&r.por?`<span style="color:var(--muted2)">Marcado por</span><span style="color:var(--text)">${_rcoH(r.por)}${r.en?' · '+_rcoDMY(String(r.en).slice(0,10)):''}</span>`:''}
    </div>`;
  const botones=Object.entries(_RCO_EST).map(([k,s])=>`<button ${editar?`onclick="_rcoElegirEstado('${k}')"`:'disabled'} style="flex:1;padding:.35rem .2rem;border-radius:6px;font-size:.66rem;font-weight:700;cursor:${editar?'pointer':'default'};border:1.5px solid ${s.stroke};background:${est===k?s.fill:'transparent'};color:${est===k?s.txt:s.stroke}">${s.icon} ${s.label}</button>`).join('');
  const inp='width:100%;box-sizing:border-box;background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:.3rem .45rem;color:var(--text);font-size:.74rem';
  const form=`<div style="display:flex;gap:.3rem;margin-bottom:.5rem">${botones}</div>
    <label style="font-size:.62rem;color:var(--muted2)">${est==='ejec'?'Fecha de inicio':'Fecha de liberación'}</label>
    <input id="rcoFecha" type="date" ${editar&&est!=='pend'?'':'disabled'} value="${_rcoH(est==='pend'?'':(r&&r.fecha)||(est==='lib'||est==='ejec'?_rcoHoy():''))}" style="${inp};margin-bottom:.4rem">
    <div style="border-top:1px dashed var(--border);margin:.2rem 0 .35rem;padding-top:.35rem;font-size:.62rem;font-weight:800;color:#60a5fa;text-transform:uppercase;letter-spacing:.06em">📅 Programación${_rcoAtrasado(r)?' <span style="color:#f87171">· atrasado</span>':''}</div>
    ${fechasProg(r,!editar)}
    ${r&&r.prog_por?`<div style="font-size:.6rem;color:var(--muted2);margin:-.2rem 0 .4rem">Programado por ${_rcoH(r.prog_por)}</div>`:''}
    <label style="font-size:.62rem;color:var(--muted2)">Notas (protocolo, observaciones)</label>
    <textarea id="rcoNotas" ${editar?'':'disabled'} rows="3" style="${inp};resize:vertical;margin-bottom:.5rem">${_rcoH(r&&r.notas||'')}</textarea>
    <div style="display:flex;gap:.4rem">
      ${editar?`<button onclick="_rcoGuardar()" style="flex:1;background:#10b981;border:none;border-radius:7px;color:#fff;padding:.4rem;font-size:.74rem;font-weight:700;cursor:pointer">💾 Guardar</button>`:''}
      <button onclick="_rcoElegir(null)" style="padding:.4rem .8rem;background:transparent;border:1px solid var(--border);border-radius:7px;color:var(--muted2);font-size:.74rem;cursor:pointer">${editar?'Cancelar':'Cerrar'}</button>
    </div>
    ${editar?'':`<div style="font-size:.62rem;color:var(--muted2);margin-top:.4rem">Solo lectura: su usuario puede ver pero no cambiar el estado.</div>`}`;
  return card(_rcoH(titulo),datos+form)+'<div style="height:.6rem"></div>'+_rcoLibCard(e,editar,card);
}

// Tarjeta de tramos liberados del elemento elegido, con su formulario
function _rcoLibCard(e,editar,card){
  const L=_rcoLibDe(_rcoDique,e.key), S=_rcoLibSum(L,e.esp), vol=v=>e.linea?'':' · <b style="color:#4ade80;font-family:monospace">'+_rcoM2(v)+' m³</b>';
  const inp='width:100%;box-sizing:border-box;background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:.3rem .45rem;color:var(--text);font-size:.74rem;font-family:monospace';
  const filas=L.map(x=>`<div style="display:flex;gap:.35rem;align-items:center;padding:.28rem .4rem;border:1px solid var(--border);border-left:4px solid ${_rcoAbierto(x)?'#ea580c':'#16a34a'};border-radius:6px;margin-bottom:.22rem">
      <div style="flex:1;min-width:0"><b style="font-family:monospace;font-size:.7rem;color:var(--text)">${_rcoProgFmt(x.prog_ini)} → ${_rcoProgFmt(x.prog_fin)}</b>
        <div style="font-size:.62rem;color:var(--muted2)"><b style="color:#4ade80">${_rcoM2(x.area)} m²</b> · Cota ${_rcoF(x.cota)} · ${_rcoDMY(x.fecha)}${vol(_rcoVol(x,e.esp))}${x.por?' · '+_rcoH(x.por):''}${x.codigo?'<br>'+_rcoH(x.codigo)+(x.turno?' · '+_rcoH(x.turno):''):''}${_rcoAbierto(x)?` · <b style="color:#fb923c">${_rcoH(x.condicion||'En revisión')}</b>`:''}</div></div>
      ${editar?`<button onclick="_rcoLibBorrar(${+x.id})" title="Borrar este tramo" style="background:transparent;border:1px solid #ef444466;border-radius:5px;color:#f87171;cursor:pointer;font-size:.7rem;padding:.1rem .35rem">🗑</button>`:''}
    </div>`).join('');
  const total=L.length?`<div style="font-size:.68rem;color:var(--text);margin:.15rem 0 .45rem">Total liberado <b style="color:#4ade80;font-family:monospace">${_rcoM2(S.area)} m²</b> · ${S.n} tramo${S.n>1?'s':''} · ${S.largo.toFixed(2)} m de progresiva${vol(S.vol)}${S.revN?`<br><span style="color:#fb923c">En revisión: ${_rcoM2(S.revArea)} m²${e.linea?'':' · '+_rcoM2(S.revVol)+' m³'}, no suma a lo liberado</span>`:''}</div>`
    :`<div style="font-size:.66rem;color:var(--muted2);margin-bottom:.45rem">Sin tramos liberados todavía.</div>`;
  const form=_rcoLibFalta?`<div style="font-size:.66rem;color:#fca5a5;border:1px solid #ef4444;border-radius:6px;padding:.35rem .45rem">⚠ Falta ejecutar sql/rec_corona_lib.sql en Supabase para registrar tramos.</div>`
    :!editar?'':`<div style="display:grid;grid-template-columns:1fr 1fr;gap:.35rem;margin-bottom:.4rem">
      <label style="font-size:.62rem;color:var(--muted2)">Progresiva desde<input id="rcoLibIni" placeholder="0+672.00" style="${inp}"></label>
      <label style="font-size:.62rem;color:var(--muted2)">hasta<input id="rcoLibFin" placeholder="0+797.00" style="${inp}"></label>
      <label style="font-size:.62rem;color:var(--muted2)">Área (m²)<input id="rcoLibArea" type="number" min="0" step="0.001" placeholder="1329.861" style="${inp}"></label>
      <label style="font-size:.62rem;color:var(--muted2)">Cota<input id="rcoLibCota" type="number" step="0.01" value="${_rcoF(e.z1)}" style="${inp}"></label>
    </div>
    <button onclick="_rcoLibAgregar()" style="width:100%;background:#16a34a;border:none;border-radius:7px;color:#fff;padding:.4rem;font-size:.72rem;font-weight:700;cursor:pointer">＋ Agregar tramo liberado</button>
    <div style="font-size:.6rem;color:var(--muted2);margin-top:.35rem">Cuando se libere todo el elemento, márquelo <b>● Liberada</b> arriba.</div>`;
  return card('◑ Liberaciones parciales',filas+total+form);
}
// Al registrar o borrar un tramo se redibuja todo: conserva lo escrito arriba
function _rcoRedibujarConForm(){
  const ids=['rcoFecha','rcoNotas','rcoProgIni','rcoProgFin'];
  const v={};ids.forEach(id=>{const n=document.getElementById(id);if(n)v[id]=n.value;});
  rRecrecimiento();
  ids.forEach(id=>{const n=document.getElementById(id);if(n&&v[id]!=null)n.value=v[id];});
}
const _rcoErrLib=m=>/rec_corona_lib|does not exist|schema cache/i.test(m||'')?'Falta ejecutar sql/rec_corona_lib.sql en Supabase.':'No se pudo guardar: '+m;
async function _rcoLibAgregar(){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  if(!_rcoSel)return;
  const v=id=>{const n=document.getElementById(id);return n?String(n.value).trim().replace(',','.'):'';};
  const pi=_rcoProgLee(v('rcoLibIni')), pf=_rcoProgLee(v('rcoLibFin'));
  const area=v('rcoLibArea')===''?NaN:+v('rcoLibArea'), cota=v('rcoLibCota')===''?NaN:+v('rcoLibCota');
  if(isNaN(pi)||isNaN(pf)){toast('Escriba las progresivas como 0+672.00 (o 672)',true);return;}
  if(pf<=pi){toast('La progresiva "hasta" debe ser mayor que "desde"',true);return;}
  if(!(area>0)){toast('Indique el área liberada en m²',true);return;}
  const zr=_rcoEsTalud()?_rtaRango(_rcoDique):[_RCO_Z0,_RCO_Z1];
  if(!(cota>=zr[0]-1&&cota<=zr[1]+1)){toast('La cota debe estar entre '+(zr[0]-1)+' y '+(zr[1]+1),true);return;}
  const cruza=_rcoLibDe(_rcoDique,_rcoSel).find(x=>pi<+x.prog_fin&&pf>+x.prog_ini);
  if(cruza&&!confirm('Este tramo se cruza con '+_rcoProgFmt(cruza.prog_ini)+' → '+_rcoProgFmt(cruza.prog_fin)+', ya registrado.\n¿Registrarlo igual?'))return;
  const rec={dique:_rcoDique,elem:_rcoSel,prog_ini:+pi.toFixed(2),prog_fin:+pf.toFixed(2),area:+area.toFixed(3),cota:+cota.toFixed(2),
    fecha:_rcoHoy(),por:(typeof CU!=='undefined'&&CU&&(CU.nombre||CU.codigo))||null};
  const{data,error}=await supa.from('rec_corona_lib').insert(rec).select().single();
  if(error){toast(_rcoErrLib(error.message),true);return;}
  (_rcoLib=_rcoLib||[]).push(data||rec);
  toast('✓ Tramo '+_rcoProgFmt(rec.prog_ini)+' → '+_rcoProgFmt(rec.prog_fin)+' · '+_rcoM2(rec.area)+' m² liberados');
  _rcoRedibujarConForm();
}
async function _rcoLibBorrar(id){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  const x=(_rcoLib||[]).find(t=>+t.id===+id);if(!x)return;
  if(!confirm('¿Borrar el tramo '+_rcoProgFmt(x.prog_ini)+' → '+_rcoProgFmt(x.prog_fin)+' ('+_rcoM2(x.area)+' m²)?'))return;
  const{error}=await supa.from('rec_corona_lib').delete().eq('id',+id);
  if(error){toast(_rcoErrLib(error.message),true);return;}
  _rcoLib=_rcoLib.filter(t=>+t.id!==+id);
  toast('✓ Tramo borrado');
  _rcoRedibujarConForm();
}

function _rcoSetDique(k){_rcoDique=k;_rcoSel=null;_rcoEstadoForm=null;if(_rcoMulti)_rcoMulti=new Set();rRecrecimiento();}
function _rcoElegir(key){
  if(_rcoMulti){   // modo "Programar varios": marca / desmarca
    if(key){if(_rcoMulti.has(key))_rcoMulti.delete(key);else _rcoMulti.add(key);}
    rRecrecimiento();return;
  }
  _rcoSel=key;_rcoEstadoForm=null;rRecrecimiento();
}
// Desde la lista del período: cambia al dique del elemento y lo abre
function _rcoIrA(dq,key){if(_rcoEnSeccion()&&dq!==_recSecDique())_recVista='talud';_rcoDique=dq;_rcoMulti=null;_rcoSel=key;_rcoEstadoForm=null;rRecrecimiento();}
// Entra o sale del modo "Programar varios"
function _rcoMultiIniciar(){_rcoMulti=_rcoMulti?null:new Set();_rcoSel=null;_rcoEstadoForm=null;rRecrecimiento();}
// Al elegir el inicio, el fin acompaña si estaba vacío o quedaba antes
function _rcoProgIniCambia(v){
  const f=document.getElementById('rcoProgFin');
  if(f&&v&&(!f.value||f.value<v))f.value=v;
}
// Lee el rango programado del formulario: [ini, fin] o [null, null]; false si es inválido
function _rcoLeerProg(){
  const i=document.getElementById('rcoProgIni'), f=document.getElementById('rcoProgFin');
  const ini=(i&&i.value)||null; let fin=(f&&f.value)||null;
  if(!ini&&fin){toast('Indique también la fecha "Programado desde"',true);return false;}
  if(ini&&!fin)fin=ini;
  if(ini&&fin<ini){toast('La fecha "hasta" no puede ser antes de "desde"',true);return false;}
  return[ini,fin];
}
const _rcoErrProg=m=>/prog_/i.test(m||'')?'Falta ejecutar sql/rec_corona_prog.sql en Supabase para guardar la programación.':'No se pudo guardar: '+m;
function _rcoElegirEstado(k){
  // Conserva lo escrito (notas y programación) al cambiar de estado
  const val=id=>{const n=document.getElementById(id);return n?n.value:null;};
  const notas=val('rcoNotas'), pi=val('rcoProgIni'), pf=val('rcoProgFin');
  _rcoEstadoForm=k;
  const p=document.getElementById('rcoPanel');if(p)p.innerHTML=_rcoPanel(_rcoPuedeEditar());
  const put=(id,v)=>{const n=document.getElementById(id);if(n&&v!=null)n.value=v;};
  put('rcoNotas',notas);put('rcoProgIni',pi);put('rcoProgFin',pf);
}

async function _rcoGuardar(){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  if(!_rcoSel)return;
  const est=_rcoEstadoForm||_rcoEstado(_rcoDique,_rcoSel);
  const f=document.getElementById('rcoFecha'), n=document.getElementById('rcoNotas');
  const fecha=est==='pend'?null:((f&&f.value)||null);
  if(est==='lib'&&!fecha){toast('Indique la fecha de liberación',true);return;}
  const prog=_rcoLeerProg();if(prog===false)return;
  const ant=_rcoReg(_rcoDique,_rcoSel);
  const rec={dique:_rcoDique,elem:_rcoSel,estado:est,fecha,notas:(n&&n.value.trim())||null,
    por:(CU&&(CU.nombre||CU.codigo))||null,en:new Date().toISOString()};
  // La programación solo se envía si cambió: así el estado se sigue pudiendo
  // guardar aunque todavía no se haya ejecutado sql/rec_corona_prog.sql
  const pAnt=[ant&&ant.prog_ini||null,ant&&(ant.prog_fin||ant.prog_ini)||null];
  if(prog[0]!==pAnt[0]||prog[1]!==pAnt[1]){
    rec.prog_ini=prog[0];rec.prog_fin=prog[1];rec.prog_por=prog[0]?(CU&&(CU.nombre||CU.codigo))||null:null;
  }
  const{error}=await supa.from('rec_corona').upsert(rec,{onConflict:'dique,elem'});
  if(error){toast(_rcoErrProg(error.message),true);return;}
  _rcoDatos=(_rcoDatos||[]).filter(x=>!(x.dique===rec.dique&&x.elem===rec.elem)).concat([{...(ant||{}),...rec}]);
  _rcoSel=null;_rcoEstadoForm=null;
  toast('✓ '+rec.elem.split(':')[1]+' '+rec.dique+' · '+_RCO_EST[est].label);
  rRecrecimiento();
}

// Programa (o quita la programación de) todos los marcados con el mismo rango.
// Cada fila lleva su estado actual para no cambiarlo.
async function _rcoGuardarProgVarios(quitar){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  if(!_rcoMulti||!_rcoMulti.size){toast('Marque al menos un elemento en el dibujo',true);return;}
  let prog=[null,null];
  if(!quitar){prog=_rcoLeerProg();if(prog===false)return;if(!prog[0]){toast('Indique la fecha "Programado desde"',true);return;}}
  const quien=(CU&&(CU.nombre||CU.codigo))||null;
  const filas=[..._rcoMulti].map(k=>({dique:_rcoDique,elem:k,estado:_rcoEstado(_rcoDique,k),
    prog_ini:prog[0],prog_fin:prog[1],prog_por:prog[0]?quien:null}));
  const{error}=await supa.from('rec_corona').upsert(filas,{onConflict:'dique,elem'});
  if(error){toast(_rcoErrProg(error.message),true);return;}
  filas.forEach(f=>{
    const ant=_rcoReg(f.dique,f.elem);
    _rcoDatos=(_rcoDatos||[]).filter(x=>!(x.dique===f.dique&&x.elem===f.elem)).concat([{...(ant||{}),...f}]);
  });
  toast(quitar?'✓ Programación quitada a '+filas.length+' elemento(s)'
    :'✓ '+filas.length+' elemento(s) programados '+_rcoProgTxt(filas[0]));
  _rcoMulti=null;
  rRecrecimiento();
}

// ── Impresión A3 ─────────────────────────────────────────────────────────────
function _rcoImprimir(){
  if(_rcoEsTalud())return _rcoImprimirTalud();
  const dq=_RCO_DIQUES.find(d=>d.key===_rcoDique), r=_rcoResumen(_rcoDique), rgI=_rcoRangoPer();
  const perI=rgI?(_RCO_PER.find(p=>p[0]===_rcoPer)[1]+' ('+(rgI[0]===rgI[1]?_rcoDMY(rgI[0]):_rcoDMY(rgI[0])+' al '+_rcoDMY(rgI[1]))+')'):'';
  const filas=_rcoElementos(_rcoDique).sort((a,b)=>b.z0-a.z0||a.tipo.localeCompare(b.tipo)).map(e=>{
    const s=_RCO_EST[_rcoEstado(_rcoDique,e.key)], g=_rcoReg(_rcoDique,e.key);
    return`<tr><td>${_RCO_TIPOS[e.tipo]}</td><td><b>${_rcoH(e.nombre)}</b></td><td>${_RCO_MAT[e.tipo]}</td><td class="n">${_rcoF(e.z0)} → ${_rcoF(e.z1)}</td><td class="n">${e.linea?'':e.esp.toFixed(3).replace(/0$/,'')}</td>
      <td><span class="e" style="background:${s.fill};border-color:${s.stroke};color:${s.txt}">${s.label}</span></td><td class="n">${g&&g.fecha&&s!==_RCO_EST.pend?_rcoDMY(g.fecha):''}</td><td class="n">${_rcoLibDe(_rcoDique,e.key).map(x=>_rcoProgFmt(x.prog_ini)+'–'+_rcoProgFmt(x.prog_fin)+' · '+_rcoM2(x.area)+' m² · '+_rcoF(x.cota)).join('<br>')}</td><td class="n" style="${_rcoAtrasado(g)?'color:#dc2626;font-weight:700':_rcoEnPeriodo(g,rgI)?'color:#1d4ed8;font-weight:700':''}">${_rcoProgTxt(g)}${_rcoAtrasado(g)?' atrasado':''}</td><td>${_rcoH(g&&g.notas||'')}</td></tr>`;
  }).join('');
  const c=r.cuenta;
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Corona 4416 · ${dq.key}</title><style>
    @page{size:A3 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#0f172a;margin:0}
    h1{font-size:18px;margin:0}.sub{font-size:11px;color:#475569;margin:2px 0 10px}
    .k{display:flex;gap:10px;margin-bottom:10px}.k div{flex:1;border:2px solid ${dq.color};border-radius:6px;padding:6px 10px;font-size:11px;color:#475569}.k b{display:block;font-size:17px;color:#0f172a}
    .ley{display:flex;gap:14px;font-size:11px;margin:6px 0}.ley span{display:inline-flex;align-items:center;gap:5px}.ley i{width:14px;height:10px;border:1.5px solid;display:inline-block}
    .cols{display:grid;grid-template-columns:3fr 2fr;gap:14px;align-items:start}.dib{border:1px solid #cbd5e1}
    table{width:100%;border-collapse:collapse;font-size:9.5px}th,td{border:1px solid #cbd5e1;padding:2px 5px;text-align:left}th{background:#f1f5f9}
    .n{font-family:monospace;white-space:nowrap}.e{border:1px solid;border-radius:3px;padding:0 4px;white-space:nowrap}
  </style></head><body>
    <h1>Recrecimiento R3 · Corona 4416 · ${_rcoH(dq.label)} (${dq.key})</h1>
    <div class="sub">Nv. 4413.00 → 4416.00 · plano SKT-UR-2026-PR-PCC-001 · estado al ${_rcoDMY(_rcoHoy())}${perI?` · programación resaltada: ${_rcoH(perI)}`:''}</div>
    <div class="k"><div>Avance de capas<b>${r.pct}%</b></div><div>Cota alcanzada<b>${_rcoF(r.cota)}</b></div>
      <div>Capas liberadas<b>${c.CAP.lib} / ${c.CAP.total}</b></div><div>Muro reforzado<b>${c.SR.lib} / ${c.SR.total}</b></div>
      <div>Material selecto (CMS)<b>${c.CMS.lib} / ${c.CMS.total}</b></div><div>Zanja de anclaje<b>${c.ZA.lib} / ${c.ZA.total}</b></div><div>Perfilado de talud<b>${_RCO_EST[_rcoEstado(_rcoDique,'PT:perfilado')].label}</b></div></div>
    <div class="ley">${Object.values(_RCO_EST).map(s=>`<span><i style="background:${s.fill};border-color:${s.stroke}"></i>${s.label}</span>`).join('')}<span><i style="background:${_RCO_RAYAS};border-color:#16a34a"></i>Liberación parcial</span>${rgI?'<span><i style="border:2px dashed #1d4ed8"></i>Programado</span>':''}<span><i style="border:2px dashed #dc2626"></i>Atrasado</span></div>
    <div class="cols"><div class="dib">${_rcoSvg(_rcoDique,{imprimir:true})}</div>
      <table><thead><tr><th>Tipo</th><th>Elemento</th><th>Material</th><th>Cotas</th><th>Esp. (m)</th><th>Estado</th><th>Fecha</th><th>Liberado parcial (progresivas · área · cota)</th><th>Programado</th><th>Notas</th></tr></thead><tbody>${filas}</tbody></table></div>
    <script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>
  </body></html>`;
  const w=window.open('','_blank');
  if(!w){toast('El navegador bloqueó la ventana de impresión',true);return;}
  w.document.open();w.document.write(html);w.document.close();
}
