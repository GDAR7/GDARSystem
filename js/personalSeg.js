// ══ PERSONAL / RR.HH. · PESTAÑA SEGUIMIENTO Y MENÚS ══════════════════════════
// Qué licencias internas, EMO e ISEM están vencidos, por vencer, vigentes o sin
// registrar. Lee lo que cargó js/personalDocs.js; aquí no se guarda nada.
//  · Solo cuenta trabajadores que no están Inactivos
//  · La licencia se pide a operadores y conductores; EMO e ISEM, a todos

const _PS_CON_LIC=['Operador LA','Operador LB','Conductor VM'];
const _PS_K={
  ven:{l:'Vencidos',c:'#ef4444',s:'renovar ya'},
  por:{l:'Por vencer',c:'#f59e0b',s:'en '+_PD_AVISO+' días o menos'},
  ok:{l:'Vigentes',c:'#10b981',s:'al día'},
  no:{l:'Falta registrar',c:'#94a3b8',s:'sin documento o sin caducidad'}};
let _perVista='lista';
let _psF={k:'',tipo:'',proy:'',busq:''};   // k '' = vencidos y por vencer

// Una fila por documento, y una por cada documento que falta
function _psFilas(){
  const R=[];
  DB.personal.forEach(p=>{
    if(p.est==='Inactivo')return;
    ['LIC','EMO','ISEM'].forEach(t=>{
      const L=_pdDe(p.id,t);
      L.forEach(x=>{const e=_pdEstado(x);R.push({p,t,x,k:e==='sf'?'no':e,dias:x.caducidad?_pdDias(x.caducidad):null});});
      if(!L.length&&(t!=='LIC'||_PS_CON_LIC.includes(p.cat)))R.push({p,t,x:null,k:'no',dias:null});
    });
  });
  return R;
}
// Filtros de tipo, proyecto y búsqueda; las tarjetas se cuentan sobre esto
function _psBase(){
  const b=_pdNorm(_psF.busq);
  return _psFilas().filter(r=>(!_psF.tipo||r.t===_psF.tipo)&&(!_psF.proy||r.p.proy===_psF.proy)
    &&(!b||_pdNorm([r.p.dni,r.p.ape,r.p.nom,r.p.cargo,r.x&&r.x.licencia].join(' ')).includes(b)));
}
const _psOrden=(a,b)=>(a.dias==null)-(b.dias==null)||a.dias-b.dias||String(a.p.ape).localeCompare(String(b.p.ape));
const _psVer=B=>B.filter(r=>_psF.k?r.k===_psF.k:r.k==='ven'||r.k==='por').sort(_psOrden);
const _psTitulo=()=>_psF.k?_PS_K[_psF.k].l:'Vencidos y por vencer';
const _psPlazo=r=>!r.x?'No registrado':r.dias==null?'Sin fecha de caducidad':r.dias<0?'Vencido hace '+-r.dias+(r.dias===-1?' día':' días'):r.dias===0?'Vence hoy':'Vence en '+r.dias+(r.dias===1?' día':' días');
const _psDoc=r=>r.t==='LIC'?'Licencia'+(r.x?' · '+(r.x.licencia||'')+(r.x.categoria?' ('+r.x.categoria+')':''):' interna'):r.t;

function _perVer(v){
  _perVista=v;
  [['lista','perVLista','perVTab0'],['seg','perVSeg','perVTab1']].forEach(([k,c,t])=>{
    const a=document.getElementById(c),b=document.getElementById(t);
    if(a)a.style.display=k===v?'':'none';
    if(b)b.classList.toggle('eq-tab-act',k===v);
  });
  _psPintar();
}
function _psPon(k,v){_psF[k]=k==='k'&&_psF.k===v?'':v;_psPintar();}
function _psEditar(id){openPersonalEdit(id);perGoTab(2);}

