// ══════════════════════════════════════════════════════════════════════════
//  INFORME DE PERSONAL — semanal o mensual
//  Ingresos (Anexo 5), asistencia de día y de noche, faltas, descansos médicos,
//  permisos, retiros y documentos por vencer, con gráficos y texto automático.
//  Todo sale del tareaje; es de solo lectura, no crea ni modifica registros.
//  Usa de informePeriodo.js: _ipEsc, _ipDMY, _IP_CSS, _IP_HH_DIA, _IP_MESES.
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

let _ifpModo='sem',_ifpDesde='',_ifpHasta='',_ifpPidioDocs=false;
const _IFP_LIC=['LP','LM','LF'];
const _IFP_C={TD:'#f2a600',TN:'#257de0',A5:'#00b894',F:'#d03b3b',DM:'#6a4ce2',P:'#ee7fac',R:'#7f1d1d',HH:'#475569',PER:'#0070C0'};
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
function _ifpTitulo(){return _ifpModo==='mes'?'MENSUAL':'SEMANAL';}
function _ifpLapso(d,h){
  if(_ifpModo!=='mes')return'Semana '+_ifpDM(d)+' – '+_ifpDM(h);
  return _IP_MESES[+h.slice(5,7)-1]+' '+h.slice(0,4);
}

