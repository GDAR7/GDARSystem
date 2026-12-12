// ══════════════════════════════════════════════════════════════════════════
//  ROSTER · HISTOGRAMA DE PERSONAL
//
//  Personas en obra por día según la programación del Roster (no la
//  asistencia real), en barras apiladas Turno día / Turno noche, con las
//  semanas (lunes a domingo) separadas y un resumen por semana.
//
//  "En obra" es lo mismo que la fila TD + TN · TOTAL del Cronograma:
//  TD, DLT y A5 cuentan como turno día; TN como turno noche. Se usa el ciclo
//  de la guardia, el turno y la incorporación individuales, y los días
//  cambiados a mano (si hay repetidos, el de id más alto, igual que la grilla).
//
//  Filtros: rango de fechas, guardia y cargo (uno o varios).
//  Prefijo _rhg.
// ══════════════════════════════════════════════════════════════════════════

let _rhgDesde='',_rhgHasta='',_rhgGuardia='';
let _rhgCargos=new Set();
let _rhgChart=null,_rhgDropEl=null,_rhgUlt=null;
const _RHG_MAX_DIAS=370;
const _RHG_COL={dia:'#10b981',noche:'#818cf8',libre:'#64748b',aus:'#ef4444',tot:'#f59e0b'};
const _rhgEsc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _rhgCargoDe=p=>(p.cargo||'Sin cargo').toUpperCase().trim();
// Vista "Por cargo": una barra por cargo en cada día, apilada día (color
// fuerte) / noche (el mismo color, claro). Se muestran los 10 cargos con más
// personal en obra del rango; el resto se junta en OTROS.
let _rhgVista='total';
const _RHG_TOP=10;
const _RHG_PALETA=['#2563eb','#f59e0b','#10b981','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899','#84cc16','#a16207'];
const _RHG_OTROS='OTROS';
const _rhgColorGrupo=(g,i)=>g===_RHG_OTROS?'#64748b':_RHG_PALETA[i%_RHG_PALETA.length];
// Mezcla un color con blanco (k = 0..1): el tono claro del turno noche
function _rhgClaro(hex,k){
  const n=parseInt(hex.slice(1),16),m=c=>Math.round(c+(255-c)*k);
  return'#'+[m(n>>16),m((n>>8)&255),m(n&255)].map(x=>x.toString(16).padStart(2,'0')).join('');
}

// Lunes de la semana de hoy (con today(), la fecha que usa todo el sistema)
function _rhgLunesHoy(){return _rosterLunes(new Date(today()+'T12:00:00'));}

// Número de semana ISO (la semana empieza el lunes)
function _rhgSemana(iso){
  const d=new Date(iso+'T12:00:00');
  const dia=(d.getDay()+6)%7;
  d.setDate(d.getDate()-dia+3);
  const ene4=new Date(d.getFullYear(),0,4,12);
  return 1+Math.round(((d-ene4)/864e5-3+((ene4.getDay()+6)%7))/7);
}

function _rhgRango(){
  if(!_rhgDesde)_rhgDesde=_rhgLunesHoy();
  if(!_rhgHasta)_rhgHasta=_rosterAddDays(_rhgDesde,34);
  if(_rhgHasta<_rhgDesde)_rhgHasta=_rhgDesde;
  const dias=[];
  for(let d=_rhgDesde;d<=_rhgHasta&&dias.length<_RHG_MAX_DIAS;d=_rosterAddDays(d,1))dias.push(d);
  return dias;
}

// Personal activo con guardia configurada, y la lista de cargos para el filtro
function _rhgPersonal(){
  return (DB.personal||[]).filter(p=>p.est==='Activo'&&_ROSTER_GUARDIAS.includes(p.guardia)&&_rosterGetCfg(p.guardia));
}

// Cálculo principal: una fila por día y el resumen por semana
function _rhgDatos(){
  if(typeof _rosterNormOvr==='function')_rosterNormOvr();
  const dias=_rhgRango();
  const todas=_rhgPersonal();
  const personas=todas.filter(p=>(!_rhgGuardia||p.guardia===_rhgGuardia)&&(!_rhgCargos.size||_rhgCargos.has(_rhgCargoDe(p))));
  // Días cambiados a mano: índice persona|fecha → el de id más alto
  const ovr=new Map();
  (DB.rosterOvr||[]).forEach(o=>{
    const k=(+o.personalId)+'|'+String(o.fecha||'').slice(0,10);
    const h=ovr.get(k);
    if(!h||+o.id>+h.id)ovr.set(k,o);
  });
  const filas=dias.map(d=>{
    const f={fecha:d,dow:_rosterDia(d),sem:_rhgSemana(d),dia:0,noche:0,libre:0,aus:0,porCargo:{}};
    personas.forEach(p=>{
      const o=ovr.get((+p.id)+'|'+d);
      const t=o?o.tipo:_rosterTipoPersona(d,_rosterGetCfg(p.guardia),p.id);
      if(!t)return;
      const enObra=_ROSTER_OBRA.includes(t);
      if(t==='TN')f.noche++;
      else if(enObra)f.dia++;
      else if(t==='D'||t==='DL')f.libre++;
      else if(_ROSTER_AUS.includes(t))f.aus++;
      if(enObra){
        const c=_rhgCargoDe(p),pc=f.porCargo[c]||(f.porCargo[c]={dia:0,noche:0});
        if(t==='TN')pc.noche++;else pc.dia++;
      }
    });
    f.obra=f.dia+f.noche;
    return f;
  });
  // Cargos ordenados por personal en obra del rango: los 10 primeros van
  // aparte y el resto se suma en OTROS
  const totCargo={};
  filas.forEach(f=>Object.entries(f.porCargo).forEach(([c,v])=>{totCargo[c]=(totCargo[c]||0)+v.dia+v.noche;}));
  const orden=Object.keys(totCargo).sort((a,b)=>totCargo[b]-totCargo[a]||a.localeCompare(b,'es'));
  const top=orden.slice(0,_RHG_TOP);
  const enTop=new Set(top);
  const grupos=orden.length>top.length?[...top,_RHG_OTROS]:top;
  filas.forEach(f=>{
    f.g={};grupos.forEach(g=>{f.g[g]={dia:0,noche:0};});
    Object.entries(f.porCargo).forEach(([c,v])=>{const g=enTop.has(c)?c:_RHG_OTROS;f.g[g].dia+=v.dia;f.g[g].noche+=v.noche;});
  });
  const resGrupos=grupos.map((g,i)=>{
    const v=filas.map(f=>f.g[g].dia+f.g[g].noche),n=filas.length||1;
    return{grupo:g,color:_rhgColorGrupo(g,i),
      cargos:g===_RHG_OTROS?orden.filter(c=>!enTop.has(c)):[g],
      promDia:filas.reduce((a,f)=>a+f.g[g].dia,0)/n,promNoche:filas.reduce((a,f)=>a+f.g[g].noche,0)/n,
      prom:v.reduce((a,b)=>a+b,0)/n,max:v.length?Math.max(...v):0};
  });
  // Semanas: se agrupan por el lunes de cada fecha
  const semanas=[];
  filas.forEach(f=>{
    const lun=_rosterAddDays(f.fecha,-((f.dow+6)%7));
    let s=semanas[semanas.length-1];
    if(!s||s.lunes!==lun){s={lunes:lun,sem:f.sem,filas:[]};semanas.push(s);}
    s.filas.push(f);
  });
  semanas.forEach(s=>{
    const v=s.filas.map(f=>f.obra);
    s.desde=s.filas[0].fecha;s.hasta=s.filas[s.filas.length-1].fecha;
    s.n=v.length;s.max=Math.max(...v);s.min=Math.min(...v);
    s.prom=v.reduce((a,b)=>a+b,0)/s.n;
    s.promDia=s.filas.reduce((a,f)=>a+f.dia,0)/s.n;
    s.promNoche=s.filas.reduce((a,f)=>a+f.noche,0)/s.n;
  });
  const v=filas.map(f=>f.obra);
  const iMax=v.indexOf(Math.max(...v)),iMin=v.indexOf(Math.min(...v));
  return{dias,filas,semanas,personas:personas.length,grupos,resGrupos,
    cargos:[...new Set(todas.filter(p=>!_rhgGuardia||p.guardia===_rhgGuardia).map(_rhgCargoDe))].sort((a,b)=>a.localeCompare(b,'es')),
    prom:v.length?v.reduce((a,b)=>a+b,0)/v.length:0,
    max:filas[iMax]||null,min:filas[iMin]||null,
    cortado:dias.length>=_RHG_MAX_DIAS&&dias[dias.length-1]<_rhgHasta};
}