function _psPintar(){
  const n=document.getElementById('perVNum');
  if(n){const u=_pdDatos?_psFilas().filter(r=>r.k==='ven'||r.k==='por'):[];n.textContent=u.length||'';n.style.display=u.length?'':'none';n.style.background=u.some(r=>r.k==='ven')?'#ef4444':'#b45309';}
  if(_perVista!=='seg')return;
  const c=document.getElementById('psCuerpo'),K=document.getElementById('psKpis');if(!c||!K)return;
  const s=document.getElementById('psProy');
  if(s&&s.options.length<=1)s.innerHTML='<option value="">— Todos los proyectos —</option>'+[...new Set(DB.personal.map(p=>p.proy).filter(Boolean))].sort().map(x=>`<option value="${_pdH(x)}">${_pdH(x)}</option>`).join('');
  if(!_pdDatos||_pdFalta||_pdError){K.innerHTML='';c.innerHTML=`<div style="padding:1.5rem;text-align:center;font-size:.8rem;color:${_pdFalta||_pdError?'#f87171':'var(--muted2)'}">${_pdFalta?'⚠ '+_pdSql:_pdError?'⚠ No se pudieron leer los documentos. <a href="#" onclick="_pdRefrescar();return false" style="color:#60a5fa">Reintentar</a>':'Leyendo documentos…'}</div>`;return;}
  const B=_psBase(), V=_psVer(B);
  K.innerHTML=Object.entries(_PS_K).map(([k,q])=>{
    const L=B.filter(r=>r.k===k), on=_psF.k===k;
    return`<button type="button" onclick="_psPon('k','${k}')" aria-pressed="${on}" title="Ver solo: ${q.l}" style="flex:1;min-width:150px;text-align:left;cursor:pointer;font-family:inherit;border:2px solid ${q.c};border-radius:9px;padding:.5rem .75rem;background:${on?q.c+'2b':'var(--panel2)'}">
      <div style="font-size:.66rem;font-weight:700;text-transform:uppercase;color:var(--muted2)">${q.l}</div>
      <div style="font-size:1.4rem;font-weight:900;color:${q.c}">${L.length}</div>
      <div style="font-size:.64rem;color:var(--muted2)">${L.length?['LIC','EMO','ISEM'].map(t=>[t,L.filter(r=>r.t===t).length]).filter(x=>x[1]).map(x=>x[0]+' '+x[1]).join(' · '):q.s}</div></button>`;
  }).join('');
  const falta=B.filter(r=>r.k==='no').length;
  c.innerHTML=`<div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.5rem;font-size:.78rem"><b>${_psTitulo()}</b><span style="color:var(--muted2)">${V.length} documento${V.length===1?'':'s'}</span>${_psF.k?`<button onclick="_psPon('k','')" class="btn btn-out btn-sm">✕ Quitar filtro</button>`:''}</div>`
    +(V.length?`<div class="tbl-wrap"><table><thead><tr><th>DNI</th><th>Apellidos y Nombres</th><th>Cargo</th><th>Proyecto</th><th>Documento</th><th>Emisión</th><th>Caducidad</th><th>Plazo</th><th>Restricciones</th><th></th></tr></thead><tbody>${V.map(r=>{
      const q=_PS_K[r.k].c;
      return`<tr><td class="mono">${_pdH(r.p.dni)}</td><td><strong>${_pdH(r.p.ape)}, ${_pdH(r.p.nom)}</strong></td><td>${_pdH(r.p.cargo)}</td><td class="mono" style="font-size:.73rem;color:#a78bfa">${_pdH(r.p.proy||'—')}</td>
        <td><b style="color:${_PD_TIPOS[r.t].c}">${_pdH(_psDoc(r))}</b></td><td class="mono">${_pdDMY(r.x&&r.x.emision)}</td><td class="mono">${_pdDMY(r.x&&r.x.caducidad)}</td>
        <td><span style="font-size:.7rem;font-weight:700;white-space:nowrap;color:${q};border:1px solid ${q};background:${q}1f;border-radius:5px;padding:.1rem .45rem">${_psPlazo(r)}</span></td>
        <td style="max-width:180px;font-size:.75rem;color:var(--muted2)">${_pdH(r.x&&r.x.restricciones||'—')}</td>
        <td><button class="btn btn-sm" title="Abrir sus documentos" style="background:rgba(245,158,11,.15);border:1px solid #f59e0b60;color:#f59e0b" onclick="_psEditar(${r.p.id})">✏️</button></td></tr>`;}).join('')}</tbody></table></div>`
    :`<div style="padding:1.4rem;text-align:center;font-size:.8rem;color:var(--muted2)">${_psF.k?'No hay documentos en este grupo.':'No hay documentos vencidos ni por vencer.'+(falta?' Faltan registrar '+falta+': pulse la tarjeta «Falta registrar» para verlos.':'')}</div>`);
}

