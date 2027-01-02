// ══════════════════════════════════════════════════════════════════════════
//  CONTROL DE PROYECTO · DAILY REPORT (D.R.)
//
//  La hoja diaria que se entrega al cliente, armada con lo que ya está en
//  GDAR (antes se hacía en Power BI). En pantalla va con los colores de GDAR;
//  "Imprimir / PDF" la saca en UNA hoja A3 vertical, en blanco.
//
//  De dónde sale cada bloque:
//   · Personal (4 tablas + indicadores) ........ Tareaje del día (DB.tareaje)
//   · Equipos del día, horas por turno, por
//     código y por tipo .......................... partes de Línea Amarilla y Blanca
//   · Horas acumuladas por equipo .............. partes del corte (21 → 20)
//     hasta la fecha, contra las horas mínimas del mes del Máster (hrs_min_venta)
//   · Inoperatividad acumulada ................. horas inoperativas (im) del corte
//   · Producción m³ ............................ viajes de los partes × capacidad
//     del volquete (Máster) × 0.80 de llenado; "sin material" no suma
//   · Vehículos menores, equipos menores,
//     luminarias, inoperativos, observaciones .... partes del día
//   · Comentarios .............................. comentarios_dia, ámbito 'dr'
//   · Firmas ................................... DB.firmas (las del EDP)
//   · Textos fijos del encabezado .............. EMPRESA.dailyReport (js/empresa.js)
//
//  Prefijo _dr.
// ══════════════════════════════════════════════════════════════════════════

const _DR_LLENADO=0.8,_DR_CAP_DEF=15,_DR_AMBITO='dr',_DR_LS='gdar_dr_firmas';
const _DR_LA='Línea Amarilla',_DR_LB='Línea Blanca',_DR_VM='Vehículo Menor',_DR_EM='Equipos Menores';
let _drComEdit=null;

const _drE=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const _drN=(v,d=2)=>(+v||0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const _drP2=n=>String(n).padStart(2,'0');
const _drISO=d=>d.getFullYear()+'-'+_drP2(d.getMonth()+1)+'-'+_drP2(d.getDate());
const _drDMY=f=>String(f).slice(8,10)+'/'+String(f).slice(5,7)+'/'+String(f).slice(0,4);
const _drCfg=()=>(typeof EMPRESA!=='undefined'&&EMPRESA.dailyReport)||{};
const _drEmp=()=>(typeof EMPRESA!=='undefined'&&EMPRESA.nombre)||'';
function _drDias(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);}

// Corte 21 → 20 que contiene la fecha
function _drPeriodo(f){
  const d=new Date(f+'T12:00:00');
  const ini=new Date(d.getFullYear(),d.getMonth()+(d.getDate()>=21?0:-1),21,12);
  const fin=new Date(ini.getFullYear(),ini.getMonth()+1,20,12);
  const I=_drISO(ini),F=_drISO(fin);
  return{ini:I,fin:F,dias:_drDias(I,F)+1,van:Math.min(_drDias(I,F)+1,_drDias(I,f)+1)};
}
const _drTurno=p=>/noche|^n$/i.test(String(p.turno||''))?'NOCHE':'DIA';
function _drEstado(p){
  const c=String(p.condicion||'').toUpperCase();
  if(c.includes('INOP'))return'inop';
  if(c.includes('STAND')||c.includes('STBY'))return'stby';
  return'trab';
}
const _drCorto=c=>String(c||'').replace(/\s+ECOP?-/i,' - ');
const _drSinMat=m=>!String(m||'').trim()||/^sin\s+material$/i.test(String(m).trim());

// ── Personal: a qué tabla va cada trabajador ──────────────────────────────
const _DR_CAT={'Operador LA':'opLA','Operador LB':'opLA','Conductor VM':'cond','Personal Piso':'MOD',
  'SSOMA':'MOI','PCO':'MOI','Administrativo':'MOI','Operaciones':'MOI'};
function _drGrupo(p){
  if(_DR_CAT[p.cat])return _DR_CAT[p.cat];
  const c=String(p.cargo||'').toUpperCase();
  if(/\bOP\.?\s*(VOLQUETE|RODILLO|RETROEX|MOTONIV|EXCAVAD|CARGAD|TRACTOR|BULLDOZER|COMPACTAD)/.test(c))return'opLA';
  if(/(CISTERNA|COASTER|CAMIONETA|CONDUCTOR|COND\.)/.test(c))return'cond';
  if(/(^OPERARIO|PEÓN|^PEON|OFICIAL\s+DE|VIGIA|VIGÍA|GUARDIAN|AYUDANTE DE CISTERNA)/.test(c))return'MOD';
  return'MOI';
}
const _DR_TIPOS=['DL','DM','F','P','S','TD','TN','A5','DLT','LP','LM','LF','V','R'];
// Indicadores del pie de personal (todo lo demás cae en Licencias / D.M.)
const _DR_KPI=[
  {k:'dl',l:'Días libres',t:['DL'],c:'var(--kdl)'},
  {k:'pd',l:'P.T. día + A5',t:['TD','A5','DLT'],c:'var(--kpd)'},
  {k:'pn',l:'P.T. noche',t:['TN'],c:'var(--kpn)'},
  {k:'li',l:'Licencias / D.M.',t:null,c:'var(--kli)'},
  {k:'fa',l:'Faltas / Permisos',t:['F','P','S'],c:'var(--kfa)'}
];