const _rhgF1=n=>(+n).toLocaleString('es-PE',{maximumFractionDigits:1});
function _rhgDMY(iso){const[y,m,d]=iso.split('-');return`${d}/${m}/${y}`;}
function _rhgFiltroTxt(){
  return[_rhgGuardia?'Guardia '+_rhgGuardia:'Todas las guardias',
    _rhgCargos.size?'Cargos: '+[..._rhgCargos].join(', '):'Todos los cargos'].join(' · ');
}
function _rhgSetVista(v){_rhgVista=v==='cargo'?'cargo':'total';rRosterHistograma();}
// Tabla resumen por cargo (vista Por cargo); claro=true para el PDF
function _rhgTablaCargos(D,claro){
  const td='padding:.35rem .6rem;text-align:right',tdl='padding:.35rem .6rem;text-align:left';
  const filas=D.resGrupos.map(r=>`<tr>
      <td style="${tdl};font-weight:700;white-space:nowrap" title="${_rhgEsc(r.cargos.join(', '))}"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${r.color};margin-right:.4rem;vertical-align:-1px"></span>${_rhgEsc(r.grupo)}${r.grupo===_RHG_OTROS?` <span style="font-weight:400;font-size:.62rem;opacity:.75">(${r.cargos.length} cargos)</span>`:''}</td>
      <td style="${td}">${_rhgF1(r.promDia)}</td><td style="${td}">${_rhgF1(r.promNoche)}</td>
      <td style="${td};font-weight:800">${_rhgF1(r.prom)}</td><td style="${td}">${r.max}</td></tr>`).join('');
  const th=claro?'':'background:var(--panel2);font-size:.6rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted2)';
  return`<table style="width:100%;border-collapse:collapse;font-size:.74rem;font-variant-numeric:tabular-nums">
    <thead><tr style="${th}"><th style="${tdl}">Cargo</th><th style="${td}">Prom. turno día</th><th style="${td}">Prom. turno noche</th><th style="${td}">Prom. en obra</th><th style="${td}">Máximo en un día</th></tr></thead>
    <tbody>${filas||'<tr><td colspan="5" style="padding:1rem;text-align:center">Sin personal en obra en el rango</td></tr>'}</tbody></table>`;
}

