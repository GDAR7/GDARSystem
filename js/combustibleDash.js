// ══════════════════════════════════════════════════════════════════════════
//  ALMACÉN · COMBUSTIBLE · 📊 DASHBOARD «Despacho por equipo»
//
//  Período 21→20 (_combPeriodo / _combDashOffset, en js/combustible.js).
//  Izquierda: árbol Tipo → Subtipo → Equipo con los galones del período
//  (cada barra es la parte de su grupo). Centro: ruta, 5 indicadores, gráfico
//  diario, comparación dentro del grupo y ficha del período. Debajo, la tabla
//  de consumo por equipo (se oculta al elegir un equipo).
//
//  Ratio de consumo = galones ÷ horas efectivas de los partes diarios del
//  período. En un grupo solo cuentan los equipos que tienen partes.
//
//  La selección usa las variables de siempre: _combDashTipo, _combDashSub,
//  _combDashEqId (js/combustible.js). Prefijo _cd.
// ══════════════════════════════════════════════════════════════════════════

let _cdQ='';                 // buscador de código en el árbol
let _cdAbiertos=new Set();   // nodos del árbol desplegados: 't|Tipo' y 's|Tipo|Sub'
let _cdSerieAct=null;        // datos del gráfico, para redibujar al cambiar el ancho
let _cdResizeOk=false;

const _cdE=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _cdJ=s=>_cdE(JSON.stringify(String(s==null?'':s)));     // texto seguro dentro de onclick="…"
const _cdN=(n,d=0)=>Number(n||0).toLocaleString('es-PE',{minimumFractionDigits:d,maximumFractionDigits:d});
const _cdS=n=>'S/ '+_cdN(n,2);
const _cdDMY=iso=>{const[a,m,d]=String(iso||'').split('-');return d?d+'/'+m+'/'+a:'—';};
const _cdDM=iso=>{const[,m,d]=String(iso||'').split('-');return d?d+'/'+m:'';};
const _CD_DIA=['dom','lun','mar','mié','jue','vie','sáb'];
const _cdTS=e=>e?(e.tipo||'Otros'):'Otros';
const _cdSS=e=>e?(e.sub||'Otros'):'Otros';

// ── Datos ────────────────────────────────────────────────────────────────
function _cdEq(id){return(DB.equipos||[]).find(e=>e.id===id)||null;}
function _cdDespachos(per){
  return(DB.combustible||[]).filter(c=>c.tipoMov!=='Ingreso'&&c.fecha>=per.desde&&c.fecha<=per.hasta);
}
// Árbol: {gal, tipos:{T:{gal,subs:{S:{gal,eqs:{id:{eq,gal}}}}}}}
function _cdArbol(desp){
  const A={gal:0,tipos:{}};
  desp.forEach(c=>{
    const eq=_cdEq(c.eqId),t=_cdTS(eq),s=_cdSS(eq),g=+c.gal||0;
    A.gal+=g;
    const T=A.tipos[t]=A.tipos[t]||{gal:0,subs:{}};T.gal+=g;
    const S=T.subs[s]=T.subs[s]||{gal:0,eqs:{}};S.gal+=g;
    if(eq){const E=S.eqs[eq.id]=S.eqs[eq.id]||{eq,gal:0};E.gal+=g;}
  });
  return A;
}
function _cdFiltrar(desp){
  return desp.filter(c=>{
    if(_combDashEqId)return c.eqId===_combDashEqId;
    const eq=_cdEq(c.eqId);
    if(_combDashSub)return _cdTS(eq)===_combDashTipo&&_cdSS(eq)===_combDashSub;
    if(_combDashTipo)return _cdTS(eq)===_combDashTipo;
    return true;
  });
}
// Horas efectivas por equipo en el período
function _cdHoras(per){
  const H={};
  (DB.partes||[]).forEach(p=>{if(p.fecha>=per.desde&&p.fecha<=per.hasta)H[p.eqId]=(H[p.eqId]||0)+Math.max(0,+p.ef||0);});
  return H;
}
// Consumo por equipo
function _cdPorEquipo(desp,H){
  const M={};
  desp.forEach(c=>{
    const k=c.eqId||0;
    const r=M[k]=M[k]||{eqId:c.eqId,gal:0,costo:0,n:0,fechas:new Set(),ultima:''};
    r.gal+=+c.gal||0;r.costo+=(+c.gal||0)*(+c.precio||0);r.n++;r.fechas.add(c.fecha);
    if(c.fecha>r.ultima)r.ultima=c.fecha;
  });
  return Object.values(M).map(r=>{const hrs=H[r.eqId]||0;
    return{...r,eq:_cdEq(r.eqId),hrs,ratio:hrs>0?r.gal/hrs:null,galDia:r.fechas.size?r.gal/r.fechas.size:0};
  }).sort((a,b)=>b.gal-a.gal);
}
// Totales del filtro
function _cdResumen(desp,filas){
  const gal=desp.reduce((a,c)=>a+(+c.gal||0),0);
  const costo=desp.reduce((a,c)=>a+(+c.gal||0)*(+c.precio||0),0);
  const conH=filas.filter(r=>r.hrs>0);
  const hrs=conH.reduce((a,r)=>a+r.hrs,0),galH=conH.reduce((a,r)=>a+r.gal,0);
  const fechas=desp.map(c=>c.fecha).sort();
  return{gal,costo,n:desp.length,hrs,ratio:hrs>0?galH/hrs:null,parcial:conH.length<filas.length&&conH.length>0,
    dias:new Set(fechas).size,primero:fechas[0]||'',ultimo:fechas[fechas.length-1]||'',equipos:filas.filter(r=>r.eq).length};
}
// Serie diaria del período: [{f, gal, n}]
function _cdSerie(desp,per){
  const G={},N={};desp.forEach(c=>{G[c.fecha]=(G[c.fecha]||0)+(+c.gal||0);N[c.fecha]=(N[c.fecha]||0)+1;});
  const L=[];const d=new Date(per.desde+'T12:00:00'),fin=new Date(per.hasta+'T12:00:00');
  while(d<=fin){
    const f=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    L.push({f,gal:+(G[f]||0).toFixed(1),n:N[f]||0});
    d.setDate(d.getDate()+1);
  }
  return L;
}
// Grupo para comparar: dónde está parada la selección
function _cdGrupo(A,H,desp){
  if(_combDashEqId||_combDashSub){
    const S=A.tipos[_combDashTipo]&&A.tipos[_combDashTipo].subs[_combDashSub];
    if(!S)return null;
    const filas=_cdPorEquipo(desp.filter(c=>{const e=_cdEq(c.eqId);return e&&_cdTS(e)===_combDashTipo&&_cdSS(e)===_combDashSub;}),H);
    return{titulo:_combDashSub,gal:S.gal,items:filas.filter(r=>r.eq).map(r=>({k:'e',id:r.eq.id,txt:r.eq.codigo,gal:r.gal,ratio:r.ratio,on:r.eq.id===_combDashEqId}))};
  }
  if(_combDashTipo){
    const T=A.tipos[_combDashTipo];if(!T)return null;
    return{titulo:_combDashTipo,gal:T.gal,items:Object.entries(T.subs).sort((a,b)=>b[1].gal-a[1].gal).map(([s,d])=>({k:'s',id:s,txt:s,gal:d.gal}))};
  }
  return{titulo:'Todos los equipos',gal:A.gal,items:Object.entries(A.tipos).sort((a,b)=>b[1].gal-a[1].gal).map(([t,d])=>({k:'t',id:t,txt:t,gal:d.gal}))};
}