// ── Todos los datos del reporte ───────────────────────────────────────────
function _drDatos(fecha,proy){
  const cfg=_drCfg(),inicio=cfg.inicio||'2026-06-01',per=_drPeriodo(fecha);
  const EQ=new Map((DB.equipos||[]).map(e=>[+e.id,e]));
  const delProy=e=>!proy||!e.proyecto||e.proyecto===proy;
  const eqDe=p=>{const e=EQ.get(+p.eqId);return e&&delProy(e)?e:null;};
  const esLinea=e=>e.tipo===_DR_LA||e.tipo===_DR_LB;
  const esLum=e=>/luminaria/i.test(e.sub||'');
  const dia=(DB.partes||[]).filter(p=>p.fecha===fecha&&eqDe(p)).map(p=>({p,e:eqDe(p)}));
  const ordEq=(a,b)=>(_drTurno(a.p)==='DIA'?0:1)-(_drTurno(b.p)==='DIA'?0:1)||String(a.e.sub||'').localeCompare(String(b.e.sub||''),'es')||String(a.e.codigo).localeCompare(String(b.e.codigo),'es');
  const lineas=dia.filter(x=>esLinea(x.e)).sort(ordEq);

  // Horas por turno y por código
  const turno={DIA:0,NOCHE:0},cod=new Map(),tipo=new Map();
  lineas.forEach(({p,e})=>{
    const t=_drTurno(p),h=+p.ef||0;turno[t]+=h;
    const c=cod.get(e.codigo)||{l:_drCorto(e.codigo),a:0,b:0};c[t==='DIA'?'a':'b']+=h;cod.set(e.codigo,c);
    const s=e.sub||e.tipo,q=tipo.get(s)||{l:s,ha:0,na:0,hb:0,nb:0};
    if(t==='DIA'){q.ha+=h;q.na++;}else{q.hb+=h;q.nb++;}tipo.set(s,q);
  });
  const porCodigo=[...cod.values()].sort((x,y)=>(y.a+y.b)-(x.a+x.b)||x.l.localeCompare(y.l,'es'));
  const porTipo=[...tipo.values()].map(q=>({l:q.l,a:q.na?q.ha/q.na:0,b:q.nb?q.hb/q.nb:0,na:q.na,nb:q.nb})).sort((x,y)=>(y.a+y.b)-(x.a+x.b));

  // Acumulado del corte hasta la fecha
  const enCorte=(DB.partes||[]).filter(p=>p.fecha>=per.ini&&p.fecha<=fecha&&eqDe(p));
  const acu=new Map(),inop=new Map();
  enCorte.forEach(p=>{
    const e=eqDe(p);
    if(esLinea(e)){const a=acu.get(e.id)||{e,h:0};a.h+=+p.ef||0;acu.set(e.id,a);}
    if(+p.im>0){const a=inop.get(e.id)||{e,h:0};a.h+=+p.im;inop.set(e.id,a);}
  });
  (DB.equipos||[]).filter(e=>esLinea(e)&&delProy(e)&&+e.hrsMinVenta>0&&!/desmovil/i.test(e.status||'')&&!acu.has(e.id)).forEach(e=>acu.set(e.id,{e,h:0}));
  const acumulado=[...acu.values()].sort((x,y)=>String(x.e.sub||'').localeCompare(String(y.e.sub||''),'es')||String(x.e.codigo).localeCompare(String(y.e.codigo),'es'))
    .map(({e,h})=>({l:_drCorto(e.codigo),sub:e.sub||e.tipo,h,mes:+e.hrsMinVenta||0,corte:(+e.hrsMinVenta||0)*per.van/per.dias}));
  const inoperatividad=[...inop.values()].sort((x,y)=>y.h-x.h).map(({e,h})=>({l:_drCorto(e.codigo),v:h}));

  // Producción: viajes × capacidad × llenado
  const prod=new Map(),destinos=new Set(),porMat=new Map();
  dia.forEach(({p,e})=>(p.viajes||[]).forEach(v=>{
    const n=+v.cant||0;if(!n||_drSinMat(v.material))return;
    const d=String(v.destino||'').trim()||'(sin destino)',m3=n*(+e.capacidadM3||_DR_CAP_DEF)*_DR_LLENADO;
    destinos.add(d);
    const r=prod.get(e.codigo)||{cod:e.codigo,d:{}};r.d[d]=r.d[d]||{v:0,m3:0};r.d[d].v+=n;r.d[d].m3+=m3;prod.set(e.codigo,r);
    const mat=String(v.material).trim().toUpperCase(),k=porMat.get(d)||{};k[mat]=(k[mat]||0)+m3;porMat.set(d,k);
  }));
  const dest=[...destinos].sort((a,b)=>a.localeCompare(b,'es'));
  const produccion={dest,filas:[...prod.values()].sort((a,b)=>a.cod.localeCompare(b.cod,'es')),porMat:dest.map(d=>({l:d,seg:porMat.get(d)}))};

  // Personal
  let tar=(DB.tareaje||[]).filter(r=>r.fecha===fecha);
  if(proy)tar=tar.filter(r=>!r.proy||r.proy===proy);
  const PER=new Map((DB.personal||[]).map(p=>[+p.id,p]));
  const grupos={MOI:{},MOD:{},opLA:{},cond:{}},cuenta={};
  tar.forEach(r=>{
    const p=PER.get(+r.personalId);if(!p||!r.tipo)return;
    const g=grupos[_drGrupo(p)],c=String(p.cargo||'—').toUpperCase();
    g[c]=g[c]||{};g[c][r.tipo]=(g[c][r.tipo]||0)+1;cuenta[r.tipo]=(cuenta[r.tipo]||0)+1;
  });
  const usados=new Set(_DR_KPI.flatMap(k=>k.t||[]));
  const kpis=_DR_KPI.map(k=>({...k,v:Object.entries(cuenta).filter(([t])=>k.t?k.t.includes(t):!usados.has(t)).reduce((s,[,n])=>s+n,0)}));
  const totalPers=Object.values(cuenta).reduce((s,n)=>s+n,0);

  // Resto de bloques del día
  const vm=dia.filter(x=>x.e.tipo===_DR_VM).sort(ordEq);
  const em=dia.filter(x=>x.e.tipo===_DR_EM&&!esLum(x.e)).sort((a,b)=>String(a.e.sub||'').localeCompare(String(b.e.sub||''),'es')||String(a.e.codigo).localeCompare(String(b.e.codigo),'es'));
  const lum=dia.filter(x=>esLum(x.e)).sort((a,b)=>String(a.e.codigo).localeCompare(String(b.e.codigo),'es'));
  const inoperativos=dia.filter(x=>_drEstado(x.p)==='inop').sort((a,b)=>String(a.e.codigo).localeCompare(String(b.e.codigo),'es'));
  const observaciones=lineas.filter(x=>String(x.p.observaciones||'').trim()&&_drEstado(x.p)!=='inop');
  const comentarios=(DB.comentariosDia||[]).filter(c=>String(c.fecha||'')===fecha&&String(c.ambito||'')===_DR_AMBITO).sort((a,b)=>(+a.id||0)-(+b.id||0));
  const proyObj=proy?(DB.proyectos||[]).find(p=>p.codigo===proy):null;

  return{fecha,proy,per,inicio,diasEjec:fecha>=inicio?_drDias(inicio,fecha)+1:0,
    obra:proyObj?proyObj.nombre:(cfg.obra||(typeof EMPRESA!=='undefined'?EMPRESA.proyecto:'')||''),
    lineas,turno,total:turno.DIA+turno.NOCHE,porCodigo,porTipo,acumulado,inoperatividad,produccion,
    grupos,kpis,totalPers,vm,em,lum,inoperativos,observaciones,comentarios};
}