// ── Lectura del tareaje ───────────────────────────────────────────────────
function _ifpIndice(){
  const P=new Map((DB.personal||[]).map(p=>[+p.id,p])),M=new Map(),dobles=[],sueltas=[];
  (DB.tareaje||[]).forEach(r=>{
    const f=String(r.fecha||'').slice(0,10),id=+r.personalId;
    if(!f||!r.tipo)return;
    if(!P.has(id)){sueltas.push(f);return;}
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
  const act=new Map((DB.personal||[]).filter(p=>p.est!=='Inactivo').map(p=>[+p.id,p]));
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
function _ifpCols(et,S,op){
  const W=op.w||720,H=op.h||190,x0=30,yB=H-28,yT=16,n=et.length||1,dec=op.dec||0;
  const tot=et.map((_,i)=>S.reduce((s,k)=>s+k.v[i],0)),mx=Math.max(...tot,0);
  const paso=[1,2,5,10,20,25,50,100,200,500,1000].find(p=>mx/p<=4)||2000,tope=Math.max(paso,Math.ceil(mx/paso)*paso);
  const y=v=>yB-(yB-yT)*v/tope,aw=(W-x0-4)/n,bw=Math.min(aw*.72,46);
  let g='';
  for(let v=0;v<=tope;v+=paso)g+=`<line x1="${x0}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${v?'#e8edf3':'#94a3b8'}"/><text x="${x0-5}" y="${y(v)+3}" text-anchor="end" class="ifp-e">${v}</text>`;
  et.forEach((e,i)=>{
    const x=x0+aw*i+(aw-bw)/2,cx=x+bw/2,L=S.filter(s=>s.v[i]>0);let base=0;
    L.forEach((s,j)=>{
      const v=s.v[i],y1=y(base+v),hh=Math.max(1,y(base)-y1-(j?2:0)),r=j===L.length-1?Math.min(3,hh,bw/2):0;
      g+=`<path d="M${x} ${y1+hh}V${y1+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V${y1+hh}z" fill="${s.c}"><title>${e.t} · ${s.l}: ${_ifpN(v,dec)}</title></path>`;
      if(S.length>1&&hh>=12&&bw>=15)g+=`<text x="${cx}" y="${y1+hh/2+3}" text-anchor="middle" class="ifp-v" fill="${/f2a600|00b894|ee7fac/.test(s.c)?'#111':'#fff'}">${_ifpN(v,dec)}</text>`;
      base+=v;
    });
    if(tot[i])g+=`<text x="${cx}" y="${y(tot[i])-4}" text-anchor="middle" class="ifp-tt">${_ifpN(tot[i],dec)}${op.suf||''}</text>`;
    g+=`<text x="${cx}" y="${yB+11}" text-anchor="middle" class="ifp-e">${e.a}</text>`+(e.b?`<text x="${cx}" y="${yB+21}" text-anchor="middle" class="ifp-e">${e.b}</text>`:'');
  });
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${_ipEsc(op.t)}">${g}</svg>`;
}
// Barras horizontales: [{l,s,v}]
function _ifpBarras(R,color){
  const mx=Math.max(...R.map(r=>r.v),1);
  return`<div>${R.map(r=>`<div class="ifp-b" title="${_ipEsc(r.l+(r.s?' · '+r.s:'')+': '+r.v)}">
    <div class="ifp-bl"><b>${_ipEsc(r.l)}</b>${r.s?`<span>${_ipEsc(r.s)}</span>`:''}</div>
    <div class="ifp-bp"><i style="width:${(r.v/mx*100).toFixed(1)}%;background:${color}"></i></div><strong>${_ifpN(r.v)}</strong></div>`).join('')}</div>`;
}
const _ifpFig=(t,x,cl)=>`<div class="ifp-fig ${cl||''}"><p class="ip-sub">${t}</p>${x}</div>`;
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
function _ifpTextos(D){
  const{c,a}=D,B=x=>`<strong>${x}</strong>`,E=_ipEsc,ant=_ifpModo==='mes'?'el mes anterior':'la semana anterior',den=ant.replace(/^el /,'del ').replace(/^la /,'de la ');
  const vs=(x,y,s,p)=>!a?'':x===y?` (igual que ${ant})`:` (${_ifpPl(Math.abs(x-y),s,p)} ${x>y?'más':'menos'} que ${ant})`;
  const dia=f=>_IFP_DIAS[_ifpD(f).getDay()].toLowerCase()+' '+_ifpDM(f);
  const porObra=c.fechas.map(f=>({f,v:_ifpObra(c.dia.get(f))})).sort((x,y)=>y.v-x.v),alto=porObra[0],bajo=porObra[porObra.length-1];
  const T={},ingC=_ifpCuenta(c.ingresos,'cargo'),nRe=c.ingresos.filter(x=>x.re).length;
  T.intro=`El presente informe resume la situación del personal de ${E(EMPRESA.nombre||'la empresa')} del ${B(_ipDMY(c.desde))} al ${B(_ipDMY(c.hasta))}`
    +(c.parcial?`, con información registrada hasta el ${B(_ipDMY(c.fin))}`:'')+`. En ese lapso figuraron ${B(_ifpPl(c.n,'trabajador','trabajadores'))} en el tareaje, con ${B(_ifpN(c.obra))} jornadas en obra, equivalentes a ${B(_ifpN(c.hh))} horas hombre (${_IP_HH_DIA} h por jornada).`;
  T.ing=(!c.ingresos.length?`No hubo nuevos ingresos: nadie inició su Anexo 5 en este período.`:
    `${c.ingresos.length===1?'Ingresó':'Ingresaron'} ${B(_ifpPl(c.ingresos.length,'persona','personas'))} con Anexo 5${a?vs(c.ingresos.length,a.ingresos.length,'ingreso','ingresos'):''}. `
    +`Por cargo: ${_ifpLista(ingC.slice(0,6).map(x=>E(x.l)+' ('+x.v+')'))}${ingC.length>6?', entre otros':''}.`
    +(nRe?` ${nRe===1?'Uno es un reingreso':_ifpN(nRe)+' son reingresos'}.`:''))
    +(c.sigueA5?` Además, ${_ifpPl(c.sigueA5,'persona cumplió','personas cumplieron')} días de un Anexo 5 iniciado antes del corte.`:'');
  T.asis=!c.obra?'No hay jornadas en obra registradas en el período.':
    `En promedio trabajaron ${B(_ifpN(c.mDia,1))} personas de día y ${B(_ifpN(c.mNoche,1))} de noche. `
    +`Se acumularon ${B(_ifpN(c.tot.TD))} jornadas de día y ${B(_ifpN(c.tot.TN))} de noche; el turno noche es el ${_ifpN(c.tot.TN/((c.tot.TD+c.tot.TN)||1)*100,1)}% de ambas. `
    +(c.fechas.length>1&&alto.v!==bajo.v?`El día con más personal en obra fue el ${dia(alto.f)}, con ${B(alto.v)} personas, y el de menos, el ${dia(bajo.f)}, con ${B(bajo.v)}. `:'')
    +(c.pct!=null?`La asistencia fue de ${B(_ifpN(c.pct,1)+'%')}${a&&a.pct!=null?`, frente a ${_ifpN(a.pct,1)}% ${den}`:''}.`:'');
  const suma=x=>x.tot.F+x.tot.DM+x.tot.P,tA=suma(c);
  const quien=t=>{
    const R=_ifpRank(c,t),m=R[0].o[t],top=R.filter(x=>x.o[t]===m);
    return top.length>3||m===1&&top.length>1?` (hasta ${_ifpPl(m,'día','días')} por persona)`:`, con más días en ${_ifpLista(top.map(x=>E(x.nom)),top.length>1?'; ':'')} (${m}${top.length>1?' cada uno':''})`;
  };
  T.aus=(!tA?'No se registraron faltas, descansos médicos ni permisos en el período.':
    `Se registraron ${B(_ifpPl(tA,'día','días')+' de inasistencia')}${a?vs(tA,suma(a),'día','días'):''}: `
    +_IFP_AUS.filter(([k])=>c.tot[k]).map(([k,,s,p])=>`${B(_ifpPl(c.tot[k],s,p))} de ${_ifpPl(_ifpRank(c,k).length,'persona','personas')}${quien(k)}`).join('; ')+'.')
    +(c.tot.S+c.tot.LIC+c.tot.V?` También hubo ${_ifpLista([[c.tot.S,'día de suspensión','días de suspensión'],[c.tot.LIC,'día de licencia','días de licencia'],[c.tot.V,'día de vacaciones','días de vacaciones']].filter(x=>x[0]).map(x=>_ifpPl(...x)))}.`:'');
  const saldo=c.ingresos.length-c.retiros.length;
  T.ret=!c.retiros.length?'No se registraron retiros en el período.':
    `${c.retiros.length===1?'Se retiró':'Se retiraron'} ${B(_ifpPl(c.retiros.length,'persona','personas'))}. Con ${_ifpPl(c.ingresos.length,'ingreso','ingresos')}, el saldo del período es de ${B((saldo>0?'+':'')+saldo)}.`;
  // Conclusiones: solo lo que los datos muestran
  const K=T.con=[],peor=c.guardias.filter(g=>g.k!=='SIN GUARDIA'&&_ifpPct(g.o)!=null).sort((x,y)=>_ifpPct(x.o)-_ifpPct(y.o))[0];
  if(c.pct!=null){
    const df=a&&a.pct!=null?+(c.pct-a.pct).toFixed(1):null;
    K.push(`Asistencia de ${_ifpN(c.pct,1)}%`+(df==null?'.':!df?`, sin variación respecto ${den.replace(/^del /,'al ').replace(/^de la /,'a la ')}.`:`, ${_ifpN(Math.abs(df),1)} puntos por ${df>0?'encima':'debajo'} ${den}.`));
  }
  if(c.guardias.length>1&&peor&&_ifpPct(peor.o)<100)K.push(`La guardia ${E(peor.k)} tuvo la asistencia más baja (${_ifpN(_ifpPct(peor.o),1)}%), con ${_ifpLista(_IFP_AUS.map(([k,,s,p])=>_ifpPl(peor.o[k],s,p)))}.`);
  if(c.ingresos.length||c.retiros.length)K.push(`Movimiento de personal: ${_ifpPl(c.ingresos.length,'ingreso','ingresos')} y ${_ifpPl(c.retiros.length,'retiro','retiros')}.`);
  if(D.alertas.length)K.push(`${_ifpPl(D.alertas.length,'trabajador tiene','trabajadores tienen')} faltas reiteradas que conviene revisar con Recursos Humanos: ${D.alertas.slice(0,5).map(x=>E(x.nom)).join('; ')}${D.alertas.length>5?'; entre otros':''}.`);
  if(D.docs&&D.docs.length){const v=D.docs.filter(x=>x.d<0).length;K.push(`Documentos del personal: ${_ifpPl(v,'vencido','vencidos')} y ${_ifpN(D.docs.length-v)} por vencer en los próximos ${_PD_AVISO} días.`);}
  return T;
}

// ── Observaciones: se guardan en este equipo, por corte ────────────────────
const _ifpClave=()=>'_ifpNotas_'+_ifpDesde+'_'+_ifpHasta;
function _ifpNotas(){try{return localStorage.getItem(_ifpClave())||'';}catch(e){return'';}}
function _ifpSetNotas(v){
  try{if(v.trim())localStorage.setItem(_ifpClave(),v);else localStorage.removeItem(_ifpClave());}catch(e){}
  const n=document.getElementById('ifpNotasDoc');if(n)n.innerHTML=_ifpNotasHtml();
}
function _ifpNotasHtml(){const v=_ifpNotas().trim();return v?_ipEsc(v):'<span style="color:#94a3b8;font-style:italic">Sin observaciones registradas para este período.</span>';}

// ── Documento ─────────────────────────────────────────────────────────────
// cols: [título, función(fila,i), 'l' izquierda | 'b' negrita | '' centrado]
function _ifpTabla(cols,filas,pie){
  return`<div class="ifp-ov${filas.length<=14?' ifp-junto':''}"><table class="ip-t ifp-t"><thead><tr>${cols.map(c=>`<th${c[2]==='l'?' class="l"':''}>${c[0]}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((r,i)=>`<tr>${cols.map(c=>{const v=c[1](r,i);return`<td class="${c[2]||''}">${v===0?'<span class="z">–</span>':typeof v==='number'?_ifpN(v):v}</td>`;}).join('')}</tr>`).join('')}</tbody>
    ${pie?`<tfoot><tr>${pie.map((v,i)=>`<td class="${cols[i][2]||''}">${typeof v==='number'?_ifpN(v):v}</td>`).join('')}</tr></tfoot>`:''}</table></div>`;
}
function _ifpKpis(D){
  const{c,a}=D;
  // [título, función, decimales, color, subir es bueno (1), malo (-1) o neutro (0), sufijo]
  const K=[['Trabajadores',x=>x.n,0,_IFP_C.PER,0],['Nuevos ingresos',x=>x.ingresos.length,0,_IFP_C.A5,0],['Retiros',x=>x.retiros.length,0,_IFP_C.R,0],
    ['Promedio de día',x=>x.mDia,1,_IFP_C.TD,0],['Promedio de noche',x=>x.mNoche,1,_IFP_C.TN,0],['Asistencia',x=>x.pct,1,'#008a17',1,'%'],
    ['Faltas',x=>x.tot.F,0,_IFP_C.F,-1],['Descansos médicos',x=>x.tot.DM,0,_IFP_C.DM,-1],['Permisos',x=>x.tot.P,0,_IFP_C.P,-1],['Horas hombre',x=>x.hh,0,_IFP_C.HH,0]];
  return`<div class="ifp-ks">${K.map(([t,f,d,col,s,suf])=>{
    const v=f(c),p=a?f(a):null;let e='&nbsp;';
    if(p!=null&&v!=null){
      const x=+(v-p).toFixed(d);
      e=!x?'sin cambio':`<em style="color:${!s?'#475569':x*s>0?'#15803d':'#b91c1c'}">${x>0?'▲ +':'▼ −'}${_ifpN(Math.abs(x),d)}${suf?' pts':''}</em>`;
    }
    return`<div class="ifp-k" style="border-color:${col}"><span>${t}</span><strong>${v==null?'—':_ifpN(v,d)+(suf||'')}</strong><small>${e}</small></div>`;
  }).join('')}</div>${a?`<p class="ip-nota">Variación respecto al período del ${_ipDMY(a.desde)} al ${_ipDMY(a.fin)}.</p>`:''}`;
}
function _ifpDoc(D){
  const{c}=D,T=_ifpTextos(D),E=_ipEsc,mes=_ifpModo==='mes',t=c.tot;
  const logo=window.location.href.split(/[?#]/)[0].replace(/[^\/\\]+$/,'')+EMPRESA.logo;
  let ns=0;const sec=x=>`<div class="ip-sec">${++ns}. ${x}</div>`,par=x=>`<p class="ip-p">${x}</p>`,sub=x=>`<p class="ip-sub">${x}</p>`;
  const eje=_ifpEje(c),v=f=>c.fechas.map(x=>f(c.dia.get(x)));
  const sAs=[{l:'Día',c:_IFP_C.TD,v:v(o=>o.TD)},{l:'Noche',c:_IFP_C.TN,v:v(o=>o.TN)},{l:'Anexo 5 y día libre trabajado',c:_IFP_C.A5,v:v(o=>o.A5+o.DLT)}];
  const sAu=_IFP_AUS.map(([k,l])=>({l,c:_IFP_C[k],v:v(o=>o[k])}));
  const pct=o=>{const p=_ifpPct(o);return p==null?'—':_ifpN(p,1)+'%';};
  const res=[['Trab.',r=>r.n,'b'],['Día',r=>r.o.TD],['Noche',r=>r.o.TN],['Anexo 5',r=>r.o.A5],['DL trab.',r=>r.o.DLT],['Faltas',r=>r.o.F],['Desc. méd.',r=>r.o.DM],['Permisos',r=>r.o.P],['Asist.',r=>pct(r.o),'b']];
  const TOP=8,nC=12,nD=mes?20:25,aus=_ifpAusentes(c),ing=_ifpCuenta(c.ingresos,'cargo');
  const num=['#',(x,i)=>i+1],trab=['Trabajador',x=>E(x.nom),'l'],cargo=['Cargo',x=>E(x.cargo),'l'],guar=['Guardia',x=>E(x.guardia)];

  let h=`<div class="ip-hdr"><img src="${logo}" alt="">
    <div class="ip-t1"><h1>INFORME ${_ifpTitulo()} DE PERSONAL</h1><p>${E(EMPRESA.nombre||'')} · Del ${_ipDMY(c.desde)} al ${_ipDMY(c.hasta)}${c.parcial?' · en curso, datos al '+_ipDMY(c.fin):''}</p></div>
    <div class="ip-r">Emitido<br><strong>${_ipDMY(today())}</strong></div></div>
  ${par(T.intro)}${_ifpKpis(D)}`;

  h+=sec('NUEVOS INGRESOS (ANEXO 5)')+par(T.ing);
  if(c.ingresos.length)h+=_ifpFig('Ingresos por cargo',_ifpBarras(ing.slice(0,12),_IFP_C.A5),'ifp-med')
    +_ifpTabla([num,trab,cargo,guar,['Procedencia',x=>E(x.proc),'l'],['Inicio Anexo 5',x=>_ipDMY(x.f),'b'],['Condición',x=>x.re?'Reingreso':'Nuevo']],c.ingresos);

  h+=sec('ASISTENCIA DE DÍA Y DE NOCHE')+par(T.asis);
  if(c.obra)h+=_ifpFig('Personas en obra por día',_ifpLeyenda(sAs)+_ifpCols(eje,sAs,{t:'Personas en obra por día y turno'}))
    +sub('Por guardia (jornadas)')+_ifpTabla([['Guardia',r=>E(r.k),'l'],...res],c.guardias,['TOTAL',c.n,t.TD,t.TN,t.A5,t.DLT,t.F,t.DM,t.P,pct(t)])
    +sub(`Por cargo (jornadas)${c.cargos.length>nC?` · los ${nC} con más personal, de ${c.cargos.length}`:''}`)+_ifpTabla([['Cargo',r=>E(r.k),'l'],...res],c.cargos.slice(0,nC));

  h+=sec('FALTAS, DESCANSOS MÉDICOS Y PERMISOS')+par(T.aus);
  if(aus.length)h+=_ifpFig('Inasistencias por día',_ifpLeyenda(sAu)+_ifpCols(eje,sAu,{h:160,t:'Faltas, descansos médicos y permisos por día'}))
    +`<div class="ifp-tres">${_IFP_AUS.map(([k,l])=>{const R=_ifpRank(c,k);
      return _ifpFig(`Quiénes tienen más ${l.toLowerCase()} (días)`,R.length?_ifpBarras(R.slice(0,TOP).map(x=>({l:x.nom,s:x.cargo,v:x.o[k]})),_IFP_C[k])+(R.length>TOP?`<p class="ip-nota">y ${_ifpPl(R.length-TOP,'persona','personas')} más</p>`:''):'<p class="ip-vacio">Nadie en este período.</p>');}).join('')}</div>`
    +sub(`Detalle por trabajador${aus.length>nD?` · los primeros ${nD} de ${aus.length}; la lista completa está en el Excel`:''}`)
    +_ifpTabla([num,trab,cargo,guar,['Faltas',x=>x.o.F,'b'],['Desc. méd.',x=>x.o.DM,'b'],['Permisos',x=>x.o.P,'b'],
      ['Fechas',x=>[['F','Falta'],['DM','D. médico'],['P','Permiso']].filter(([k])=>x.dd[k].length).map(([k,l])=>`<span class="ifp-nw">${l}:</span> ${_ifpRangos(x.dd[k])}`).join(' · '),'l']],aus.slice(0,nD));
  if(D.alertas.length)h+=`<div class="ifp-al"><strong>⚠ Faltas por revisar</strong> (3 o más días seguidos, o más de 5 en los últimos 30 días)
    <ul>${D.alertas.map(x=>`<li>${E(x.nom)} · ${E(x.cargo)}: ${x.racha>=3?x.racha+' días seguidos; ':''}${_ifpPl(x.n30,'falta','faltas')} en 30 días</li>`).join('')}</ul></div>`;

  h+=sec('RETIROS')+par(T.ret);
  if(c.retiros.length)h+=_ifpTabla([num,trab,cargo,guar,['Fecha de retiro',x=>_ipDMY(x.f),'b']],c.retiros);

  if(D.serie.length>1){
    const et=D.serie.map(x=>({t:_ipDMY(x.desde)+' – '+_ipDMY(x.fin),a:mes?_IP_MESES[+x.hasta.slice(5,7)-1].slice(0,3):_ifpDM(x.fin),b:mes?x.hasta.slice(0,4):''}));
    h+=sec(`EVOLUCIÓN DE ${mes?'LOS ÚLTIMOS '+D.serie.length+' MESES':'LAS ÚLTIMAS '+D.serie.length+' SEMANAS'}`)+`<div class="ifp-dos">`
      +_ifpFig('Personas en obra por día, en promedio',_ifpCols(et,[{l:'Promedio',c:_IFP_C.PER,v:D.serie.map(x=>x.mObra)}],{w:350,h:150,t:'Promedio de personas en obra'}))
      +_ifpFig('Inasistencia (% de los días que debían trabajarse)',_ifpCols(et,[{l:'Inasistencia',c:_IFP_C.F,v:D.serie.map(x=>x.pct==null?0:100-x.pct)}],{w:350,h:150,dec:1,suf:'%',t:'Porcentaje de inasistencia'}))+`</div>`
      +(mes?'':'<p class="ip-nota">Cada columna lleva la fecha de cierre de la semana.</p>');
  }
  if(D.docs&&D.docs.length)h+=sec('DOCUMENTOS VENCIDOS O POR VENCER')+par('Licencia interna, EMO e ISEM del personal activo, a la fecha de emisión de este informe.')
    +_ifpTabla([trab,cargo,['Documento',x=>E(x.doc),'l'],['Caduca',x=>_ipDMY(x.f),'b'],['Situación',x=>x.d<0?`Vencido hace ${-x.d} d`:x.d?`Vence en ${x.d} d`:'Vence hoy']],D.docs.slice(0,25))
    +(D.docs.length>25?`<p class="ip-nota">y ${D.docs.length-25} más, en el Excel.</p>`:'');

  h+='<div class="ifp-junto">'+sec('CONCLUSIONES Y OBSERVACIONES')+(T.con.length?`<ul class="ifp-con">${T.con.map(x=>`<li>${x}</li>`).join('')}</ul>`:'')
    +`<div class="ip-notas" id="ifpNotasDoc">${_ifpNotasHtml()}</div>
  <p class="ip-nota" style="margin-top:7px">Asistencia = días en obra ÷ (días en obra + faltas + permisos + descansos médicos + suspensiones + licencias). No entran días libres, vacaciones ni retirados.${
    c.dobles?` ${_ifpPl(c.dobles,'día tiene','días tienen')} dos marcas distintas para la misma persona; se contó la que muestra el Tareaje.`:''}${
    c.sueltas?` No se ${c.sueltas===1?'contó':'contaron'} ${_ifpPl(c.sueltas,'marca','marcas')} de personas que ya no están en Personal.`:''}</p>
  <div class="ip-firmas">${[['ELABORADO POR','Administración'],['REVISADO POR','Recursos Humanos'],['APROBADO POR','Residente de Proyecto']].map(([a,b])=>`<div><div class="sp"></div><div class="ln"></div><strong>${a}</strong><br>${b}</div>`).join('')}</div>
  <div class="ip-pie"><span>${E(EMPRESA.nombre||'')} · Informe generado por el sistema GDAR</span><span>${_ipDMY(c.desde)} — ${_ipDMY(c.hasta)}</span></div></div>`;
  return h;
}

const _IFP_CSS=`
  .ifp-ks{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:4px}
  .ifp-k{border:1.6px solid;border-radius:6px;padding:6px 8px;text-align:center;background:#fff}
  .ifp-k span{display:block;font-size:8px;color:#475569;text-transform:uppercase;letter-spacing:.05em}
  .ifp-k strong{display:block;font-size:18px;line-height:1.25;color:#0f172a}
  .ifp-k small{display:block;font-size:8.5px;color:#64748b}.ifp-k em{font-style:normal;font-weight:700}
  .ifp-fig{break-inside:avoid;page-break-inside:avoid;margin:0 0 9px;min-width:0}
  .ifp-fig svg{display:block;width:100%;height:auto}
  .ifp-med{max-width:460px}
  .ifp-e{font:8.5px Arial,sans-serif;fill:#64748b}.ifp-tt{font:700 9px Arial,sans-serif;fill:#0f172a}.ifp-v{font:8px Arial,sans-serif}
  .ifp-ley{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:9px;color:#334155;margin:0 0 3px 30px}
  .ifp-ley i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px;vertical-align:-1px}
  .ifp-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 18px}
  .ifp-dos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px}
  .ifp-b{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) 20px;gap:6px;align-items:center;padding:2px 0;font-size:9px}
  .ifp-bl b{display:block;font-weight:600;color:#0f172a;line-height:1.2}.ifp-bl span{display:block;font-size:7.5px;color:#64748b;line-height:1.2}
  .ifp-bp i{display:block;height:10px;border-radius:0 3px 3px 0;min-width:2px}.ifp-b strong{text-align:right;color:#0f172a}
  .ifp-ov{overflow-x:auto;padding:0 1px 1px 0}.ifp-junto{break-inside:avoid;page-break-inside:avoid}
  .ifp-t th{background:#0070C0;color:#fff;padding:4px 5px;font-size:8.5px;text-transform:uppercase;border:1px solid #fff;font-weight:700;text-align:center}
  .ifp-t td{border:1px solid #cbd5e1;padding:3px 5px;font-size:9px;color:#111;text-align:center;font-variant-numeric:tabular-nums}
  .ifp-t tr:last-child td{border-bottom:1px solid #cbd5e1}
  .ifp-t .l{text-align:left}.ifp-t .b,.ifp-t tfoot td{font-weight:700}.ifp-t tfoot td{background:#e2e8f0}.ifp-t .z{color:#94a3b8}
  .ifp-nw{white-space:nowrap;color:#64748b}
  .ifp-al{border:1.5px solid #d03b3b;border-radius:5px;background:#fef2f2;padding:7px 10px;font-size:9.5px;margin:4px 0 8px;break-inside:avoid;color:#111}
  .ifp-al ul,.ifp-con{margin:4px 0 0;padding-left:17px}.ifp-con{font-size:10.5px;margin-bottom:8px;color:#1e293b}.ifp-con li{margin-bottom:2px}`;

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
      <span class="rd-sub">${_ifpEntre(_ifpDesde,_ifpHasta)+1} días</span></div>
    <span style="position:relative"><button type="button" class="per-menu-b" style="height:30px" onclick="_perMenu('ifpMExp',event)" aria-haspopup="menu" aria-expanded="false">⬇ Exportar ▾</button><span id="ifpMExp" class="per-menu" role="menu" hidden style="top:34px"><button type="button" role="menuitem" onclick="_ifpPrint()">📄 PDF / Imprimir</button><button type="button" role="menuitem" onclick="_ifpExcel()">📊 Excel</button></span></span></div>`;
  // Los ingresos y la evolución miran hacia atrás: hace falta todo el tareaje
  if(typeof tarHistorial==='function'&&!tarHistorial(_ifpRefrescar)){
    cont.innerHTML=barra+vacio('⏳ Cargando el historial del tareaje para armar el informe…<br><button type="button" class="rd-btn" style="margin-top:.8rem" onclick="rInformePersonal()">Reintentar</button>');
    return;
  }
  if(!_ifpPidioDocs&&typeof _pdCargar==='function'){
    _ifpPidioDocs=true;
    _pdCargar().then(()=>{if(_pdDatos&&_pdDatos.length)_ifpRefrescar();});
  }
  const D=_ifpDatos();
  cont.innerHTML=barra+`<label class="rd-lbl" style="display:block;margin-bottom:.8rem">Observaciones del informe
      <textarea class="rd-inp" style="min-height:48px;resize:vertical;text-transform:none;letter-spacing:0;font-weight:400" placeholder="Comentarios o incidencias. Salen al final del informe y quedan guardados en este equipo para este corte." oninput="_ifpSetNotas(this.value)">${_ipEsc(_ifpNotas())}</textarea></label>
    <style>${_IP_CSS}${_IFP_CSS}@media(max-width:700px){.ifp-ks{grid-template-columns:repeat(2,1fr)}.ifp-tres,.ifp-dos{grid-template-columns:1fr}}</style>`
    +(D.c.n?`<div class="ip-doc" style="background:#fff;border-radius:8px;padding:1.4rem 1.6rem;max-width:1000px;margin:0 auto;box-shadow:0 4px 18px rgba(0,0,0,.45)">${_ifpDoc(D)}</div>`
      :vacio(`No hay tareaje registrado entre el ${_ipDMY(_ifpDesde)} y el ${_ipDMY(_ifpHasta)}. Elija otro corte.`));
}

// ── Exportar ──────────────────────────────────────────────────────────────
function _ifpPrint(){
  const D=_ifpDatos();
  if(!D.c.n){toast('No hay tareaje en ese corte.',true);return;}
  const w=window.open('','_blank','width=1000,height=760');
  if(!w){toast('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.',true);return;}
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe ${_ifpModo==='mes'?'mensual':'semanal'} de personal ${_ifpDesde} al ${_ifpHasta}</title><style>
    @page{size:A4 portrait;margin:1cm}
    *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
    body{background:#fff;padding:0 2px}${_IP_CSS}${_IFP_CSS}
    .ip-sec,.ip-sub{break-after:avoid;page-break-after:avoid}.ip-p{break-inside:avoid}
    .ip-t tr,.ip-firmas,.ip-notas,.ifp-ks{break-inside:avoid;page-break-inside:avoid}.ifp-ov{overflow:visible}
  </style></head><body><div class="ip-doc">${_ifpDoc(D)}</div>
  <script>window.onload=()=>window.print();<\/script></body></html>`);
  w.document.close();
}
function _ifpHojas(D){
  const{c,a}=D,tit=`INFORME ${_ifpTitulo()} DE PERSONAL · ${_ipDMY(c.desde)} al ${_ipDMY(c.hasta)}${c.parcial?' · datos al '+_ipDMY(c.fin):''}`;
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
  XLSX.writeFile(wb,`InformePersonal_${_ifpModo==='mes'?'mensual':'semanal'}_${_ifpDesde}_${_ifpHasta}.xlsx`);
  toast('✓ Informe exportado');
}