// ── Selección ────────────────────────────────────────────────────────────
function _cdSel(t,s,id){
  _combDashTipo=t||null;_combDashSub=s||null;_combDashEqId=id||null;
  if(t)_cdAbiertos.add('t|'+t);
  if(t&&s)_cdAbiertos.add('s|'+t+'|'+s);
  rCombDash();
}
function _cdSelEq(id){const e=_cdEq(id);if(e)_cdSel(_cdTS(e),_cdSS(e),id);}
function _cdSelItem(k,id){
  if(k==='t')_cdSel(id);
  else if(k==='s')_cdSel(_combDashTipo,id);
  else _cdSelEq(+id);
}
function _cdToggle(key,ev){
  if(ev)ev.stopPropagation();
  _cdAbiertos.has(key)?_cdAbiertos.delete(key):_cdAbiertos.add(key);
  rCombDash();
}
function _cdBuscar(v){
  _cdQ=String(v||'');
  const box=document.getElementById('cdArbol');
  if(box&&_cdArbolAct)box.innerHTML=_cdArbolHtml(_cdArbolAct);
}

// ── Árbol (izquierda) ────────────────────────────────────────────────────
let _cdArbolAct=null;
const _CD_CHEV='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
function _cdArbolHtml(A){
  const q=_cdQ.trim().toLowerCase();
  const fila=(nivel,txt,gal,base,on,onclick,key,abierto,hijos)=>`
    <div class="cd-n cd-l${nivel}${on?' on':''}" role="treeitem" aria-selected="${on}"${key?` aria-expanded="${abierto}"`:''}>
      <button type="button" class="cd-nb" onclick="${onclick}">
        ${key?`<span class="cd-ch${abierto?' ab':''}" onclick="_cdToggle(${_cdJ(key)},event)" title="${abierto?'Plegar':'Desplegar'}">${_CD_CHEV}</span>`:'<span class="cd-ch vacio"></span>'}
        <span class="cd-nt">${_cdE(txt)}</span><span class="cd-ng">${_cdN(gal)}</span>
      </button>
      <div class="cd-nbar"><i style="width:${base>0?Math.max(1.5,gal/base*100):0}%"></i></div>
    </div>${abierto&&hijos?hijos:''}`;
  const tipos=Object.entries(A.tipos).sort((a,b)=>b[1].gal-a[1].gal);
  let html='';
  tipos.forEach(([t,T])=>{
    const subs=Object.entries(T.subs).sort((a,b)=>b[1].gal-a[1].gal);
    let hijosT='',hayT=!q;
    subs.forEach(([s,S])=>{
      const eqs=Object.values(S.eqs).sort((a,b)=>b.gal-a.gal).filter(x=>!q||String(x.eq.codigo||'').toLowerCase().includes(q));
      if(q&&!eqs.length)return;
      hayT=true;
      const ks='s|'+t+'|'+s,abS=!!q||_cdAbiertos.has(ks);
      const hijosS=eqs.map(x=>fila(3,x.eq.codigo,x.gal,S.gal,_combDashEqId===x.eq.id,`_cdSelEq(${+x.eq.id})`,'',false,'')).join('');
      hijosT+=fila(2,s,S.gal,T.gal,!_combDashEqId&&_combDashTipo===t&&_combDashSub===s,`_cdSel(${_cdJ(t)},${_cdJ(s)})`,eqs.length?ks:'',abS,hijosS);
    });
    if(!hayT)return;
    const kt='t|'+t,abT=!!q||_cdAbiertos.has(kt);
    html+=fila(1,t,T.gal,A.gal,!_combDashSub&&!_combDashEqId&&_combDashTipo===t,`_cdSel(${_cdJ(t)})`,kt,abT,hijosT);
  });
  const todos=fila(0,'Todos',A.gal,A.gal,!_combDashTipo,'_cdSel()','',false,'');
  return todos+(html||(q?'<div class="cd-vac">Ningún código coincide.</div>':''));
}