// ── Exportar el seguimiento (lo que se ve en pantalla) ───────────────────────
const _PS_CAB=['N°','DNI','APELLIDOS Y NOMBRES','CARGO','PROYECTO','DOCUMENTO','EMISIÓN','CADUCIDAD','PLAZO','RESTRICCIONES'];
const _psDatos=()=>_psVer(_psBase()).map((r,i)=>({k:r.k,v:[i+1,r.p.dni||'',r.p.ape+', '+r.p.nom,r.p.cargo||'',r.p.proy||'',_psDoc(r),r.x&&r.x.emision?_pdDMY(r.x.emision):'',r.x&&r.x.caducidad?_pdDMY(r.x.caducidad):'',_psPlazo(r),r.x&&r.x.restricciones||'']}));
const _psSub=()=>[_psTitulo(),_psF.tipo&&_PD_TIPOS[_psF.tipo].l,_psF.proy&&'Proyecto '+_psF.proy,_psF.busq&&'Búsqueda "'+_psF.busq+'"'].filter(Boolean).join(' · ');
const _PS_TINTA={ven:'B91C1C',por:'B45309',ok:'166534',no:'475569'};
function _psExcel(){
  const D=_pdDatos?_psDatos():[];if(!D.length){toast('No hay documentos en la lista para exportar',true);return;}
  const bo={style:'thin',color:{rgb:'94A3B8'}}, B={top:bo,bottom:bo,left:bo,right:bo}, n=_PS_CAB.length;
  const S=(v,s)=>({v,t:typeof v==='number'?'n':'s',s:{font:{sz:9,...(s||{}).font},fill:(s||{}).fill,alignment:{vertical:'center',wrapText:true,...(s||{}).al},border:B}});
  const azul={font:{bold:true,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'1E3A5F'}},al:{horizontal:'center'}}, llena=(v,s)=>[S(v,s),...Array(n-1).fill(S('',s))];
  const ws=XLSX.utils.aoa_to_sheet([llena('SEGUIMIENTO DE LICENCIAS INTERNAS, EMO E ISEM',azul),llena(_psSub()+' · al '+_pdDMY(today())+' · '+D.length+' documentos'),_PS_CAB.map(v=>S(v,azul)),
    ...D.map(r=>r.v.map((v,j)=>S(v,j===8?{font:{bold:true,color:{rgb:_PS_TINTA[r.k]}}}:null)))]);
  ws['!cols']=[5,10,34,24,13,28,11,11,22,28].map(w=>({wch:w}));
  ws['!merges']=[0,1].map(r=>({s:{r,c:0},e:{r,c:n-1}}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Seguimiento');
  XLSX.writeFile(wb,'Seguimiento_documentos_'+today().replace(/-/g,'')+'.xlsx');
}
function _psPdfHtml(D,logo){
  return`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Seguimiento de documentos</title><style>@page{size:A4 landscape;margin:1cm}body{font-family:Arial,sans-serif;color:#111;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}th{background:#1e3a5f;color:#fff;padding:4px 5px;font-size:8.5px;text-align:left}td{border:1px solid #cbd5e1;padding:3px 5px;font-size:9px}</style></head><body>
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #1e3a5f;padding-bottom:6px;margin-bottom:8px"><img src="${logo}" style="height:40px;object-fit:contain">
  <div style="text-align:center"><div style="font-size:14px;font-weight:900;color:#1e3a5f">SEGUIMIENTO DE LICENCIAS INTERNAS, EMO E ISEM</div><div style="font-size:9px;color:#475569">${_pdH(_psSub())}</div></div>
  <div style="text-align:right;font-size:9px;color:#475569">${_pdDMY(today())}<br><b>${D.length}</b> documentos</div></div>
  <table><thead><tr>${_PS_CAB.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${D.map(r=>`<tr>${r.v.map((v,j)=>`<td${j===8?` style="font-weight:700;white-space:nowrap;color:#${_PS_TINTA[r.k]}"`:j===2?' style="font-weight:700"':''}>${_pdH(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
}
function _psPdf(){
  const D=_pdDatos?_psDatos():[];if(!D.length){toast('No hay documentos en la lista para exportar',true);return;}
  const w=window.open('','_blank');if(!w){toast('Active ventanas emergentes',true);return;}
  w.document.write(_psPdfHtml(D,window.location.href.replace(/[^\/\\]+$/,'')+EMPRESA.logo));w.document.close();w.focus();setTimeout(()=>w.print(),400);
}

// ── Menús desplegables (Exportar y ⚙ Opciones) ───────────────────────────────
function _perMenu(id,ev){
  if(ev)ev.stopPropagation();
  const m=document.getElementById(id), abrir=m&&m.hidden;
  _perMenuCerrar();
  if(abrir){m.hidden=false;if(m.previousElementSibling)m.previousElementSibling.setAttribute('aria-expanded','true');}
}
function _perMenuCerrar(){document.querySelectorAll('.per-menu').forEach(m=>{m.hidden=true;if(m.previousElementSibling)m.previousElementSibling.setAttribute('aria-expanded','false');});}
document.addEventListener('click',_perMenuCerrar);
document.addEventListener('keydown',e=>{if(e.key==='Escape')_perMenuCerrar();});
