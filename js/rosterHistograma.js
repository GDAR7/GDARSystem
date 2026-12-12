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
    const f={fecha:d,dow:_rosterDia(d),sem:_rhgSemana(d),dia:0,noche:0,libre:0,aus:0};
    personas.forEach(p=>{
      const o=ovr.get((+p.id)+'|'+d);
      const t=o?o.tipo:_rosterTipoPersona(d,_rosterGetCfg(p.guardia),p.id);
      if(!t)return;
      if(t==='TN')f.noche++;
      else if(_ROSTER_OBRA.includes(t))f.dia++;
      else if(t==='D'||t==='DL')f.libre++;
      else if(_ROSTER_AUS.includes(t))f.aus++;
    });
    f.obra=f.dia+f.noche;
    return f;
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
  return{dias,filas,semanas,personas:personas.length,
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
        <span style="font-size:.78rem;font-weight:800;color:var(--text)">Personal en obra por día · ${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])}</span>
        <span style="font-size:.64rem;color:var(--muted)">Programado en el Roster · no es la asistencia real · Turno día incluye DLT y A5</span>
      </div>
      <div style="height:340px;position:relative;padding:.4rem .7rem .7rem"><canvas id="rhgChart"></canvas></div>
    </div>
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

// Gráfico: barras apiladas por día, líneas entre semanas y el total arriba
function _rhgDibujar(D){
  if(_rhgChart){_rhgChart.destroy();_rhgChart=null;}
  const cv=document.getElementById('rhgChart');
  if(!cv||typeof Chart==='undefined')return;
  const hoy=today();
  const semanas={
    id:'rhgSemanas',
    afterDatasetsDraw(ch){
      const{ctx,chartArea:a,scales:{x}}=ch;
      ctx.save();
      // total encima de cada barra (si caben)
      if(D.filas.length<=70){
        ctx.font='700 10px sans-serif';ctx.fillStyle='#cbd5e1';ctx.textAlign='center';
        const m=ch.getDatasetMeta(1);
        D.filas.forEach((f,i)=>{if(!f.obra||!m.data[i])return;ctx.fillText(f.obra,m.data[i].x,m.data[i].y-4);});
      }
      // separador de semana antes de cada lunes y su etiqueta
      ctx.font='700 10px sans-serif';ctx.textAlign='left';
      const paso=D.filas.length>1?x.getPixelForValue(1)-x.getPixelForValue(0):a.width;
      D.semanas.forEach((s,k)=>{
        const i=D.filas.indexOf(s.filas[0]);
        const xs=x.getPixelForValue(i)-paso/2;
        if(k>0){ctx.strokeStyle='rgba(148,163,184,.45)';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xs,a.top);ctx.lineTo(xs,a.bottom);ctx.stroke();ctx.setLineDash([]);}
        ctx.fillStyle='#f59e0b';
        ctx.fillText(`Sem ${s.sem} · prom ${_rhgF1(s.prom)}`,xs+4,a.top-20);
      });
      ctx.restore();
    }
  };
  _rhgChart=new Chart(cv,{
    type:'bar',
    data:{
      labels:D.filas.map(f=>[_rosterFmt(f.fecha),_DN[f.dow]]),
      datasets:[
        {label:'Turno día',data:D.filas.map(f=>f.dia),backgroundColor:_RHG_COL.dia+'CC',borderRadius:2,stack:'s'},
        {label:'Turno noche',data:D.filas.map(f=>f.noche),backgroundColor:_RHG_COL.noche+'CC',borderRadius:2,stack:'s'}
      ]
    },
    options:{
      responsive:true,maintainAspectRatio:false,animation:false,
      layout:{padding:{top:34}},
      plugins:{
        legend:{position:'bottom',labels:{color:'#8b93a7',font:{size:10},boxWidth:12}},
        tooltip:{callbacks:{
          title:it=>{const f=D.filas[it[0].dataIndex];return`${_DN[f.dow]} ${_rhgDMY(f.fecha)} · Sem ${f.sem}`;},
          footer:it=>{const f=D.filas[it[0].dataIndex];return`En obra: ${f.obra}\nDía libre: ${f.libre}\nAusencias: ${f.aus}`;}
        }}
      },
      scales:{
        x:{stacked:true,grid:{display:false},ticks:{color:c=>D.filas[c.index]&&D.filas[c.index].fecha===hoy?'#f59e0b':D.filas[c.index]&&D.filas[c.index].dow===0?'#f87171':'#8b93a7',font:{size:9},autoSkip:true,maxRotation:0}},
        y:{stacked:true,beginAtZero:true,grace:'8%',ticks:{color:'#8b93a7',font:{size:9},precision:0},grid:{color:'rgba(139,147,167,.12)'},title:{display:true,text:'Personas',color:'#8b93a7',font:{size:10}}}
      }
    },
    plugins:[semanas]
  });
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