function rRosterHistograma(){
  const cont=document.getElementById('rhgBody');if(!cont)return;
  const D=_rhgDatos();_rhgUlt=D;
  const kpi=(lbl,val,col,sub)=>`<div style="background:var(--panel);border:1px solid ${col};border-top:3px solid ${col};border-radius:8px;padding:.55rem .9rem;display:flex;flex-direction:column;gap:.15rem;min-width:150px;flex:1">
      <span style="font-size:.58rem;text-transform:uppercase;letter-spacing:.07em;color:var(--muted2)">${lbl}</span>
      <span style="font-size:1.8rem;font-weight:800;color:${col};line-height:1;font-variant-numeric:tabular-nums">${val}</span>
      <span style="font-size:.6rem;color:var(--muted2)">${sub}</span>
    </div>`;
  const nomDia=f=>f?`${_DN[f.dow]} ${_rosterFmt(f.fecha)}`:'—';
  const inp='background:var(--panel);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.22rem .5rem;font-size:.75rem;color-scheme:dark';
  const btn='background:var(--panel);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.22rem .6rem;font-size:.72rem;cursor:pointer;font-weight:700';
  const lblS='font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em;white-space:nowrap';
  const nC=_rhgCargos.size;
  const cargoTxt=nC===0?'Todos los cargos':nC===1?[..._rhgCargos][0]:nC+' cargos';
  const filasSem=D.semanas.map(s=>`<tr>
      <td style="padding:.35rem .6rem;font-weight:700;color:var(--text);white-space:nowrap">Sem ${s.sem}</td>
      <td style="padding:.35rem .6rem;color:var(--muted2);white-space:nowrap">${_rosterFmt(s.desde)} – ${_rosterFmt(s.hasta)}${s.n<7?` <span style="font-size:.6rem;color:#f59e0b">(${s.n} d)</span>`:''}</td>
      <td style="padding:.35rem .6rem;text-align:right;color:${_RHG_COL.dia}">${_rhgF1(s.promDia)}</td>
      <td style="padding:.35rem .6rem;text-align:right;color:${_RHG_COL.noche}">${_rhgF1(s.promNoche)}</td>
      <td style="padding:.35rem .6rem;text-align:right;font-weight:800;color:${_RHG_COL.tot}">${_rhgF1(s.prom)}</td>
      <td style="padding:.35rem .6rem;text-align:right">${s.max}</td>
      <td style="padding:.35rem .6rem;text-align:right">${s.min}</td>
    </tr>`).join('');
  cont.innerHTML=`
    <div style="display:flex;align-items:center;gap:.55rem;flex-wrap:wrap;margin-bottom:.8rem;padding:.45rem .7rem;background:var(--panel2);border:1px solid var(--border);border-radius:8px">
      <span style="${lblS}">Desde</span>
      <input type="date" value="${_rhgDesde}" onchange="_rhgSet('desde',this.value)" style="${inp}">
      <span style="${lblS}">Hasta</span>
      <input type="date" value="${_rhgHasta}" onchange="_rhgSet('hasta',this.value)" style="${inp}">
      <button onclick="_rhgMover(-7)" title="Una semana antes" style="${btn}">◀</button>
      <button onclick="_rhgMover(7)" title="Una semana después" style="${btn}">▶</button>
      ${[4,8,12].map(n=>`<button onclick="_rhgSemanas(${n})" title="${n} semanas desde el lunes de esta semana" style="${btn}">${n} sem</button>`).join('')}
      <div style="width:1px;height:18px;background:var(--border)"></div>
      <span style="${lblS}">Guardia</span>
      <select onchange="_rhgSet('guardia',this.value)" style="${inp};cursor:pointer;border-color:${_rhgGuardia?'#06b6d4':'var(--border)'}">
        <option value="">Todas</option>${_ROSTER_GUARDIAS.map(g=>`<option value="${g}" ${_rhgGuardia===g?'selected':''}>Guardia ${g}</option>`).join('')}
      </select>
      <span style="${lblS}">Cargo</span>
      <button id="rhgCargoBtn" onclick="_rhgOpenCargos()" title="Elija uno o varios cargos" style="${inp};cursor:pointer;min-width:170px;max-width:260px;text-align:left;display:flex;align-items:center;gap:.4rem;border-color:${nC?'#06b6d4':'var(--border)'};color:${nC?'#06b6d4':'var(--text)'}">
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${_rhgEsc(cargoTxt)}</span>
        <span style="font-size:.6rem;color:var(--muted2)">▾</span>
        ${nC?'<span onclick="event.stopPropagation();_rhgCargos.clear();rRosterHistograma()" style="font-size:.65rem;color:#ef4444" title="Limpiar">✕</span>':''}
      </button>
      <div style="width:1px;height:18px;background:var(--border)"></div>
      <span style="${lblS}">Vista</span>
      <div style="display:flex;gap:.2rem">${[['total','Total'],['cargo','Por cargo']].map(([k,l])=>{const on=_rhgVista===k;
        return`<button onclick="_rhgSetVista('${k}')" style="font-size:.72rem;padding:.22rem .6rem;border-radius:6px;cursor:pointer;font-weight:700;border:1px solid ${on?'#06b6d4':'var(--border)'};background:${on?'rgba(6,182,212,.15)':'var(--panel)'};color:${on?'#06b6d4':'var(--muted2)'}">${l}</button>`;}).join('')}</div>
      <button onclick="_rhgExcel()" style="margin-left:auto;background:#166534;color:#fff;border:none;border-radius:7px;padding:.32rem .9rem;font-size:.78rem;font-weight:700;cursor:pointer">📊 Excel</button>
      <button onclick="_rhgPdf()" style="background:#1e3a5f;color:#fff;border:none;border-radius:7px;padding:.32rem .9rem;font-size:.78rem;font-weight:700;cursor:pointer">🖨️ PDF</button>
    </div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:.8rem">
      ${kpi('Promedio en obra',_rhgF1(D.prom),_RHG_COL.tot,'personas por día · '+D.dias.length+' días')}
      ${kpi('Día con más personal',D.max?D.max.obra:'—',_RHG_COL.dia,nomDia(D.max))}
      ${kpi('Día con menos personal',D.min?D.min.obra:'—','#ef4444',nomDia(D.min))}
      ${kpi('Personas en el filtro',D.personas,'#06b6d4',_rhgEsc(_rhgFiltroTxt()))}
    </div>
    ${D.cortado?`<div style="font-size:.7rem;color:#f59e0b;margin-bottom:.5rem">Se muestran solo los primeros ${_RHG_MAX_DIAS} días del rango.</div>`:''}
    <div class="card" style="margin-bottom:.9rem;border:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:.4rem;padding:.6rem .9rem 0">
        <span style="font-size:.78rem;font-weight:800;color:var(--text)">Personal en obra por día${_rhgVista==='cargo'?' y cargo':''} · ${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])}</span>
        <span style="font-size:.64rem;color:var(--muted)">${_rhgVista==='cargo'?'Cada barra es un cargo: color fuerte = turno día, claro = turno noche · ':''}Programado en el Roster · no es la asistencia real · Turno día incluye DLT y A5</span>
      </div>
      <div style="height:${_rhgVista==='cargo'?400:340}px;position:relative;padding:.4rem .7rem .7rem"><canvas id="rhgChart"></canvas></div>
    </div>
    ${_rhgVista==='cargo'?`<div class="card" style="padding:0;border:1px solid var(--border);margin-bottom:.9rem">
      <div style="padding:.5rem .8rem;font-size:.7rem;font-weight:800;color:var(--text)">Promedio por cargo en el rango${D.grupos.includes(_RHG_OTROS)?` <span style="font-weight:400;color:var(--muted2)">· los ${_RHG_TOP} cargos con más personal; el resto va en OTROS</span>`:''}</div>
      <div class="tbl-wrap">${_rhgTablaCargos(D,false)}</div></div>`:''}
    <div class="card" style="padding:0;border:1px solid var(--border)">
      <div class="tbl-wrap">
      <table style="width:100%;border-collapse:collapse;font-size:.74rem;font-variant-numeric:tabular-nums">
        <thead><tr style="background:var(--panel2);font-size:.6rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted2)">
          <th style="padding:.45rem .6rem;text-align:left">Semana</th><th style="padding:.45rem .6rem;text-align:left">Fechas</th>
          <th style="padding:.45rem .6rem;text-align:right">Prom. turno día</th><th style="padding:.45rem .6rem;text-align:right">Prom. turno noche</th>
          <th style="padding:.45rem .6rem;text-align:right">Prom. en obra</th><th style="padding:.45rem .6rem;text-align:right">Máximo</th><th style="padding:.45rem .6rem;text-align:right">Mínimo</th>
        </tr></thead>
        <tbody>${filasSem}</tbody>
      </table>
      </div>
    </div>`;
  _rhgDibujar(D);
}