// ── Gráfico diario (SVG propio) ──────────────────────────────────────────
function _cdNice(m){
  if(!(m>0))return 10;
  const p=Math.pow(10,Math.floor(Math.log10(m))),f=m/p;
  return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=4?4:f<=5?5:f<=8?8:10)*p;
}
function _cdDibujar(){
  const box=document.getElementById('cdChart');
  if(!box||!_cdSerieAct)return;
  const D=_cdSerieAct.dias,n=D.length;
  const W=Math.max(520,box.clientWidth||900),H=300,pl=44,pr=14,pt=36,pb=30;
  const pw=W-pl-pr,ph=H-pt-pb,slot=pw/n;
  const con=D.filter(d=>d.gal>0),max=con.length?Math.max(...con.map(d=>d.gal)):0;
  const ymax=_cdNice(max*1.12),Y=v=>pt+ph-(v/ymax)*ph,X=i=>pl+slot*i+slot/2;
  const bw=Math.max(4,Math.min(30,slot*.62));
  const prom=con.length?con.reduce((a,d)=>a+d.gal,0)/con.length:0;
  const marca=con.length>=3&&Math.max(...con.map(d=>d.gal))!==Math.min(...con.map(d=>d.gal));
  const iMax=marca?D.findIndex(d=>d.gal===max):-1;
  const minV=marca?Math.min(...con.map(d=>d.gal)):0,iMin=marca?D.findIndex(d=>d.gal===minV&&d.gal>0):-1;
  const conEtq=slot>=26;
  let s=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Galones despachados por día">
    <defs><pattern id="cdHatch" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><rect width="4" height="9" fill="rgba(148,163,184,.06)"/></pattern></defs>`;
  // cuadrícula
  for(let k=0;k<=4;k++){const v=ymax/4*k,y=Y(v);
    s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="rgba(148,163,184,${k?'.09':'.22'})"/>`+
       `<text x="${pl-8}" y="${y+4}" text-anchor="end" class="cd-ax">${_cdN(v,v%1?1:0)}</text>`;}
  // tramos sin despacho (3 días o más)
  for(let i=0;i<n;){
    if(D[i].gal>0){i++;continue;}
    let j=i;while(j+1<n&&!(D[j+1].gal>0))j++;
    if(j-i+1>=3){
      const x0=pl+slot*i,x1=pl+slot*(j+1);
      s+=`<rect x="${x0}" y="${pt}" width="${x1-x0}" height="${ph}" fill="url(#cdHatch)"/>`;
      if(x1-x0>=190){const t=`Sin despachos del ${_cdDM(D[i].f)} al ${_cdDM(D[j].f)}`,tw=t.length*6.3+22,cx=(x0+x1)/2,cy=pt+ph*.48;
        s+=`<rect x="${cx-tw/2}" y="${cy-14}" width="${tw}" height="26" rx="6" fill="var(--panel)" stroke="var(--border)"/><text x="${cx}" y="${cy+4}" text-anchor="middle" class="cd-sd">${t}</text>`;}
    }
    i=j+1;
  }
  // promedio
  if(con.length>=2){const y=Y(prom);
    s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#34d399" stroke-dasharray="4 4" stroke-width="1.3" opacity=".8"/>`+
       `<text x="${pl+8}" y="${y-7}" class="cd-pr">Promedio ${_cdN(prom,1)} gal</text>`;}
  // barras
  D.forEach((d,i)=>{
    const cx=X(i);
    if(!(d.gal>0)){s+=`<circle cx="${cx}" cy="${pt+ph-3}" r="2" fill="rgba(148,163,184,.3)"/>`;return;}
    const y=Y(d.gal),h=pt+ph-y,x=cx-bw/2,r=Math.min(4,bw/2,h);
    const col=i===iMax?'#f87171':i===iMin?'#22c55e':'#3b82f6';
    s+=`<path class="cd-bar" data-i="${i}" d="M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+bw-r}Q${x+bw},${y} ${x+bw},${y+r}V${y+h}Z" fill="${col}"/>`;
    if(conEtq||i===iMax||i===iMin)s+=`<text x="${cx}" y="${y-6}" text-anchor="middle" class="cd-vl">${_cdN(d.gal,1)}</text>`;
    if(i===iMax)s+=`<text x="${cx}" y="${y-20}" text-anchor="middle" class="cd-mx">MÁX</text>`;
    if(i===iMin)s+=`<text x="${cx}" y="${y-20}" text-anchor="middle" class="cd-mn">MÍN</text>`;
  });
  // eje x
  const paso=slot>=48?1:slot>=20?2:slot>=11?4:7;
  D.forEach((d,i)=>{if((n-1-i)%paso)return;
    s+=`<text x="${X(i)}" y="${H-9}" text-anchor="middle" class="cd-ax${d.gal>0?' on':''}">${_cdDM(d.f)}</text>`;});
  // zonas de hover (más grandes que la barra)
  D.forEach((d,i)=>{s+=`<rect class="cd-hit" data-i="${i}" x="${pl+slot*i}" y="${pt}" width="${slot}" height="${ph}" fill="transparent"/>`;});
  s+='</svg><div class="cd-tip" id="cdTip" hidden></div>';
  box.innerHTML=s;
  const tip=box.querySelector('#cdTip'),svg=box.querySelector('svg');
  svg.addEventListener('mousemove',e=>{
    const t=e.target.closest&&e.target.closest('[data-i]');
    if(!t){tip.hidden=true;return;}
    const i=+t.getAttribute('data-i'),d=D[i];
    const dia=_CD_DIA[new Date(d.f+'T12:00:00').getDay()];
    tip.innerHTML=`<b>${dia} ${_cdDMY(d.f)}</b>${d.gal>0?`<span>${_cdN(d.gal,1)} gal · ${d.n} despacho${d.n===1?'':'s'}</span>`:'<span>Sin despacho</span>'}`;
    tip.hidden=false;
    const yTop=d.gal>0?Y(d.gal):pt+ph-8;
    tip.style.left=Math.min(W-90,Math.max(90,X(i)))+'px';tip.style.top=(yTop-10)+'px';
  });
  svg.addEventListener('mouseleave',()=>{tip.hidden=true;});
}