// ── Excel: hoja por día y hoja por semana ──
function _rhgExcel(){
  const D=_rhgUlt||_rhgDatos();
  if(typeof XLSX==='undefined'){toast('Librería Excel no disponible',true);return;}
  const tit=`HISTOGRAMA DE PERSONAL (PROGRAMADO) — ${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])} — ${_rhgFiltroTxt()}`;
  const porDia=[[tit],['Fecha','Día','Semana','Turno día','Turno noche','En obra','Día libre','Ausencias'],
    ...D.filas.map(f=>[_rhgDMY(f.fecha),_DN[f.dow],f.sem,f.dia,f.noche,f.obra,f.libre,f.aus])];
  const porSem=[[tit],['Semana','Desde','Hasta','Días','Prom. turno día','Prom. turno noche','Prom. en obra','Máximo','Mínimo'],
    ...D.semanas.map(s=>[s.sem,_rhgDMY(s.desde),_rhgDMY(s.hasta),s.n,+s.promDia.toFixed(1),+s.promNoche.toFixed(1),+s.prom.toFixed(1),s.max,s.min])];
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(porDia),'Por día');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(porSem),'Por semana');
  XLSX.writeFile(wb,`histograma_personal_${D.dias[0]}_${D.dias[D.dias.length-1]}.xlsx`);
}

// ── PDF: el gráfico como imagen y el resumen por semana, A4 horizontal ──
function _rhgPdf(){
  const D=_rhgUlt||_rhgDatos();
  const img=_rhgChart?_rhgChart.toBase64Image():'';
  const filas=D.semanas.map(s=>`<tr><td>Sem ${s.sem}</td><td>${_rosterFmt(s.desde)} – ${_rosterFmt(s.hasta)}</td><td>${_rhgF1(s.promDia)}</td><td>${_rhgF1(s.promNoche)}</td><td><b>${_rhgF1(s.prom)}</b></td><td>${s.max}</td><td>${s.min}</td></tr>`).join('');
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Histograma de personal</title><style>
    @page{size:A4 landscape;margin:10mm}
    body{font-family:Arial,sans-serif;color:#0f172a;margin:0}
    h1{font-size:16px;margin:0 0 2px}.sub{font-size:10px;color:#475569;margin-bottom:8px}
    .graf{background:#0f172a;border-radius:6px;padding:6px;margin-bottom:8px}.graf img{width:100%;display:block}
    table{border-collapse:collapse;width:100%;font-size:10px}th,td{border:1px solid #cbd5e1;padding:3px 6px;text-align:right}
    th{background:#e2e8f0;text-transform:uppercase;font-size:9px}td:nth-child(-n+2),th:nth-child(-n+2){text-align:left}
  </style></head><body>
    <h1>Histograma de personal en obra (programado)</h1>
    <div class="sub">${_rhgDMY(D.dias[0])} al ${_rhgDMY(D.dias[D.dias.length-1])} · ${_rhgEsc(_rhgFiltroTxt())} · Promedio ${_rhgF1(D.prom)} personas/día · Máximo ${D.max?D.max.obra:'—'} · Mínimo ${D.min?D.min.obra:'—'}</div>
    ${img?`<div class="graf"><img src="${img}"></div>`:''}
    <table><thead><tr><th>Semana</th><th>Fechas</th><th>Prom. turno día</th><th>Prom. turno noche</th><th>Prom. en obra</th><th>Máximo</th><th>Mínimo</th></tr></thead><tbody>${filas}</tbody></table>
  </body></html>`;
  const w=window.open('','_blank');
  if(!w){toast('Active ventanas emergentes',true);return;}
  w.document.write(html);w.document.close();w.focus();setTimeout(()=>w.print(),600);
}
