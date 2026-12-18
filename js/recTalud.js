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
const _RTA_PLANOS={
  DA:{
    plano:'Plan de capas Nv 4416 · Dique Auxiliar · sección',
    base:4386.00,
    series:[
      {pre:'CC-',desde:1, hasta:5, mat:'Por indicar (plataforma CC)'},
      {pre:'C-', desde:25,hasta:56,mat:'Por indicar (recrecimiento)'},
      {pre:'C-', desde:57,hasta:62,mat:'Material común (corona 4416)'},
    ],
    hitos:{
      'CC-01':4386.75,'CC-03':4388.25,'CC-05':4389.00,
      'C-25':4389.75,'C-28':4392.00,'C-32':4395.00,'C-36':4398.00,'C-40':4401.00,
      'C-44':4404.00,'C-48':4407.00,'C-52':4410.00,'C-56':4413.00,
      // C-57 … C-62: las capas de la corona (plano SKT-UR-2026-PR-PCC-001)
      'C-57':4413.30,'C-58':4414.05,'C-59':4414.35,'C-60':4415.10,'C-61':4415.40,'C-62':4416.00,
    },
    espNormal:0.75,
    geo:{ancho:12.5,berma:{z:4389.00,largo:45}},
  },
  DI:{
    plano:'SKT-UR-2026-DI-PC-001 · Sección A · 15/12/2026',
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

// Nombres en orden de abajo hacia arriba
function _rtaNombres(dq){
  const P=_RTA_PLANOS[dq];if(!P)return[];
  const out=[];
  P.series.forEach(s=>{const paso=s.desde<=s.hasta?1:-1;
    for(let n=s.desde;paso>0?n<=s.hasta:n>=s.hasta;n+=paso)out.push({nombre:s.pre+String(n).padStart(2,'0'),serie:s.pre.replace(/-$/,''),mat:s.mat});});
  return out;
}

// Capas con sus cotas: reparte entre hitos. Se calcula una vez por dique.
const _rtaCache={};
function _rtaCapas(dq){
  if(_rtaCache[dq])return _rtaCache[dq];
  const P=_RTA_PLANOS[dq];if(!P)return[];
  const L=_rtaNombres(dq);
  const top=new Array(L.length).fill(null);
  L.forEach((c,i)=>{if(P.hitos[c.nombre]!=null)top[i]=+P.hitos[c.nombre];});
  let iAnt=-1,zAnt=P.base;
  for(let i=0;i<L.length;i++){
    if(top[i]==null)continue;
    const n=i-iAnt, paso=(top[i]-zAnt)/n;
    for(let k=1;k<n;k++)top[iAnt+k]=zAnt+paso*k;
    iAnt=i;zAnt=top[i];
  }
  const capas=L.map((c,i)=>{
    const z0=i?top[i-1]:P.base, z1=top[i];
    const esp=z1==null||z0==null?NaN:z1-z0;
    return{...c,z0:+(+z0).toFixed(3),z1:z1==null?null:+(+z1).toFixed(3),esp:+esp.toFixed(3),
      hito:P.hitos[c.nombre]!=null,
      confirmar:z0<4413-1e-9&&Math.abs(esp-P.espNormal)>0.005};
  });
  _rtaCache[dq]=capas;
  return capas;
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
const _rtaRango=dq=>{const C=_rtaCapas(dq);return C.length?[C[0].z0,C[C.length-1].z1]:[0,0];};

// Elementos para el módulo de la corona: misma forma que _rcoElementos
function _rtaElementos(dq){
  return _rtaCapas(dq).filter(c=>c.z1!=null&&c.esp>0).map(c=>{
    const xa=z=>_rtaXI(dq,z);
    // En la corona la cara interior es el muro reforzado; abajo, el dique existente.
    // El borde exterior es el talud o, bajo la berma, el extremo de la plataforma.
    const xd=c.z0>=4413-1e-9?_rcoXI:z=>_rtaXD(dq,z), xr=z=>_rtaXR(dq,z);
    const pts=[[xd(c.z0),c.z0],[xr(c.z0),c.z0],[xr(c.z1),c.z1],[xd(c.z1),c.z1]];
    return{key:'CAP:'+c.nombre,tipo:'CAP',nombre:c.nombre,serie:c.serie,mat:c.mat,z0:c.z0,z1:c.z1,esp:c.esp,
      confirmar:c.confirmar,pts,xa,xr};
  });
}

// Resumen: avance por espesor liberado, cota alcanzada desde el pie y conteo por serie
function _rtaResumen(dq){
  const C=_rtaElementos(dq).sort((a,b)=>a.z0-b.z0);
  const [zb,zt]=_rtaRango(dq);
  let espLib=0,cota=zb,seguido=true;
  const series={};
  C.forEach(c=>{
    const st=_rcoEstado(dq,c.key), lib=st==='lib';
    if(lib)espLib+=c.esp;
    if(seguido&&lib)cota=c.z1;else seguido=false;
    const s=series[c.serie]||(series[c.serie]={total:0,lib:0,ejec:0});
    s.total++;if(lib)s.lib++;if(st==='ejec')s.ejec++;
  });
  return{pct:zt>zb?Math.round(espLib/(zt-zb)*100):0,cota:+cota.toFixed(2),series,
    total:C.length,lib:C.filter(c=>_rcoEstado(dq,c.key)==='lib').length};
}

// ── Dibujo ───────────────────────────────────────────────────────────────────
// Escala vertical ×2, como en el plano.
const _RTA_K=10, _RTA_VE=2, _RTA_PADX=70, _RTA_PADY=30;
const _rtaX=x=>+(_RTA_PADX+(x+4)*_RTA_K).toFixed(1);
const _rtaY=(dq,z)=>+(_RTA_PADY+(_rtaRango(dq)[1]-z)*_RTA_K*_RTA_VE).toFixed(1);

function _rtaSvg(dq,opts){
  opts=opts||{};
  const els=_rtaElementos(dq);
  if(!els.length)return`<div style="padding:2rem;text-align:center;color:#64748b">Sin capeo cargado para este dique.</div>`;
  const [zb,zt]=_rtaRango(dq);
  const Y=z=>_rtaY(dq,z);
  const W=_rtaX(Math.max(_rtaXE(zb),_rtaXR(dq,zb),..._rtaElementos(dq).map(e=>e.xr(e.z1))))+190, H=Y(zb)+44;
  const rg=_rcoRangoPer();
  const marcaProg=r=>_rcoAtrasado(r)?_RCO_ATR:_rcoEnPeriodo(r,rg)?_RCO_PROG.stroke:null;
  const elegido=k=>!opts.imprimir&&(_rcoMulti?_rcoMulti.has(k):_rcoSel===k);

  // Dique existente (gris) bajo la 4413 y muro reforzado (gris rayado) en la corona
  const dqx=[[-4,4413],[_rtaXD(dq,4413),4413]];
  for(let z=4413;z>zb;z-=0.25)dqx.push([_rtaXD(dq,z),z]);
  dqx.push([_rtaXD(dq,zb),zb],[-4,zb]);
  const existente=`<polygon points="${dqx.map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ')}" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
    <text x="${_rtaX(6)}" y="${Y(zb+(4413-zb)*0.45)}" font-size="13" font-weight="700" fill="#94a3b8" style="font-family:Arial,sans-serif">Dique existente</text>`;
  const sr=typeof _rcoXL==='function'?`<g><title>Muro reforzado, CMS y zanja de anclaje: ver la vista Corona 4416</title>
    <polygon points="${[[_rcoXL(4413),4413],[_rcoXI(4413),4413],[_rcoXI(zt),zt],[_rcoXL(zt),zt]].map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ')}" fill="url(#rtaSR)" stroke="#64748b" stroke-width="1"/>
    <text x="${_rtaX(_rcoXL(4413))-4}" y="${Y(4414.5)}" text-anchor="end" font-size="9" font-weight="700" fill="#475569" style="font-family:Arial,sans-serif">Muro S.R.</text></g>`:'';

  const formas=els.map(e=>{
    const st=_RCO_EST[_rcoEstado(dq,e.key)], r=_rcoReg(dq,e.key), sel=elegido(e.key), mp=marcaProg(r);
    const p=e.pts.map(([x,z])=>_rtaX(x)+','+Y(z)).join(' ');
    const cz=(e.z0+e.z1)/2, cx=(e.xa(cz)+e.xr(cz))/2;
    const par=_rcoParcial(dq,e.key)?_rcoLibSum(_rcoLibDe(dq,e.key)):null;
    const fino=e.esp<0.45;
    const tip=e.nombre+' · '+_rcoF(e.z0)+' → '+_rcoF(e.z1)+' · esp. '+e.esp+' m · '+e.mat+' · '+st.label
      +(e.confirmar?' · cotas repartidas entre hitos: confirmar con topografía':'')
      +(par?' · liberado parcial '+_rcoM2(par.area)+' m² en '+par.n+' tramo'+(par.n>1?'s':''):'')
      +(r&&r.prog_ini?' · programado '+_rcoProgTxt(r)+(_rcoAtrasado(r)?' (atrasado)':''):'');
    return`<g ${opts.imprimir?'':`onclick="_rcoElegir('${e.key}')" style="cursor:pointer"`}>
      <title>${_rcoH(tip)}</title>
      <polygon points="${p}" fill="${st.fill}" stroke="${sel?'#0284c7':st.stroke}" stroke-width="${sel?2.6:0.9}"/>
      ${par?`<polygon points="${p}" fill="url(#rcoRayas)" stroke="#16a34a" stroke-width="1.4" style="pointer-events:none"/>`:''}
      ${mp?`<polygon points="${p}" fill="${mp===_RCO_ATR?'rgba(220,38,38,.10)':_RCO_PROG.fill}" stroke="${mp}" stroke-width="2" stroke-dasharray="6 3" style="pointer-events:none"/>`:''}
      ${sel&&_rcoMulti?`<polygon points="${p}" fill="rgba(2,132,199,.28)" stroke="#0284c7" stroke-width="2.4" style="pointer-events:none"/>`:''}
      <text x="${_rtaX(cx)}" y="${Y(cz)}" text-anchor="middle" dominant-baseline="central" font-size="${fino?6.5:10.5}" font-weight="800" fill="${st.txt}" ${par?'stroke="#fff" stroke-width="3" paint-order="stroke" ':''}style="pointer-events:none;font-family:Arial,sans-serif">${par?'◑ ':''}${_rcoH(e.nombre)}${e.confirmar&&!fino?' *':''}</text>
    </g>`;
  }).join('');

  // Cotas del plano (hitos) a la derecha del borde exterior; se omiten las muy
  // juntas (en el talud y en la plataforma por separado) y las internas de la
  // corona (están en la vista Corona 4416)
  const P=_RTA_PLANOS[dq], B=_rtaGeo(dq).berma, zUlt={};
  const hitos=Object.entries(P.hitos).filter(([n,z])=>!(z>4413+1e-9&&z<zt-1e-9)).sort((a,b)=>b[1]-a[1]).filter(([n,z])=>{
    const lado=B&&z<B.z+1e-9?'b':'t';
    if(zUlt[lado]!=null&&zUlt[lado]-z<(lado==='b'?0.7:0.9))return false;zUlt[lado]=z;return true;}).map(([n,z])=>{
    const x=_rtaX(_rtaXR(dq,z))+8,y=Y(z);
    return`<line x1="${x}" y1="${y}" x2="${x+104}" y2="${y}" stroke="#dc2626" stroke-width="1"/>
      <path d="M${x+8},${y} l-5,-8 h10 z" fill="#dc2626"/>
      <text x="${x+18}" y="${y-4}" font-size="10.5" fill="#334155" style="font-family:Arial,sans-serif"><tspan font-weight="700">${_rcoF(z)}</tspan> · ${_rcoH(n)}</text>`;
  }).join('');

  const alc=_rtaResumen(dq).cota;
  const alcanzado=alc>zb?`<line x1="${_rtaX(-4)}" y1="${Y(alc)}" x2="${_rtaX(_rtaXI(dq,alc))}" y2="${Y(alc)}" stroke="#16a34a" stroke-width="2" stroke-dasharray="6 3"/>
    <text x="${_rtaX(-4)}" y="${Y(alc)-5}" font-size="10.5" font-weight="700" fill="#16a34a" style="font-family:Arial,sans-serif">Alcanzado ${_rcoF(alc)}</text>`:'';

  return`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#f8fafc" role="img" aria-label="Capeo del talud ${dq}">
    <defs><pattern id="rcoRayas" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="7" fill="#16a34a" fill-opacity=".6"/></pattern>
      <pattern id="rtaSR" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.2" height="5" fill="#64748b" fill-opacity=".55"/></pattern></defs>
    ${existente}${sr}${formas}${hitos}${alcanzado}
    <text x="${W/2}" y="${H-10}" text-anchor="middle" font-size="10" fill="#64748b" style="font-family:Arial,sans-serif">Talud exterior 2.5H:1V · escala vertical ×2 · corte esquemático: cotas del plano, anchos aproximados · * cotas repartidas entre hitos, confirmar con topografía</text>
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
      <span>Cota alcanzada <b style="color:var(--text);font-family:monospace">${_rcoF(r.cota)}</b></span>
      <span>Liberadas <b style="color:var(--text)">${r.lib}/${r.total}</b> · ${ser}</span>
    </div>
    ${nP||nA||nPar?`<div style="display:flex;gap:.6rem;font-size:.62rem;margin-top:.25rem;flex-wrap:wrap">
      ${nPar?`<span style="color:#4ade80;font-weight:700">◑ ${nPar} con liberación parcial</span>`:''}
      ${nP?`<span style="color:#60a5fa;font-weight:700">▭ ${nP} programado${nP>1?'s':''} · ${_rcoH(_RCO_PER.find(p=>p[0]===_rcoPer)[1].toLowerCase())}</span>`:''}
      ${nA?`<span style="color:#f87171;font-weight:700">⚠ ${nA} atrasado${nA>1?'s':''}</span>`:''}</div>`:''}
  </div>`;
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