// ── Pantalla ─────────────────────────────────────────────────────────────
const _CD_CSS=`<style>
.cd{display:flex;flex-direction:column;gap:1rem;color:var(--text)}
.cd button{font-family:inherit}
.cd button:focus-visible,.cd input:focus-visible{outline:2px solid #fb923c;outline-offset:2px}
.cd-top{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap}
.cd-eye{font-size:.7rem;letter-spacing:.16em;text-transform:uppercase;font-weight:800;color:var(--text)}
.cd-h{display:flex;align-items:center;gap:.55rem;font-size:1.85rem;font-weight:800;color:#fb923c;line-height:1.1;margin-top:.3rem}
.cd-tr{display:flex;align-items:center;gap:.9rem;flex-wrap:wrap}
.cd-per{font-size:.84rem;color:var(--muted2)}.cd-per b{font-family:'Roboto Mono',monospace;color:var(--text);font-weight:600}
.cd-nav{display:flex;align-items:center;background:var(--panel);border:1px solid var(--border);border-radius:10px}
.cd-nav button{background:none;border:0;color:var(--text);font-size:1.15rem;padding:.5rem .85rem;cursor:pointer}
.cd-nav span{font-weight:800;min-width:150px;text-align:center;white-space:nowrap}
.cd-b{background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:10px;padding:.62rem 1.1rem;font-weight:700;font-size:.86rem;cursor:pointer;white-space:nowrap}
.cd-b:hover{border-color:#fb923c}
.cd-grid{display:grid;grid-template-columns:300px minmax(0,1fr);gap:1rem;align-items:start}
@media(max-width:1100px){.cd-grid{grid-template-columns:minmax(0,1fr)}}
.cd-side{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:1rem .8rem;position:sticky;top:70px}
.cd-st{display:flex;justify-content:space-between;align-items:baseline;padding:0 .3rem .6rem}
.cd-st b{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted2)}.cd-st span{font-size:.72rem;color:var(--muted2)}
.cd-bus{position:relative;margin-bottom:.6rem}
.cd-bus svg{position:absolute;left:.75rem;top:50%;transform:translateY(-50%);color:var(--muted2)}
.cd-bus input{width:100%;background:var(--bg);border:1px solid var(--border);border-radius:9px;padding:.55rem .7rem .55rem 2.2rem;color:var(--text);font-size:.85rem;font-family:inherit}
.cd-arb{max-height:calc(100vh - 230px);overflow-y:auto;padding-right:.15rem}
.cd-n{border:1px solid transparent;border-radius:10px;padding:.35rem .5rem .5rem;margin-bottom:.1rem}
.cd-n.on{border-color:#fb923c;background:rgba(251,146,60,.1)}
.cd-nb{display:flex;align-items:center;gap:.4rem;width:100%;background:none;border:0;color:var(--text);cursor:pointer;padding:.15rem 0;text-align:left}
.cd-ch{display:grid;place-items:center;width:18px;height:18px;color:var(--muted2);border-radius:4px;flex:none;transition:transform .15s}
.cd-ch:hover{background:var(--panel2);color:var(--text)}
.cd-ch.ab{transform:rotate(90deg)}.cd-ch.vacio{visibility:hidden}
.cd-nt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.88rem}
.cd-l0 .cd-nt,.cd-l1 .cd-nt{font-weight:800}
.cd-ng{font-family:'Roboto Mono',monospace;font-size:.8rem;color:var(--muted2);font-variant-numeric:tabular-nums}
.cd-n.on .cd-ng{color:#fb923c;font-weight:700}
.cd-nbar{height:3px;border-radius:2px;background:var(--panel2);margin:.3rem 0 0 calc(18px + .4rem)}
.cd-nbar i{display:block;height:100%;border-radius:2px;background:#3b6fd4}
.cd-n.on .cd-nbar i{background:#fb923c}
.cd-l2{margin-left:1.1rem}.cd-l3{margin-left:2.2rem}
.cd-l3 .cd-nt{font-family:'Roboto Mono',monospace;font-size:.82rem}
.cd-vac{padding:1rem;text-align:center;color:var(--muted2);font-size:.82rem}
.cd-main{display:flex;flex-direction:column;gap:1rem;min-width:0}
.cd-hd{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start}
.cd-ruta{font-size:.86rem;color:var(--muted2);display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
.cd-ruta button{background:none;border:0;color:#60a5fa;text-decoration:underline;cursor:pointer;padding:0;font-size:.86rem}
.cd-ruta b{color:var(--text);font-weight:600}
.cd-tt{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .6rem;margin-top:.35rem}
.cd-tt .cod{font-family:'Roboto Mono',monospace;font-size:1.75rem;font-weight:700;color:#fb923c}
.cd-tt .nom{font-size:1.45rem;font-weight:800}
.cd-tt .tip{font-size:.95rem;color:var(--muted2)}
.cd-q{background:none;border:1px solid var(--border);color:var(--muted2);border-radius:10px;padding:.5rem .9rem;cursor:pointer;white-space:nowrap;font-size:.84rem}
.cd-q:hover{color:var(--text);border-color:#fb923c}
.cd-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.8rem}
.cd-k{background:var(--panel);border:1px solid var(--kc);border-radius:12px;padding:.85rem 1rem}
.cd-k .l{font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted2);font-weight:700}
.cd-k .v{font-size:1.85rem;font-weight:800;line-height:1.1;margin:.35rem 0 .2rem;font-variant-numeric:tabular-nums;white-space:nowrap}
.cd-k .v small{font-size:.85rem;color:var(--muted2);font-weight:500;margin-left:.3rem}
.cd-k .s{font-size:.76rem;color:var(--muted2)}
.cd-c{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:1rem 1.1rem}
.cd-ch2{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;flex-wrap:wrap;margin-bottom:.4rem}
.cd-ch2 b{font-size:1.02rem}.cd-ch2 span{font-size:.78rem;color:var(--muted2)}
.cd-chart{position:relative;overflow-x:auto}
.cd-ax{font-family:'Roboto Mono',monospace;font-size:10.5px;fill:#6b85a8}.cd-ax.on{fill:#e2e8f0;font-weight:700}
.cd-vl{font-family:'Roboto Mono',monospace;font-size:11px;font-weight:700;fill:#e2e8f0}
.cd-mx{font-family:'Roboto Mono',monospace;font-size:9.5px;font-weight:700;fill:#f87171}
.cd-mn{font-family:'Roboto Mono',monospace;font-size:9.5px;font-weight:700;fill:#22c55e}
.cd-pr{font-size:11.5px;fill:#e2e8f0}
.cd-sd{font-size:11.5px;fill:#94a3b8}
.cd-bar{transition:opacity .12s}
.cd-tip{position:absolute;transform:translate(-50%,-100%);background:#0b1224;border:1px solid var(--border);border-radius:8px;padding:.4rem .65rem;font-size:.76rem;pointer-events:none;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.4)}
.cd-tip b{display:block;font-weight:700}.cd-tip span{color:var(--muted2);font-family:'Roboto Mono',monospace}
.cd-vacio{padding:3rem 1rem;text-align:center;color:var(--muted2)}
.cd-dos{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
@media(max-width:900px){.cd-dos{grid-template-columns:1fr}}
.cd-ct{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted2);font-weight:700;margin-bottom:.7rem}
.cd-cmp{display:flex;flex-direction:column;gap:.75rem;max-height:330px;overflow-y:auto}
.cd-cr{background:none;border:0;color:var(--text);text-align:left;cursor:pointer;padding:.15rem 0;width:100%}
.cd-cr .f{display:flex;justify-content:space-between;gap:.8rem;align-items:baseline}
.cd-cr .t{font-weight:700;font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cd-cr .t.mono{font-family:'Roboto Mono',monospace}
.cd-cr .g{font-family:'Roboto Mono',monospace;font-size:.8rem;color:var(--muted2);white-space:nowrap}
.cd-cr .b{height:8px;border-radius:4px;background:var(--panel2);margin-top:.35rem}
.cd-cr .b i{display:block;height:100%;border-radius:4px;background:#5b7196}
.cd-cr.on .t{color:#fb923c}.cd-cr.on .b i{background:#fb923c}
.cd-cr:hover .b i{filter:brightness(1.2)}
.cd-nota{font-size:.78rem;color:var(--muted2);margin-top:.9rem}
.cd-fi{display:flex;justify-content:space-between;gap:1rem;padding:.62rem 0;border-top:1px solid var(--border);font-size:.88rem}
.cd-fi span{color:var(--muted2)}.cd-fi b{font-family:'Roboto Mono',monospace;font-weight:600;white-space:nowrap;text-align:right}
.cd-tw{overflow-x:auto}
.cd-t{width:100%;border-collapse:collapse;min-width:850px}
.cd-t th{font-size:.66rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);font-weight:700;padding:.55rem .6rem;border-bottom:1px solid var(--border);text-align:left;white-space:nowrap}
.cd-t th.r,.cd-t td.r{text-align:right}.cd-t th.c,.cd-t td.c{text-align:center}
.cd-t td{padding:.55rem .6rem;border-bottom:1px solid var(--border);font-size:.82rem}
.cd-t tbody tr{cursor:pointer}.cd-t tbody tr:hover{background:var(--panel2)}
.cd-mo{font-family:'Roboto Mono',monospace;font-variant-numeric:tabular-nums}
</style>`;