// Gráfico: barras apiladas por día, líneas entre semanas y el total arriba.
// claro=true: colores para imprimir (fondo blanco, textos oscuros).
function _rhgConfig(D,claro){
  const hoy=today();
  const T=claro?{txt:'#334155',tot:'#0f172a',sep:'rgba(71,85,105,.55)',sem:'#b45309',grid:'rgba(100,116,139,.22)',dom:'#dc2626',hoy:'#b45309',fondo:'#ffffff'}
               :{txt:'#8b93a7',tot:'#cbd5e1',sep:'rgba(148,163,184,.45)',sem:'#f59e0b',grid:'rgba(139,147,167,.12)',dom:'#f87171',hoy:'#f59e0b',fondo:null};
  const porCargo=_rhgVista==='cargo';
  const semanas={
    id:'rhgSemanas',
    beforeDraw(ch){
      if(!T.fondo)return;
      const c=ch.ctx;c.save();c.fillStyle=T.fondo;c.fillRect(0,0,ch.width,ch.height);c.restore();
    },
    afterDatasetsDraw(ch){
      const{ctx,chartArea:a,scales:{x}}=ch;
      ctx.save();
      // total del día encima de su barra (o de su grupo de barras, en la vista por cargo)
      if(D.filas.length<=70){
        ctx.font='700 10px sans-serif';ctx.fillStyle=T.tot;ctx.textAlign='center';
        const metas=ch.data.datasets.map((_,k)=>ch.getDatasetMeta(k)).filter(m=>!m.hidden);
        D.filas.forEach((f,i)=>{
          if(!f.obra)return;
          let y=Infinity;
          metas.forEach(m=>{const el=m.data[i];if(el&&ch.data.datasets[m.index].data[i]>0)y=Math.min(y,el.y);});
          if(y<Infinity)ctx.fillText(f.obra,x.getPixelForValue(i),y-4);
        });
      }
      // separador de semana antes de cada lunes y su etiqueta
      ctx.font='700 10px sans-serif';ctx.textAlign='left';
      const paso=D.filas.length>1?x.getPixelForValue(1)-x.getPixelForValue(0):a.width;
      D.semanas.forEach((s,k)=>{
        const i=D.filas.indexOf(s.filas[0]);
        const xs=x.getPixelForValue(i)-paso/2;
        if(k>0){ctx.strokeStyle=T.sep;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xs,a.top);ctx.lineTo(xs,a.bottom);ctx.stroke();ctx.setLineDash([]);}
        ctx.fillStyle=T.sem;
        ctx.fillText(`Sem ${s.sem} · prom ${_rhgF1(s.prom)}`,xs+4,a.top-20);
      });
      ctx.restore();
    }
  };
  return{
    type:'bar',
    data:{
      labels:D.filas.map(f=>[_rosterFmt(f.fecha),_DN[f.dow]]),
      datasets:porCargo
        // dos series por cargo (día y noche) en la misma pila = una barra por cargo
        ?D.resGrupos.flatMap(r=>[
          {label:r.grupo,data:D.filas.map(f=>f.g[r.grupo].dia),backgroundColor:r.color,stack:r.grupo,turno:'día'},
          {label:r.grupo+' · noche',data:D.filas.map(f=>f.g[r.grupo].noche),backgroundColor:_rhgClaro(r.color,.55),stack:r.grupo,turno:'noche'}])
        :[
        {label:'Turno día',data:D.filas.map(f=>f.dia),backgroundColor:_RHG_COL.dia+'CC',borderRadius:2,stack:'s'},
        {label:'Turno noche',data:D.filas.map(f=>f.noche),backgroundColor:_RHG_COL.noche+'CC',borderRadius:2,stack:'s'}
      ]
    },
    options:{
      responsive:!claro,maintainAspectRatio:false,animation:false,
      layout:{padding:{top:34}},
      plugins:{
        legend:{position:'bottom',labels:{color:T.txt,font:{size:10},boxWidth:12,
          // en la vista por cargo, una sola entrada por cargo (la del turno día)
          filter:(it,data)=>!porCargo||data.datasets[it.datasetIndex].turno==='día'},
          ...(porCargo?{onClick:()=>{}}:{})},
        tooltip:{callbacks:{
          label:c=>porCargo?`${c.dataset.stack} · turno ${c.dataset.turno}: ${c.parsed.y}`:`${c.dataset.label}: ${c.parsed.y}`,
          title:it=>{const f=D.filas[it[0].dataIndex];return`${_DN[f.dow]} ${_rhgDMY(f.fecha)} · Sem ${f.sem}`;},
          footer:it=>{const f=D.filas[it[0].dataIndex];return`En obra: ${f.obra}\nDía libre: ${f.libre}\nAusencias: ${f.aus}`;}
        }}
      },
      scales:{
        x:{stacked:true,grid:{display:false},ticks:{color:c=>D.filas[c.index]&&D.filas[c.index].fecha===hoy?T.hoy:D.filas[c.index]&&D.filas[c.index].dow===0?T.dom:T.txt,font:{size:9},autoSkip:true,maxRotation:0}},
        y:{stacked:true,beginAtZero:true,grace:'8%',ticks:{color:T.txt,font:{size:9},precision:0},grid:{color:T.grid},title:{display:true,text:'Personas',color:T.txt,font:{size:10}}}
      }
    },
    plugins:[semanas]
  };
}
function _rhgDibujar(D){
  if(_rhgChart){_rhgChart.destroy();_rhgChart=null;}
  const cv=document.getElementById('rhgChart');
  if(!cv||typeof Chart==='undefined')return;
  _rhgChart=new Chart(cv,_rhgConfig(D,false));
}
// Imagen del gráfico con fondo blanco, para el PDF
function _rhgImagenClara(D){
  if(typeof Chart==='undefined')return'';
  const cv=document.createElement('canvas');
  const alto=_rhgVista==='cargo'?600:520;
  cv.width=1500;cv.height=alto;
  cv.style.cssText=`position:fixed;left:-99999px;top:0;width:1500px;height:${alto}px`;
  document.body.appendChild(cv);
  let img='';
  try{const ch=new Chart(cv,_rhgConfig(D,true));img=ch.toBase64Image('image/png');ch.destroy();}
  finally{cv.remove();}
  return img;
}

