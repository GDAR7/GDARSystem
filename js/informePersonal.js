// ══════════════════════════════════════════════════════════════════════════
//  INFORME DE PERSONAL — semanal o mensual
//  Ingresos (Anexo 5), asistencia de día y de noche, faltas, descansos médicos,
//  permisos, retiros y documentos por vencer, con gráficos y texto automático.
//  Todo sale del tareaje; es de solo lectura, no crea ni modifica registros.
//  Usa de informePeriodo.js: _ipEsc, _ipDMY, _IP_HH_DIA, _IP_MESES.
//
//  Reglas:
//    · Ingreso  = primer día de Anexo 5 de la persona (o de un Anexo 5 nuevo tras
//                 más de 15 días sin uno: reingreso). Se cuentan personas, no días.
//    · Retiro   = primera marca R. Las R siguientes son el mismo retiro.
//    · Asistencia % = días en obra ÷ (días en obra + faltas + permisos + descansos
//                 médicos + suspensiones + licencias). Días libres, vacaciones y
//                 retirados no entran.
//    · Una marca por persona y día, la misma que muestra la grilla del Tareaje.
//    · Lo programado después de hoy no se cuenta.
// ══════════════════════════════════════════════════════════════════════════

let _ifpModo='sem',_ifpDesde='',_ifpHasta='',_ifpPidioDocs=false,_ifpProy='';   // '' = todos los proyectos
const _IFP_LIC=['LP','LM','LF'];
const _IFP_C={TD:'#e8a317',TN:'#1f4e99',A5:'#12a08a',F:'#c8352d',DM:'#7455d4',P:'#e07aa8'};
const _IFP_LETRA='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';
const _IFP_AUS=[['F','Faltas','falta','faltas'],['DM','Descansos médicos','descanso médico','descansos médicos'],['P','Permisos','permiso','permisos']];
const _IFP_DIAS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];