// ── Gráficos (SVG: se ven igual en pantalla y en el PDF) ──────────────────
const _drTxt=(x,y,t,o={})=>`<text x="${x}" y="${y}" text-anchor="${o.a||'middle'}" style="font-size:${o.s||9}px;fill:${o.c||'var(--tx)'};font-weight:${o.w||400}">${_drE(t)}</text>`;
function _drEtq(x,y,l){const p=String(l).split(' - ');return _drTxt(x,y,p[0],{c:'var(--mu)',s:8.5})+(p[1]?_drTxt(x,y+10,p[1],{c:'var(--mu)',s:8.5}):'');}
const _drVacio=t=>`<div class="drh-vacio">${_drE(t||'Sin datos para esta fecha.')}</div>`;
// Barras apiladas día (abajo) + noche (arriba), total encima
function _drSvgApiladas(L){
  if(!L.length)return _drVacio();
  const slot=34,H=158,top=18,bot=28,W=Math.max(320,L.length*slot+12),max=Math.max(1,...L.map(i=>i.a+i.b)),k=(H-top-bot)/max;
  let s='';
  L.forEach((i,n)=>{
    const x=6+n*slot+4,w=slot-8,ya=H-bot-i.a*k,yb=ya-i.b*k;
    if(i.a>0)s+=`<rect x="${x}" y="${ya}" width="${w}" height="${i.a*k}" rx="2" style="fill:var(--dia)"><title>${_drE(i.l)} · Día ${_drN(i.a)} h</title></rect>`;
    if(i.b>0)s+=`<rect x="${x}" y="${yb}" width="${w}" height="${Math.max(0,i.b*k-1.5)}" rx="2" style="fill:var(--noche)"><title>${_drE(i.l)} · Noche ${_drN(i.b)} h</title></rect>`;
    if(i.a*k>13)s+=_drTxt(x+w/2,ya+i.a*k/2+3,_drN(i.a),{s:8,c:'#fff',w:700});
    if(i.b*k>13)s+=_drTxt(x+w/2,yb+i.b*k/2+3,_drN(i.b),{s:8,c:'#fff',w:700});
    s+=_drTxt(x+w/2,yb-4,_drN(i.a+i.b,1),{s:9,w:700,c:'var(--ac)'})+_drEtq(x+w/2,H-bot+11,i.l);
  });
  return`<svg class="drh-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas por código y turno">${s}</svg>`;
}
// Barras agrupadas día / noche
function _drSvgAgrupadas(L){
  if(!L.length)return _drVacio();
  // Ancho fijo con la proporción del cuadro: así llena su alto, tenga 3 o 10 tipos
  const W=440,H=180,top=16,bot=30,slot=(W-12)/L.length,max=Math.max(1,...L.flatMap(i=>[i.a,i.b])),k=(H-top-bot)/max;
  const w=Math.min(26,slot*.36),gap=Math.min(4,slot*.05);
  let s='';
  L.forEach((i,n)=>{
    const cx=6+n*slot+slot/2,x0=cx-w-gap/2;
    [[i.a,'var(--dia)',0,'Día',i.na],[i.b,'var(--noche)',1,'Noche',i.nb]].forEach(([v,c,j,t,cnt])=>{
      if(!cnt)return;const x=x0+j*(w+gap),y=H-bot-v*k;
      s+=`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(1,v*k)}" rx="2" style="fill:${c}"><title>${_drE(i.l)} · ${t} ${_drN(v)} h</title></rect>`+_drTxt(x+w/2,y-3,_drN(v),{s:7.5,w:700});
    });
    // nombre del tipo en dos líneas si es largo
    const p=String(i.l).split(' '),l1=p.length>1?p[0]:i.l,l2=p.length>1?p.slice(1).join(' '):'';
    s+=_drTxt(cx,H-bot+11,l1,{c:'var(--mu)',s:8})+(l2?_drTxt(cx,H-bot+21,l2,{c:'var(--mu)',s:8}):'');
  });
  return`<svg class="drh-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Promedio de horas por tipo de equipo">${s}</svg>`;
}
// Acumulado por equipo con H. mín. mes (discontinua) y H. mín. corte (punteada)
const _DR_PAL=['#3b82f6','#f59e0b','#10b981','#8b5cf6','#ec4899','#06b6d4','#f97316','#84cc16','#a78bfa'];
// Color fijo por tipo de equipo (igual todos los días); los tipos nuevos toman un color libre
const _DR_COLTIPO={'cargador frontal':'#84cc16','cisterna de agua':'#f59e0b','excavadora':'#10b981','motoniveladora':'#8b5cf6',
  'retroexcavadora':'#ec4899','rodillo':'#06b6d4','tractor oruga':'#f97316','volquete':'#3b82f6'};