function rCombDash(){
  const pg=document.getElementById('combTab-dash');if(!pg)return;
  const per=_combPeriodo();
  const despAll=_cdDespachos(per),A=_cdArbol(despAll),H=_cdHoras(per);
  // La selección que ya no existe en este período se limpia
  if(_combDashTipo&&!A.tipos[_combDashTipo]){_combDashTipo=null;_combDashSub=null;_combDashEqId=null;}
  if(_combDashSub&&!A.tipos[_combDashTipo].subs[_combDashSub]){_combDashSub=null;_combDashEqId=null;}
  if(_combDashEqId&&!(A.tipos[_combDashTipo].subs[_combDashSub]||{eqs:{}}).eqs[_combDashEqId])_combDashEqId=null;
  // El árbol se abre hasta lo elegido
  if(_combDashTipo)_cdAbiertos.add('t|'+_combDashTipo);
  if(_combDashTipo&&_combDashSub)_cdAbiertos.add('s|'+_combDashTipo+'|'+_combDashSub);
  _cdArbolAct=A;

  const desp=_cdFiltrar(despAll),filas=_cdPorEquipo(desp,H),R=_cdResumen(desp,filas);
  const dias=_cdSerie(desp,per);
  const eq=_combDashEqId?_cdEq(_combDashEqId):null;
  const G=_cdGrupo(A,H,despAll);
  const E=_cdE;

  // Ruta y título
  const ruta=[`<button type="button" onclick="_cdSel()">Todos</button>`];
  if(_combDashTipo)ruta.push(_combDashSub?`<button type="button" onclick="_cdSel(${_cdJ(_combDashTipo)})">${E(_combDashTipo)}</button>`:`<b>${E(_combDashTipo)}</b>`);
  if(_combDashSub)ruta.push(eq?`<button type="button" onclick="_cdSel(${_cdJ(_combDashTipo)},${_cdJ(_combDashSub)})">${E(_combDashSub)}</button>`:`<b>${E(_combDashSub)}</b>`);
  if(eq)ruta.push(`<b>${E(eq.codigo)}</b>`);
  const titulo=eq?`<span class="cod">${E(eq.codigo)}</span><span class="nom">· ${E(eq.nombre||_combDashSub)}</span>`
    :_combDashSub?`<span class="nom">${E(_combDashSub)}</span><span class="tip">${E(_combDashTipo)}</span>`
    :_combDashTipo?`<span class="nom">${E(_combDashTipo)}</span>`
    :'<span class="nom">Todos los equipos</span>';

  const k=(l,v,u,s,c)=>`<div class="cd-k" style="--kc:${c}"><div class="l">${l}</div><div class="v">${v}${u?`<small>${u}</small>`:''}</div><div class="s">${s}</div></div>`;
  const kpis=[
    k('Galones despachados',_cdN(R.gal,1),'gal',`${R.n} despacho${R.n===1?'':'s'} en el período`,'#fb923c'),
    k('Costo (almacén)',_cdS(R.costo),'',R.gal>0?`${_cdS(R.costo/R.gal)} por galón`:'—','#f87171'),
    k('Horas efectivas',R.hrs>0?_cdN(R.hrs,1):'—',R.hrs>0?'h':'',R.hrs>0?'según partes diarios':'sin partes en el período','#22d3ee'),
    k('Ratio de consumo',R.ratio!=null?_cdN(R.ratio,2):'—',R.ratio!=null?'gal/h':'',R.parcial?'solo equipos con partes':'galones ÷ horas efectivas','#34d399'),
    k('Promedio por despacho',R.n?_cdN(R.gal/R.n,1):'—',R.n?'gal':'',R.ultimo?'último: '+_cdDMY(R.ultimo):'—','#a78bfa'),
  ].join('');

  const cmp=G&&G.items.length?G.items.map(it=>{
    const pct=G.gal>0?it.gal/G.gal*100:0;
    return`<button type="button" class="cd-cr${it.on?' on':''}" onclick="_cdSelItem('${it.k}',${_cdJ(it.id)})">
      <div class="f"><span class="t${it.k==='e'?' mono':''}">${E(it.txt)}</span><span class="g">${_cdN(it.gal)} gal · ${_cdN(pct)}%${it.k==='e'?' · '+(it.ratio!=null?_cdN(it.ratio,2)+' gal/h':'s/horas'):''}</span></div>
      <div class="b"><i style="width:${Math.max(1,pct)}%"></i></div></button>`;}).join(''):'<div class="cd-vac">Sin despachos en este período.</div>';
  const notaCmp=!G?'':G.items[0]&&G.items[0].k==='e'?'Haz clic en un equipo para ver su detalle y comparar su ratio de consumo.':'Haz clic en un grupo para ver su detalle.';

  const fi=(l,v)=>`<div class="cd-fi"><span>${l}</span><b>${v}</b></div>`;
  const diaMax=dias.reduce((m,d)=>d.gal>(m?m.gal:0)?d:m,null);
  const ficha=[
    fi('Despachos',R.n),
    !eq?fi('Equipos abastecidos',R.equipos):'',
    fi('Días con despacho',`${R.dias} de ${per.dias}`),
    fi('Primer despacho',_cdDMY(R.primero)),
    fi('Último despacho',_cdDMY(R.ultimo)),
    fi('Promedio diario (días con despacho)',R.dias?_cdN(R.gal/R.dias,1)+' gal':'—'),
    fi('Día de mayor despacho',diaMax?`${_cdDMY(diaMax.f)} · ${_cdN(diaMax.gal,1)} gal`:'—'),
  ].join('');

  const tabla=eq?'':`<section class="cd-c">
      <div class="cd-ch2"><b>Consumo por equipo</b><span>Ratio = galones ÷ horas efectivas (partes diarios del período) · clic en una fila para ver el equipo</span></div>
      <div class="cd-tw"><table class="cd-t"><thead><tr>
        <th>Código</th><th>Equipo</th><th class="c">Despachos</th><th class="r">Galones</th><th class="r">Costo S/</th><th class="r">Horas ef.</th><th class="r">Ratio</th><th class="r">Prom. diario</th><th class="c">Últ. despacho</th>
      </tr></thead><tbody>${filas.length?filas.map(r=>`<tr${r.eq?` onclick="_cdSelEq(${+r.eq.id})"`:''}>
        <td class="cd-mo" style="color:#fb923c;font-weight:700">${r.eq?E(r.eq.codigo):'(sin equipo)'}</td>
        <td><div style="font-weight:600">${r.eq?E(r.eq.nombre||''):'—'}</div><div style="font-size:.7rem;color:var(--muted2)">${r.eq?E(r.eq.sub||''):''}</div></td>
        <td class="c cd-mo">${r.n}</td>
        <td class="r cd-mo" style="font-weight:800;color:#fb923c">${_cdN(r.gal,1)}</td>
        <td class="r cd-mo">${_cdS(r.costo)}</td>
        <td class="r cd-mo">${r.hrs>0?_cdN(r.hrs,1)+' h':'—'}</td>
        <td class="r cd-mo" style="font-weight:700;color:${r.ratio==null?'var(--muted2)':r.ratio>10?'#f87171':r.ratio>5?'#fbbf24':'#34d399'}">${r.ratio!=null?_cdN(r.ratio,2)+' gal/h':'s/horas'}</td>
        <td class="r cd-mo">${_cdN(r.galDia,1)} gal/día</td>
        <td class="c cd-mo" style="color:var(--muted2)">${_cdDMY(r.ultima)}</td></tr>`).join(''):'<tr><td colspan="9" class="cd-vacio">Sin despachos en este período</td></tr>'}</tbody></table></div>
    </section>`;

  pg.innerHTML=`${_CD_CSS}<div class="cd">
    <div class="cd-top">
      <div><div class="cd-eye">Control de combustible</div><h2 class="cd-h">⛽ Despacho por equipo</h2></div>
      <div class="cd-tr">
        <div class="cd-per">Período 21 → 20 · <b>${_cdDMY(per.desde)} – ${_cdDMY(per.hasta)}</b> · ${per.dias} días</div>
        <div class="cd-nav"><button type="button" onclick="_combDashNav(-1)" aria-label="Período anterior">‹</button><span>${E(per.label)}</span><button type="button" onclick="_combDashNav(1)" aria-label="Período siguiente">›</button></div>
        <button type="button" class="cd-b" onclick="_cdExcel()">Exportar Excel</button>
      </div>
    </div>
    <div class="cd-grid">
      <aside class="cd-side">
        <div class="cd-st"><b>Tipo de equipo</b><span>galones</span></div>
        <div class="cd-bus"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="Buscar código de equipo" value="${E(_cdQ)}" oninput="_cdBuscar(this.value)" aria-label="Buscar código de equipo"></div>
        <div class="cd-arb" id="cdArbol" role="tree">${_cdArbolHtml(A)}</div>
      </aside>
      <div class="cd-main">
        <div class="cd-hd">
          <div><div class="cd-ruta">${ruta.join(' › ')}</div><div class="cd-tt">${titulo}</div></div>
          ${_combDashTipo?'<button type="button" class="cd-q" onclick="_cdSel()">Quitar filtro ✕</button>':''}
        </div>
        <div class="cd-kpis">${kpis}</div>
        <section class="cd-c">
          <div class="cd-ch2"><b>Despacho diario</b><span>${R.dias} de ${per.dias} días con despacho · galones por día</span></div>
          ${desp.length?'<div class="cd-chart" id="cdChart"></div>':'<div class="cd-vacio">Sin despachos en este período</div>'}
        </section>
        <div class="cd-dos">
          <section class="cd-c"><div class="cd-ct">Dentro de ${G?E(G.titulo):'—'}${G?' · '+_cdN(G.gal)+' gal':''}</div><div class="cd-cmp">${cmp}</div><div class="cd-nota">${notaCmp}</div></section>
          <section class="cd-c"><div class="cd-ct">Ficha del período</div>${ficha}</section>
        </div>
        ${tabla}
      </div>
    </div>
  </div>`;

  _cdSerieAct=desp.length?{dias}:null;
  _cdDibujar();
  if(!_cdResizeOk&&typeof window!=='undefined'&&window.addEventListener){
    _cdResizeOk=true;let tmr=0;
    window.addEventListener('resize',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{
      const t=document.getElementById('combTab-dash');if(t&&t.style.display!=='none')_cdDibujar();},150);});
  }
}