// ── Filtros ──
function _rhgSet(k,v){
  if(k==='desde'){if(!v)return;_rhgDesde=v;if(_rhgHasta<v)_rhgHasta=_rosterAddDays(v,34);}
  else if(k==='hasta'){if(!v)return;_rhgHasta=v<_rhgDesde?_rhgDesde:v;}
  else if(k==='guardia')_rhgGuardia=v;
  rRosterHistograma();
}
function _rhgMover(n){_rhgRango();_rhgDesde=_rosterAddDays(_rhgDesde,n);_rhgHasta=_rosterAddDays(_rhgHasta,n);rRosterHistograma();}
function _rhgSemanas(n){_rhgDesde=_rhgLunesHoy();_rhgHasta=_rosterAddDays(_rhgDesde,n*7-1);rRosterHistograma();}
function _rhgMarcar(c){
  if(c==null)_rhgCargos.clear();
  else if(_rhgCargos.has(c))_rhgCargos.delete(c);
  else _rhgCargos.add(c);
  rRosterHistograma();
}
function _rhgOpenCargos(){
  if(_rhgDropEl){_rhgDropEl._cerrar();return;}
  const div=document.createElement('div');
  div.style.cssText='position:fixed;z-index:99990;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:.4rem .35rem;box-shadow:0 8px 32px rgba(0,0,0,.55);width:280px;max-height:340px;overflow-y:auto;font-family:inherit';
  const pintar=()=>{
    const lista=[...new Set([..._rhgCargos,...(_rhgUlt?_rhgUlt.cargos:[])])].sort((a,b)=>a.localeCompare(b,'es'));
    const fila=(txt,on,ix)=>`<div data-ix="${ix}" style="display:flex;align-items:center;gap:9px;padding:.28rem .45rem;border-radius:6px;cursor:pointer;font-size:.72rem;${on&&ix>=0?'background:rgba(6,182,212,.12);color:#06b6d4;font-weight:700':'color:var(--text);font-weight:500'}">
      <input type="checkbox" ${on?'checked':''} tabindex="-1" style="flex:0 0 15px;width:15px;height:15px;margin:0;pointer-events:none;accent-color:#06b6d4">
      <span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${_rhgEsc(txt)}">${_rhgEsc(txt)}</span></div>`;
    div.innerHTML=`<div style="border-bottom:1px solid var(--border);padding-bottom:.25rem;margin-bottom:.2rem">${fila('Todos los cargos',!_rhgCargos.size,-1)}</div>`
      +lista.map((c,i)=>fila(c,_rhgCargos.has(c),i)).join('');
    div.querySelectorAll('[data-ix]').forEach(el=>{el.onclick=()=>{
      const i=+el.dataset.ix,y=div.scrollTop;
      _rhgMarcar(i<0?null:lista[i]);pintar();div.scrollTop=y;
    };});
  };
  const fuera=e=>{if(!div.contains(e.target)&&!e.target.closest('#rhgCargoBtn'))div._cerrar();};
  div._cerrar=()=>{div.remove();_rhgDropEl=null;document.removeEventListener('click',fuera,true);};
  pintar();
  document.body.appendChild(div);_rhgDropEl=div;
  const b=document.getElementById('rhgCargoBtn');
  const r=b?b.getBoundingClientRect():{top:100,left:100,bottom:130};
  const alto=div.offsetHeight;
  div.style.left=Math.max(5,Math.min(r.left,window.innerWidth-285))+'px';
  div.style.top=(r.bottom+4+alto>window.innerHeight?Math.max(5,r.top-alto-4):r.bottom+4)+'px';
  document.addEventListener('click',fuera,true);
}