function _drColoresSub(L){
  const subs=[...new Set(L.map(i=>i.sub))].sort((a,b)=>a.localeCompare(b,'es')),m=new Map(),usados=new Set();
  subs.forEach(s=>{const c=_DR_COLTIPO[String(s||'').trim().toLowerCase()];if(c){m.set(s,c);usados.add(c);}});
  const libres=['#a78bfa','#eab308','#14b8a6','#f43f5e','#64748b'].concat(_DR_PAL).filter(c=>!usados.has(c));let j=0;
  subs.forEach(s=>{if(!m.has(s))m.set(s,libres[j++%libres.length]);});
  return m;
}
function _drSvgAcumulado(L,col){
  if(!L.length)return _drVacio('Sin horas en el corte.');
  const slot=36,H=168,top=20,bot=28,W=Math.max(320,L.length*slot+12),max=Math.max(1,...L.flatMap(i=>[i.h,i.mes])),k=(H-top-bot)/max;
  let s='',linea='',prev=null;
  L.forEach((i,n)=>{
    const x=6+n*slot+4,w=slot-8,y=H-bot-i.h*k;
    s+=`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(1,i.h*k)}" rx="2" style="fill:${col.get(i.sub)}"><title>${_drE(i.l)} · ${_drN(i.h)} h de ${_drN(i.mes)} mín.</title></rect>`;
    s+=_drTxt(x+w/2,Math.min(y-4,H-bot-4),_drN(i.h,1),{s:8.5,w:700})+_drEtq(x+w/2,H-bot+11,i.l);
    // H. mín. mes: una sola línea escalonada; el valor solo donde cambia
    const x0=6+n*slot,x1=x0+slot;
    if(i.mes>0){const ym=H-bot-i.mes*k;
      linea+=prev&&prev.n===n-1?`L${x0} ${ym}L${x1} ${ym}`:`M${x0} ${ym}L${x1} ${ym}`;
      if(!prev||prev.n!==n-1||prev.mes!==i.mes)s+=_drTxt(x0+1,ym-2.5,_drN(i.mes,0),{a:'start',s:7,c:'var(--bad)',w:700});
      prev={n,mes:i.mes};}
  });
  if(linea)s+=`<path d="${linea}" style="fill:none;stroke:var(--bad);stroke-width:1.2;stroke-dasharray:3 2"/>`;
  return`<svg class="drh-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas acumuladas por equipo">${s}</svg>`;
}
function _drSvgDona(a,b){
  const t=a+b;if(!t)return _drVacio();
  const R=62,r=36,cx=125,cy=96,m=(R+r)/2,pt=(rad,f)=>[cx+rad*Math.sin(2*Math.PI*f),cy-rad*Math.cos(2*Math.PI*f)];
  const arco=(f0,f1,c)=>{const[x0,y0]=pt(R,f0),[x1,y1]=pt(R,f1),[x2,y2]=pt(r,f1),[x3,y3]=pt(r,f0),g=f1-f0>.5?1:0;
    return`<path d="M${x0} ${y0}A${R} ${R} 0 ${g} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${g} 0 ${x3} ${y3}Z" style="fill:${c};stroke:var(--bg);stroke-width:2"/>`;};
  const fa=a/t;let s=fa>=1?`<circle cx="${cx}" cy="${cy}" r="${m}" style="fill:none;stroke:var(--dia);stroke-width:${R-r}"/>`:fa<=0?`<circle cx="${cx}" cy="${cy}" r="${m}" style="fill:none;stroke:var(--noche);stroke-width:${R-r}"/>`:arco(0,fa,'var(--dia)')+arco(fa,1,'var(--noche)');
  // horas dentro de cada parte (si la parte alcanza)
  if(fa>.06){const[x,y]=pt(m,fa/2);s+=_drTxt(x,y+3,_drN(a),{s:8.5,w:700,c:'#0f172a'});}
  if(fa<.94){const[x,y]=pt(m,fa+(1-fa)/2);s+=_drTxt(x,y+3,_drN(b),{s:8.5,w:700,c:'#fff'});}
  s+=_drTxt(cx,cy+4,_drN(t,1),{s:19,w:800})+_drTxt(cx,cy+17,'horas',{s:8.5,c:'var(--mu)'});
  // leyenda arriba
  const ley=(x,c,l,v,tc)=>`<rect x="${x}" y="6" width="10" height="10" rx="2" style="fill:${c}"/>`+_drTxt(x+14,15,l,{a:'start',s:10.5,w:700,c:tc})+_drTxt(x+18+l.length*7,15,`${_drN(v)} h · ${(v/t*100).toFixed(1)}%`,{a:'start',s:9,c:tc});
  return`<svg class="drh-svg" viewBox="0 0 250 164" role="img" aria-label="Horas por turno">${ley(4,'var(--dia)','Día',a,'var(--diatx)')}${ley(128,'var(--noche)','Noche',b,'var(--tx)')}${s}</svg>`;
}
// Texto claro u oscuro según el color de fondo
function _drTxtSobre(hex){const h=String(hex).replace('#','');if(h.length!==6)return'#fff';const n=parseInt(h,16),l=(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255;return l>.6?'#0f172a':'#fff';}
// Barras horizontales (cada fila puede tener segmentos, con su valor dentro)
function _drSvgHoriz(L,col,uni){
  if(!L.length)return _drVacio();
  const fila=22,W=420,lab=138,H=L.length*fila+8,max=Math.max(1,...L.map(i=>Object.values(i.seg).reduce((s,v)=>s+v,0))),k=(W-lab-44)/max;
  const fmt=v=>uni==='u'?String(v):_drN(v,0);
  let s='';
  L.forEach((i,n)=>{
    const y=4+n*fila;let x=lab;
    s+=_drTxt(lab-6,y+13,i.l,{a:'end',s:9.5});
    Object.entries(i.seg).forEach(([m,v])=>{if(!v)return;const w=Math.max(1,v*k-1.5),c=col(m);
      s+=`<rect x="${x}" y="${y+3}" width="${w}" height="${fila-7}" rx="2" style="fill:${c}"><title>${_drE(i.l)} · ${_drE(m)}: ${fmt(v)}</title></rect>`;
      if(w>=18)s+=_drTxt(x+w/2,y+12.5,fmt(v),{s:7,w:700,c:_drTxtSobre(c)});
      x+=v*k;});
    const tot=Object.values(i.seg).reduce((s2,v)=>s2+v,0);s+=_drTxt(x+5,y+13,fmt(tot),{a:'start',s:10,w:800});
  });
  return`<svg class="drh-svg" viewBox="0 0 ${W} ${H}" role="img">${s}</svg>`;
}
// Inoperatividad: barras angostas, valor arriba, código en dos líneas
function _drSvgBarrasSimples(L,color){
  if(!L.length)return _drVacio('Sin horas inoperativas en el corte.');
  const slot=22,H=150,top=16,bot=26,W=Math.max(250,L.length*slot+12),max=Math.max(1,...L.map(i=>i.v)),k=(H-top-bot)/max;
  let s='';
  L.forEach((i,n)=>{const x=6+n*slot+3,w=slot-6,y=H-bot-i.v*k;
    s+=`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(1,i.v*k)}" rx="1.5" style="fill:${color}"><title>${_drE(i.l)} · ${_drN(i.v)} h</title></rect>`+_drTxt(x+w/2,y-3,_drN(i.v),{s:6.5,w:700})+_drEtq(x+w/2,H-bot+10,i.l);});
  return`<svg class="drh-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas acumuladas de inoperatividad">${s}</svg>`;
}

// ── La hoja ───────────────────────────────────────────────────────────────
const _drCard=(titulo,c,cuerpo,cls='')=>`<section class="drh-card ${cls}" style="--c:var(--marco)"><h3>${titulo}</h3>${cuerpo}</section>`;
const _drLey=L=>`<div class="drh-ley">${L.map(([c,l,dash])=>`<span><i style="${dash?`border-top:2px ${dash} ${c};background:none;height:0`:`background:${c}`}"></i>${_drE(l)}</span>`).join('')}</div>`;
const _drCondCorta=c=>String(c||'—').toUpperCase().replace(/INOPERATIVO/g,'INOP').replace(/OPERATIVO/g,'OP').replace(/STANDBY/g,'STBY').replace(/TRABAJADO/g,'TRAB.');
const _drCondTxt=p=>`<span class="cnd"${_drEstado(p)==='inop'?' style="color:var(--bad)"':''} title="${_drE(p.condicion||'')}">${_drE(_drCondCorta(p.condicion))}</span>`;

function _drPersTabla(titulo,c,data){
  const filas=Object.entries(data).sort((a,b)=>a[0].localeCompare(b[0],'es'));
  const cols=_DR_TIPOS.filter(t=>filas.some(([,v])=>v[t]));
  const tot={};cols.forEach(t=>tot[t]=filas.reduce((s,[,v])=>s+(v[t]||0),0));
  const gran=cols.reduce((s,t)=>s+tot[t],0);
  const cuerpo=filas.length?`<table class="drh-t drh-pers"><thead><tr><th>Cargo</th>${cols.map(t=>`<th>${t}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${filas.map(([cg,v])=>`<tr><td>${_drE(cg)}</td>${cols.map(t=>`<td class="n">${v[t]||''}</td>`).join('')}<td class="n b">${cols.reduce((s,t)=>s+(v[t]||0),0)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td>${cols.map(t=>`<td class="n">${tot[t]||''}</td>`).join('')}<td class="n">${gran}</td></tr></tfoot></table>`:_drVacio('Sin tareaje.');
  return _drCard(titulo,c,cuerpo);
}
// Firmas: {cp:id,res:id,cli:id,extra:[{t:'CARGO',fid:id}]} recordado en el navegador
const _DR_BUCKET='Equip_eco26';   // el mismo bucket de firmas del EDP y del Roster
function _drFirmas(){try{return JSON.parse(localStorage.getItem(_DR_LS)||'{}')||{};}catch(e){return{};}}
function _drGuardarF(s){try{localStorage.setItem(_DR_LS,JSON.stringify(s));}catch(e){}}
function _drExtras(){const x=_drFirmas().extra;return Array.isArray(x)?x:[];}
function _drFirmaDe(k){
  const ix=/^x\d+$/.test(k)?+k.slice(1):-1,id=ix>=0?(_drExtras()[ix]||{}).fid:_drFirmas()[k];
  return id?(DB.firmas||[]).find(f=>+f.id===+id)||null:null;
}
function _drElegirFirma(k,id){
  if(id==='__up'){rDailyReport();_drSubirFirma(k);return;}
  const s=_drFirmas(),ix=/^x\d+$/.test(k)?+k.slice(1):-1;
  if(ix>=0){const x=_drExtras();if(!x[ix])return;x[ix].fid=+id||0;s.extra=x;}
  else if(id)s[k]=+id;else delete s[k];
  _drGuardarF(s);rDailyReport();
}
function _drAgregarFirma(){
  const t=(prompt('Cargo que va debajo de la línea de firma\n(ej.: SUPERVISOR SSOMA - ECOSERMO):','')||'').trim();
  if(!t)return;
  const s=_drFirmas();s.extra=_drExtras().concat([{t:t.toUpperCase(),fid:0}]);_drGuardarF(s);rDailyReport();
}
function _drQuitarFirma(i){
  const s=_drFirmas(),x=_drExtras();if(!x[i])return;
  if(!confirm('¿Quitar la firma "'+x[i].t+'" del Daily Report?'))return;
  x.splice(i,1);if(x.length)s.extra=x;else delete s.extra;_drGuardarF(s);rDailyReport();
}
// Sube la imagen de una firma nueva (queda en la lista de firmas de GDAR) y la pone en ese espacio
function _drSubirFirma(k){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.style.display='none';
  inp.addEventListener('change',async()=>{
    const file=inp.files[0];inp.remove();if(!file)return;
    const nombre=(prompt('Nombre del firmante (sale debajo de la línea):','')||'').trim();
    if(!nombre){toast('Se necesita el nombre del firmante',true);return;}
    toast('Subiendo firma...');
    const ext=(file.name.split('.').pop()||'png').toLowerCase();
    const path='firmas/'+Date.now()+'_'+Math.random().toString(36).slice(2)+'.'+ext;
    const{error}=await supa.storage.from(_DR_BUCKET).upload(path,file,{upsert:false});
    if(error){toast('Error al subir: '+error.message,true);return;}
    const{data:{publicUrl}}=supa.storage.from(_DR_BUCKET).getPublicUrl(path);
    const rol={cp:'CONTROL DE PROYECTOS',res:'RESIDENTE',cli:'CLIENTE'}[k]||'OTRO';
    const rec={id:nidSeguro('frm','firmas'),rol,nombre,imgUrl:publicUrl,imgPath:path,creadoEn:new Date().toISOString()};
    if(await supaUpsert('firmas',rec))return;
    (DB.firmas=DB.firmas||[]).push(rec);
    _drElegirFirma(k,rec.id);toast('✓ Firma guardada');
  });
  document.body.appendChild(inp);inp.click();
}
function _drUrl(r){if(!r)return'';if(/^(https?:|data:)/i.test(r))return r;return String(window.location.href).split(/[?#]/)[0].replace(/[^\/\\]+$/,'')+r;}

function _drHoja(D,impreso){
  const cfg=_drCfg(),emp=_drEmp(),col=_drColoresSub(D.acumulado);
  const logo=typeof EMPRESA!=='undefined'&&EMPRESA.logo?`<img class="drh-logo" src="${_drE(_drUrl(EMPRESA.logo))}" alt="${_drE(emp)}" onerror="this.remove()">`:'';
  const cab=`<header class="drh-cab">
    <div class="drh-cab-i">${logo}<div class="drh-fd"><div><small>Fecha</small><b>${_drDMY(D.fecha)}</b></div><div><small>Días ejecutados</small><b>${D.diasEjec} días</b></div></div></div>
    <div class="drh-cab-c"><div class="drh-tit">DAILY REPORT</div><div class="drh-obra">“${_drE(D.obra)}”</div></div>
    <div class="drh-cab-d"><span>${_drE(cfg.rev||'')}</span><span>${_drE(cfg.codigo||'')}</span></div></header>`;

  const G=D.grupos;
  const kpis=`<div class="drh-kpis">${D.kpis.map(k=>`<div class="drh-kpi" style="--c:${k.c}"><small>${k.l}</small><b>${k.v}</b></div>`).join('')}<div class="drh-kpi" style="--c:var(--ktot)"><small>Total</small><b>${D.totalPers}</b></div></div>`;
  const personal=`<div class="drh-pgrid">${_drPersTabla('Personal M. O. Indirecta','#6366f1',G.MOI)}${_drPersTabla('Personal M. O. Directa','#ef4444',G.MOD)}
    ${_drPersTabla('Conductores equipos menores','#06b6d4',G.cond)}${_drPersTabla('Operadores de L. Amarilla y Volquetes','#f59e0b',G.opLA)}</div>${kpis}`;

  const P=D.produccion;
  const m3=v=>(+v||0).toLocaleString('en-US',{maximumFractionDigits:1});
  const sumV=r=>Object.values(r.d).reduce((s,x)=>s+x.v,0),sumM=r=>Object.values(r.d).reduce((s,x)=>s+x.m3,0);
  const totV=P.filas.reduce((s,r)=>s+sumV(r),0);
  const prodT=P.filas.length?`<table class="drh-t drh-prod"><thead><tr><th>Código</th>${P.dest.map(d=>`<th>${_drE(d)}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${P.filas.map(r=>`<tr><td class="cod">${_drE(r.cod)}</td>${P.dest.map(d=>`<td${r.d[d]?` title="${r.d[d].v} viajes"`:''}>${r.d[d]?m3(r.d[d].m3):''}</td>`).join('')}<td class="b tot" title="${sumV(r)} viajes">${m3(sumM(r))}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td>${P.dest.map(d=>`<td>${m3(P.filas.reduce((s,r)=>s+(r.d[d]?r.d[d].m3:0),0))}</td>`).join('')}<td class="tot">${m3(P.filas.reduce((s,r)=>s+sumM(r),0))}</td></tr></tfoot></table>
    <p class="drh-nota">${totV} viajes con material. m³ = viajes × capacidad del volquete × ${_DR_LLENADO*100}% de llenado. No cuentan los viajes sin material.</p>`:_drVacio('Sin viajes con material en los partes del día.');
  const mats=[...new Set(P.porMat.flatMap(x=>Object.keys(x.seg)))].sort();
  const colMat=m=>_DR_PAL[mats.indexOf(m)%_DR_PAL.length];
  const prodG=P.porMat.length?_drLey(mats.map(m=>[colMat(m),m]))+_drSvgHoriz(P.porMat,colMat):_drVacio();

  const eqT=D.lineas.length?`<table class="drh-t drh-eq"><thead><tr><th>T. de equipo</th><th>Código</th><th>Condición</th><th>H. efect.</th><th>Turno</th><th>Área</th><th>Frente</th><th>Descrip. actividades</th></tr></thead>
    <tbody>${D.lineas.map(({p,e})=>`<tr class="${_drEstado(p)==='inop'?'inop':_drTurno(p)==='NOCHE'?'noche':'dia'}"><td>${_drE(e.sub||e.tipo)}</td><td class="cod">${_drE(e.codigo)}</td><td>${_drCondTxt(p)}</td><td class="n b">${_drN(p.ef)}</td><td>${_drTurno(p)}</td><td>${_drE(p.areaT||'')}</td><td>${_drE(p.frenteT||'')}</td><td>${_drE(p.act||'')}</td></tr>`).join('')}</tbody></table>
    <p class="drh-nota">STBY = Standby · OP = Operativo · INOP = Inoperativo</p>`:_drVacio('Sin partes de Línea Amarilla ni Línea Blanca para esta fecha.');
  const obsG=new Map();D.observaciones.forEach(({p,e})=>{const t=String(p.observaciones).trim().replace(/^[-–•\s]+/,''),k=t.toLowerCase(),g=obsG.get(k)||{t,c:[]};if(!g.c.includes(e.codigo))g.c.push(e.codigo);obsG.set(k,g);});
  const obsT=obsG.size?`<table class="drh-t"><thead><tr><th>Observación</th><th>Equipos</th></tr></thead><tbody>${[...obsG.values()].sort((a,b)=>b.c.length-a.c.length).map(g=>`<tr><td>${_drE(g.t)}</td><td class="drh-cods">${g.c.map(c=>_drE(_drCorto(c))).join(', ')}</td></tr>`).join('')}</tbody></table>`:_drVacio('Sin observaciones en los partes.');
  const inopT=D.inoperativos.length?`<table class="drh-t"><thead><tr><th>Código</th><th>Condición</th><th>Descripción / observación</th></tr></thead><tbody>${D.inoperativos.map(({p,e})=>`<tr><td class="cod">${_drE(e.codigo)}</td><td>${_drCondTxt(p)}</td><td>${_drE(p.observaciones||p.act||'')}</td></tr>`).join('')}</tbody></table>`:_drVacio('Ningún equipo inoperativo.');

  const vmT=D.vm.length?`<table class="drh-t drh-az"><thead><tr><th>Tipo de equipo</th><th>Código</th><th>Turno</th><th>Condición</th><th>Actividades</th></tr></thead><tbody>${D.vm.map(({p,e})=>`<tr class="${_drEstado(p)==='inop'?'inop':_drTurno(p)==='NOCHE'?'noche':'dia'}"><td>${_drE(e.sub||'')}</td><td class="cod">${_drE(e.codigo)}</td><td>${_drTurno(p)}</td><td>${_drCondTxt(p)}</td><td>${_drE(p.act||'')}</td></tr>`).join('')}</tbody></table>`:_drVacio();
  const emT=D.em.length?`<table class="drh-t drh-az"><thead><tr><th>Tipo de equipo</th><th>Código</th><th>Condición</th><th>Actividades</th></tr></thead><tbody>${D.em.map(({p,e})=>`<tr class="${_drEstado(p)==='inop'?'inop':_drTurno(p)==='NOCHE'?'noche':'dia'}"><td>${_drE(e.sub||'')}</td><td class="cod">${_drE(e.codigo)}</td><td>${_drCondTxt(p)}</td><td>${_drE(p.act||'')}</td></tr>`).join('')}</tbody></table>`:_drVacio();
  const lumT=D.lum.length?`<table class="drh-t drh-az"><thead><tr><th>Código</th><th>Condición</th><th>Hr. inicio</th><th>Hr. fin</th><th>H. efect.</th></tr></thead><tbody>${D.lum.map(({p,e})=>{const h=+p.ef>0?+p.ef:Math.max(0,(+p.hrFin||0)-(+p.hrIni||0));return`<tr class="${_drEstado(p)==='inop'?'inop':_drTurno(p)==='NOCHE'?'noche':'dia'}"><td class="cod">${_drE(e.codigo)}</td><td>${_drCondTxt(p)}</td><td class="n">${+p.hrIni?_drN(p.hrIni):''}</td><td class="n">${+p.hrFin?_drN(p.hrFin):''}</td><td class="n b">${_drN(h)}</td></tr>`;}).join('')}</tbody></table>`:_drVacio();

  const coms=D.comentarios.length?`<ul class="drh-coms">${D.comentarios.map(c=>`<li>${c.eqId?`<b>${_drE((DB.equipos||[]).find(e=>+e.id===+c.eqId)?.codigo||'')}:</b> `:''}${_drE(c.texto)}${impreso?'':` <span class="drh-pant"><button type="button" onclick="_drComEditar(${+c.id})" title="Editar">✏️</button><button type="button" onclick="_drComBorrar(${+c.id})" title="Quitar">🗑</button></span>`}</li>`).join('')}</ul>`:(impreso?'<div class="drh-lineas"><i></i><i></i></div>':'');
  const comEd=impreso?'':`<div class="drh-pant drh-comed"><textarea id="drComTxt" rows="2" maxlength="600" placeholder="Escribe un comentario del día (se guarda y sale en el PDF)"></textarea><button type="button" class="drh-btn" id="drComBtn" onclick="_drComGuardar()">${_drComEdit==null?'＋ Agregar':'💾 Guardar cambios'}</button></div>`;

  const FT=[['cp',`C. DE PROYECTOS - ${emp}`],['res',`RESIDENTE O SUPER. - ${emp}`],['cli',`REPRESENTANTE SPONSOR - ${cfg.cliente||'CLIENTE'}`]];
  const FX=_drExtras().map((x,i)=>['x'+i,x.t,i]);
  const FA=FT.concat(FX),nCol=Math.min(FA.length,4);
  const opts=f=>`<option value="">— Sin firma (solo la línea) —</option>${(DB.firmas||[]).map(x=>`<option value="${+x.id}"${f&&+f.id===+x.id?' selected':''}>${_drE(x.nombre)}${x.rol?' · '+_drE(x.rol):''}</option>`).join('')}<option value="__up">⬆ Subir nueva firma…</option>`;
  const firmas=`<div class="drh-firmas" style="grid-template-columns:repeat(${nCol},1fr)">${FA.map(([k,t,ix])=>{const f=_drFirmaDe(k),url=f&&(f.imgUrl||f.img_url);
    return`<div class="drh-firma"><div class="drh-fimg">${url?`<img src="${_drE(_drUrl(url))}" alt="" onerror="this.remove()">`:''}</div><div class="drh-fl"></div><div class="drh-fn">${_drE(f?f.nombre:'')}</div><b>${_drE(t)}</b>
      ${impreso?'':`<div class="drh-pant drh-fsel"><select onchange="_drElegirFirma('${k}',this.value)" aria-label="Firma ${_drE(t)}">${opts(f)}</select>${ix!==undefined?`<button type="button" class="drh-fx" onclick="_drQuitarFirma(${ix})" title="Quitar esta firma">✕</button>`:''}</div>`}</div>`;}).join('')}</div>${impreso?'':`<div class="drh-pant drh-fadd"><button type="button" onclick="_drAgregarFirma()">＋ Agregar otra firma</button></div>`}`;

  const per=D.per;
  return`<div class="drh${impreso?' claro':''}">${cab}
  <div class="drh-fila drh-f1"><div class="drh-col">${personal}${_drCard('Producción de material movido m³','#10b981',prodT)}${_drCard('Observaciones','#f59e0b',obsT)}</div>
    <div class="drh-col">${_drCard(`Horas trabajadas del día · <span class="drh-big">${_drN(D.total)}</span> h`,'#3b82f6',eqT)}${_drCard('Equipos inoperativos','#ef4444',inopT)}</div></div>
  <div class="drh-fila drh-f2">${_drCard('Horas acumuladas de inoperatividad','#ef4444',`<small class="drh-sub">Corte ${_drDMY(per.ini)} hasta la fecha</small>`+_drSvgBarrasSimples(D.inoperatividad,'var(--bad)'))}
    ${_drCard('Producción por destino y material (m³)','#10b981',prodG)}
    ${_drCard('Horas trabajadas promedio del día por tipo de equipo','#3b82f6',_drLey([['var(--dia)','Prom. H. efectivas día'],['var(--noche)','Prom. H. efectivas noche']])+_drSvgAgrupadas(D.porTipo))}</div>
  <div class="drh-fila drh-f3">${_drCard('Horas por turno','#3b82f6',_drSvgDona(D.turno.DIA,D.turno.NOCHE))}
    ${_drCard('Horas trabajadas por código de equipo y turno del día','#3b82f6',_drLey([['var(--dia)','Día'],['var(--noche)','Noche']])+_drSvgApiladas(D.porCodigo))}</div>
  ${_drCard(`Horas acumuladas trabajadas por código de equipo (${_drDMY(per.ini).replace(/\//g,'-')} hasta la fecha)`,'#8b5cf6',_drLey([...col].map(([s,c])=>[c,s]).concat([['var(--bad)','H. mín. mes','dashed']]))+_drSvgAcumulado(D.acumulado,col))}
  <div class="drh-fila drh-f4">${_drCard('Vehículos menores','#06b6d4',vmT)}${_drCard('Equipos menores','#14b8a6',emT)}${_drCard('Luminarias','#eab308',lumT)}</div>
  ${_drCard('Comentarios / observaciones','#94a3b8',coms+comEd)}
  ${firmas}</div>`;
}

// ── Pantalla ──────────────────────────────────────────────────────────────
function rDailyReport(){
  const root=document.getElementById('drRoot');if(!root)return;
  let f=document.getElementById('drFecha'),p=document.getElementById('drProy');
  const fecha=f&&f.value?f.value:(typeof today==='function'?today():_drISO(new Date()));
  const proy=p?p.value:'';
  if(typeof tarAsegurar==='function')tarAsegurar(fecha,rDailyReport);   // tareaje por tramos
  _drEstilos();
  const D=_drDatos(fecha,proy);
  const opts=(DB.proyectos||[]).map(x=>`<option value="${_drE(x.codigo)}"${x.codigo===proy?' selected':''}>[${_drE(x.codigo)}] ${_drE(x.nombre)}</option>`).join('');
  root.innerHTML=`<div class="drh-barra">
      <label>Fecha<input type="date" id="drFecha" value="${fecha}" onchange="rDailyReport()"></label>
      <label>Proyecto<select id="drProy" onchange="rDailyReport()"><option value="">— Todos los proyectos —</option>${opts}</select></label>
      <span class="drh-info">Inicio ${_drDMY(D.inicio)} · corte ${_drDMY(D.per.ini)} → ${_drDMY(D.per.fin)}</span>
      <button type="button" class="drh-btn drh-imp" onclick="printDailyReport()">🖨️ Imprimir / PDF (A3)</button>
    </div><div class="drh-scroll">${_drHoja(D,false)}</div>`;
  if(_drComEdit!=null){const c=(DB.comentariosDia||[]).find(x=>+x.id===+_drComEdit),t=document.getElementById('drComTxt');if(c&&t)t.value=c.texto||'';}
}

// ── Comentarios (comentarios_dia, ámbito 'dr') ────────────────────────────
async function _drComGuardar(){
  const t=document.getElementById('drComTxt'),txt=(t&&t.value||'').trim();
  if(!txt){toast('Escribe el comentario',true);return;}
  const fecha=(document.getElementById('drFecha')||{}).value;
  DB.comentariosDia=DB.comentariosDia||[];
  const nuevo=_drComEdit==null,prev=nuevo?null:DB.comentariosDia.find(c=>+c.id===+_drComEdit);
  const rec={id:nuevo?nidSeguro('cmd','comentariosDia'):+_drComEdit,ambito:_DR_AMBITO,fecha,eqId:prev?prev.eqId||null:null,texto:txt,
    creadoPor:(typeof CU!=='undefined'&&CU?String(CU.nombre||CU.codigo||''):'')||null};
  if(nuevo)DB.comentariosDia.push({...rec});
  const err=await supaUpsert('comentariosDia',rec);
  if(err){if(nuevo)DB.comentariosDia=DB.comentariosDia.filter(c=>+c.id!==+rec.id);return;}
  if(prev)Object.assign(prev,rec);
  _drComEdit=null;rDailyReport();toast('✓ Comentario '+(nuevo?'agregado':'actualizado'));
}
function _drComEditar(id){_drComEdit=+id;rDailyReport();const t=document.getElementById('drComTxt');if(t&&t.focus)t.focus();}
async function _drComBorrar(id){
  const c=(DB.comentariosDia||[]).find(x=>+x.id===+id);if(!c)return;
  if(!confirm('¿Quitar este comentario del Daily Report?\n\n'+(c.texto||'')))return;
  await supaDelete('comentariosDia',c.id);
  DB.comentariosDia=(DB.comentariosDia||[]).filter(x=>+x.id!==+c.id);
  if(+_drComEdit===+c.id)_drComEdit=null;
  rDailyReport();toast('Comentario quitado');
}

// ── Imprimir: una hoja A3 vertical ────────────────────────────────────────
function printDailyReport(){
  const fecha=(document.getElementById('drFecha')||{}).value||_drISO(new Date()),proy=(document.getElementById('drProy')||{}).value||'';
  const D=_drDatos(fecha,proy),w=window.open('','_blank');
  if(!w){toast('El navegador bloqueó la ventana de impresión: permite las ventanas emergentes',true);return;}
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Daily Report – ${_drDMY(fecha)}${proy?' – '+_drE(proy):''}</title>
    <style>@page{size:A3 portrait;margin:7mm}html,body{margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:'Segoe UI',Arial,sans-serif}${_drCss()}.drh{width:1070px;margin:0 auto}</style></head>
    <body><div id="hoja">${_drHoja(D,true)}</div><script>/* Ajusta la hoja a UNA página A3: la ensancha hasta 40 % y la reduce con transform (zoom de CSS mide y pagina distinto según el navegador) */window.onload=function(){var d=document.querySelector('.drh'),c=document.getElementById('hoja'),A=1490,W=1066,s=1,h,dw;d.style.margin='0';for(var i=0;i<8;i++){d.style.width=Math.min(W*1.4,W/s)+'px';h=d.offsetHeight;dw=d.offsetWidth;var ns=Math.min(1,A/h,W/dw);if(Math.abs(ns-s)<.002){s=ns;break;}s=ns;}h=d.offsetHeight;dw=d.offsetWidth;s=Math.min(1,A/h,W/dw);d.style.transformOrigin='0 0';d.style.transform='scale('+s+')';c.style.cssText='width:'+(dw*s)+'px;height:'+(h*s)+'px;overflow:hidden;margin:0 auto';setTimeout(function(){window.print();},350);};<\/script></body></html>`);
  w.document.close();
}

// ── Estilos (pantalla oscura / impreso claro) ─────────────────────────────
function _drEstilos(){
  if(document.getElementById('drEstilos'))return;
  const s=document.createElement('style');s.id='drEstilos';
  s.textContent=_drCss()+`
  #drRoot{display:flex;flex-direction:column;gap:.7rem}
  .drh-barra{display:flex;flex-wrap:wrap;gap:.8rem;align-items:flex-end;padding:.6rem .9rem;border:1px solid #10b981;border-radius:10px;background:var(--panel)}
  .drh-barra label{display:flex;flex-direction:column;gap:.2rem;font-size:.62rem;text-transform:uppercase;letter-spacing:.07em;color:var(--muted2)}
  .drh-barra input,.drh-barra select{background:var(--panel2);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.35rem .5rem;font-size:.8rem;max-width:280px}
  .drh-info{font-size:.7rem;color:var(--muted2);margin-left:auto}
  .drh-scroll{overflow-x:auto}.drh-scroll>.drh{min-width:1060px}
  .drh-imp{background:#10b981!important;color:#fff!important;border-color:#10b981!important}`;
  document.head.appendChild(s);
}
function _drCss(){return`
  .drh{--bg:var(--panel,#131623);--bg2:var(--panel2,#171d2e);--bd:var(--border,#1e2740);--tx:var(--text,#fff);--mu:var(--muted2,#6b85a8);
    --marco:#2b4c9e;--tit:#9dbcff;--diatx:#6cb2ff;--ac:#10b981;--dia:#5aa9ff;--noche:#6470f0;--ok:#34d399;--warn:#fbbf24;--bad:#f87171;
    --kdl:#9ca3af;--kpd:#6c8bff;--kpn:#e5e7eb;--kli:#a78bfa;--kfa:#f87171;--ktot:#34d399;--amar:rgba(252,225,161,.14);--amartx:var(--tx);
    display:flex;flex-direction:column;gap:8px;color:var(--tx);font-size:11px;line-height:1.3}
  .drh.claro{--marco:#1e3a8a;--tit:#1e3a8a;--diatx:#1d4ed8;--bg:#fff;--bg2:#f3f6fa;--bd:#cfd8e3;--tx:#0f172a;--mu:#52627a;--ac:#047857;--dia:#3b9cff;--noche:#1f3a93;--ok:#047857;--warn:#b45309;--bad:#b91c1c;--kdl:#6b7280;--kpd:#1a1ffc;--kpn:#000;--kli:#a78bfa;--kfa:#f87171;--ktot:#166534;--amar:#fce1a1;--amartx:#000;font-size:8.6px;line-height:1.2}
  .drh *{box-sizing:border-box}
  .drh-cab{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:8px 12px;border:1px solid var(--marco);border-radius:10px;background:var(--bg)}
  .drh-cab-i{display:flex;gap:10px;align-items:center}
  .drh-fd{display:flex;flex-direction:column;gap:1px;color:var(--diatx)}.drh-fd div{display:flex;align-items:baseline;gap:5px}.drh-fd small{font-size:.72em;letter-spacing:.08em;text-transform:uppercase}.drh-fd b{font-size:1.15em;font-variant-numeric:tabular-nums}.drh-logo{height:38px;max-width:120px;object-fit:contain}
  .drh-cab-c{text-align:center}.drh-tit{font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:800;letter-spacing:.12em}
  .drh-obra{font-size:12.5px;font-weight:800;color:var(--diatx);letter-spacing:.02em;margin-top:2px;text-wrap:balance}
  .drh-cab-d{display:flex;flex-direction:column;align-items:flex-end;gap:2px;font-size:10px;font-weight:700;color:var(--diatx)}
  .drh-kpi{border:1.5px solid var(--marco)!important;border-radius:8px;padding:4px 10px;background:var(--bg);text-align:center;min-width:80px}
  .drh-kpi small{display:block;font-family:Georgia,serif;font-size:.8em;text-transform:uppercase;letter-spacing:.08em;color:var(--tx)}
  .drh-kpi b{display:block;font-size:1.75em;font-weight:900;color:var(--c,var(--tit));line-height:1.15;font-variant-numeric:tabular-nums}
  .drh-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}.drh-kpis .drh-kpi{padding:3px 4px;min-width:0;display:flex;flex-direction:column;justify-content:space-between}.drh-kpis .drh-kpi small{font-size:.7em;letter-spacing:.04em;line-height:1.15}.drh-kpis .drh-kpi b{font-size:1.55em}
  .drh-fila{display:grid;gap:8px;align-items:start}
  .drh-f1{grid-template-columns:35% minmax(0,1fr)}.drh-f1b{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}.drh-f2{grid-template-columns:24% minmax(0,1fr) minmax(0,1fr)}.drh-f3{grid-template-columns:24% minmax(0,1fr)}.drh-f2,.drh-f3{align-items:stretch}.drh-f2>.drh-card,.drh-f3>.drh-card{display:flex;flex-direction:column}.drh-f2 .drh-svg,.drh-f3 .drh-svg{flex:1;min-height:0}.drh-f4{grid-template-columns:1fr 1fr 1fr}.drh-f4{align-items:stretch}
  .drh-col{display:flex;flex-direction:column;gap:8px;min-width:0}
  .drh-pgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .drh-card{border:1px solid var(--c);border-radius:9px;background:var(--bg);padding:6px 8px;min-width:0;break-inside:avoid}
  .drh-card h3{margin:0 0 5px;font-family:Georgia,'Times New Roman',serif;font-size:1em;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--tit);text-align:center}
  .drh-big{font-size:1.35em;color:var(--tx)}
  .drh-sub{display:block;text-align:center;color:var(--mu);font-size:.9em;margin-bottom:2px}
  .drh-t{width:100%;border-collapse:collapse;font-size:.92em}
  .drh-t th{background:var(--bg2);color:var(--mu);font-weight:700;text-transform:uppercase;font-size:.82em;letter-spacing:.03em;padding:3px 4px;text-align:left;border-bottom:1px solid var(--bd)}
  .drh-t td{padding:2.5px 4px;border-bottom:1px solid color-mix(in srgb,var(--bd) 60%,transparent);vertical-align:top}
  .drh-t .n{text-align:right;font-variant-numeric:tabular-nums}.drh-t .b{font-weight:800}
  .drh-t .cod{font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
  .drh-t tfoot td{font-weight:800;background:var(--bg2);border-top:1px solid var(--bd)}
  .drh-eq tr.dia td,.drh-az tr.dia td{color:var(--diatx)}.drh-eq tr.noche td,.drh-az tr.noche td{color:var(--tx)}.drh-eq tr.inop td,.drh-az tr.inop td{color:var(--bad)}
  .drh-pers th,.drh-pers td:last-child,.drh-pers tfoot td{background:var(--amar);color:var(--amartx)}.drh-pers th:first-child{font-family:Georgia,serif}
  .drh-prod th{white-space:normal;text-align:center;vertical-align:bottom}.drh-prod td:not(:first-child){text-align:center;font-variant-numeric:tabular-nums}.drh-prod .tot{background:var(--bg2);font-weight:800}
  .drh-pers td:first-child{font-size:.92em}.drh-pers th:not(:first-child),.drh-pers td:not(:first-child){text-align:center}
  .drh-eq td:nth-child(7){min-width:150px;max-width:200px}.drh-eq td:nth-child(1){white-space:nowrap}.drh-t .cnd{font-weight:700;white-space:nowrap}.drh-cods{font-weight:700;font-size:.92em}
  .drh.claro .drh-t td{padding:1.5px 3px}.drh.claro .drh-t th{padding:2px 3px}.drh.claro .drh-card{padding:4px 6px}
  .drh-nota{margin:4px 0 0;font-size:.85em;color:var(--mu);text-align:center}
  .drh-svg{display:block;width:100%;height:auto;max-height:260px}
  .drh-ley{display:flex;flex-wrap:wrap;justify-content:center;gap:3px 12px;font-size:.88em;color:var(--mu);margin-bottom:3px}
  .drh-ley span{display:inline-flex;align-items:center;gap:4px}.drh-ley i{display:inline-block;width:12px;height:8px;border-radius:2px}
  .drh-vacio{padding:10px;text-align:center;color:var(--mu);font-size:.95em}
  .drh-coms{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px}
  .drh-coms button{background:none;border:0;cursor:pointer;font-size:.9em;opacity:.7}
  .drh-lineas i{display:block;border-bottom:1px solid var(--bd);height:18px}
  .drh-comed{display:flex;gap:6px;margin-top:6px}.drh-comed textarea{flex:1;resize:vertical;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;color:var(--tx);font:inherit;padding:5px 7px}
  .drh-btn{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;color:var(--tx);font:inherit;font-weight:700;padding:5px 11px;cursor:pointer}
  .drh-btn:hover{border-color:var(--ac)}
  .drh-firmas{display:grid;grid-template-columns:repeat(3,1fr);gap:24px 20px;padding:8px 10px 4px}
  .drh-fsel{display:flex;gap:4px;justify-content:center;margin-top:4px}.drh-fsel select{max-width:230px}
  .drh-fx{border:1px solid #ef4444;color:#ef4444;background:transparent;border-radius:6px;padding:0 7px;cursor:pointer}
  .drh-fadd{text-align:center;padding:2px 0 8px}.drh-fadd button{border:1px dashed var(--ac,#3b82f6);color:var(--ac,#3b82f6);background:transparent;border-radius:8px;padding:5px 14px;cursor:pointer;font-weight:600}
  .drh-firma{display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center}
  .drh-fimg{height:95px;display:flex;align-items:flex-end;justify-content:center;margin-bottom:-10px;position:relative}.drh-fimg img{max-height:95px;max-width:280px;object-fit:contain}
  .drh-fl{width:82%;border-top:1.2px solid var(--tx)}.drh-fn{font-weight:700;font-size:1.15em;min-height:1.2em;margin-top:2px}.drh-firma b{font-size:1.05em;color:var(--tx);letter-spacing:.03em}
  .drh-firma select{margin-top:4px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;color:var(--tx);font:inherit;padding:3px 5px;max-width:240px}
  .drh.claro .drh-pant{display:none!important}
  @media print{.drh-pant{display:none!important}}`;}