// ── Exportar Excel: resumen por equipo + despachos (del filtro elegido) ──
function _cdExcel(){
  if(typeof XLSX==='undefined'){if(typeof toast==='function')toast('Librería de Excel no disponible',true);return;}
  const per=_combPeriodo(),desp=_cdFiltrar(_cdDespachos(per));
  if(!desp.length){if(typeof toast==='function')toast('No hay despachos en este período',true);return;}
  const filas=_cdPorEquipo(desp,_cdHoras(per)),eq=_combDashEqId?_cdEq(_combDashEqId):null;
  const filtro=eq?eq.codigo:_combDashSub?_combDashTipo+' · '+_combDashSub:_combDashTipo||'Todos los equipos';
  const BOR={top:{style:'thin',color:{rgb:'D0D7E2'}},bottom:{style:'thin',color:{rgb:'D0D7E2'}},left:{style:'thin',color:{rgb:'D0D7E2'}},right:{style:'thin',color:{rgb:'D0D7E2'}}};
  const S=(v,o)=>({v:v==null?'':v,t:typeof v==='number'?'n':'s',s:Object.assign({font:{sz:9,bold:!!(o&&o.b),color:{rgb:(o&&o.col)||'0F172A'}},
    fill:{fgColor:{rgb:(o&&o.bg)||'FFFFFF'}},alignment:{horizontal:(o&&o.al)||'left',vertical:'center'},border:BOR},(o&&o.nf)?{numFmt:o.nf}:{})});
  const hoja=(titulo,cab,datos,cols)=>{
    const aoa=[[S(titulo,{b:1,bg:'1E3A5F',col:'FFFFFF',al:'center'}),...Array(cab.length-1).fill(S('',{bg:'1E3A5F'}))],
      [S(`${filtro} · Período ${_cdDMY(per.desde)} al ${_cdDMY(per.hasta)} · Emitido ${new Date().toLocaleString('es-PE')}`,{bg:'EEF2F8',col:'475569',al:'center'}),...Array(cab.length-1).fill(S('',{bg:'EEF2F8'}))],
      cab.map(h=>S(h,{b:1,bg:'334155',col:'FFFFFF',al:'center'})),...datos];
    const ws=XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:cab.length-1}},{s:{r:1,c:0},e:{r:1,c:cab.length-1}}];
    ws['!cols']=cols.map(w=>({wch:w}));ws['!freeze']={xSplit:0,ySplit:3};
    return ws;
  };
  const n1={al:'right',nf:'#,##0.0'},n2={al:'right',nf:'#,##0.00'};
  const res=filas.map(r=>[S(r.eq?r.eq.codigo:'(sin equipo)',{b:1}),S(r.eq?r.eq.nombre||'':''),S(r.eq?r.eq.tipo||'':''),S(r.eq?r.eq.sub||'':''),
    S(r.n,{al:'center'}),S(+r.gal.toFixed(1),n1),S(+r.costo.toFixed(2),n2),S(r.hrs>0?+r.hrs.toFixed(1):null,n1),
    S(r.ratio!=null?+r.ratio.toFixed(2):null,n2),S(+r.galDia.toFixed(1),n1),S(_cdDMY(r.ultima),{al:'center'})]);
  const tg=filas.reduce((a,r)=>a+r.gal,0),tc=filas.reduce((a,r)=>a+r.costo,0),tn=filas.reduce((a,r)=>a+r.n,0);
  res.push([S('TOTAL',{b:1,bg:'EEF2F8'}),...Array(3).fill(S('',{bg:'EEF2F8'})),S(tn,{b:1,bg:'EEF2F8',al:'center'}),
    S(+tg.toFixed(1),{...n1,b:1,bg:'EEF2F8'}),S(+tc.toFixed(2),{...n2,b:1,bg:'EEF2F8'}),...Array(4).fill(S('',{bg:'EEF2F8'}))]);
  const det=desp.slice().sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(c=>{const e=_cdEq(c.eqId);
    return[S(_cdDMY(c.fecha),{al:'center'}),S(e?e.codigo:'',{b:1}),S(e?e.nombre||'':''),S(e?e.tipo||'':''),S(e?e.sub||'':''),
      S(+(+c.gal||0).toFixed(1),n1),S(+(+c.precio||0).toFixed(2),n2),S(+((+c.gal||0)*(+c.precio||0)).toFixed(2),n2),
      S(c.tipo||''),S(c.op||''),S(c.despachador||''),S(c.numFormato||'',{al:'center'}),S(String(c.notas||'').trim())];});
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,hoja('CONSUMO DE COMBUSTIBLE POR EQUIPO',['Código','Equipo','Tipo','Subtipo','Despachos','Galones','Costo S/','Horas ef.','Ratio gal/h','Prom. gal/día','Último despacho'],res,[13,32,16,20,10,11,12,11,11,12,14]),'Resumen');
  XLSX.utils.book_append_sheet(wb,hoja('DESPACHOS DE COMBUSTIBLE',['Fecha','Código','Equipo','Tipo','Subtipo','Galones','Precio S/','Costo S/','Combustible','Operador','Despachador','N° Formato','Notas'],det,[11,13,30,16,18,10,10,11,15,26,24,12,30]),'Despachos');
  XLSX.writeFile(wb,`Combustible_por_equipo_${per.desde}_${per.hasta}.xlsx`);
  if(typeof toast==='function')toast(`✓ ${filas.length} equipo${filas.length===1?'':'s'} y ${desp.length} despacho${desp.length===1?'':'s'} exportados`);
}