// ── Fechas ────────────────────────────────────────────────────────────────
const _ifpD=f=>new Date(f+'T12:00:00');
const _ifpF=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function _ifpMas(f,n){const d=_ifpD(f);d.setDate(d.getDate()+n);return _ifpF(d);}
const _ifpEntre=(a,b)=>Math.round((_ifpD(b)-_ifpD(a))/864e5);
const _ifpDM=f=>f.slice(8)+'/'+f.slice(5,7);
const _ifpFinMes=f=>_ifpF(new Date(+f.slice(0,4),+f.slice(5,7),0,12));
// Mismo día n meses después; el fin de mes se mantiene como fin de mes
function _ifpMes(f,n,finDeMes){
  const t=_ifpF(new Date(+f.slice(0,4),+f.slice(5,7)-1+n,1,12)), fin=_ifpFinMes(t);
  if(finDeMes)return fin;
  const r=t.slice(0,8)+f.slice(8);
  return r>fin?fin:r;
}
// El último corte ya cerrado: semana lunes a domingo, o mes del 21 al 20
function _ifpCerrado(modo,hoy){
  if(modo==='mes'){
    const h=+hoy.slice(8)>=20?hoy.slice(0,8)+'20':_ifpMes(hoy.slice(0,8)+'20',-1);
    return[_ifpMas(_ifpMes(h,-1),1),h];
  }
  const h=_ifpMas(hoy,-_ifpD(hoy).getDay());
  return[_ifpMas(h,-6),h];
}
// Corre el corte un período. La semana conserva el día de corte elegido.
function _ifpMover(modo,d,h,n){
  if(modo!=='mes'){const L=_ifpEntre(d,h)+1;return[_ifpMas(d,n*L),_ifpMas(h,n*L)];}
  // De 1 a fin de mes sigue siendo mes completo
  if(d.slice(8)==='01'&&h===_ifpFinMes(h))return[_ifpMes(d,n),_ifpMes(h,n,true)];
  return[_ifpMes(d,n),_ifpMes(h,n)];
}
function _ifpInit(){if(!_ifpDesde||!_ifpHasta)[_ifpDesde,_ifpHasta]=_ifpCerrado(_ifpModo,today());}
function _ifpSetModo(m){_ifpModo=m;[_ifpDesde,_ifpHasta]=_ifpCerrado(m,today());rInformePersonal();}
function _ifpNav(n){[_ifpDesde,_ifpHasta]=_ifpMover(_ifpModo,_ifpDesde,_ifpHasta,n);rInformePersonal();}
// Al elegir el inicio se propone el final del corte; el final se puede cambiar aparte
function _ifpSetFecha(k,v){
  if(!/^\d{4}-\d\d-\d\d$/.test(v||''))return rInformePersonal();
  if(k==='desde'){
    _ifpDesde=v;
    _ifpHasta=_ifpModo==='mes'?(v.slice(8)==='01'?_ifpFinMes(v):_ifpMas(_ifpMes(v,1),-1)):_ifpMas(v,6);
  }else if(v<_ifpDesde)toast('La fecha final no puede ser anterior al inicio.',true);
  else _ifpHasta=v;
  rInformePersonal();
}
// Semana del año (ISO: de lunes a domingo; la 01 es la que contiene el primer jueves de enero)
function _ifpSemana(f){
  const d=new Date(f+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
  return Math.ceil(((d-Date.UTC(d.getUTCFullYear(),0,1))/864e5+1)/7);
}
// El informe semanal se numera con la semana del año de su primer día; el mensual no lleva número
function _ifpNumero(){return _ifpModo==='mes'?'':'N° '+String(_ifpSemana(_ifpDesde)).padStart(2,'0');}
function _ifpTitulo(){const n=_ifpNumero();return(_ifpModo==='mes'?'MENSUAL':'SEMANAL')+(n?' '+n:'');}
// "14 al 20 de diciembre de 2026"; repite mes y año solo si cambian
function _ifpLargo(d,h){
  const m=x=>' de '+_IP_MESES[+x.slice(5,7)-1].toLowerCase(),y=x=>' de '+x.slice(0,4),mismo=d.slice(0,7)===h.slice(0,7);
  return+d.slice(8)+(mismo?'':m(d)+(d.slice(0,4)===h.slice(0,4)?'':y(d)))+' al '+(+h.slice(8))+m(h)+y(h);
}
function _ifpIntro(c,a){
  const E=_ipEsc,mes=_ifpModo==='mes',en=[_ifpProy?'en el proyecto <b>'+E(_ifpProyTxt())+'</b>':EMPRESA.proyecto?'en el <b>'+E(EMPRESA.proyecto)+'</b>':'',EMPRESA.unidad?'ejecutado en la '+E(EMPRESA.unidad):''].filter(Boolean).join(', ');
  return`El presente informe ${mes?'mensual':'semanal'} muestra la asistencia del personal de <b>${E(EMPRESA.nombre||'')}</b>${en?' '+en:''}, del ${_ifpLargo(c.desde,c.hasta)}${mes?'':` (semana ${_ifpSemana(c.desde)} del año)`}. Reúne la información del tareaje y los indicadores principales de personal, como trabajadores registrados, jornadas en obra y horas hombre${a?`, y los compara con ${mes?'el mes':'la semana'} anterior (${_ifpPeriodo(a.desde,a.fin)})`:''}. Su objetivo es que la administración y la jefatura del proyecto revisen la información y confirmen si los registros están conformes o si hay casos que regularizar.`;
}
function _ifpLapso(d,h){
  if(_ifpModo!=='mes')return'Semana '+_ifpDM(d)+' – '+_ifpDM(h);
  return _IP_MESES[+h.slice(5,7)-1]+' '+h.slice(0,4);
}

// ── Proyecto ──────────────────────────────────────────────────────────────
// Un registro es del proyecto si lo dice el propio registro; si no lo trae,
// vale el proyecto del trabajador (igual que en el Tareaje de Personal).
const _ifpDeProy=(r,p)=>!_ifpProy||r.proy===_ifpProy||(!r.proy&&!!p&&p.proy===_ifpProy);
const _ifpProyDe=cod=>(DB.proyectos||[]).find(x=>x.codigo===cod)||null;
function _ifpSetProy(v){_ifpProy=v||'';rInformePersonal();}
function _ifpProySel(){
  const usados=new Set((DB.tareaje||[]).map(r=>r.proy).filter(Boolean));
  (DB.personal||[]).forEach(p=>{if(p.proy)usados.add(p.proy);});
  const L=(DB.proyectos||[]).filter(x=>usados.has(x.codigo)||x.estado==='Activo'||x.codigo===_ifpProy)
    .sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  return`<label class="rd-grupo" style="gap:.35rem"><span class="rd-lbl">Proyecto</span><select class="rd-inp" style="width:auto;max-width:260px;margin:0" onchange="_ifpSetProy(this.value)" title="Filtrar el informe por proyecto">
    <option value="">Todos los proyectos</option>${L.map(x=>`<option value="${_ipEsc(x.codigo)}"${x.codigo===_ifpProy?' selected':''}>${_ipEsc(x.codigo)} · ${_ipEsc(String(x.nombre||'').slice(0,48))}</option>`).join('')}</select></label>`;
}
// 'EPY-004-26 · RELAVERA R3 …' o '' si no se filtra
function _ifpProyTxt(){if(!_ifpProy)return'';const x=_ifpProyDe(_ifpProy);return _ifpProy+(x&&x.nombre?' · '+x.nombre:'');}

// ── Lectura del tareaje ───────────────────────────────────────────────────
function _ifpIndice(){
  const P=new Map((DB.personal||[]).map(p=>[+p.id,p])),M=new Map(),dobles=[],sueltas=[];
  (DB.tareaje||[]).forEach(r=>{
    const f=String(r.fecha||'').slice(0,10),id=+r.personalId;
    if(!f||!r.tipo)return;
    if(!P.has(id)){if(!_ifpProy)sueltas.push(f);return;}
    if(!_ifpDeProy(r,P.get(id)))return;
    if(!M.has(id))M.set(id,new Map());
    const m=M.get(id);
    if(m.has(f)){if(m.get(f)!==r.tipo)dobles.push({id,f});}
    else m.set(f,r.tipo);
  });
  // Ingresos y retiros de toda la historia, una vez por persona y episodio
  const ingresos=[],retiros=[];
  M.forEach((m,id)=>{
    let a5='',ant='',antes=false;
    [...m.keys()].sort().forEach(f=>{
      const t=m.get(f);
      if(t==='A5'){
        if(!a5||_ifpEntre(a5,f)>15)ingresos.push({id,f,re:antes});
        a5=f;antes=true;
      }
      if(t==='R'){if(ant!=='R')retiros.push({id,f});antes=true;}
      ant=t;
    });
  });
  return{P,M,ingresos,retiros,dobles,sueltas};
}
const _ifpTxtDe=(p,k,v)=>String(p&&p[k]||'').trim().replace(/\s+/g,' ').toUpperCase()||v;
const _ifpNom=p=>[p.ape,p.nom].map(x=>String(x||'').trim()).filter(Boolean).join(', ')||'Personal #'+p.id;

function _ifpCero(){return{TD:0,TN:0,DLT:0,A5:0,F:0,DM:0,P:0,S:0,LIC:0,DL:0,V:0,R:0};}
function _ifpSuma(o,t){const k=_IFP_LIC.includes(t)?'LIC':t;if(k in o)o[k]++;}
const _ifpObra=o=>o.TD+o.TN+o.DLT+o.A5;
const _ifpNoAsis=o=>o.F+o.DM+o.P+o.S+o.LIC;
const _ifpPct=o=>{const a=_ifpObra(o),n=_ifpNoAsis(o);return a+n?a/(a+n)*100:null;};

// Totales de un corte. hasta se recorta a hoy: lo futuro es programación.
function _ifpCalc(ix,desde,hasta){
  const hoy=today(),fin=hasta>hoy?hoy:hasta,fechas=[];
  for(let f=desde;f<=fin;f=_ifpMas(f,1))fechas.push(f);
  const dia=new Map(fechas.map(f=>[f,_ifpCero()])),tot=_ifpCero(),gente=[],cargos={},guardias={};
  const acum=(m,k,o)=>{const x=m[k]=m[k]||{k,n:0,o:_ifpCero()};x.n++;Object.keys(o).forEach(t=>x.o[t]+=o[t]);};
  ix.M.forEach((m,id)=>{
    const o=_ifpCero(),dd={F:[],DM:[],P:[]};let n=0;
    fechas.forEach(f=>{
      const t=m.get(f);if(!t)return;
      n++;_ifpSuma(o,t);_ifpSuma(dia.get(f),t);_ifpSuma(tot,t);
      if(dd[t])dd[t].push(f);
    });
    // Quien solo figura como retirado no es personal del período
    if(!n||n===o.R)return;
    const p=ix.P.get(id),cargo=_ifpTxtDe(p,'cargo','SIN CARGO'),guardia=_ifpTxtDe(p,'guardia','SIN GUARDIA');
    gente.push({id,p,nom:_ifpNom(p),cargo,guardia,o,dd});
    acum(cargos,cargo,o);acum(guardias,guardia,o);
  });
  const en=x=>x.f>=desde&&x.f<=fin;
  const con=x=>{const p=ix.P.get(x.id);return{...x,p,nom:_ifpNom(p),cargo:_ifpTxtDe(p,'cargo','SIN CARGO'),proc:_ifpTxtDe(p,'proc','—'),guardia:_ifpTxtDe(p,'guardia','—')};};
  const orden=(a,b)=>a.f<b.f?-1:a.f>b.f?1:a.nom.localeCompare(b.nom,'es');
  const ingresos=ix.ingresos.filter(en).map(con).sort(orden),retiros=ix.retiros.filter(en).map(con).sort(orden);
  const nuevos=new Set(ingresos.map(x=>x.id)),nd=fechas.length||1;
  return{desde,hasta,fin,fechas,parcial:fin<hasta,dia,tot,gente,ingresos,retiros,
    sigueA5:gente.filter(x=>x.o.A5&&!nuevos.has(x.id)).length,
    cargos:Object.values(cargos).sort((a,b)=>b.n-a.n||a.k.localeCompare(b.k)),
    guardias:Object.values(guardias).sort((a,b)=>a.k.localeCompare(b.k)),
    n:gente.length,obra:_ifpObra(tot),hh:_ifpObra(tot)*_IP_HH_DIA,pct:_ifpPct(tot),
    mDia:tot.TD/nd,mNoche:tot.TN/nd,mObra:_ifpObra(tot)/nd,
    dobles:ix.dobles.filter(en).length,sueltas:ix.sueltas.filter(f=>f>=desde&&f<=fin).length};
}

// '15/12, 17–19/12'
function _ifpRangos(L){
  const R=[];
  L.forEach(f=>{const u=R[R.length-1];if(u&&_ifpMas(u[1],1)===f)u[1]=f;else R.push([f,f]);});
  return R.map(([a,b])=>a===b?_ifpDM(a):(a.slice(5,7)===b.slice(5,7)?a.slice(8):_ifpDM(a))+'–'+_ifpDM(b)).join(', ');
}
// Faltas que conviene revisar: 3 o más días seguidos (aunque la racha venga del
// corte anterior) o más de 5 en los 30 días que terminan en el corte.
function _ifpAlertas(ix,c){
  const de30=_ifpMas(c.fin,-29),L=[];
  c.gente.forEach(x=>{
    if(!x.dd.F.length)return;
    const m=ix.M.get(x.id);let racha=0,n30=0;
    x.dd.F.forEach(f=>{let n=0,g=f;while(m.get(g)==='F'){n++;g=_ifpMas(g,-1);}racha=Math.max(racha,n);});
    for(let f=de30;f<=c.fin;f=_ifpMas(f,1))if(m.get(f)==='F')n30++;
    if(racha>=3||n30>5)L.push({...x,racha,n30});
  });
  return L.sort((a,b)=>b.racha-a.racha||b.n30-a.n30);
}
// Documentos del personal activo vencidos o por vencer (js/personalDocs.js)
function _ifpDocs(){
  if(typeof _pdDatos==='undefined'||!_pdDatos||!_pdDatos.length)return null;
  const act=new Map((DB.personal||[]).filter(p=>p.est!=='Inactivo'&&(!_ifpProy||p.proy===_ifpProy)).map(p=>[+p.id,p]));
  return _pdDatos.filter(x=>act.has(+x.personal_id)&&['ven','por'].includes(_pdEstado(x))).map(x=>{
    const p=act.get(+x.personal_id),t=_PD_TIPOS[x.tipo];
    return{nom:_ifpNom(p),cargo:_ifpTxtDe(p,'cargo','—'),doc:(t?t.l:x.tipo)+(x.licencia?' · '+x.licencia:''),f:x.caducidad,d:_pdDias(x.caducidad)};
  }).sort((a,b)=>a.d-b.d);
}
function _ifpDatos(){
  _ifpInit();
  const ix=_ifpIndice(),c=_ifpCalc(ix,_ifpDesde,_ifpHasta);
  // Si el corte va a medias, el anterior se compara con los mismos días transcurridos
  const previo=n=>{
    const[d,h]=_ifpMover(_ifpModo,_ifpDesde,_ifpHasta,-n);
    return _ifpCalc(ix,d,n===1&&c.parcial?_ifpMas(d,Math.max(0,c.fechas.length-1)):h);
  };
  const a=previo(1),serie=[5,4,3,2].map(previo).concat(a,c).filter(x=>x.n);
  return{c,a:a.n?a:null,serie,alertas:_ifpAlertas(ix,c),docs:_ifpDocs()};
}

// ── Gráficos (SVG y HTML: salen iguales en pantalla y al imprimir) ─────────
const _ifpN=(n,d)=>Number(n||0).toLocaleString('es-PE',{minimumFractionDigits:d||0,maximumFractionDigits:d||0});
const _ifpPl=(n,s,p)=>_ifpN(n)+' '+(n===1?s:p);
function _ifpLeyenda(S){return`<div class="ifp-ley">${S.map(s=>`<span><i style="background:${s.c}"></i>${s.l}</span>`).join('')}</div>`;}
// Columnas apiladas. et=[{t,a,b}] rótulo del eje en dos líneas; S=[{l,c,v:[…]}]
// op: w, h, dec, suf, t · extremos: marca el máximo y el mínimo · foco: resalta la última
function _ifpCols(et,S,op){
  const W=op.w||700,H=op.h||190,yB=H-30,yT=op.extremos?28:16,n=et.length||1,dec=op.dec||0;
  const tot=et.map((_,i)=>S.reduce((s,k)=>s+k.v[i],0)),mx=Math.max(...tot,1),mn=Math.min(...tot);
  const alto=v=>(yB-yT)*v/mx,aw=W/n,bw=Math.min(aw*(n>10?.76:.58),op.foco?34:62),finos=n>10;
  let g=`<line x1="0" x2="${W}" y1="${yB}" y2="${yB}" stroke="#cbd5e1"/>`;
  et.forEach((e,i)=>{
    const x=aw*i+(aw-bw)/2,cx=x+bw/2,L=S.filter(s=>s.v[i]>0),ult=!op.foco||i===n-1;let base=0;
    L.forEach((s,j)=>{
      const v=s.v[i],y1=yB-alto(base+v),hh=Math.max(1.5,alto(v)-(j?1:0)),r=j===L.length-1?Math.min(3,hh,bw/2):0;
      g+=`<path d="M${x} ${y1+hh}V${y1+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V${y1+hh}z" fill="${ult?s.c:'#b8c5d1'}"><title>${e.t} · ${s.l}: ${_ifpN(v,dec)}${op.suf||''}</title></path>`;
      if(S.length>1&&hh>=12&&bw>=13)g+=`<text x="${cx}" y="${y1+hh/2+3.5}" text-anchor="middle" class="ifp-v${finos?' f':''}" fill="${s.osc?'#0f1f33':'#fff'}">${_ifpN(v,dec)}</text>`;
      base+=v;
    });
    const yt=yB-alto(tot[i])-5;
    if(tot[i])g+=`<text x="${cx}" y="${yt}" text-anchor="middle" class="ifp-tt${finos?' f':''}"${ult?'':' style="font-weight:400;fill:#5b6b7f"'}>${_ifpN(tot[i],dec)}${op.suf||''}</text>`;
    if(op.extremos&&n>2&&mx>mn&&(i===tot.indexOf(mx)||i===tot.indexOf(mn)))
      g+=`<text x="${cx}" y="${yt-11}" text-anchor="middle" class="ifp-ex" fill="${tot[i]===mx?'#1a7f4b':'#b42318'}">${tot[i]===mx?'MÁX':'MÍN'}</text>`;
    g+=`<text x="${cx}" y="${yB+13}" text-anchor="middle" class="ifp-e"${e.b&&!finos?' style="font-weight:600;fill:#0f1f33"':''}>${e.a}</text>`+(e.b?`<text x="${cx}" y="${yB+25}" text-anchor="middle" class="ifp-e">${e.b}</text>`:'');
  });
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${_ipEsc(op.t)}">${g}</svg>`;
}
function _ifpEje(c){
  const muchos=c.fechas.length>10;
  return c.fechas.map((f,i)=>({t:_ipDMY(f),a:muchos?f.slice(8):_IFP_DIAS[_ifpD(f).getDay()],
    b:!muchos?_ifpDM(f):i===0||f.slice(8)==='01'?_IP_MESES[+f.slice(5,7)-1].slice(0,3):''}));
}
const _ifpRank=(c,t)=>c.gente.filter(x=>x.o[t]).sort((a,b)=>b.o[t]-a.o[t]||a.nom.localeCompare(b.nom,'es'));
// Cuenta por un campo: [{l,v}] de mayor a menor
function _ifpCuenta(L,k){const m={};L.forEach(x=>m[x[k]]=(m[x[k]]||0)+1);return Object.entries(m).map(([l,v])=>({l,v})).sort((a,b)=>b.v-a.v||a.l.localeCompare(b.l));}
// Personas con inasistencias, primero quien más faltó
const _ifpAusentes=c=>c.gente.filter(x=>x.o.F+x.o.DM+x.o.P).sort((a,b)=>b.o.F-a.o.F||(b.o.DM+b.o.P)-(a.o.DM+a.o.P)||a.nom.localeCompare(b.nom,'es'));

// ── Textos ────────────────────────────────────────────────────────────────
const _ifpLista=(L,sep)=>L.length<2?L.join(''):L.slice(0,-1).join(sep||', ')+(sep?sep+'y ':' y ')+L[L.length-1];
// 'PEREZ QUISPE, ANA' → 'Perez Quispe, Ana' · 'OP. VOLQUETE' → 'Op. volquete'
const _ifpTit=s=>String(s).toLowerCase().replace(/(^|[\s,.\-(])(\p{L})/gu,(_,a,b)=>a+b.toUpperCase());
const _ifpFrase=s=>{s=String(s).toLowerCase();return s.charAt(0).toUpperCase()+s.slice(1);};
// '14 – 20 dic 2026' · '21 nov – 20 dic 2026'
function _ifpPeriodo(a,b){
  const m=f=>_IP_MESES[+f.slice(5,7)-1].slice(0,3).toLowerCase(),d=f=>String(+f.slice(8)).padStart(2,'0'),y=f=>f.slice(0,4);
  if(a===b)return`${d(a)} ${m(a)} ${y(a)}`;
  return d(a)+(y(a)!==y(b)?` ${m(a)} ${y(a)}`:m(a)!==m(b)?' '+m(a):'')+` – ${d(b)} ${m(b)} ${y(b)}`;
}
const _ifpAnt=()=>_ifpModo==='mes'?'el mes anterior':'la semana anterior';
// '2 más que la semana anterior'
const _ifpVs=(x,y)=>x===y?'igual que '+_ifpAnt():`${_ifpN(Math.abs(x-y))} ${x>y?'más':'menos'} que ${_ifpAnt()}`;
// Lo más importante: solo lo que los datos muestran. [tono, título, texto]
function _ifpClaves(D){
  const{c,a}=D,E=_ipEsc,K=[];
  if(c.pct!=null){
    const df=a&&a.pct!=null?+(c.pct-a.pct).toFixed(1):null;
    K.push([!df?'n':df>0?'b':'m',df==null?'Asistencia.':!df?'Asistencia estable.':df>0?'Asistencia al alza.':'Asistencia a la baja.',
      `${_ifpN(c.pct,1)}%`+(df==null?'.':!df?`, igual que ${_ifpAnt()}.`:`, ${df>0?'+':'−'}${_ifpN(Math.abs(df),1)} puntos frente ${_ifpModo==='mes'?'al mes anterior':'a la semana anterior'} (${_ifpN(a.pct,1)}%).`)]);
  }
  const G=c.guardias.filter(g=>g.k!=='SIN GUARDIA'&&_ifpPct(g.o)!=null).sort((x,y)=>_ifpPct(x.o)-_ifpPct(y.o)),g=G[0];
  if(G.length>1&&_ifpPct(g.o)<_ifpPct(G[1].o))K.push(['m',`Guardia ${E(g.k)}, la más baja.`,
    `${_ifpN(_ifpPct(g.o),1)}% de asistencia: ${_ifpLista(_IFP_AUS.filter(([k])=>g.o[k]).sort((x,y)=>g.o[y[0]]-g.o[x[0]]).map(([k,,s,p])=>_ifpPl(g.o[k],s,p)))||'sin faltas, descansos médicos ni permisos'}.`]);
  const n=D.alertas.length;
  if(n)K.push(['m',`${_ifpPl(n,'trabajador','trabajadores')} con faltas reiteradas.`,`${n>4?D.alertas.slice(0,3).map(x=>E(_ifpTit(x.nom))).join('; ')+' y '+(n-3)+' más':_ifpLista(D.alertas.map(x=>E(_ifpTit(x.nom))),n>1?'; ':'')}: revisar con RR. HH.`]);
  const i=c.ingresos.length,r=c.retiros.length;
  K.push(['n','Movimiento de personal.',!i&&!r?'Sin ingresos ni retiros en el período.':`${_ifpPl(i,'ingreso','ingresos')} con Anexo 5 y ${_ifpPl(r,'retiro','retiros')}: saldo de ${_ifpSigno(i-r)}.`]);
  if(D.docs&&D.docs.length){const v=D.docs.filter(x=>x.d<0).length;K.push([v?'m':'n','Documentos del personal.',`${_ifpPl(v,'vencido','vencidos')} y ${_ifpN(D.docs.length-v)} por vencer en los próximos ${_PD_AVISO} días.`]);}
  return K;
}
const _ifpSigno=n=>(n>0?'+':n<0?'−':'')+_ifpN(Math.abs(n));

// ── Observaciones: se guardan en este equipo, por corte ────────────────────
const _ifpClave=()=>'_ifpNotas_'+_ifpDesde+'_'+_ifpHasta+(_ifpProy?'_'+_ifpProy:'');
function _ifpNotas(){try{return localStorage.getItem(_ifpClave())||'';}catch(e){return'';}}
function _ifpSetNotas(v){
  try{if(v.trim())localStorage.setItem(_ifpClave(),v);else localStorage.removeItem(_ifpClave());}catch(e){}
  const n=document.getElementById('ifpNotasDoc');if(n)n.innerHTML=_ifpNotasHtml();
}
function _ifpNotasHtml(){const v=_ifpNotas().trim();return v?`<div class="ifp-obs"><b>Observaciones</b>${_ipEsc(v)}</div>`:'<p class="ifp-nota">Sin observaciones registradas para este período.</p>';}

// ── Documento ─────────────────────────────────────────────────────────────
// cols: [título, función(fila,i), clases: 'l' izquierda, 'c' centro, 'b' negrita]. Sin clase: número a la derecha.
function _ifpTabla(cols,filas,pie){
  const td=(v,c)=>`<td class="${c||''}">${v===0?'<span class="z">–</span>':typeof v==='number'?_ifpN(v):v}</td>`;
  return`<div class="ifp-ov${filas.length<=14?' ifp-junto':''}"><table class="ifp-t"><thead><tr>${cols.map(c=>`<th class="${c[2]||''}">${c[0]}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((r,i)=>`<tr>${cols.map(c=>td(c[1](r,i),c[2])).join('')}</tr>`).join('')}</tbody>
    ${pie?`<tfoot><tr>${pie.map((v,i)=>td(v,cols[i][2])).join('')}</tr></tfoot>`:''}</table></div>`;
}
// Barra de asistencia con su semáforo
const _ifpTono=p=>p>=95?'#1a7f4b':p>=90?'#c47700':'#b42318';
function _ifpAsis(o){
  const p=_ifpPct(o);if(p==null)return'<span class="z">–</span>';
  return`<div class="ifp-as"><i><u style="width:${p.toFixed(1)}%;background:${_ifpTono(p)}"></u></i><b>${_ifpN(p,1)}%</b></div>`;
}
function _ifpResumen(D){
  const{c,a}=D;
  // [título, función, decimales, subir es bueno (1), malo (-1) o neutro (0), sufijo]
  const dato=([t,f,d,s,suf])=>{
    const v=f(c),p=a?f(a):null;let e='';
    if(p!=null&&v!=null){
      const x=+(v-p).toFixed(d),q=x*s;
      e=!x?'<em>sin cambio</em>':`<em style="color:${!s?'#5b6b7f':q>0?'#1a7f4b':'#b42318'}">${x>0?'▲ +':'▼ −'}${_ifpN(Math.abs(x),d)}${suf?' pts':''}${s?q>0?' · mejor':' · peor':''}</em>`;
    }
    return`<div class="ifp-d"><span>${t}</span><strong>${v==null?'—':_ifpN(v,d)+(suf||'')}</strong>${e}</div>`;
  };
  const saldo=c.ingresos.length-c.retiros.length,dias=c.tot.F+c.tot.DM+c.tot.P;
  const G=[['Dotación','#0b5cad',[dato(['Trabajadores',x=>x.n,0,0]),`<div class="ifp-d"><span>Saldo</span><strong>${_ifpSigno(saldo)}</strong><em>neto del período</em></div>`,dato(['Ingresos',x=>x.ingresos.length,0,0]),dato(['Retiros',x=>x.retiros.length,0,0])]],
    ['Asistencia','#1a7f4b',[dato(['Asistencia',x=>x.pct,1,1,'%']),dato(['Horas hombre',x=>x.hh,0,0]),dato(['Prom. día',x=>x.mDia,1,0]),dato(['Prom. noche',x=>x.mNoche,1,0])]],
    [`Inasistencias · ${_ifpPl(dias,'día','días')}`,'#c8352d',[dato(['Faltas',x=>x.tot.F,0,-1]),dato(['Desc. médicos',x=>x.tot.DM,0,-1]),dato(['Permisos',x=>x.tot.P,0,-1]),dato(['Vacaciones',x=>x.tot.V,0,0])]]];
  return`<div class="ifp-tres ifp-junto">${G.map(([t,col,L])=>`<div class="ifp-k" style="border-color:${col}"><h4>${t}</h4><div class="ifp-ds">${L.join('')}</div></div>`).join('')}</div>`
    +(a?`<p class="ifp-nota">Verde = mejora · Rojo = empeora · Gris = variación neutra. Variaciones respecto al período del ${_ifpDM(a.desde)} al ${_ipDMY(a.fin)}.</p>`:'');
}
function _ifpDoc(D){
  const{c,a}=D,E=_ipEsc,mes=_ifpModo==='mes',t=c.tot,emp=E(EMPRESA.nombre||''),F=_ifpFrase;
  const tipo=mes?'mensual':'semanal',C=_IFP_C;
  let ns=0;
  const sec=(x,der,corte)=>`<div class="ifp-sec${corte?' ifp-pag':''}"><h2><span>${String(++ns).padStart(2,'0')}.-</span>${x}</h2>${der?`<p>${der}</p>`:''}</div>`;
  const sub=(x,der)=>`<div class="ifp-sub"><h3>${x}</h3>${der||''}</div>`,nota=x=>`<p class="ifp-nota">${x}</p>`;
  const eje=_ifpEje(c),v=f=>c.fechas.map(x=>f(c.dia.get(x)));
  const num=['#',(x,i)=>i+1,'l n'],trab=['Trabajador',x=>E(x.nom),'l b'],cargo=['Cargo',x=>E(x.cargo),'l'],guar=['Guardia',x=>E(x.guardia),'c'];
  // En la semana cada bloque abre hoja; con listas largas el corte dejaría hojas a medias
  const corta=c.ingresos.length<=10;

  let h=`<div class="ifp-cab"><img src="${_ifpLogo()}" alt="${emp}"><span>INFORME ${_ifpTitulo()} DE ADMINISTRACIÓN · ${_ifpDM(c.desde)} – ${_ipDMY(c.hasta)}</span></div>
  <div class="ifp-tit"><div><p class="ifp-emp">${emp}${EMPRESA.sede?' - '+E(EMPRESA.sede):''}</p><h1>Informe ${tipo} de administración</h1></div>
    <div class="ifp-per">${_ifpNumero()?`<span class="ifp-num">INFORME ${_ifpNumero()}</span>`:'<span>PERÍODO</span>'}<strong>${_ifpPeriodo(c.desde,c.hasta)}</strong>${c.parcial?`<em>En curso, datos al ${_ipDMY(c.fin)}</em>`:''}${a?`<em>Comparado con ${_ifpPeriodo(a.desde,a.fin)}</em>`:''}${_ifpProy?`<em>Proyecto ${E(_ifpProy)}</em>`:''}</div></div>
  <h4 class="ifp-rh">RESUMEN</h4><p class="ifp-p ifp-rt">${_ifpIntro(c,a)}</p>
  <p class="ifp-p">En el período figuraron <b>${_ifpPl(c.n,'trabajador','trabajadores')}</b> en el tareaje, con <b>${_ifpPl(c.obra,'jornada','jornadas')}</b> en obra, equivalentes a <b>${_ifpN(c.hh)} horas hombre</b> (${_IP_HH_DIA} h por jornada).</p>
  <div class="ifp-imp ifp-junto"><h4>LO MÁS IMPORTANTE ${mes?'DEL MES':'DE LA SEMANA'}</h4><ul>${_ifpClaves(D).map(([k,b,x])=>`<li class="${k}"><b>${b}</b> ${x}</li>`).join('')}</ul></div>
  ${_ifpResumen(D)}`;

  // 1 · Ingresos
  const nRe=c.ingresos.filter(x=>x.re).length,sigue=c.sigueA5?` Además, ${_ifpPl(c.sigueA5,'persona cumplió','personas cumplieron')} días de un Anexo 5 iniciado antes del corte.`:'';
  h+=sec('Nuevos ingresos (Anexo 5)',_ifpPl(c.ingresos.length,'persona','personas')+(a?' · '+_ifpVs(c.ingresos.length,a.ingresos.length):''));
  h+=c.ingresos.length?`<div class="ifp-chs">${_ifpCuenta(c.ingresos,'cargo').map(x=>`<span><b>${x.v}</b> ${E(F(x.l))}</span>`).join('')}</div>`
    +_ifpTabla([num,['Trabajador',x=>E(x.nom)+(x.re?' <span class="ifp-tag g">REINGRESO</span>':''),'l b'],cargo,guar,['Procedencia',x=>E(x.proc),'l'],['Inicio Anexo 5',x=>_ipDMY(x.f)]],c.ingresos)
    +nota((nRe?`${_ifpPl(nRe,'es reingreso','son reingresos')}; los demás son nuevos.`:'Todos con condición <b>Nuevo</b>.')+sigue)
    :nota('Nadie inició su Anexo 5 en este período.'+sigue);

  // 2 · Asistencia
  h+=sec('Asistencia de día y de noche',c.pct==null?'':`${_ifpN(c.pct,1)}% de asistencia${a&&a.pct!=null?` · ${_ifpN(a.pct,1)}% ${_ifpAnt()}`:''}`,corta);
  if(!c.obra)h+=nota('No hay jornadas en obra registradas en el período.');
  else{
    const S=[{l:'Día',c:C.TD,osc:1,v:v(o=>o.TD)},{l:'Noche',c:C.TN,v:v(o=>o.TN)},{l:'Anexo 5 y día libre trabajado',c:C.A5,v:v(o=>o.A5+o.DLT)}];
    const O=c.fechas.map(f=>({f,v:_ifpObra(c.dia.get(f))})),mx=O.reduce((p,x)=>x.v>p.v?x:p),mn=O.reduce((p,x)=>x.v<p.v?x:p);
    const dia=f=>_IFP_DIAS[_ifpD(f).getDay()].toLowerCase()+' '+_ifpDM(f),turnos=t.TD+t.TN||1;
    const caja=(l,n,x,col)=>`<div class="ifp-m" style="border-color:${col}"><span>${l}</span><strong>${_ifpN(n)}</strong><em>${x}</em></div>`;
    const cols=[['Trab.',r=>r.n],['Día',r=>r.o.TD],['Noche',r=>r.o.TN],['Anexo 5',r=>r.o.A5],...(t.DLT?[['DL trab.',r=>r.o.DLT]]:[]),['Faltas',r=>r.o.F],['D. méd.',r=>r.o.DM],['Perm.',r=>r.o.P],['Asistencia',r=>_ifpAsis(r.o),'as']];
    const baja=r=>{const p=_ifpPct(r.o);return p!=null&&p<90;},nC=12;
    h+=`<div class="ifp-cua ifp-junto">${caja('Jornadas día',t.TD,`prom. ${_ifpN(c.mDia,1)} / día`,C.TD)}${caja('Jornadas noche',t.TN,`${_ifpN(t.TN/turnos*100,1)}% del total`,C.TN)}${caja('Día con más personal',mx.v,dia(mx.f),'#1a7f4b')}${caja('Día con menos',mn.v,dia(mn.f),'#b42318')}</div>
      <div class="ifp-junto">${sub('Personas en obra por día',_ifpLeyenda(S))}${_ifpCols(eje,S,{h:215,extremos:1,t:'Personas en obra por día y turno'})}</div>
      <div class="ifp-junto">${sub('Por guardia (jornadas)','<p>Asistencia: <b style="color:#1a7f4b">≥95%</b> · <b style="color:#c47700">90–95%</b> · <b style="color:#b42318">&lt;90%</b></p>')}${_ifpTabla([['Guardia',r=>r.k==='SIN GUARDIA'?'Sin guardia':`<b>${E(r.k)}</b>`,'l'],...cols],c.guardias,['Total',c.n,t.TD,t.TN,t.A5,...(t.DLT?[t.DLT]:[]),t.F,t.DM,t.P,_ifpAsis(t)])}</div>
      <div class="ifp-junto">${sub('Por cargo (jornadas)',c.cargos.length>nC?`<p>Los ${nC} con más personal, de ${c.cargos.length} cargos</p>`:'')}${_ifpTabla([['Cargo',r=>baja(r)?`<span style="color:#b42318">${E(r.k)}</span>`:E(r.k),'l'],...cols],c.cargos.slice(0,nC))}</div>`;
  }

  // 3 · Inasistencias
  const suma=x=>x.tot.F+x.tot.DM+x.tot.P,dias=suma(c),aus=_ifpAusentes(c),TOP=mes?5:4;
  h+=sec('Faltas, descansos médicos y permisos',_ifpPl(dias,'día','días')+' de inasistencia'+(a?' · '+_ifpVs(dias,suma(a)):''),corta);
  if(!aus.length)h+=nota('No se registraron faltas, descansos médicos ni permisos en el período.');
  else{
    const S=_IFP_AUS.map(([k,l])=>({l,c:C[k],osc:k==='P',v:v(o=>o[k])}));
    h+=`<div class="ifp-junto">${sub('Inasistencias por día',_ifpLeyenda(S))}${_ifpCols(eje,S,{h:165,t:'Faltas, descansos médicos y permisos por día'})}</div>
      <div class="ifp-tres ifp-junto" style="margin-top:12px">${_IFP_AUS.map(([k,l])=>{
        const R=_ifpRank(c,k),mx=R.length?R[0].o[k]:1;
        return`<div class="ifp-rk"><h4><i style="background:${C[k]}"></i>${k==='DM'?'Desc. médicos':l}${R.length?` · ${_ifpPl(t[k],'día','días')}, ${_ifpPl(R.length,'persona','personas')}`:''}</h4>${R.slice(0,TOP).map(x=>`<div><p><b>${E(_ifpTit(x.nom))}</b><strong>${x.o[k]}</strong></p><u style="width:${(x.o[k]/mx*100).toFixed(1)}%;background:${C[k]}"></u><span>${E(F(x.cargo))}</span></div>`).join('')||'<span>Nadie en este período.</span>'}${R.length>TOP?`<span class="mas">y ${_ifpPl(R.length-TOP,'persona','personas')} más</span>`:''}</div>`;}).join('')}</div>`;
  }
  const otros=[[t.S,'día de suspensión','días de suspensión'],[t.LIC,'día de licencia','días de licencia']].filter(x=>x[0]);
  if(otros.length)h+=nota(`También hubo ${_ifpLista(otros.map(x=>_ifpPl(...x)))}.`);
  if(D.alertas.length)h+=`<div class="ifp-al${D.alertas.length<=8?' ifp-junto':''}"><div class="ifp-sub"><h3>⚠ Faltas por revisar con Recursos Humanos</h3><p>Criterio: 3+ días seguidos, o más de 5 en 30 días</p></div>
    <div class="ifp-dos">${D.alertas.map(x=>`<div class="ifp-junto"><b>${E(x.nom)}</b><span>${E(F(x.cargo))} · Guardia ${E(x.guardia==='SIN GUARDIA'?'—':x.guardia)}</span><p>${x.racha>=3?_ifpN(x.racha)+' días seguidos · ':''}Falta: ${_ifpRangos(x.dd.F)} · <strong>${_ifpPl(x.n30,'falta','faltas')} en 30 días</strong></p></div>`).join('')}</div></div>`;

  // 4 · Retiros
  h+='<div class="ifp-junto">'+sec('Retiros',c.retiros.length?`${_ifpPl(c.retiros.length,'retiro','retiros')} · saldo del período ${_ifpSigno(c.ingresos.length-c.retiros.length)}`:'');
  h+=(c.retiros.length?_ifpTabla([num,trab,cargo,guar,['Fecha de retiro',x=>_ipDMY(x.f)]],c.retiros):nota('No se registraron retiros en el período.'))+'</div>';

  // 5 · Evolución
  if(D.serie.length>1){
    const et=D.serie.map(x=>({t:_ipDMY(x.desde)+' – '+_ipDMY(x.fin),a:mes?_IP_MESES[+x.hasta.slice(5,7)-1].slice(0,3)+' '+x.hasta.slice(2,4):_ifpDM(x.fin)}));
    h+='<div class="ifp-junto">'+sec(mes?`Evolución de los últimos ${D.serie.length} meses`:`Evolución de las últimas ${D.serie.length} semanas`,mes?'':'Cada columna lleva la fecha de cierre de la semana')
      +`<div class="ifp-dos"><div>${sub('Personas en obra por día, en promedio')}${_ifpCols(et,[{l:'Promedio',c:'#0b5cad',v:D.serie.map(x=>x.mObra)}],{w:340,h:125,foco:1,t:'Promedio de personas en obra'})}</div>
      <div>${sub('Inasistencia (% de los días que debían trabajarse)')}${_ifpCols(et,[{l:'Inasistencia',c:C.F,v:D.serie.map(x=>x.pct==null?0:100-x.pct)}],{w:340,h:125,dec:1,suf:'%',foco:1,t:'Porcentaje de inasistencia'})}</div></div></div>`;
  }
  if(D.docs&&D.docs.length)h+=sec('Documentos vencidos o por vencer','Licencia interna, EMO e ISEM del personal activo')
    +_ifpTabla([trab,cargo,['Documento',x=>E(x.doc),'l'],['Caduca',x=>_ipDMY(x.f)],['Situación',x=>x.d<0?`<b style="color:#b42318">Vencido hace ${-x.d} d</b>`:x.d?`Vence en ${x.d} d`:'Vence hoy']],D.docs.slice(0,25))
    +(D.docs.length>25?nota(`y ${D.docs.length-25} más, en GDAR.`):'');

  // Detalle
  if(aus.length){
    const nD=corta?25:20,rev=new Set(D.alertas.map(x=>x.id)),n=(k,cl)=>x=>x.o[k]?`<b style="color:${cl}">${x.o[k]}</b>`:0;
    h+=`<div class="ifp-sub${corta?' ifp-pag':''}"><h3>Detalle de inasistencias por trabajador</h3><p>${aus.length>nD?`Primeros ${nD} de ${aus.length} · lista completa en GDAR`:_ifpPl(aus.length,'persona','personas')}</p></div>`
      +_ifpTabla([num,['Trabajador',x=>rev.has(x.id)?`<b>${E(x.nom)}</b> <span class="ifp-tag">REVISAR</span>`:E(x.nom),'l'],cargo,['Gdia.',x=>E(x.guardia==='SIN GUARDIA'?'—':x.guardia),'c'],['Faltas',n('F','#c8352d')],['D. méd.',n('DM','#6a4ac9')],['Perm.',n('P','#b03a74')],
        ['Fechas',x=>[['F','Falta'],['DM','D. médico'],['P','Permiso']].filter(([k])=>x.dd[k].length).map(([k,l])=>`${l}: ${_ifpRangos(x.dd[k])}`).join(' · '),'l f']],aus.slice(0,nD));
  }

  // Cierre
  return h+`<div class="ifp-junto"><div id="ifpNotasDoc">${_ifpNotasHtml()}</div>
  <p class="ifp-nota">Asistencia = días en obra ÷ (días en obra + faltas + permisos + descansos médicos + suspensiones + licencias). No entran días libres, vacaciones ni retirados.${
    c.dobles?` ${_ifpPl(c.dobles,'día tiene','días tienen')} dos marcas distintas para la misma persona; se contó la que muestra el Tareaje.`:''}${
    c.sueltas?` No se ${c.sueltas===1?'contó':'contaron'} ${_ifpPl(c.sueltas,'marca','marcas')} de personas que ya no están en Personal.`:''}</p>
  <div class="ifp-fir">${[['ELABORADO POR','Administración'],['REVISADO POR','Recursos Humanos'],['APROBADO POR','Residente de Proyecto']].map(([x,y])=>`<div><span>${x}</span><b>${y}</b></div>`).join('')}</div></div>
  <div class="ifp-pie"><span>GDAR</span><span>Emitido ${_ipDMY(today())}</span></div>`;
}
const _ifpLogo=()=>window.location.href.split(/[?#]/)[0].replace(/[^\/\\]+$/,'')+EMPRESA.logo;

const _IFP_CSS=`
  .ifp-doc{font-family:Inter,'Segoe UI',Arial,sans-serif;font-size:11px;line-height:1.45;color:#2b3b50;background:#fff}
  .ifp-doc h1,.ifp-doc h2,.ifp-doc h3,.ifp-doc h4,.ifp-doc p,.ifp-doc ul{margin:0;padding:0}
  .ifp-doc h1,.ifp-doc h2,.ifp-doc h3,.ifp-doc h4,.ifp-doc b,.ifp-doc strong{color:#0f1f33}
  .ifp-doc em{font-style:normal}.ifp-doc u{text-decoration:none}
  .ifp-junto{break-inside:avoid;page-break-inside:avoid}
  .ifp-cab{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1px solid #d5dde6;padding-bottom:8px;margin-bottom:20px;font-size:9.5px;letter-spacing:.06em;color:#5b6b7f}
  .ifp-cab img{height:30px}
  .ifp-tit{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:12px}
  .ifp-emp{font-size:10px;font-weight:700;letter-spacing:.1em;color:#0b5cad;text-transform:uppercase}
  .ifp-doc h1{font-size:27px;line-height:1.15;font-weight:800;letter-spacing:-.02em;margin-top:4px}
  .ifp-per{text-align:right;flex:none}.ifp-per span{display:block;font-size:9px;font-weight:600;letter-spacing:.1em;color:#5b6b7f}
  .ifp-per strong{display:block;font-size:15px}.ifp-per em{display:block;font-size:9.5px;color:#5b6b7f}
  .ifp-p{font-size:11.5px}.ifp-doc .ifp-p{margin-bottom:12px}.ifp-doc .ifp-rt{margin-bottom:7px;text-align:justify}
  .ifp-doc .ifp-rh{font-size:9.5px;letter-spacing:.09em;color:#0b5cad;margin-bottom:4px}.ifp-per .ifp-num{font-size:11px;font-weight:700;color:#0b5cad}
  .ifp-imp{background:#f1f5f9;border-radius:9px;padding:12px 16px}
  .ifp-imp h4{font-size:9.5px;letter-spacing:.09em;color:#0b5cad;margin-bottom:7px}
  .ifp-imp ul{list-style:none;columns:2;column-gap:26px}
  .ifp-imp li{position:relative;padding:0 0 8px 16px;break-inside:avoid}
  .ifp-imp li::before{content:'';position:absolute;left:0;top:4px;width:7px;height:7px;border-radius:50%;background:#5b6b7f}
  .ifp-imp li.b::before{background:#1a7f4b}.ifp-imp li.m::before{background:#b42318}
  .ifp-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .ifp-dos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 22px}
  .ifp-imp+.ifp-tres{margin-top:12px}
  .ifp-k{border:1.5px solid;border-radius:9px;padding:11px 13px}
  .ifp-k h4{font-size:10.5px;margin-bottom:7px}
  .ifp-ds{display:grid;grid-template-columns:1fr 1fr;gap:9px 8px}
  .ifp-d span,.ifp-m span{display:block;font-size:8.5px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:#5b6b7f;white-space:nowrap}
  .ifp-d strong{display:block;font-size:21px;line-height:1.2;letter-spacing:-.01em}
  .ifp-d em{display:block;font-size:9px;font-weight:600;color:#5b6b7f;white-space:nowrap}
  .ifp-nota{font-size:9.5px;color:#5b6b7f}.ifp-doc .ifp-nota{margin:7px 0 0}
  .ifp-sec{display:flex;justify-content:space-between;align-items:baseline;gap:18px;margin:20px 0 10px;break-after:avoid;page-break-after:avoid}
  .ifp-doc h2{font-size:16px;font-weight:700;line-height:1.25;letter-spacing:-.01em}
  .ifp-doc h2,.ifp-doc h2 span{color:#0284c7}.ifp-doc h2 span{margin-right:9px}
  .ifp-sec p,.ifp-sub p{font-size:9.5px;color:#5b6b7f;text-align:right;flex:none}
  .ifp-sub{display:flex;justify-content:space-between;align-items:center;gap:18px;margin:14px 0 6px;break-after:avoid;page-break-after:avoid}
  .ifp-doc h3{font-size:11.5px;font-weight:700}
  .ifp-chs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
  .ifp-chs span{background:#f1f5f9;border-radius:99px;padding:3px 11px;font-size:10px;white-space:nowrap}
  .ifp-cua{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  .ifp-m{border:1.5px solid;border-radius:8px;padding:8px 11px}.ifp-m strong{display:block;font-size:18px;line-height:1.25}.ifp-m em{font-size:9.5px;color:#5b6b7f}
  .ifp-ley{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:9.5px;color:#2b3b50}
  .ifp-ley i,.ifp-rk h4 i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}
  .ifp-doc svg{display:block;width:100%;height:auto}.ifp-doc svg text{font-family:inherit}
  .ifp-e{font-size:9px;fill:#5b6b7f}.ifp-tt{font-size:10.5px;font-weight:700;fill:#0f1f33}.ifp-v{font-size:9.5px;font-weight:600}.ifp-ex{font-size:8px;font-weight:700}
  .ifp-tt.f{font-size:9px}.ifp-v.f{font-size:8px}
  .ifp-ov{overflow-x:auto}
  .ifp-t{width:100%;border-collapse:collapse;font-size:10px}
  .ifp-t th{font:600 8.5px Inter,'Segoe UI',Arial,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#1f4e99;padding:5px 6px;border:0;border-top:1.4px solid #0f1f33;border-bottom:1.4px solid #0f1f33;text-align:right;vertical-align:bottom;background:#e9ecf0;white-space:nowrap}
  .ifp-t td{padding:4.5px 6px;border:0;border-bottom:1px solid #d9e1ea;color:#1b2b40;text-align:right;vertical-align:middle;font-variant-numeric:tabular-nums;background:none}
  .ifp-t tr:last-child td{border-bottom:1px solid #d9e1ea}
  .ifp-t .l{text-align:left}.ifp-t .c{text-align:center}.ifp-t .n{width:22px}.ifp-t td.b{font-weight:600;color:#0f1f33}.ifp-t .f{min-width:120px}.ifp-t td.f{color:#5b6b7f}
  .ifp-t tbody:not(:last-child) tr:last-child td{border-bottom:1.4px solid #0f1f33}.ifp-t tfoot tr:last-child td{font-weight:700;border-top:1.4px solid #0f1f33;border-bottom:1.4px solid #0f1f33;color:#0f1f33;background:#e9ecf0}.ifp-t .z{color:#94a3b8;font-weight:400}
  .ifp-as{display:flex;align-items:center;justify-content:flex-end;gap:8px}.ifp-as i{width:66px;height:5px;border-radius:3px;background:#e8edf3;overflow:hidden}.ifp-t tfoot .ifp-as i{background:#c9d1db}.ifp-as u{display:block;height:5px;border-radius:3px}.ifp-as b{width:38px}
  .ifp-tag{display:inline-block;font-size:7.5px;font-weight:700;letter-spacing:.04em;color:#b42318;background:#fdecea;border-radius:4px;padding:1px 5px;vertical-align:1px}.ifp-tag.g{color:#0b5cad;background:#e8f1fb}
  .ifp-doc .ifp-rk h4{font-size:10.5px;margin-bottom:7px;line-height:1.35}
  .ifp-rk div{margin-bottom:7px}.ifp-rk p{display:flex;justify-content:space-between;gap:8px;font-size:10px;line-height:1.3}.ifp-rk p b{font-weight:600}
  .ifp-rk u{display:block;height:5px;border-radius:3px;margin:2px 0}.ifp-rk span{display:block;font-size:9px;color:#5b6b7f}
  .ifp-al{border:1.5px solid #d9847c;border-radius:9px;background:#fef4f3;padding:11px 14px;margin-top:14px}
  .ifp-al .ifp-sub{margin:0 0 8px}.ifp-doc .ifp-al h3,.ifp-doc .ifp-al strong{color:#b42318}.ifp-al strong{white-space:nowrap}
  .ifp-al .ifp-dos{gap:9px}.ifp-al .ifp-dos>div{background:#fff;border-radius:7px;padding:8px 11px}.ifp-al .ifp-dos b,.ifp-al .ifp-dos span{display:block}.ifp-al .ifp-dos span{font-size:9.5px;color:#5b6b7f}.ifp-al .ifp-dos p{font-size:10px}
  .ifp-obs{border:1.5px solid #e8a317;border-radius:8px;background:#fffaf0;padding:9px 12px;margin-top:12px;white-space:pre-wrap}.ifp-obs b{display:block}
  .ifp-fir{display:grid;grid-template-columns:repeat(3,1fr);gap:30px;margin-top:58px}
  .ifp-fir div{border-top:1.3px solid #0f1f33;padding-top:6px}.ifp-fir span{display:block;font-size:9px;font-weight:600;letter-spacing:.07em;color:#5b6b7f}.ifp-fir b{font-size:11.5px}
  .ifp-pie{display:flex;justify-content:space-between;margin-top:22px;font-size:9px;color:#5b6b7f}`;

// ── Pantalla ──────────────────────────────────────────────────────────────
function _ifpRefrescar(){if(typeof AP==='undefined'||AP==='informePersonal')rInformePersonal();}
function rInformePersonal(){
  const cont=document.getElementById('ifpBody');if(!cont)return;
  _ifpInit();
  const seg=(m,l)=>`<button type="button" aria-pressed="${_ifpModo===m}" onclick="_ifpSetModo('${m}')">${l}</button>`;
  const fec=(k,l,v)=>`<label class="rd-grupo" style="gap:.35rem"><span class="rd-lbl">${l}</span><input type="date" class="rd-inp" style="width:auto;margin:0" value="${v}" onchange="_ifpSetFecha('${k}',this.value)"></label>`;
  const vacio=t=>`<div class="rd-panel" style="border-color:var(--border);text-align:center;padding:2rem">${t}</div>`;
  const barra=`<div class="rd-barra" style="align-items:center;margin-bottom:.7rem">
    <div class="rd-grupo" style="flex-wrap:wrap">
      <div class="rd-seg" role="group" aria-label="Tipo de informe">${seg('sem','Semanal')}${seg('mes','Mensual')}</div>
      <div class="rd-grupo" style="gap:.35rem"><button type="button" class="rd-btn" onclick="_ifpNav(-1)" aria-label="Período anterior" title="Período anterior">‹</button>
        <strong style="font-size:.82rem;min-width:150px;text-align:center">${_ifpLapso(_ifpDesde,_ifpHasta)}</strong>
        <button type="button" class="rd-btn" onclick="_ifpNav(1)" aria-label="Período siguiente" title="Período siguiente">›</button></div>
      ${fec('desde','Desde',_ifpDesde)}${fec('hasta','Hasta',_ifpHasta)}
      <span class="rd-sub">${_ifpEntre(_ifpDesde,_ifpHasta)+1} días</span>${_ifpProySel()}</div>
    <span style="position:relative"><button type="button" class="per-menu-b" style="height:30px" onclick="_perMenu('ifpMExp',event)" aria-haspopup="menu" aria-expanded="false">⬇ Exportar ▾</button><span id="ifpMExp" class="per-menu" role="menu" hidden style="top:34px"><button type="button" role="menuitem" onclick="_ifpPrint()">📄 PDF / Imprimir</button><button type="button" role="menuitem" onclick="_ifpExcel()">📊 Excel</button></span></span></div>`;
  // Los ingresos y la evolución miran hacia atrás: hace falta todo el tareaje
  if(typeof tarHistorial==='function'&&!tarHistorial(_ifpRefrescar)){
    cont.innerHTML=barra+vacio('⏳ Cargando el historial del tareaje para armar el informe…<br><button type="button" class="rd-btn" style="margin-top:.8rem" onclick="rInformePersonal()">Reintentar</button>');
    return;
  }
  // La letra del informe se pide solo al entrar aquí
  if(!document.getElementById('ifpLetra')){const l=document.createElement('link');l.id='ifpLetra';l.rel='stylesheet';l.href=_IFP_LETRA;document.head.appendChild(l);}
  if(!_ifpPidioDocs&&typeof _pdCargar==='function'){
    _ifpPidioDocs=true;
    _pdCargar().then(()=>{if(_pdDatos&&_pdDatos.length)_ifpRefrescar();});
  }
  const D=_ifpDatos();
  cont.innerHTML=barra+`<label class="rd-lbl" style="display:block;margin-bottom:.8rem">Observaciones del informe
      <textarea class="rd-inp" style="min-height:48px;resize:vertical;text-transform:none;letter-spacing:0;font-weight:400" placeholder="Comentarios o incidencias. Salen al final del informe y quedan guardados en este equipo para este corte." oninput="_ifpSetNotas(this.value)">${_ipEsc(_ifpNotas())}</textarea></label>
    <style>${_IFP_CSS}@media(max-width:700px){.ifp-tres,.ifp-dos{grid-template-columns:1fr}.ifp-cua{grid-template-columns:1fr 1fr}.ifp-imp ul{columns:1}.ifp-tit,.ifp-sec,.ifp-sub{flex-wrap:wrap}.ifp-per,.ifp-sec p,.ifp-sub p{text-align:left}}</style>`
    +(D.c.n?`<div class="ifp-doc" style="border-radius:8px;padding:clamp(1rem,4vw,2.2rem);max-width:860px;margin:0 auto;box-shadow:0 4px 18px rgba(0,0,0,.45)">${_ifpDoc(D)}</div>`
      :vacio(`No hay tareaje registrado${_ifpProy?' del proyecto '+_ipEsc(_ifpProy):''} entre el ${_ipDMY(_ifpDesde)} y el ${_ipDMY(_ifpHasta)}. Elija otro corte${_ifpProy?' u otro proyecto':''}.`));
}

// ── Exportar ──────────────────────────────────────────────────────────────
function _ifpPrint(){
  const D=_ifpDatos();
  if(!D.c.n){toast('No hay tareaje en ese corte.',true);return;}
  const w=window.open('','_blank','width=1000,height=760');
  if(!w){toast('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.',true);return;}
  // Chrome y Edge (131 o más) ponen logo, título y número en cada hoja; en otros
  // navegadores queda el encabezado propio del documento, solo en la primera.
  const v=/Chrome\/(\d+)/.exec(navigator.userAgent),hojas=!!v&&+v[1]>=131,gris="font:500 8.5px Inter,'Segoe UI',Arial,sans-serif;color:#5b6b7f";
  const raya='border-bottom:1px solid #d5dde6;margin-bottom:4mm',tit=`INFORME ${_ifpTitulo()} DE ADMINISTRACIÓN · ${_ifpDM(D.c.desde)} – ${_ipDMY(D.c.hasta)}`;
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe ${_ifpModo==='mes'?'mensual':'semanal'} de administración ${_ifpProy?_ifpProy+' ':''}${_ifpDesde} al ${_ifpHasta}</title>
  <link href="${_IFP_LETRA}" rel="stylesheet"><style>
    ${hojas?`@page{size:A4 portrait;margin:21mm 12mm 14mm;
      @top-left{content:"";width:40%;background:url("${encodeURI(_ifpLogo())}") left 60%/auto 8mm no-repeat;${raya}}
      @top-right{content:"${tit} · " counter(page) " / " counter(pages);width:60%;text-align:right;${gris};letter-spacing:.05em;${raya}}
      @bottom-left{content:"GDAR";${gris}}
      @bottom-right{content:"Emitido ${_ipDMY(today())}";${gris}}}
    .ifp-cab,.ifp-pie{display:none!important}`:'@page{size:A4 portrait;margin:12mm}'}
    *{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
    body{margin:0;padding:0 1px;background:#fff}${_IFP_CSS}
    .ifp-pag{break-before:page;page-break-before:always;margin-top:0!important}
    .ifp-doc h1{font-size:21px;white-space:nowrap}.ifp-t tr{break-inside:avoid;page-break-inside:avoid}.ifp-ov{overflow:visible}
  </style></head><body><div class="ifp-doc">${_ifpDoc(D)}</div>
  <script>window.onload=()=>(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>window.print());<\/script></body></html>`);
  w.document.close();
}
function _ifpHojas(D){
  const{c,a}=D,tit=`INFORME ${_ifpTitulo()} DE ADMINISTRACIÓN · ${_ipDMY(c.desde)} al ${_ipDMY(c.hasta)}${c.parcial?' · datos al '+_ipDMY(c.fin):''}${_ifpProy?' · PROYECTO '+_ifpProyTxt():''}`;
  const r1=x=>x==null?'':+(+x).toFixed(1),dni=x=>String(x.p&&x.p.dni||''),H=[];
  const hoja=(n,cab,filas,anchos)=>H.push({n,A:[[tit],[],cab,...filas],anchos});
  const cab=['DÍA','NOCHE','ANEXO 5','DL TRABAJADO','FALTAS','DESC. MÉDICO','PERMISOS','SUSPENSIÓN','LICENCIAS','DÍA LIBRE','VACACIONES','ASISTENCIA %'];
  const cn=o=>[o.TD,o.TN,o.A5,o.DLT,o.F,o.DM,o.P,o.S,o.LIC,o.DL,o.V,r1(_ifpPct(o))];
  const k=(l,f)=>[l,r1(f(c)),a?r1(f(a)):'',a&&f(c)!=null&&f(a)!=null?r1(f(c)-f(a)):''];
  hoja('Resumen',['INDICADOR','PERÍODO','ANTERIOR','VARIACIÓN'],[k('Trabajadores',x=>x.n),k('Nuevos ingresos (Anexo 5)',x=>x.ingresos.length),k('Retiros',x=>x.retiros.length),k('Promedio de personas de día',x=>x.mDia),k('Promedio de personas de noche',x=>x.mNoche),
    k('Asistencia %',x=>x.pct),k('Jornadas en obra',x=>x.obra),k('Horas hombre',x=>x.hh),k('Faltas',x=>x.tot.F),k('Descansos médicos',x=>x.tot.DM),k('Permisos',x=>x.tot.P)],[34,12,12,12]);
  hoja('Nuevos ingresos',['#','DNI','TRABAJADOR','CARGO','GUARDIA','PROCEDENCIA','INICIO ANEXO 5','CONDICIÓN'],c.ingresos.map((x,i)=>[i+1,dni(x),x.nom,x.cargo,x.guardia,x.proc,_ipDMY(x.f),x.re?'Reingreso':'Nuevo']),[5,11,38,34,10,18,15,12]);
  hoja('Asistencia por día',['FECHA','DÍA SEMANA','EN OBRA',...cab],c.fechas.map(f=>{const o=c.dia.get(f);return[_ipDMY(f),_IFP_DIAS[_ifpD(f).getDay()],_ifpObra(o),...cn(o)];}),[12,12,9]);
  hoja('Por guardia',['GUARDIA','TRABAJADORES',...cab],c.guardias.map(g=>[g.k,g.n,...cn(g.o)]),[16,14]);
  hoja('Por cargo',['CARGO','TRABAJADORES',...cab],c.cargos.map(g=>[g.k,g.n,...cn(g.o)]),[38,14]);
  hoja('Inasistencias',['#','DNI','TRABAJADOR','CARGO','GUARDIA','FALTAS','DESC. MÉDICO','PERMISOS','FECHAS FALTAS','FECHAS DESC. MÉDICO','FECHAS PERMISOS'],
    _ifpAusentes(c).map((x,i)=>[i+1,dni(x),x.nom,x.cargo,x.guardia,x.o.F,x.o.DM,x.o.P,..._IFP_AUS.map(([t])=>_ifpRangos(x.dd[t]))]),[5,11,38,34,10,9,13,10,26,26,26]);
  hoja('Retiros',['#','DNI','TRABAJADOR','CARGO','GUARDIA','FECHA'],c.retiros.map((x,i)=>[i+1,dni(x),x.nom,x.cargo,x.guardia,_ipDMY(x.f)]),[5,11,38,34,10,12]);
  if(D.docs&&D.docs.length)hoja('Documentos',['TRABAJADOR','CARGO','DOCUMENTO','CADUCA','DÍAS'],D.docs.map(x=>[x.nom,x.cargo,x.doc,_ipDMY(x.f),x.d]),[38,34,32,12,8]);
  return H;
}
function _ifpExcel(){
  const D=_ifpDatos();
  if(!D.c.n){toast('No hay tareaje en ese corte.',true);return;}
  const wb=XLSX.utils.book_new();
  _ifpHojas(D).forEach(h=>{
    const ws=XLSX.utils.aoa_to_sheet(h.A);
    ws['!cols']=h.A[2].map((t,i)=>({wch:h.anchos[i]||Math.max(9,String(t).length+2)}));
    XLSX.utils.book_append_sheet(wb,ws,h.n);
  });
  XLSX.writeFile(wb,`InformePersonal_${_ifpModo==='mes'?'mensual':'semanal'}_${_ifpProy?_ifpProy+'_':''}${_ifpDesde}_${_ifpHasta}.xlsx`);
  toast('✓ Informe exportado');
}