// ── Excel con fórmulas y gráficos de Excel ──
// La librería de Excel del sistema no crea gráficos, así que el .xlsx se arma
// aquí directamente (XML + zip sin comprimir). Los gráficos son de Excel y leen
// las celdas: si se cambia un número en la hoja, el gráfico y los promedios se
// actualizan solos.
//  · Hoja "Por día": una fila por día; En obra = Turno día + Turno noche
//    (fórmula); al pie Promedio, Máximo y Mínimo; gráfico de barras apiladas
//    con el total encima.
//  · Hoja "Por semana": días, promedios, máximo y mínimo con fórmulas sobre las
//    filas de esa semana en "Por día", y su gráfico.
const _rhgX=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const _rhgCol=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
const _rhgSerial=iso=>{const[y,m,d]=iso.split('-').map(Number);return(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/864e5;};

// Celda: {v, f (fórmula), s (estilo), t:'s' texto}
function _rhgCelda(ref,c){
  if(c==null)return'';
  if(typeof c!=='object')c={v:c};
  const s=c.s?` s="${c.s}"`:'';
  if(c.t==='s'||(typeof c.v==='string'&&!c.f))return`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${_rhgX(c.v)}</t></is></c>`;
  const v=c.v==null||c.v===''||!isFinite(c.v)?'':`<v>${+(+c.v).toFixed(6)}</v>`;
  return`<c r="${ref}"${s}>${c.f?`<f>${_rhgX(c.f)}</f>`:''}${v}</c>`;
}
function _rhgHoja(filas,anchos,congelar,conDibujo){
  const rows=filas.map((fila,i)=>fila?`<row r="${i+1}">${fila.map((c,j)=>_rhgCelda(_rhgCol(j)+(i+1),c)).join('')}</row>`:'').join('');
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${congelar}" topLeftCell="A${congelar+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${anchos.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rows}</sheetData>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" paperSize="9" fitToHeight="0"/>
${conDibujo?'<drawing r:id="rId1"/>':''}
</worksheet>`;
}

// Gráfico de Excel: barras apiladas + (opcional) el total como etiqueta encima
function _rhgGrafXml(o){
  const hoja=`'${o.hoja}'`;
  const ref=(col,r0,r1)=>`${hoja}!$${col}$${r0}:$${col}$${r1}`;
  const n=o.r1-o.r0+1;
  const cache=(vals,fmt)=>`<c:numCache>${fmt?`<c:formatCode>${fmt}</c:formatCode>`:''}<c:ptCount val="${n}"/>${vals.map((v,i)=>`<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache>`;
  const cat=o.cat.tipo==='num'
    ?`<c:cat><c:numRef><c:f>${ref(o.cat.col,o.r0,o.r1)}</c:f>${cache(o.cat.vals,o.cat.fmt)}</c:numRef></c:cat>`
    :`<c:cat><c:strRef><c:f>${ref(o.cat.col,o.r0,o.r1)}</c:f><c:strCache><c:ptCount val="${n}"/>${o.cat.vals.map((v,i)=>`<c:pt idx="${i}"><c:v>${_rhgX(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  const tx=s=>`<c:tx><c:strRef><c:f>${hoja}!$${s.col}$${o.rh}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${_rhgX(s.nom)}</c:v></c:pt></c:strCache></c:strRef></c:tx>`;
  const val=s=>`<c:val><c:numRef><c:f>${ref(s.col,o.r0,o.r1)}</c:f>${cache(s.vals,s.fmt||'General')}</c:numRef></c:val>`;
  const txt=(sz,b,col)=>`<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b?1:0}"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr>`;
  const sinEtq='<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/>';
  const barras=o.barras.map((s,i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${tx(s)}
    <c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${cat}${val(s)}</c:ser>`).join('');
  const k=o.barras.length;
  const linea=o.total?`<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>
    <c:ser><c:idx val="${k}"/><c:order val="${k}"/>${tx(o.total)}<c:spPr><a:ln><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>
    <c:dLbls><c:numFmt formatCode="${o.total.fmt||'General'}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txt(900,true,'0F172A')}<c:dLblPos val="t"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>
    ${cat}${val(o.total)}<c:smooth val="0"/></c:ser>
    <c:marker val="1"/><c:axId val="5001"/><c:axId val="5002"/></c:lineChart>`:'';
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<c:roundedCorners val="0"/>
<c:chart>
<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1300" b="1"/></a:pPr><a:r><a:rPr lang="es-PE" sz="1300" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:rPr><a:t>${_rhgX(o.titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:autoTitleDeleted val="0"/>
<c:plotArea><c:layout/>
<c:barChart><c:barDir val="col"/><c:grouping val="${o.agrupado?'clustered':'stacked'}"/><c:varyColors val="0"/>${barras}
<c:gapWidth val="${o.agrupado?70:45}"/><c:overlap val="${o.agrupado?0:100}"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>
${linea}
<c:catAx><c:axId val="5001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>
<c:numFmt formatCode="${o.cat.ejeFmt||'General'}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>
<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill></a:ln></c:spPr>${txt(800,false,'334155')}
<c:crossAx val="5002"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
<c:valAx><c:axId val="5002"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="0"/><c:axPos val="l"/>
<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>
<c:title><c:tx><c:rich><a:bodyPr rot="-5400000" vert="horz"/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900" b="0"/></a:pPr><a:r><a:rPr lang="es-PE" sz="900" b="0"><a:solidFill><a:srgbClr val="475569"/></a:solidFill></a:rPr><a:t>Personas</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:numFmt formatCode="0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>
<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txt(800,false,'334155')}
<c:crossAx val="5001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>
<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></c:spPr>
</c:plotArea>
<c:legend><c:legendPos val="b"/>${o.total?`<c:legendEntry><c:idx val="${k}"/><c:delete val="1"/></c:legendEntry>`:''}<c:overlay val="0"/>${txt(900,false,'334155')}</c:legend>
<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>
</c:chart>
<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></c:spPr>
</c:chartSpace>`;
}
function _rhgDibujoXml(c0,r0,c1,r1){
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
<xdr:twoCellAnchor editAs="oneCell">
<xdr:from><xdr:col>${c0}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
<xdr:to><xdr:col>${c1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Gráfico 1"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></a:graphicData></a:graphic>
</xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>
</xdr:wsDr>`;
}

// Zip sin comprimir (método "store"): lo que Excel necesita y nada más
const _rhgCrcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function _rhgCrc(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=_rhgCrcT[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
function _rhgZip(archivos){
  const enc=new TextEncoder(),partes=[],central=[];let off=0;
  const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
  archivos.forEach(([nom,txt])=>{
    const nb=enc.encode(nom),db=enc.encode(txt),crc=_rhgCrc(db);
    const comun=[...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(db.length),...u32(db.length),...u16(nb.length),...u16(0)];
    const loc=new Uint8Array([...u32(0x04034b50),...comun]);
    partes.push(loc,nb,db);
    central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...comun,...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);
    off+=loc.length+nb.length+db.length;
  });
  const tamC=central.reduce((s,b)=>s+b.length,0);
  const fin=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(archivos.length),...u16(archivos.length),...u32(tamC),...u32(off),...u16(0)]);
  const todo=[...partes,...central,fin],out=new Uint8Array(todo.reduce((s,b)=>s+b.length,0));
  let p=0;todo.forEach(b=>{out.set(b,p);p+=b.length;});
  return out;
}

// Estilos: 1 encabezado · 2 fecha · 3 número · 4 total con decimal · 5 título
// 6 subtítulo · 7 texto · 8 etiqueta de total · 9 En obra (negrita) · 10 decimal
const _RHG_ESTILOS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts>
<fonts count="5"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF0F172A"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="165" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="1" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

// Arma el libro completo; devuelve los bytes del .xlsx
function _rhgXlsxBytes(D){
  const tit=`HISTOGRAMA DE PERSONAL EN OBRA (PROGRAMADO) — ${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])}`;
  const sub=`${_rhgFiltroTxt()} · Según el Roster de Guardias, no es la asistencia real · Turno día incluye DLT y A5`;
  const H1='Por día',H2='Por semana',q=h=>`'${h}'`;
  // ── Por día: título (1), filtro (2), encabezado (3), datos desde la fila 4
  const R0=4,R1=R0+D.filas.length-1;
  const prom=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const col=k=>D.filas.map(f=>f[k]);
  const pie=(lbl,fn,F)=>[{v:lbl,s:8},{v:'',s:8},{v:'',s:8},
    ...[['D','dia'],['E','noche'],['F','obra'],['G','libre'],['H','aus']].map(([c,k])=>({f:`${F}(${c}${R0}:${c}${R1})`,v:fn(col(k)),s:4}))];
  const dia=[[{v:tit,s:5}],[{v:sub,s:6}],
    ['Fecha','Día','Semana','Turno día','Turno noche','En obra','Día libre','Ausencias'].map(v=>({v,s:1})),
    ...D.filas.map((f,i)=>{const r=R0+i;return[{v:_rhgSerial(f.fecha),s:2},{v:_DN[f.dow],s:7},{v:f.sem,s:3},{v:f.dia,s:3},{v:f.noche,s:3},
      {f:`D${r}+E${r}`,v:f.obra,s:9},{v:f.libre,s:3},{v:f.aus,s:3}];}),
    pie('Promedio',prom,'AVERAGE'),pie('Máximo',a=>Math.max(...a),'MAX'),pie('Mínimo',a=>Math.min(...a),'MIN')];
  // ── Por semana: fórmulas sobre las filas de cada semana en "Por día"
  const S0=4;
  const sem=[[{v:tit,s:5}],[{v:sub,s:6}],
    ['Semana','Desde','Hasta','Días','Prom. turno día','Prom. turno noche','Prom. en obra','Máximo','Mínimo'].map(v=>({v,s:1})),
    ...D.semanas.map(s=>{
      const a=R0+D.filas.indexOf(s.filas[0]),b=a+s.n-1,rg=c=>`${q(H1)}!${c}${a}:${c}${b}`;
      return[{v:'Sem '+s.sem,s:7},{v:_rhgSerial(s.desde),s:2},{v:_rhgSerial(s.hasta),s:2},{f:`COUNT(${rg('A')})`,v:s.n,s:3},
        {f:`AVERAGE(${rg('D')})`,v:s.promDia,s:10},{f:`AVERAGE(${rg('E')})`,v:s.promNoche,s:10},{f:`AVERAGE(${rg('F')})`,v:s.prom,s:4},
        {f:`MAX(${rg('F')})`,v:s.max,s:3},{f:`MIN(${rg('F')})`,v:s.min,s:3}];
    })];
  const W1=S0+D.semanas.length-1;
  // ── Gráficos: al costado de cada tabla
  const g1=_rhgGrafXml({hoja:H1,titulo:'Personal en obra por día',rh:3,r0:R0,r1:R1,
    cat:{tipo:'num',col:'A',vals:D.filas.map(f=>_rhgSerial(f.fecha)),fmt:'dd/mm/yyyy',ejeFmt:'dd/mm'},
    barras:[{nom:'Turno día',col:'D',color:'10B981',vals:col('dia')},{nom:'Turno noche',col:'E',color:'818CF8',vals:col('noche')}],
    total:{nom:'En obra',col:'F',vals:col('obra')}});
  const g2=_rhgGrafXml({hoja:H2,titulo:'Promedio de personal en obra por semana',rh:3,r0:S0,r1:W1,
    cat:{tipo:'str',col:'A',vals:D.semanas.map(s=>'Sem '+s.sem)},
    barras:[{nom:'Prom. turno día',col:'E',color:'10B981',vals:D.semanas.map(s=>+s.promDia.toFixed(6)),fmt:'0.0'},{nom:'Prom. turno noche',col:'F',color:'818CF8',vals:D.semanas.map(s=>+s.promNoche.toFixed(6)),fmt:'0.0'}],
    total:{nom:'Prom. en obra',col:'G',vals:D.semanas.map(s=>+s.prom.toFixed(6)),fmt:'0.0'}});
  const anchoG=Math.max(14,Math.min(30,Math.ceil(D.filas.length*0.55)));
  // ── Por cargo (solo en esa vista): dos columnas por cargo, día y noche; el
  // total del día es la suma de la fila. Gráfico con barras lado a lado (Excel
  // no tiene barras agrupadas y apiladas a la vez).
  const conCargo=_rhgVista==='cargo'&&D.resGrupos.length>0;
  let hoja3=null,g3=null,ancho3=null,dib3=null;
  if(conCargo){
    const H3='Por cargo',G=D.resGrupos,nc=2+G.length*2,cT=_rhgCol(nc);
    const enc=['Fecha','Día',...G.flatMap(r=>[r.grupo+' · día',r.grupo+' · noche']),'Total en obra'].map(v=>({v,s:1}));
    const datos=D.filas.map((f,i)=>{const r=R0+i;return[{v:_rhgSerial(f.fecha),s:2},{v:_DN[f.dow],s:7},
      ...G.flatMap(g=>[{v:f.g[g.grupo].dia,s:3},{v:f.g[g.grupo].noche,s:3}]),{f:`SUM(C${r}:${_rhgCol(nc-1)}${r})`,v:f.obra,s:9}];});
    const pie3=(lbl,fn,F)=>[{v:lbl,s:8},{v:'',s:8},...Array.from({length:G.length*2+1},(_,k)=>{const c=_rhgCol(2+k);
      const vals=D.filas.map(f=>k===G.length*2?f.obra:f.g[G[k>>1].grupo][k%2?'noche':'dia']);
      return{f:`${F}(${c}${R0}:${c}${R1})`,v:fn(vals),s:4};})];
    const notaOtros=D.grupos.includes(_RHG_OTROS)?' · OTROS = '+G[G.length-1].cargos.join(', '):'';
    hoja3=[[{v:tit,s:5}],[{v:sub+notaOtros,s:6}],enc,...datos,pie3('Promedio',prom,'AVERAGE'),pie3('Máximo',a=>Math.max(...a),'MAX')];
    ancho3=[12,7,...G.flatMap(()=>[11,11]),12];
    g3=_rhgGrafXml({hoja:H3,titulo:'Personal en obra por día y cargo (color fuerte = día, claro = noche)',rh:3,r0:R0,r1:R1,agrupado:true,
      cat:{tipo:'num',col:'A',vals:D.filas.map(f=>_rhgSerial(f.fecha)),fmt:'dd/mm/yyyy',ejeFmt:'dd/mm'},
      barras:G.flatMap((g,k)=>[
        {nom:g.grupo+' · día',col:_rhgCol(2+k*2),color:g.color.slice(1).toUpperCase(),vals:D.filas.map(f=>f.g[g.grupo].dia)},
        {nom:g.grupo+' · noche',col:_rhgCol(3+k*2),color:_rhgClaro(g.color,.55).slice(1).toUpperCase(),vals:D.filas.map(f=>f.g[g.grupo].noche)}])});
    dib3=_rhgDibujoXml(0,R1+3,Math.max(16,Math.min(40,Math.ceil(D.filas.length*G.length*0.12))),R1+3+26);
  }
  const NS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rel=(id,tipo,dest)=>`<Relationship Id="${id}" Type="${NS}/${tipo}" Target="${dest}"/>`;
  const rels=x=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${x}</Relationships>`;
  const ov=(p,t)=>`<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-${t}"/>`;
  return _rhgZip([
    ['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
${ov('xl/workbook.xml','officedocument.spreadsheetml.sheet.main+xml')}${ov('xl/worksheets/sheet1.xml','officedocument.spreadsheetml.worksheet+xml')}${ov('xl/worksheets/sheet2.xml','officedocument.spreadsheetml.worksheet+xml')}
${ov('xl/styles.xml','officedocument.spreadsheetml.styles+xml')}${ov('xl/drawings/drawing1.xml','officedocument.drawing+xml')}${ov('xl/drawings/drawing2.xml','officedocument.drawing+xml')}
${ov('xl/charts/chart1.xml','officedocument.drawingml.chart+xml')}${ov('xl/charts/chart2.xml','officedocument.drawingml.chart+xml')}${conCargo?ov('xl/worksheets/sheet3.xml','officedocument.spreadsheetml.worksheet+xml')+ov('xl/drawings/drawing3.xml','officedocument.drawing+xml')+ov('xl/charts/chart3.xml','officedocument.drawingml.chart+xml'):''}</Types>`],
    ['_rels/.rels',rels(rel('rId1','officeDocument','xl/workbook.xml'))],
    ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS}"><bookViews><workbookView/></bookViews>
<sheets><sheet name="${H1}" sheetId="1" r:id="rId1"/><sheet name="${H2}" sheetId="2" r:id="rId2"/>${conCargo?'<sheet name="Por cargo" sheetId="3" r:id="rId4"/>':''}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels',rels(rel('rId1','worksheet','worksheets/sheet1.xml')+rel('rId2','worksheet','worksheets/sheet2.xml')+rel('rId3','styles','styles.xml')+(conCargo?rel('rId4','worksheet','worksheets/sheet3.xml'):''))],
    ['xl/styles.xml',_RHG_ESTILOS],
    ['xl/worksheets/sheet1.xml',_rhgHoja(dia,[12,7,9,11,12,11,10,11],3,true)],
    ['xl/worksheets/sheet2.xml',_rhgHoja(sem,[11,12,12,7,14,15,14,10,10],3,true)],
    ['xl/worksheets/_rels/sheet1.xml.rels',rels(rel('rId1','drawing','../drawings/drawing1.xml'))],
    ['xl/worksheets/_rels/sheet2.xml.rels',rels(rel('rId1','drawing','../drawings/drawing2.xml'))],
    ['xl/drawings/drawing1.xml',_rhgDibujoXml(9,2,9+anchoG,26)],
    ['xl/drawings/drawing2.xml',_rhgDibujoXml(10,2,10+Math.max(12,Math.min(24,D.semanas.length*3)),24)],
    ['xl/drawings/_rels/drawing1.xml.rels',rels(rel('rId1','chart','../charts/chart1.xml'))],
    ['xl/drawings/_rels/drawing2.xml.rels',rels(rel('rId1','chart','../charts/chart2.xml'))],
    ['xl/charts/chart1.xml',g1],
    ['xl/charts/chart2.xml',g2],
    ...(conCargo?[
      ['xl/worksheets/sheet3.xml',_rhgHoja(hoja3,ancho3,3,true)],
      ['xl/worksheets/_rels/sheet3.xml.rels',rels(rel('rId1','drawing','../drawings/drawing3.xml'))],
      ['xl/drawings/drawing3.xml',dib3],
      ['xl/drawings/_rels/drawing3.xml.rels',rels(rel('rId1','chart','../charts/chart3.xml'))],
      ['xl/charts/chart3.xml',g3]]:[])
  ]);
}
function _rhgExcel(){
  const D=_rhgUlt||_rhgDatos();
  const bytes=_rhgXlsxBytes(D);
  const nombre=`histograma_personal_${D.dias[0]}_${D.dias[D.dias.length-1]}.xlsx`;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const a=document.createElement('a');a.href=url;a.download=nombre;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  if(typeof toast==='function')toast('✓ Excel descargado: '+nombre);
}

// ── PDF: el gráfico como imagen y el resumen por semana, A4 horizontal ──
function _rhgPdf(){
  const D=_rhgUlt||_rhgDatos();
  const img=_rhgImagenClara(D);
  const filas=D.semanas.map(s=>`<tr><td>Sem ${s.sem}</td><td>${_rosterFmt(s.desde)} – ${_rosterFmt(s.hasta)}</td><td>${_rhgF1(s.promDia)}</td><td>${_rhgF1(s.promNoche)}</td><td><b>${_rhgF1(s.prom)}</b></td><td>${s.max}</td><td>${s.min}</td></tr>`).join('');
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Histograma de personal</title><style>
    @page{size:A4 landscape;margin:10mm}
    body{font-family:Arial,sans-serif;color:#0f172a;margin:0}
    h1{font-size:16px;margin:0 0 2px}.sub{font-size:10px;color:#475569;margin-bottom:8px}
    .graf{background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:6px;margin-bottom:8px}.graf img{width:100%;display:block}
    table{border-collapse:collapse;width:100%;font-size:10px}th,td{border:1px solid #cbd5e1;padding:3px 6px;text-align:right}
    th{background:#e2e8f0;text-transform:uppercase;font-size:9px}td:nth-child(-n+2),th:nth-child(-n+2){text-align:left}
  </style></head><body>
    <h1>Histograma de personal en obra${_rhgVista==='cargo'?' por cargo':''} (programado)</h1>
    <div class="sub">${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])} · ${_rhgEsc(_rhgFiltroTxt())} · Promedio ${_rhgF1(D.prom)} personas/día · Máximo ${D.max?D.max.obra:'—'} · Mínimo ${D.min?D.min.obra:'—'}${_rhgVista==='cargo'?' · Cada barra es un cargo: color fuerte = turno día, claro = turno noche':''}</div>
    ${img?`<div class="graf"><img src="${img}"></div>`:''}
    ${_rhgVista==='cargo'?`<div style="margin-bottom:8px">${_rhgTablaCargos(D,true)}</div>`:''}
    <table><thead><tr><th>Semana</th><th>Fechas</th><th>Prom. turno día</th><th>Prom. turno noche</th><th>Prom. en obra</th><th>Máximo</th><th>Mínimo</th></tr></thead><tbody>${filas}</tbody></table>
  </body></html>`;
  const w=window.open('','_blank');
  if(!w){toast('Active ventanas emergentes',true);return;}
  w.document.write(html);w.document.close();w.focus();setTimeout(()=>w.print(),600);
}
