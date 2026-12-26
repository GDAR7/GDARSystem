// ══ DASHBOARD ══
function rDash(){
  document.getElementById('dashSub').textContent=`Bienvenido, ${CU.nombre} · ${CU.cargo}`;
  const areas=CU.areas;
  const tF=DB.facturas.reduce((a,f)=>a+f.monto,0);
  const tC=DB.costos.reduce((a,c)=>a+c.monto,0);
  const kpis=[
    {l:'Personal Activo',v:DB.personal.filter(p=>p.est==='Activo').length,s:'Trabajadores',c:'#3b82f6',a:['administracion']},
    {l:'Equipos Operativos',v:`${DB.equipos.filter(e=>e.est==='Operativo').length}/${DB.equipos.length}`,s:'Flota activa',c:'#10b981',a:['controlEquipos','mantenimiento']},
    {l:'Facturado Total',v:fmt(tF),s:'Todas las facturas',c:'#a78bfa',a:['otros']},
    {l:'Costos del Mes',v:fmt(tC),s:'Egresos',c:'#ef4444',a:['otros']},
    {l:'Incidentes Abiertos',v:DB.incidentes.filter(i=>i.est!=='Cerrado').length,s:'Sin cerrar',c:'#ef4444',a:['seguridad']},
    {l:'Stock Items',v:Object.keys(getStock()).length,s:'Tipos en almacén',c:'#f97316',a:['almacenLogistica']},
    {l:'Mantenimientos OT',v:DB.mantenimientos.filter(m=>m.est!=='Completado').length,s:'Pendientes/en proceso',c:'#8b5cf6',a:['mantenimiento']},
    {l:'Actividades en Curso',v:DB.planner.filter(p=>p.est==='En Curso').length,s:'Del proyecto',c:'#10b981',a:['controlProyecto']},
  ].filter(k=>k.a.some(a=>areas.includes(a))||areas.length>3);
  document.getElementById('dashKpis').innerHTML=kpis.map(k=>`<div class="kpi" style="--kc:${k.c}"><div class="kpi-lbl">${k.l}</div><div class="kpi-val">${k.v}</div><div class="kpi-sub">${k.s}</div></div>`).join('');

  let cards='';
  if(areas.includes('controlEquipos')||areas.includes('mantenimiento')||areas.length>3){
    cards+=`<div class="card"><div class="card-head"><span class="card-title">🚜 Estado de Flota</span></div><div class="card-body">
      ${DB.equipos.map(e=>`<div class="stat-row" style="margin-bottom:.4rem;padding:.4rem .6rem;background:var(--panel2);border-radius:5px;"><span class="mono" style="color:var(--muted2);font-size:.72rem">${e.codigo}</span><strong style="margin-left:.4rem;font-size:.78rem">${e.nombre.split(' ').slice(0,3).join(' ')}</strong><span style="margin-left:auto">${bge(e.est)}</span></div>`).join('')}
    </div></div>`;
  }
  if(areas.includes('seguridad')||areas.length>3){
    cards+=`<div class="card"><div class="card-head"><span class="card-title">⛑️ Últimos Eventos Seg.</span></div><div class="card-body">
      ${DB.incidentes.slice(-3).reverse().map(i=>`<div class="stat-row" style="margin-bottom:.5rem;padding:.4rem .6rem;background:var(--panel2);border-radius:5px;"><strong style="font-size:.78rem">${i.tipo}</strong> · <span style="font-size:.74rem">${i.area}</span><span style="margin-left:auto">${bge(i.sev)}</span></div>`).join('')}
    </div></div>`;
  }
  if(areas.includes('controlProyecto')||areas.length>3){
    cards+=`<div class="card"><div class="card-head"><span class="card-title">📈 Avance Actividades</span></div><div class="card-body">
      ${DB.planner.map(a=>`<div style="margin-bottom:.7rem"><div class="stat-row" style="margin-bottom:.3rem"><strong style="font-size:.78rem">${a.nom}</strong><span style="margin-left:auto;font-family:'Roboto Mono',monospace;font-size:.72rem;color:var(--ctl)">${a.av}%</span></div><div class="prog-wrap"><div class="prog-bar" style="width:${a.av}%;background:${a.av>=80?'var(--ctl)':a.av>=40?'var(--ope)':'var(--seg)'}"></div></div></div>`).join('')}
    </div></div>`;
  }
  if(areas.includes('almacenLogistica')||areas.length>3){
    const totComb=DB.combustible.reduce((a,c)=>a+c.gal*c.precio,0);
    cards+=`<div class="card"><div class="card-head"><span class="card-title">⛽ Combustible del Mes</span></div><div class="card-body">
      <div class="stat-row" style="margin-bottom:.5rem"><span>Total Galones</span><strong style="margin-left:auto">${DB.combustible.reduce((a,c)=>a+c.gal,0)} gal</strong></div>
      <div class="stat-row"><span>Costo Total</span><strong style="margin-left:auto;color:var(--alm)">${fmt(totComb)}</strong></div>
    </div></div>`;
  }
  document.getElementById('dashCards').innerHTML=cards;
}

// ══ PERSONAL ══
let _perFiltered=[];

function rPersonal(){
  // Poblar selector de proyectos
  const selProy=document.getElementById('perFProy');
  if(selProy&&selProy.options.length<=1){
    const proyCodes=[...new Set(DB.personal.map(p=>p.proy).filter(Boolean))].sort();
    proyCodes.forEach(cod=>{
      const pr=DB.proyectos.find(x=>x.codigo===cod);
      const opt=document.createElement('option');
      opt.value=cod;opt.textContent=pr?`[${cod}] ${pr.nombre}`:cod;
      selProy.appendChild(opt);
    });
  }
  _perFiltrar();
  // Licencias, EMO e ISEM (js/personalDocs.js): llegan aparte y repintan la lista
  if(typeof _pdCargar==='function'&&!_pdDatos)_pdCargar().then(_perFiltrar);
}

let _perShowQr=localStorage.getItem('_perShowQr')==='1';
function _perToggleQr(){
  _perShowQr=!_perShowQr;
  localStorage.setItem('_perShowQr',_perShowQr?'1':'0');
  _perFiltrar();
}
function _perGetFiltros(){
  return{
    proy:(document.getElementById('perFProy')||{}).value||'',
    est:(document.getElementById('perFEst')||{}).value||'',
    desde:(document.getElementById('perFDesde')||{}).value||'',
    hasta:(document.getElementById('perFHasta')||{}).value||'',
    qr:(document.getElementById('perFQr')||{}).value||'',
    doc:(document.getElementById('perFDoc')||{}).value||'',
    busq:((document.getElementById('perBuscador')||{}).value||'').toLowerCase().trim()
  };
}

function _perFiltrar(){
  const f=_perGetFiltros();
  _perFiltered=DB.personal.filter(p=>{
    if(f.proy&&p.proy!==f.proy)return false;
    if(f.est&&p.est!==f.est)return false;
    if(f.desde&&(p.ing||'')<f.desde)return false;
    if(f.hasta&&(p.ing||'')>f.hasta)return false;
    if(f.qr==='con'&&!(p.codigoQr||'').trim())return false;
    if(f.qr==='sin'&&(p.codigoQr||'').trim())return false;
    if(f.doc&&typeof _pdCargar==='function'&&_pdDatos&&!_pdPasa(p,f.doc,f.est))return false;
    if(f.busq){
      const txt=`${p.dni} ${p.ape} ${p.nom} ${p.cargo} ${p.proc||''} ${p.proy||''} ${p.codigoQr||''}`.toLowerCase();
      if(!txt.includes(f.busq))return false;
    }
    return true;
  });
  // Mostrar/ocultar columna y estado del botón 🪪
  const thQr=document.getElementById('thPerQr');if(thQr)thQr.style.display=_perShowQr?'':'none';
  const btnQr=document.getElementById('perBtnQr');if(btnQr){btnQr.style.opacity=_perShowQr?'1':'.5';btnQr.style.textDecoration=_perShowQr?'none':'line-through';}
  const contador=document.getElementById('perContador');
  if(contador)contador.textContent=`${_perFiltered.length} de ${DB.personal.length}`;
  const hd=typeof _pdCargar==='function';if(hd)_pdBarra();
  if(typeof _psPintar==='function')_psPintar();   // pestaña Seguimiento
  document.getElementById('tbPersonal').innerHTML=_perFiltered.map(p=>{
    const proy=p.proy?DB.proyectos.find(x=>x.codigo===p.proy):null;
    return`<tr>
    <td class="mono">${p.dni}</td><td><strong>${p.ape}, ${p.nom}</strong></td><td>${p.cargo}</td>
    <td><span class="badge b-blue">${p.cat}</span></td>
    <td>${proy?`<span class="mono" style="font-size:.73rem;color:#a78bfa">${proy.codigo}</span>`:'<span style="color:var(--muted)">—</span>'}</td>
    <td>${p.proc||'<span style="color:var(--muted)">—</span>'}</td>
    <td>${p.tipo?`<span class="badge" style="background:${p.tipo==='Staff'?'rgba(99,102,241,.2)':'rgba(16,185,129,.2)'};color:${p.tipo==='Staff'?'#818cf8':'#34d399'};border:1px solid ${p.tipo==='Staff'?'#818cf860':'#34d39960'}">${p.tipo}</span>`:'<span style="color:var(--muted)">—</span>'}</td>
    <td>${p.guardia?`<span class="badge" style="background:rgba(245,158,11,.15);color:#f59e0b;border:1px solid #f59e0b60">Grd. ${p.guardia}</span>`:'<span style="color:var(--muted)">—</span>'}</td>
    <td class="mono">${p.ing}</td>
    <td>${bge(p.est)}</td>
    <td>${hd?_pdCelda(p):''}</td>
    ${_perShowQr?`<td class="mono" style="font-size:.72rem;color:${(p.codigoQr||'').trim()?'#22d3ee':'#ef4444'}">${(p.codigoQr||'').trim()||'⚠ SIN CÓDIGO'}</td>`:''}
    <td style="max-width:160px;font-size:.75rem;color:var(--muted2)">${p.notas||'<span style="color:var(--muted)">—</span>'}</td>
    <td style="display:flex;gap:.3rem"><button class="btn btn-sm" style="background:rgba(245,158,11,.15);border:1px solid #f59e0b60;color:#f59e0b" onclick="openPersonalEdit(${p.id})">✏️</button></td>
  </tr>`;}).join('');
}

function _perLimpiarFiltros(){
  ['perFProy','perFEst','perFDesde','perFHasta','perFQr','perFDoc'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  const b=document.getElementById('perBuscador');if(b)b.value='';
  _perFiltrar();
}

// ── PDF del personal filtrado (incluye Cód. Fotocheck/QR, resalta los vacíos) ──
function printPersonalQR(){
  const datos=_perFiltered.length?_perFiltered:DB.personal;
  if(!datos.length){toast('Sin datos para imprimir',true);return;}
  const f=_perGetFiltros();
  const sinCod=datos.filter(p=>!(p.codigoQr||'').trim()).length;
  const filtros=[
    f.proy?'Proyecto: '+f.proy:'',
    f.est?'Estado: '+f.est:'',
    f.qr==='sin'?'Solo SIN código':f.qr==='con'?'Solo CON código':'',
    f.busq?'Búsqueda: "'+f.busq+'"':''
  ].filter(Boolean).join(' · ')||'Sin filtros (todo el personal)';
  const _logoUrl=window.location.href.replace(/[^\/\\]+$/,'')+EMPRESA.logo;
  const rows=datos.map((p,i)=>{
    const cod=(p.codigoQr||'').trim();
    return`<tr${cod?'':' style="background:#fef2f2"'}>
      <td style="text-align:center">${i+1}</td>
      <td style="font-family:monospace">${p.dni||''}</td>
      <td style="font-weight:700">${p.ape}, ${p.nom}</td>
      <td>${p.cargo||''}</td>
      <td style="text-align:center">${p.guardia||'—'}</td>
      <td style="text-align:center">${p.est||''}</td>
      <td style="font-family:monospace;${cod?'color:#0e7490':'color:#b91c1c;font-weight:800'}">${cod||'⚠ SIN CÓDIGO'}</td>
    </tr>`;
  }).join('');
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Personal — Cód. Fotocheck/QR</title>
  <style>@page{size:A4;margin:1cm}body{font-family:Arial,sans-serif;font-size:10px;color:#111;margin:0}
  *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  table{width:100%;border-collapse:collapse}th{background:#1e3a5f;color:#fff;padding:4px 6px;font-size:9px;text-transform:uppercase}
  td{border:1px solid #cbd5e1;padding:3px 6px;font-size:9.5px}
  </style></head><body>
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #1e3a5f;padding-bottom:6px;margin-bottom:8px">
    <img src="${_logoUrl}" style="height:40px;object-fit:contain">
    <div style="text-align:center"><div style="font-size:14px;font-weight:900;color:#1e3a5f">PERSONAL — CÓDIGO DE FOTOCHECK / QR</div><div style="font-size:9px;color:#64748b">${filtros}</div></div>
    <div style="text-align:right;font-size:9px;color:#64748b">${new Date().toLocaleDateString('es-PE')}<br><b>${datos.length}</b> persona(s) · <b style="color:#b91c1c">${sinCod}</b> sin código</div>
  </div>
  <table><thead><tr><th style="width:26px">N°</th><th style="width:70px">DNI</th><th style="text-align:left">Apellidos y Nombres</th><th style="text-align:left">Cargo</th><th style="width:48px">Guardia</th><th style="width:52px">Estado</th><th style="width:150px">Cód. Fotocheck/QR</th></tr></thead>
  <tbody>${rows}</tbody></table>
  </body></html>`;
  const win=window.open('','_blank');if(!win){toast('Active ventanas emergentes',true);return;}
  win.document.write(html);win.document.close();win.focus();setTimeout(()=>win.print(),400);
}

// Columnas de documentos del Excel: [texto, color según la vigencia]
function _perDocsXls(p){
  const L=_pdDe(p.id,'LIC'), col=X=>({ven:'b91c1c',por:'b45309',ok:'166534'})[_pdPeor(X)]||'475569';
  const cad=t=>{const X=_pdDe(p.id,t);return[X.length?_pdDMY(X[0].caducidad):'',col(X)];};
  return[[L.map(x=>x.licencia+(x.categoria?' '+x.categoria:'')+' (caduca '+_pdDMY(x.caducidad)+')').join('\n'),col(L)],[L.filter(x=>x.restricciones).map(x=>(L.length>1?x.licencia+': ':'')+x.restricciones).join('\n'),'475569'],cad('EMO'),cad('ISEM')];
}
function exportPersonalXLSX(){
  const datos=_perFiltered.length?_perFiltered:DB.personal;
  if(!datos.length){toast('Sin datos para exportar',true);return;}
  const f=_perGetFiltros();

  const BOR={top:{style:'thin',color:{rgb:'94a3b8'}},bottom:{style:'thin',color:{rgb:'94a3b8'}},left:{style:'thin',color:{rgb:'94a3b8'}},right:{style:'thin',color:{rgb:'94a3b8'}}};
  const HDR='1E3A5F',HDRT='FFFFFF',SBGR='EFF6FF';

  const S=(v,bold,bg,color,align)=>({v:v??'',t:'s',s:{
    font:{bold:!!bold,color:{rgb:color||'1e293b'},sz:9},
    fill:bg?{fgColor:{rgb:bg}}:{},
    alignment:{horizontal:align||'left',vertical:'center',wrapText:true},
    border:BOR
  }});

  const wsData=[];
  // Título
  const hd=typeof _pdCargar==='function'&&!!_pdDatos, nCols=hd?16:12;
  wsData.push([S('LISTADO DE PERSONAL / RR.HH.',true,HDR,HDRT,'center'),...Array(nCols-1).fill(S('',false,HDR,HDRT))]);
  const filtDesc=[
    f.proy?`Proyecto: ${f.proy}`:'',
    f.est?`Estado: ${f.est}`:'',
    f.desde?`Desde: ${f.desde}`:'',
    f.hasta?`Hasta: ${f.hasta}`:'',
    f.busq?`Búsqueda: "${f.busq}"`:'',
  ].filter(Boolean).join('  |  ')||'Sin filtros activos';
  wsData.push([S(filtDesc,false,'EEF2FF','475569'),...Array(nCols-1).fill(S('',false,'EEF2FF'))]);
  wsData.push([S(`Total: ${datos.length} trabajadores`,true,'DBEAFE','1e3a8a'),...Array(nCols-1).fill(S('',false,'DBEAFE'))]);
  wsData.push(Array(nCols).fill(S('')));

  // Cabeceras
  const cols=['DNI','APELLIDOS','NOMBRES','CARGO','CATEGORÍA','PROYECTO','PROCEDENCIA','TIPO','GUARDIA','F. INGRESO','ESTADO','NOTAS',...(hd?['LICENCIAS INTERNAS','RESTRICCIONES','EMO CADUCA','ISEM CADUCA']:[])];
  wsData.push(cols.map(c=>({v:c,t:'s',s:{font:{bold:true,color:{rgb:HDRT},sz:9},fill:{fgColor:{rgb:HDR}},alignment:{horizontal:'center',vertical:'center'},border:BOR}})));

  // Filas
  datos.forEach((p,i)=>{
    const pr=p.proy?DB.proyectos.find(x=>x.codigo===p.proy):null;
    const bg=i%2===0?'F8FAFC':'FFFFFF';
    wsData.push([
      S(p.dni||'',false,bg,'334155','center'),
      S(p.ape||'',true,bg,'0f172a'),
      S(p.nom||'',false,bg,'0f172a'),
      S(p.cargo||'',false,bg,'334155'),
      S(p.cat||'',false,bg,'1d4ed8','center'),
      S(pr?pr.codigo:p.proy||'',false,bg,'7c3aed','center'),
      S(p.proc||'',false,bg,'334155'),
      S(p.tipo||'',false,bg,'047857','center'),
      S(p.guardia?`Grd. ${p.guardia}`:'',false,bg,'b45309','center'),
      S(p.ing||'',false,bg,'334155','center'),
      S(p.est||'',p.est==='Activo',bg,p.est==='Activo'?'166534':'991b1b','center'),
      S(p.notas||'',false,bg,'475569'),
      ...(hd?_perDocsXls(p).map(([v,c])=>S(v,false,bg,c)):[]),
    ]);
  });

  const ws=XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols']=[8,18,14,22,12,12,12,10,9,11,10,22,...(hd?[32,24,12,12]:[])].map(w=>({wch:w}));
  ws['!merges']=[[0,1,nCols-1],[1,1,nCols-1],[2,1,nCols-1]].map(([r,c,e])=>({s:{r,c:0},e:{r,c:e}}));
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Personal');
  const fecha=today().replace(/-/g,'');
  XLSX.writeFile(wb,`Personal_RRHH_${fecha}.xlsx`);
  toast('✓ Excel exportado correctamente');
}
function _poblarProyPersonal(sel){
  sel.innerHTML='<option value="">— Sin proyecto —</option>'+DB.proyectos.map(p=>`<option value="${p.codigo}">[${p.codigo}] ${p.nombre}</option>`).join('');
}
let _perTab=0;
function perGoTab(n){
  _perTab=n;
  [0,1,2].forEach(i=>{
    const p=document.getElementById('perP'+i),t=document.getElementById('perTab'+i);
    if(p)p.style.display=i===n?'grid':'none';
    if(t)t.classList.toggle('eq-tab-act',i===n);
  });
  const prev=document.getElementById('perBPrev'),next=document.getElementById('perBNext'),save=document.getElementById('perBSave');
  if(prev)prev.style.display=n>0?'':'none';
  if(next)next.style.display=n<2?'':'none';
  if(save)save.style.display=n>0?'':'none';
}
function _fillCargoList(){
  const dl=document.getElementById('wCargoList');if(!dl)return;
  const cargos=[...new Set(DB.personal.map(p=>p.cargo||'').filter(Boolean))].sort();
  dl.innerHTML=cargos.map(c=>`<option value="${c}">`).join('');
}
function openPersonalNew(){
  _editPersonalId=null;
  _fillCargoList();
  ['wDni','wApe','wNom','wCargo','wSue','wProc','wNotas','wCuspp','wCuenta'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('wCat').value='Operador A';
  document.getElementById('wTipo').value='';
  document.getElementById('wGuardia').value='';
  document.getElementById('wAsig').value='0';
  document.getElementById('wEst').value='Activo';
  document.getElementById('wIng').value=today();
  document.getElementById('wAfp').value='';
  document.getElementById('wBanco').value='';
  document.getElementById('wMovilidad').value='0';
  document.getElementById('wEmail').value='';
  document.getElementById('wFechaNac').value='';
  document.getElementById('wFCese').value='';
  const ps=document.getElementById('wProy');if(ps){_poblarProyPersonal(ps);ps.value='';}
  document.querySelector('#mPersonal .mttl').textContent='Agregar Trabajador';
  if(typeof _pdAbrir==='function')_pdAbrir(null);
  perGoTab(0);
  openM('mPersonal');
}
function openPersonalEdit(id){
  const p=DB.personal.find(x=>x.id===id);if(!p)return;
  _editPersonalId=id;
  _fillCargoList();
  document.getElementById('wDni').value=p.dni||'';
  document.getElementById('wCodigoQr').value=p.codigoQr||'';
  document.getElementById('wApe').value=p.ape||'';
  document.getElementById('wNom').value=p.nom||'';
  document.getElementById('wCargo').value=p.cargo||'';
  document.getElementById('wCat').value=p.cat||'Operador A';
  document.getElementById('wProc').value=p.proc||'';
  document.getElementById('wTipo').value=p.tipo||'';
  document.getElementById('wGuardia').value=p.guardia||'';
  document.getElementById('wIng').value=p.ing||'';
  document.getElementById('wSue').value=p.sue||'';
  document.getElementById('wAsig').value=p.asig!=null?String(p.asig):'0';
  document.getElementById('wEst').value=p.est||'Activo';
  document.getElementById('wNotas').value=p.notas||'';
  document.getElementById('wAfp').value=p.afp||'';
  document.getElementById('wCuspp').value=p.cuspp||'';
  document.getElementById('wBanco').value=p.banco||'';
  document.getElementById('wCuenta').value=p.cuenta||'';
  document.getElementById('wMovilidad').value=p.movilidad||0;
  document.getElementById('wEmail').value=p.email||'';
  document.getElementById('wFechaNac').value=p.fechaNac||'';
  document.getElementById('wFCese').value=p.fCese||'';
  const ps=document.getElementById('wProy');if(ps){_poblarProyPersonal(ps);ps.value=p.proy||'';}
  document.querySelector('#mPersonal .mttl').textContent='Editar Trabajador';
  if(typeof _pdAbrir==='function')_pdAbrir(id);
  perGoTab(0);
  openM('mPersonal');
}
// Si el formulario se abrió desde la grilla de Tareaje, refrescarla al guardar
function _refrescarTareajeSiActivo(){
  if(document.getElementById('page-tareaje')?.classList.contains('active')&&typeof rTareaje==='function')rTareaje();
}
// El correo es opcional, pero si se escribe algo tiene que parecer un correo:
// un dato de contacto mal copiado no sirve para nada y nadie lo vuelve a mirar.
function _perEmail(){
  const el=document.getElementById('wEmail');
  return el?String(el.value||'').trim():'';
}
function _perFechaNac(){
  const el=document.getElementById('wFechaNac');
  return el?String(el.value||'').trim():'';
}
// Es opcional, pero si se escribe tiene que ser creíble: una fecha futura o de
// hace 120 años es siempre un error de tipeo, y ahí queda para siempre.
function _perFechaNacValida(v){
  const s=String(v||'').trim();
  if(!s)return true;
  const d=new Date(s+'T12:00');
  if(isNaN(d))return false;
  const hoy=new Date();
  if(d>hoy)return false;
  return (hoy.getFullYear()-d.getFullYear())<=120;
}
// Fecha de cese (columna f_cese, sql/personal_fecha_cese.sql): vacía = sigue laborando
function _perFCese(){
  const el=document.getElementById('wFCese');
  return el?String(el.value||'').trim():'';
}
// ¿Ya existe la columna? Las fichas se leen con select('*'): si está, todas traen
// fCese. Si falta no se envía, porque Supabase rechazaría la ficha completa.
function _perHayFCese(){return DB.personal.some(p=>'fCese' in p);}
function _perEmailValido(v){
  const s=String(v||'').trim();
  return !s||/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}
function gPersonal(){
  const dni=document.getElementById('wDni').value.trim(),nom=document.getElementById('wNom').value.trim();
  if(!dni||!nom){toast('Ingrese DNI y nombre',true);return;}
  if(!_perEmailValido(_perEmail())){toast('El correo no parece válido: revise que tenga @ y dominio',true);return;}
  if(!_perFechaNacValida(_perFechaNac())){toast('La fecha de nacimiento no es válida: no puede ser futura',true);return;}
  const fCese=_perFCese(), hayCese=_perHayFCese(), ingr=document.getElementById('wIng').value;
  if(fCese&&!hayCese){toast('Para guardar la fecha de cese falta ejecutar sql/personal_fecha_cese.sql en Supabase y volver a cargar la página',true);return;}
  if(fCese&&ingr&&fCese<ingr){toast('La fecha de cese no puede ser antes de la fecha de ingreso',true);return;}
  const malDoc=typeof _pdRevisar==='function'?_pdRevisar():null;
  if(malDoc){perGoTab(2);toast(malDoc,true);return;}
  const rec={dni,ape:document.getElementById('wApe').value,nom,cargo:document.getElementById('wCargo').value,cat:document.getElementById('wCat').value,proy:document.getElementById('wProy').value,proc:document.getElementById('wProc').value,tipo:document.getElementById('wTipo').value,guardia:document.getElementById('wGuardia').value,ing:document.getElementById('wIng').value,sue:+document.getElementById('wSue').value||0,asig:+document.getElementById('wAsig').value,est:document.getElementById('wEst').value,notas:document.getElementById('wNotas').value,afp:document.getElementById('wAfp').value,cuspp:document.getElementById('wCuspp').value,banco:document.getElementById('wBanco').value,cuenta:document.getElementById('wCuenta').value,movilidad:+document.getElementById('wMovilidad').value||0,codigoQr:document.getElementById('wCodigoQr').value.trim(),email:_perEmail(),fechaNac:_perFechaNac()};
  if(hayCese)rec.fCese=fCese;
  // El estado no se cambia solo: se avisa si ya cesó y sigue Activo
  const avisoCese=fCese&&fCese<=today()&&rec.est!=='Inactivo'?' · ya cesó y sigue "'+rec.est+'": revise el Estado':'';
  if(_editPersonalId){
    const idx=DB.personal.findIndex(x=>x.id===_editPersonalId);
    if(idx>-1){
      const oldProy=DB.personal[idx].proy;
      if(oldProy&&rec.proy&&oldProy!==rec.proy){
        DB.tareaje.filter(r=>r.personalId===_editPersonalId&&!r.proy).forEach(r=>{r.proy=oldProy;syncSheet('saveTareaje',r);});
        // Tareaje por tramos: lo antiguo no está en memoria; se le pone el
        // proyecto anterior en la base, igual que a lo cargado arriba.
        if(typeof tarTodoCargado==='function'&&!tarTodoCargado()&&typeof supa!=='undefined'){
          const pid=_editPersonalId;
          supa.from('tareaje').update({proy:oldProy}).eq('personal_id',pid).is('proy',null)
            .lt('fecha',_tarCargaDesde)
            .then(({error})=>{if(error)console.warn('[tareaje] proyecto en marcas antiguas',error.message);});
        }
      }
      Object.assign(DB.personal[idx],rec);syncSheet('savePersonal',DB.personal[idx]);
    }
    if(typeof _pdGuardar==='function')_pdGuardar(_editPersonalId);
    _editPersonalId=null;
    closeM('mPersonal');rPersonal();_refrescarTareajeSiActivo();toast('Trabajador actualizado'+avisoCese);
  }else{
    rec.id=nid('personal');
    DB.personal.push(rec);
    syncSheet('savePersonal',DB.personal[DB.personal.length-1]);
    if(typeof _pdGuardar==='function')_pdGuardar(rec.id);
    closeM('mPersonal');rPersonal();toast('Trabajador registrado'+avisoCese);
  }
}
// ══ ASISTENCIA / TAREAJE ══
let _html5QrScanner=null,_scannerCooldown=false;
let _manualAsiPersonalId=null,_manualAsiFecha=null;
let _scanWorker=null,_scanTipoSel='TD';
let _barcodeDetector=null,_videoStream=null,_detectLoop=null;

async function rAsistencia(){
  _sciMostrarBoton();               // 🍎 solo en iPhone / iPad
  const dateEl=document.getElementById('asiDate');
  if(!dateEl.value) dateEl.value=today();
  const fecha=dateEl.value;
  const guardia=document.getElementById('asiGuardia').value;
  const tareoFilt=document.getElementById('asiTareo')?.value||'';
  const nomFiltro=(document.getElementById('asiNomFiltro')?.value||'').trim().toLowerCase();
  await loadAsistenciaFecha(fecha);
  let trabajadores=DB.personal.filter(p=>{
    if(p.est!=='Activo') return false;
    if(guardia&&p.guardia!==guardia) return false;
    if(nomFiltro){const full=((p.ape||'')+' '+(p.nom||'')).toLowerCase();if(!full.includes(nomFiltro)) return false;}
    return true;
  });
  if(tareoFilt){
    trabajadores=trabajadores.filter(p=>{
      const tr=DB.tareaje.find(r=>r.personalId===p.id&&r.fecha===fecha);
      if(tareoFilt==='__sin__') return !tr||!tr.tipo;
      return tr&&tr.tipo===tareoFilt;
    });
  }
  const registros=DB.asistencia.filter(a=>a.fecha===fecha);
  const presentes=registros.filter(a=>a.horaEntrada).length;
  const conSalida=registros.filter(a=>a.horaEntrada&&a.horaSalida).length;
  const enTurno=presentes-conSalida;
  const ausentes=trabajadores.length-presentes;
  document.getElementById('asiKpis').innerHTML=[
    {l:'Total Activos',v:trabajadores.length,c:'#3b82f6'},
    {l:'Presentes',v:presentes,c:'#10b981'},
    {l:'Ausentes',v:ausentes<0?0:ausentes,c:'#ef4444'},
    {l:'En Turno (sin salida)',v:enTurno,c:'#f59e0b'}
  ].map(k=>`<div class="kpi" style="--kc:${k.c}"><div class="kpi-lbl">${k.l}</div><div class="kpi-val">${k.v}</div></div>`).join('');
  document.getElementById('tbAsistencia').innerHTML=trabajadores.map(p=>{
    const reg=registros.find(a=>a.personalId===p.id);
    const entrada=reg?.horaEntrada||'';
    const salida=reg?.horaSalida||'';
    const horas=entrada&&salida?calcHoras(entrada,salida):'';
    const tareoRec=DB.tareaje.find(r=>r.personalId===p.id&&r.fecha===fecha);
    const tareoTipo=tareoRec?tareoRec.tipo:'';
    const _tt=tareoTipo&&_TARE_T?_TARE_T[tareoTipo]:null;
    const tareoBadge=_tt
      ?`<span class="badge" style="background:${_tt.bg};color:${_tt.tx};font-size:.65rem">${tareoTipo}</span>`
      :'<span style="color:var(--muted)">—</span>';
    const estadoBadge=!entrada
      ?'<span class="badge" style="background:rgba(239,68,68,.18);color:#ef4444;border:1px solid #ef444435">AUSENTE</span>'
      :!salida
        ?'<span class="badge" style="background:rgba(245,158,11,.18);color:#f59e0b;border:1px solid #f59e0b35">EN TURNO</span>'
        :'<span class="badge" style="background:rgba(16,185,129,.18);color:#10b981;border:1px solid #10b98135">COMPLETO</span>';
    const tipoBadge=p.tipo?`<span class="badge" style="background:${p.tipo==='Staff'?'rgba(99,102,241,.2)':'rgba(16,185,129,.2)'};color:${p.tipo==='Staff'?'#818cf8':'#34d399'};border:1px solid ${p.tipo==='Staff'?'#818cf860':'#34d39960'}">${p.tipo}</span>`:'<span style="color:var(--muted)">—</span>';
    const grdBadge=p.guardia?`<span class="badge" style="background:rgba(245,158,11,.15);color:#f59e0b;border:1px solid #f59e0b50">Grd.${p.guardia}</span>`:'<span style="color:var(--muted)">—</span>';
    const esManual=!!(reg&&reg.registradoPor);
    const entradaCell=entrada
      ?(esManual?`<span title="Registro manual · por ${reg.registradoPor}">✋ ${entrada}</span>`:entrada)
      :'<span style="color:var(--muted)">—</span>';
    const btnManual=`<button onclick="marcarManualAsi(${p.id},'${fecha}',this)" title="Registrar asistencia manual: Día = 06:00 · Noche = 18:00" style="background:none;border:1px solid var(--border);border-radius:5px;color:var(--muted2);cursor:pointer;font-size:.72rem;padding:.08rem .38rem;margin-left:.35rem">✋</button>`;
    return `<tr>
      <td class="mono">${p.dni}</td>
      <td><strong>${p.ape}, ${p.nom}</strong></td>
      <td>${tipoBadge}</td><td>${grdBadge}</td>
      <td class="mono" style="color:${esManual?'#f59e0b':'#10b981'};font-weight:600">${entradaCell}</td>
      <td class="mono">${horas||'<span style="color:var(--muted)">—</span>'}</td>
      <td>${tareoBadge}</td>
      <td>${estadoBadge}${btnManual}</td>
    </tr>`;
  }).join('');
  if(typeof _notifActualizarBotones==='function')_notifActualizarBotones();
}

function calcHoras(e,s){
  try{const[eh,em]=e.split(':').map(Number),[sh,sm]=s.split(':').map(Number);
  const m=(sh*60+sm)-(eh*60+em);if(m<=0)return '—';return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';}catch{return '—';}
}

// Devuelve true si trajo asistencia y tareaje de la fecha; false si falló algo
// (sin señal, sesión vencida…). Quien la llama puede ignorarlo como antes.
async function loadAsistenciaFecha(fecha){
  try{
    const[asiRes,tarRes]=await Promise.all([
      supa.from('asistencia').select('*').eq('fecha',fecha),
      supa.from('tareaje').select('*').eq('fecha',fecha)
    ]);
    if(!asiRes.error&&asiRes.data)DB.asistencia=asiRes.data.map(toCamel);
    if(!tarRes.error&&tarRes.data){
      DB.tareaje=DB.tareaje.filter(r=>r.fecha!==fecha);
      DB.tareaje.push(...tarRes.data.map(toCamel));
    }
    return !asiRes.error&&!tarRes.error;
  }catch(e){console.warn('[Asistencia]',e);return false;}
}
// Motivo legible de un error de Supabase / de red
function _tarMotivo(e){
  const m=String((e&&(e.message||e))||'');
  if(/fetch|network|conexi|timeout|Load failed/i.test(m))return'Sin conexión a internet (o señal débil)';
  if(/JWT|jwt|expired|row-level security|permission|401|403/i.test(m))return'La sesión venció o no tiene permiso. Cierre sesión y vuelva a ingresar';
  return m||'Error desconocido';
}

// ── ESCÁNER QR ──
function openScanner(){
  _scanIos=false;                   // el escáner de siempre (Android)
  _scanWorker=null;_scanTipoSel='TD';
  document.getElementById('mScanner').classList.add('open');
  document.getElementById('scanWorkerPanel').style.display='none';
  document.getElementById('qr-reader').style.display='block';
  setScannerStatus('Iniciando cámara...','wait');
  setTimeout(iniciarScanner,300);
}
function _detenerCamara(){
  if(_detectLoop){cancelAnimationFrame(_detectLoop);_detectLoop=null;}
  if(_videoStream){_videoStream.getTracks().forEach(t=>t.stop());_videoStream=null;}
  if(_html5QrScanner){_html5QrScanner.stop().catch(()=>{});_html5QrScanner=null;}
  _barcodeDetector=null;
}
function closeScanner(){
  _detenerCamara();
  document.getElementById('mScanner').classList.remove('open');
}
function setScannerStatus(msg,type){
  const el=document.getElementById('scannerStatus');
  el.textContent=msg;el.className='scanner-status scanner-'+type;
}
function _scanBeep(){
  try{
    const ctx=new(window.AudioContext||window.webkitAudioContext)();
    const o=ctx.createOscillator();const g=ctx.createGain();
    o.connect(g);g.connect(ctx.destination);
    o.frequency.value=1480;o.type='sine';
    g.gain.setValueAtTime(0,ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.4,ctx.currentTime+0.01);
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.18);
    o.start(ctx.currentTime);o.stop(ctx.currentTime+0.18);
  }catch(e){}
}
function _scanSuccess(){
  try{navigator.vibrate&&navigator.vibrate([60,30,60]);}catch(e){}
  _scanBeep();
  const ov=document.getElementById('scanOverlay');
  if(ov){ov.classList.add('scan-ok-flash');setTimeout(()=>ov.classList.remove('scan-ok-flash'),400);}
}
function _scanOverlayHTML(){
  return`<div id="scanOverlay" class="scan-overlay">
    <div class="scan-vignette"></div>
    <div class="scan-zone">
      <div class="scan-corner tl"></div><div class="scan-corner tr"></div>
      <div class="scan-corner bl"></div><div class="scan-corner br"></div>
      <div class="scan-line"></div>
    </div>
  </div>`;
}

async function iniciarScanner(){
  console.log('[SCAN] iniciando. BarcodeDetector disponible:', 'BarcodeDetector' in window, '| Html5Qrcode:', typeof Html5Qrcode);
  // Motor 1: BarcodeDetector nativo (Android Chrome — rápido y preciso)
  if('BarcodeDetector' in window){
    try{
      const supported=await BarcodeDetector.getSupportedFormats().catch(()=>[]);
      console.log('[SCAN M1] formatos soportados:', supported);
      const want=['qr_code','data_matrix','aztec','code_128','code_39','ean_13','ean_8','upc_a','upc_e','itf','codabar'];
      const fmts=supported.length?want.filter(f=>supported.includes(f)):want;
      console.log('[SCAN M1] usando formatos:', fmts);
      _barcodeDetector=new BarcodeDetector({formats:fmts});
      const stream=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}
      });
      _videoStream=stream;
      const qrDiv=document.getElementById('qr-reader');
      qrDiv.innerHTML=`<div class="scan-wrap">
        <video id="scanVideo" autoplay playsinline muted style="width:100%;max-height:300px;object-fit:cover;display:block"></video>
        ${_scanOverlayHTML()}
      </div>`;
      const vid=document.getElementById('scanVideo');
      vid.srcObject=stream;
      await new Promise(r=>vid.onloadedmetadata=r);
      vid.play();
      console.log('[SCAN M1] video listo, readyState:', vid.readyState, 'size:', vid.videoWidth+'x'+vid.videoHeight);
      setScannerStatus('📷 Apunte el código al centro del recuadro','wait');
      let _frameSkip=0, _detectCount=0;
      const loop=async()=>{
        if(!_barcodeDetector)return;
        _frameSkip=(_frameSkip+1)%2;
        if(!_frameSkip){
          try{
            const res=await _barcodeDetector.detect(vid);
            _detectCount++;
            if(_detectCount%60===0) console.log('[SCAN M1] frames procesados:',_detectCount,'| cooldown:',_scannerCooldown);
            if(res.length&&!_scannerCooldown){
              console.log('[SCAN M1] ¡DETECTADO!', res[0].rawValue, 'formato:', res[0].format);
              _scannerCooldown=true;
              _scanSuccess();
              procesarQR(res[0].rawValue);
            }
          }catch(e){if(_detectCount<3)console.warn('[SCAN M1] error detect:',e);}
        }
        _detectLoop=requestAnimationFrame(loop);
      };
      _detectLoop=requestAnimationFrame(loop);
      return;
    }catch(err){
      console.warn('[SCAN M1] falló, usando Motor 2:', err.message||err);
    }
  }
  // Motor 2: Html5Qrcode (iOS Safari y otros)
  if(typeof Html5Qrcode==='undefined'){
    console.error('[SCAN] Html5Qrcode no disponible');
    setScannerStatus('Error: escáner no disponible en este navegador','err');return;
  }
  console.log('[SCAN M2] iniciando Html5Qrcode');
  const _fmts=typeof Html5QrcodeSupportedFormats!=='undefined'
    ?{formatsToSupport:[Html5QrcodeSupportedFormats.QR_CODE,Html5QrcodeSupportedFormats.DATA_MATRIX,Html5QrcodeSupportedFormats.CODE_128,Html5QrcodeSupportedFormats.CODE_39,Html5QrcodeSupportedFormats.EAN_13]}
    :{};
  _html5QrScanner=new Html5Qrcode('qr-reader',_fmts);
  _html5QrScanner.start(
    {facingMode:'environment'},
    {fps:25,qrbox:{width:250,height:250},aspectRatio:1.0,disableFlip:false},
    (decoded)=>{
      console.log('[SCAN M2] ¡DETECTADO!', decoded);
      if(_scannerCooldown)return;
      _scannerCooldown=true;
      _scanSuccess();
      procesarQR(decoded);
      setTimeout(()=>{_scannerCooldown=false;},2500);
    },
    ()=>{}
  ).then(()=>{
    console.log('[SCAN M2] cámara activa');
    setScannerStatus('📷 Apunte el código al centro del recuadro','wait');
    const qrDiv=document.getElementById('qr-reader');
    const ov=document.createElement('div');
    ov.innerHTML=_scanOverlayHTML();
    ov.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:20';
    qrDiv.style.position='relative';
    qrDiv.appendChild(ov.firstChild);
  }).catch(err=>{
    console.error('[SCAN M2] error:', err);
    setScannerStatus('Error de cámara: '+err,'err');
  });
}
// ══ ESCÁNER PARA iPHONE / iPAD ══════════════════════════════════════════════
// Safari no trae el lector de códigos que usa Android (BarcodeDetector) y caía
// en html5-qrcode, que en iPhone casi no detecta. Este botón aparte usa ZXing
// en WebAssembly (librería barcode-detector, versión «ponyfill»: NO reemplaza
// window.BarcodeDetector, así que Android no se entera), con más resolución,
// enfoque continuo y lectura de toda la imagen y de su centro ampliado.
// Plan B: tomar una foto con la cámara del iPhone y leer el código de la foto.
// El registro es el de siempre: procesarQR. Prefijo _sci.
const _SCI_LIB='https://cdn.jsdelivr.net/npm/barcode-detector@3.0.8/dist/iife/ponyfill.js';
// aztec: las fotochecks del proyecto llevan un código Aztec (cuadrado con
// «diana» al centro), que parece un QR pero no lo es.
const _SCI_FMTS=['qr_code','aztec','data_matrix','pdf417','code_128','code_39','ean_13','ean_8','itf','upc_a','upc_e','codabar'];
const _SCI_CADA=140;              // ms entre lecturas: el iPhone no se satura
let _scanIos=false;               // true = el escáner abierto es el del iPhone
let _sciDet=null, _sciCargando=null, _sciCv=null, _sciLecturas=0;

function _sciEsIos(){
  const ua=navigator.userAgent||'';
  // El iPad nuevo se presenta como Mac: se reconoce por la pantalla táctil
  return /iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)
    ||/[?&]scanios\b/.test(location.search);   // ?scanios para probarlo en otro equipo
}
function _sciMostrarBoton(){
  const b=document.getElementById('btnScanIos');
  if(b)b.style.display=_sciEsIos()?'':'none';
}
// Carga la librería una sola vez (solo al usar este botón)
function _sciDetector(){
  if(_sciDet)return Promise.resolve(_sciDet);
  if(_sciCargando)return _sciCargando;
  _sciCargando=new Promise((ok,mal)=>{
    const listo=()=>{
      try{
        const API=window.BarcodeDetectionAPI;
        if(!API||!API.BarcodeDetector)throw new Error('la librería no quedó disponible');
        _sciDet=new API.BarcodeDetector({formats:_SCI_FMTS});
        ok(_sciDet);
      }catch(e){mal(e);}
    };
    if(window.BarcodeDetectionAPI){listo();return;}
    const s=document.createElement('script');
    s.src=_SCI_LIB;s.async=true;
    s.onload=listo;
    s.onerror=()=>mal(new Error('sin conexión para descargar el lector'));
    document.head.appendChild(s);
  }).finally(()=>{_sciCargando=null;});
  return _sciCargando;
}
function openScannerIos(){
  _scanIos=true;
  _scanWorker=null;_scanTipoSel='TD';
  document.getElementById('mScanner').classList.add('open');
  document.getElementById('scanWorkerPanel').style.display='none';
  document.getElementById('qr-reader').style.display='block';
  setScannerStatus('Preparando el lector para iPhone…','wait');
  setTimeout(_sciIniciar,300);
}
function _sciDiag(txt){const el=document.getElementById('sciDiag');if(el)el.textContent=txt;}
// Botón de foto: siempre visible, también si la cámara en vivo falla
function _sciFotoHtml(){
  return`<label style="display:flex;align-items:center;justify-content:center;gap:.4rem;margin-top:.5rem;padding:.6rem;border-radius:8px;border:1px dashed #64748b;color:var(--text);font-size:.82rem;font-weight:700;cursor:pointer">
      📸 Tomar foto del código<input type="file" accept="image/*" capture="environment" onchange="_sciFoto(this)" style="display:none"></label>
    <div id="sciDiag" style="font-size:.6rem;color:var(--muted2);text-align:center;margin-top:.3rem;font-family:monospace"></div>`;
}
// Dibuja el cuadro en un canvas: la imagen entera o su centro ampliado
// (alternando), para leer también códigos chicos o lejanos.
function _sciCuadro(fuente,w,h,centro){
  const cv=_sciCv||(_sciCv=document.createElement('canvas'));
  const sx=centro?w*0.2:0, sy=centro?h*0.2:0, sw=centro?w*0.6:w, sh=centro?h*0.6:h;
  const k=Math.min(1,1280/Math.max(sw,sh))*(centro?1.6:1);
  cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);
  cv.getContext('2d').drawImage(fuente,sx,sy,sw,sh,0,0,cv.width,cv.height);
  return cv;
}
async function _sciIniciar(){
  const qrDiv=document.getElementById('qr-reader');
  if(!qrDiv)return;
  qrDiv.innerHTML=`<div class="scan-wrap"><video id="sciVideo" autoplay playsinline muted style="width:100%;max-height:300px;object-fit:cover;display:block;background:#000"></video>${_scanOverlayHTML()}</div>${_sciFotoHtml()}`;
  let det;
  try{det=await _sciDetector();}
  catch(e){
    console.warn('[SCAN iOS] lector',e);
    setScannerStatus('⚠ No se pudo descargar el lector: '+(e.message||e)+'. Revise la señal y vuelva a abrir.','err');
    _sciDiag('lector: no cargó');return;
  }
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:false,
      video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
  }catch(e){
    console.warn('[SCAN iOS] cámara',e);
    setScannerStatus('⚠ No se pudo abrir la cámara ('+(e.name||e)+'). Permita la cámara en Ajustes › Safari, o use «Tomar foto del código».','err');
    _sciDiag('lector OK · cámara: '+(e.name||'error'));return;
  }
  if(!document.getElementById('mScanner').classList.contains('open')){stream.getTracks().forEach(t=>t.stop());return;}
  _videoStream=stream;
  const vid=document.getElementById('sciVideo');
  vid.setAttribute('playsinline','');vid.muted=true;
  vid.srcObject=stream;
  await new Promise(r=>{if(vid.readyState>=1)r();else vid.onloadedmetadata=r;});
  try{await vid.play();}catch(e){}
  // Enfoque continuo, si la cámara lo ofrece
  const track=stream.getVideoTracks()[0];
  let foco='—';
  try{
    const caps=track.getCapabilities?track.getCapabilities():{};
    if(caps.focusMode&&caps.focusMode.includes('continuous')){
      await track.applyConstraints({advanced:[{focusMode:'continuous'}]});foco='continuo';
    }
  }catch(e){}
  _sciLecturas=0;
  setScannerStatus('📷 Apunte el código al centro del recuadro','wait');
  const diag=()=>_sciDiag(`motor iPhone (ZXing) · ${vid.videoWidth}×${vid.videoHeight} · foco ${foco} · lecturas ${_sciLecturas}`);
  diag();
  // Lee mientras esta cámara siga siendo la abierta
  const leer=async()=>{
    if(_videoStream!==stream)return;
    if(!_scannerCooldown&&vid.readyState>=2&&vid.videoWidth){
      try{
        const res=await det.detect(_sciCuadro(vid,vid.videoWidth,vid.videoHeight,_sciLecturas%2===1));
        _sciLecturas++;
        if(_sciLecturas%10===0)diag();
        if(res&&res.length&&!_scannerCooldown&&_videoStream===stream){
          console.log('[SCAN iOS] ¡DETECTADO!',res[0].rawValue,res[0].format);
          _scannerCooldown=true;
          _scanSuccess();
          procesarQR(res[0].rawValue);
        }
      }catch(e){if(_sciLecturas<3)console.warn('[SCAN iOS] detect',e);_sciLecturas++;}
    }
    setTimeout(leer,_SCI_CADA);
  };
  setTimeout(leer,_SCI_CADA);
}
// Plan B: lee el código de una foto tomada con la cámara del iPhone
async function _sciFoto(input){
  const f=input.files&&input.files[0];input.value='';
  if(!f)return;
  setScannerStatus('Leyendo la foto…','wait');
  try{
    const det=await _sciDetector();
    const bmp=await createImageBitmap(f);
    // Primero la foto entera; si no aparece, su centro ampliado
    let res=await det.detect(_sciCuadro(bmp,bmp.width,bmp.height,false));
    if(!res||!res.length)res=await det.detect(_sciCuadro(bmp,bmp.width,bmp.height,true));
    if(!res||!res.length){
      setScannerStatus('⚠ No se encontró un código en la foto. Acérquese, que salga nítido y sin reflejo, y vuelva a intentar.','err');
      return;
    }
    _scannerCooldown=true;
    _scanSuccess();
    procesarQR(res[0].rawValue);
  }catch(e){
    console.warn('[SCAN iOS] foto',e);
    setScannerStatus('⚠ No se pudo leer la foto: '+(e.message||e),'err');
  }
}

function _hablar(texto){
  if(!window.speechSynthesis)return;
  window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(texto);
  u.lang='es-PE';u.rate=1.05;u.volume=1;
  window.speechSynthesis.speak(u);
}

async function procesarQR(texto){
  let p=null;
  const match=texto.match(/ECO-PERSONAL-(\d+)/);
  if(match){p=DB.personal.find(x=>x.id===parseInt(match[1]));}
  if(!p){p=DB.personal.find(x=>x.dni===texto.trim());}
  if(!p){p=DB.personal.find(x=>x.codigoQr&&x.codigoQr===texto.trim());}
  if(!p){
    _hablar('No está en el sistema');
    setScannerStatus('⚠ No encontrado: '+texto.trim(),'err');
    setTimeout(()=>{_scannerCooldown=false;setScannerStatus('📷 Apunte el código al centro del recuadro','wait');},2500);
    return;
  }

  try{
    // El escáner marca la hora de entrada y el tareo del día: TD en la mañana, TN en la noche (A5 si es ingreso nuevo).
    // El botón "Registrar Tareo" sigue disponible para recalcular en lote (TD/TN por hora).
    const fecha=document.getElementById('asiDate')?.value||today();
    await loadAsistenciaFecha(fecha);
    const ahora=new Date().toTimeString().slice(0,5);

    // ── Guardar asistencia (solo si no tiene entrada aún) ──
    const asiExist=DB.asistencia.find(a=>a.personalId===p.id&&a.fecha===fecha);
    if(!asiExist){
      const newRec={personalId:p.id,fecha,horaEntrada:ahora,horaSalida:'',guardia:p.guardia||'',estado:'Presente'};
      const{data,error}=await supa.from('asistencia').insert(toSnake(newRec)).select().single();
      if(error){
        console.warn('[Asistencia insert]',error.message);
        _hablar('Error, reintente');
        setScannerStatus('⚠ No se pudo guardar la hora — reintente el escaneo','err');
        setTimeout(reiniciarEscaner,2500);
        return;
      }
      if(data){newRec.id=data.id;DB.asistencia.push(newRec);}
    }

    // ── Tareo al escanear: TD de 05:00 a 16:59 · TN en otro horario (A5 en sus primeros días) ──
    // Misma regla que "Registrar Tareo". Solo si el día aún no tiene tareo: DL, vacaciones, etc. se respetan.
    let tarMsg='';
    const tarExist=DB.tareaje.find(r=>r.personalId===p.id&&r.fecha===fecha);
    if(tarExist){tarMsg=' · tareo '+tarExist.tipo;}
    else{
      const hEnt=parseInt(String(asiExist?.horaEntrada||ahora).slice(0,2),10);
      const turno=(hEnt>=5&&hEnt<17)?'TD':'TN';
      // Con el tareaje por tramos, tarDiasObraAntes completa con lo no cargado
      const nPrev=typeof tarDiasObraAntes==='function'
        ?await tarDiasObraAntes(p.id,fecha,AM_DIAS_A5)
        :(DB.tareaje||[]).filter(r=>r.personalId===p.id&&r.fecha&&r.fecha<fecha&&['TD','TN','DLT','A5'].includes(r.tipo)).length;
      const tipo=nPrev<AM_DIAS_A5?'A5':turno;
      const rec={id:nid('tar'),personalId:p.id,fecha,tipo,proy:p.proy||''};
      DB.tareaje.push(rec);
      const e=await supaUpsert('tareaje',rec);
      if(e){DB.tareaje=DB.tareaje.filter(r=>r!==rec);tarMsg=' · ⚠ tareo no guardado';}
      else tarMsg=' · '+tipo;
    }

    // ── Feedback y reinicio ──
    const nombreCorto=(p.ape||'').split(' ')[0]+', '+(p.nom||'').split(' ')[0];
    _hablar('Registrado');
    setScannerStatus(`✓ ${nombreCorto} · ${asiExist?'ya tenía hora '+asiExist.horaEntrada:'hora '+ahora}${tarMsg}`,'ok');
    if(AP==='tareaje')rTareaje();
    if(AP==='asistencia')rAsistencia();
    document.getElementById('scanWorkerPanel').style.display='none';
    setTimeout(reiniciarEscaner,2000);
  }catch(e){
    console.error('[procesarQR]',e);
    setScannerStatus('⚠ Error al registrar — reintentando...','err');
    setTimeout(reiniciarEscaner,2500);
  }
}
// ── REGISTRO DE TAREO EN LOTE ──
// Marca el tareo de todos los que tienen hora de entrada en la fecha:
// TD si la entrada fue de 05:00 a 16:59, TN en otro horario · A5 (Anexo 5) en sus primeros 4 días trabajados
const AM_DIAS_A5=4;
async function registrarTareoAsistencia(){
  const fecha=document.getElementById('asiDate')?.value||today();
  toast('Cargando asistencia de '+fecha+'...');
  // Sin traer bien la asistencia y el tareaje del día no se sigue: con datos
  // viejos se crearían tareos duplicados de quienes ya lo tenían.
  if(!await loadAsistenciaFecha(fecha)){
    alert('⚠ No se pudo leer la asistencia del '+fecha+' desde el servidor.\n\nRevise la conexión a internet (o cierre sesión y vuelva a ingresar) e intente de nuevo.\n\nNo se registró nada.');
    return;
  }
  const asis=DB.asistencia.filter(a=>a.fecha===fecha&&a.horaEntrada);
  if(!asis.length){toast('No hay personal con hora marcada en '+fecha,true);return;}
  // Personas con hora marcada que no están en la lista cargada (antes salían
  // como "#151"): se traen del servidor en una sola consulta.
  const faltan=[...new Set(asis.map(a=>a.personalId).filter(id=>!DB.personal.some(x=>x.id===id)))];
  if(faltan.length){
    try{
      const{data,error}=await supa.from('personal').select('*').in('id',faltan);
      if(error)throw error;
      (data||[]).map(toCamel).forEach(p=>{if(!DB.personal.some(x=>x.id===p.id))DB.personal.push(p);});
    }catch(e){
      alert('⚠ No se pudo cargar la lista de personal ('+_tarMotivo(e)+').\n\nIntente de nuevo. No se registró nada.');
      return;
    }
  }
  if(!confirm(`Se registrará el tareo (TD/TN/A5) de ${asis.length} persona(s) con hora de entrada del ${fecha}.\n\n¿Continuar?`))return;
  let ok=0,err=0,a5=0,motivo='';
  const fallidos=[];
  // Un reintento automático por persona (la señal en obra se corta a ratos)
  const guardar=async rec=>{
    let e=await supaUpsert('tareaje',rec);
    if(e){await new Promise(r=>setTimeout(r,1500));e=await supaUpsert('tareaje',rec);}
    if(e&&!motivo)motivo=_tarMotivo(e);
    return e;
  };
  for(const a of asis){
    const p=DB.personal.find(x=>x.id===a.personalId);
    if(!p){err++;fallidos.push('#'+a.personalId+' (no existe en Personal)');continue;}
    const h=parseInt(String(a.horaEntrada).slice(0,2),10);
    const turno=(h>=5&&h<17)?'TD':'TN';
    // Con el tareaje por tramos, tarDiasObraAntes completa con lo no cargado
    const nPrev=typeof tarDiasObraAntes==='function'
      ?await tarDiasObraAntes(p.id,fecha,AM_DIAS_A5)
      :(DB.tareaje||[]).filter(r=>
        r.personalId===p.id&&r.fecha&&r.fecha<fecha&&
        ['TD','TN','DLT','A5'].includes(r.tipo)
      ).length;
    const tipo=nPrev<AM_DIAS_A5?'A5':turno;
    const existente=DB.tareaje.find(r=>r.personalId===p.id&&r.fecha===fecha);
    let e;
    if(existente){
      existente.tipo=tipo;
      e=await guardar(existente);
    }else{
      const rec={id:nid('tar'),personalId:p.id,fecha,tipo,proy:p.proy||''};
      DB.tareaje.push(rec);
      e=await guardar(rec);
      if(e)DB.tareaje=DB.tareaje.filter(r=>r!==rec); // no quedó en servidor: retirar copia local
    }
    if(e){err++;fallidos.push(`${p.ape}, ${p.nom}`);}
    else{ok++;if(tipo==='A5')a5++;}
  }
  if(AP==='asistencia')rAsistencia();
  if(AP==='tareaje')rTareaje();
  const msg=`Tareo registrado: ${ok} ✓${a5?` · ${a5} A5 (ingreso nuevo)`:''}${err?` · ${err} FALLARON`:''}`;
  toast(msg,err>0);
  if(err)alert('⚠ No se pudo registrar el tareo de '+err+' persona(s)'
    +(motivo?'\n\nMotivo: '+motivo:'')
    +'\n\n'+fallidos.join('\n')
    +'\n\nVuelva a presionar "Registrar Tareo" para reintentar.');
}

function _swSelTipo(k){
  _scanTipoSel=k;
  ['TD','TN','A5'].forEach(t=>{
    const b=document.getElementById('swT-'+t);if(!b)return;
    const v=_TARE_T[t];
    b.style.background=t===k?v.bg:'var(--panel2)';
    b.style.color=t===k?v.tx:'var(--text)';
  });
}
async function guardarTareoEscaner(){
  if(!_scanWorker||!_scanTipoSel)return;
  const p=_scanWorker,tipo=_scanTipoSel;
  const fecha=document.getElementById('asiDate')?.value||today();
  // 1. Guardar / actualizar en tariaje
  const existing=DB.tareaje.find(r=>r.personalId===p.id&&r.fecha===fecha);
  if(existing){existing.tipo=tipo;syncSheet('saveTareaje',existing);}
  else{
    const rec={id:nid('tar'),personalId:p.id,fecha,tipo,proy:p.proy||''};
    DB.tareaje.push(rec);syncSheet('saveTareaje',rec);
  }
  // 2. Guardar entrada en asistencia (solo si no tiene registro aún)
  const ahora=new Date().toTimeString().slice(0,5);
  const asiExist=DB.asistencia.find(a=>a.personalId===p.id&&a.fecha===fecha);
  let asiMsg='';
  if(!asiExist){
    const newRec={personalId:p.id,fecha,horaEntrada:ahora,horaSalida:'',guardia:p.guardia||'',estado:'Presente'};
    const{data}=await supa.from('asistencia').insert(toSnake(newRec)).select().single();
    if(data){newRec.id=data.id;DB.asistencia.push(newRec);}
    asiMsg=` | Entrada ${ahora}`;
  }
  const btn=document.getElementById('swBtnGuardar');
  btn.disabled=true;btn.textContent='✓ Guardado';
  const est=document.getElementById('swEstado');
  est.style.cssText='background:rgba(16,185,129,.18);color:#10b981;border-radius:6px;padding:.35rem .65rem;font-size:.72rem;font-weight:700';
  est.innerHTML=`✅ ${tipo} guardado${asiMsg}`;
  if(AP==='tareaje')rTareaje();
  if(AP==='asistencia')rAsistencia();
}
function reiniciarEscaner(){
  _detenerCamara();
  _scanWorker=null;_scanTipoSel='TD';_scannerCooldown=false;
  document.getElementById('scanWorkerPanel').style.display='none';
  const qrDiv=document.getElementById('qr-reader');
  qrDiv.style.display='block';qrDiv.innerHTML='';
  setScannerStatus('Reiniciando cámara...','wait');
  // Vuelve a arrancar el mismo motor que se estaba usando
  setTimeout(_scanIos?_sciIniciar:iniciarScanner,300);
}

// ── FOTOCHECK QR ──
function openQRFotocheck(){
  const sel=document.getElementById('fotocheckSelect');
  sel.innerHTML='<option value="">— Seleccionar trabajador —</option>'+
    DB.personal.filter(p=>p.est==='Activo').map(p=>`<option value="${p.id}">${p.ape}, ${p.nom}</option>`).join('');
  document.getElementById('fotocheckDisplay').style.display='none';
  document.getElementById('fc-qr').innerHTML='';
  openM('mFotocheck');
}
function renderFotocheck(){
  const id=parseInt(document.getElementById('fotocheckSelect').value);
  if(!id){document.getElementById('fotocheckDisplay').style.display='none';return;}
  const p=DB.personal.find(x=>x.id===id);if(!p)return;
  document.getElementById('fotocheckDisplay').style.display='block';
  document.getElementById('fc-nombre').textContent=`${p.ape}, ${p.nom}`;
  document.getElementById('fc-cargo').textContent=p.cargo||'';
  document.getElementById('fc-dni').textContent='DNI: '+p.dni;
  document.getElementById('fc-guardia').textContent=(p.guardia?'Guardia '+p.guardia:'')+' '+(p.tipo||'');
  const qrDiv=document.getElementById('fc-qr');
  qrDiv.innerHTML='';
  if(typeof QRCode!=='undefined'){
    new QRCode(qrDiv,{text:'ECO-PERSONAL-'+p.id,width:160,height:160,colorDark:'#0a0a1a',colorLight:'#ffffff'});
  }
}
function imprimirFotocheck(){
  const card=document.getElementById('fotocheckCard').outerHTML;
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes para imprimir',true);return;}
  const S='<'+'/';
  const css='body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f0f0f0;font-family:Arial,sans-serif}'
    +'.fotocheck-card{background:#fff;color:#0a0a1a;border-radius:12px;border:2px solid #1e3a6e;padding:1.4rem 1.2rem;text-align:center;width:200px;box-shadow:0 4px 16px #0003}'
    +'.fc-brand{font-size:.55rem;letter-spacing:.2em;color:#1e3a6e;text-transform:uppercase;font-weight:700;margin-bottom:.4rem}'
    +'.fc-nombre{font-weight:900;font-size:.9rem;margin-bottom:.15rem;color:#0a0a1a;line-height:1.2}'
    +'.fc-cargo{font-size:.65rem;color:#444;margin-bottom:.8rem}'
    +'.fc-dni{font-family:monospace;font-size:.72rem;margin-top:.5rem;color:#333}'
    +'.fc-guardia{font-size:.62rem;color:#666;margin-top:.2rem}'
    +'@media print{body{background:#fff}}';
  const html='<!DOCTYPE html><html><head><title>Fotocheck'+S+'title><style>'+css+S+'style>'+S+'head><body>'+card+S+'body>'+S+'html>';
  win.document.write(html);win.document.close();win.focus();
  setTimeout(function(){win.print();},400);
}

// ── REGISTRO MANUAL ──
// ── ASISTENCIA MANUAL RÁPIDA (✋ → ☀ Día 06:00 · 🌙 Noche 18:00) ──
// Hora fija por convención para diferenciar los registros manuales de los escaneados (hora real)
// Ventana emergente al presionar ✋: asistencia manual (☀/🌙/⌫) + TODAS las opciones de tareaje
let _asiPickerCb=null;
function _asiCloseMenu(){
  if(_asiPickerCb){document.removeEventListener('click',_asiPickerCb);_asiPickerCb=null;}
  const pk=document.getElementById('asiPicker');if(pk)pk.style.display='none';
}
function marcarManualAsi(personalId,fecha,btn){
  _asiCloseMenu();
  let pk=document.getElementById('asiPicker');
  if(!pk){pk=document.createElement('div');pk.id='asiPicker';document.body.appendChild(pk);}
  const p=DB.personal.find(x=>x.id===personalId);
  const rec=DB.tareaje.find(r=>r.personalId===personalId&&r.fecha===fecha);
  const cur=rec?rec.tipo:'';
  let html=`<div style="font-size:.62rem;color:var(--text);margin-bottom:.4rem;font-weight:700">${p?p.ape+', '+p.nom:''} <span style="color:var(--muted2);font-family:monospace;font-weight:400">· ${fecha}</span></div>`;
  html+=`<div style="font-size:.56rem;color:var(--muted2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:.25rem">Asistencia manual (hora fija)</div>
  <div style="display:flex;gap:.3rem;margin-bottom:.55rem">
    <button onclick="_asiCloseMenu();gManualTurno(${personalId},'${fecha}','D')" style="flex:1;background:rgba(245,158,11,.15);border:1px solid #f59e0b60;border-radius:5px;color:#f59e0b;cursor:pointer;font-size:.66rem;padding:.28rem .4rem;font-weight:700;white-space:nowrap">☀ Día 06:00</button>
    <button onclick="_asiCloseMenu();gManualTurno(${personalId},'${fecha}','N')" style="flex:1;background:rgba(59,130,246,.15);border:1px solid #3b82f660;border-radius:5px;color:#60a5fa;cursor:pointer;font-size:.66rem;padding:.28rem .4rem;font-weight:700;white-space:nowrap">🌙 Noche 18:00</button>
    <button onclick="_asiCloseMenu();gManualLimpiar(${personalId},'${fecha}')" title="Borrar la marca de asistencia del día" style="background:rgba(239,68,68,.12);border:1px solid #ef444450;border-radius:5px;color:#ef4444;cursor:pointer;font-size:.66rem;padding:.28rem .4rem;font-weight:700;white-space:nowrap">⌫ Borrar</button>
  </div>`;
  html+=`<div style="font-size:.56rem;color:var(--muted2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:.25rem">Tareo del día (solo tareaje, sin hora)</div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;min-width:240px">`;
  Object.entries(_TARE_T).forEach(([k,v])=>{
    html+=`<button onclick="_asiSetTareo(${personalId},'${fecha}','${k}')" style="background:${v.bg};color:${v.tx};border:2px solid ${k===cur?'#fff':'transparent'};border-radius:5px;padding:4px 2px;font-size:.65rem;font-weight:700;cursor:pointer" title="${v.l}">${k}</button>`;
  });
  html+=`<button onclick="_asiSetTareo(${personalId},'${fecha}','')" style="background:#374151;color:#9ca3af;border:1px solid #6b7280;border-radius:5px;padding:4px 2px;font-size:.62rem;font-weight:700;cursor:pointer" title="Quitar el tareo del día">✕ Quitar</button>
  </div>`;
  const r=btn.getBoundingClientRect();
  const w=260,h=250;
  const left=Math.max(4,Math.min(r.left,window.innerWidth-w-10));
  const top=(window.innerHeight-r.bottom-6>=h)?r.bottom+4:Math.max(4,r.top-h-4);
  pk.style.cssText=`display:block;position:fixed;left:${left}px;top:${top}px;z-index:9999;background:var(--panel2);border:1px solid var(--border);border-radius:8px;padding:.6rem;box-shadow:0 8px 24px rgba(0,0,0,.65);min-width:${w}px`;
  pk.innerHTML=html;
  _asiPickerCb=e=>{if(!pk.contains(e.target))_asiCloseMenu();};
  setTimeout(()=>document.addEventListener('click',_asiPickerCb),10);
}
// Fija cualquier tipo de tareo del día desde Asistencia (no toca la hora de entrada)
async function _asiSetTareo(personalId,fecha,tipo){
  _asiCloseMenu();
  const p=DB.personal.find(x=>x.id===personalId);
  const existing=DB.tareaje.find(r=>r.personalId===personalId&&r.fecha===fecha);
  if(!tipo){
    if(existing){await supaDelete('tareaje',existing.id);DB.tareaje=DB.tareaje.filter(r=>r!==existing);toast('Tareo del día quitado');}
  }else if(existing){
    existing.tipo=tipo;
    const e=await supaUpsert('tareaje',existing);
    if(e)return;
    toast('Tareo: '+tipo+(_TARE_T[tipo]?' — '+_TARE_T[tipo].l:''));
  }else{
    const rec={id:nid('tar'),personalId,fecha,tipo,proy:p?.proy||''};
    DB.tareaje.push(rec);
    const e=await supaUpsert('tareaje',rec);
    if(e){DB.tareaje=DB.tareaje.filter(r=>r!==rec);return;}
    toast('Tareo: '+tipo+(_TARE_T[tipo]?' — '+_TARE_T[tipo].l:''));
  }
  rAsistencia();
  if(AP==='tareaje')rTareaje();
}
async function gManualLimpiar(personalId,fecha){
  const existing=DB.asistencia.find(a=>a.personalId===personalId&&a.fecha===fecha);
  if(!existing){rAsistencia();return;}
  const p=DB.personal.find(x=>x.id===personalId);
  if(!confirm(`¿Quitar la marca de asistencia de ${p?p.ape+', '+p.nom:'#'+personalId} del ${fecha}?\n\nQuedará como AUSENTE (también se quita su tareo TD/TN/A5 si ya fue registrado).`))return;
  const{error}=await supa.from('asistencia').delete().eq('id',existing.id);
  if(error){toast('Error al eliminar: '+error.message,true);return;}
  DB.asistencia=DB.asistencia.filter(a=>a!==existing);
  // Quitar también el tareo del día, solo si es de trabajo (TD/TN/A5) — DL, vacaciones, etc. se respetan
  const tar=DB.tareaje.find(r=>r.personalId===personalId&&r.fecha===fecha&&['TD','TN','A5'].includes(r.tipo));
  if(tar){
    await supaDelete('tareaje',tar.id);
    DB.tareaje=DB.tareaje.filter(r=>r!==tar);
  }
  toast('Marca eliminada — queda como AUSENTE');
  rAsistencia();
}
async function gManualTurno(personalId,fecha,turno){
  const hora=turno==='N'?'18:00':'06:00';
  const p=DB.personal.find(x=>x.id===personalId);
  const existing=DB.asistencia.find(a=>a.personalId===personalId&&a.fecha===fecha);
  if(existing){
    Object.assign(existing,{horaEntrada:hora,registradoPor:CU.nombre});
    const{error}=await supa.from('asistencia').update(toSnake(existing)).eq('id',existing.id);
    if(error){toast('Error al guardar: '+error.message,true);return;}
  }else{
    const rec={personalId,fecha,horaEntrada:hora,horaSalida:'',guardia:p?.guardia||'',estado:'Presente',registradoPor:CU.nombre};
    const{data,error}=await supa.from('asistencia').insert(toSnake(rec)).select().single();
    if(error){toast('Error al guardar: '+error.message,true);return;}
    if(data){rec.id=data.id;DB.asistencia.push(rec);}
  }
  toast(`✋ Manual: ${p?p.ape+', '+p.nom:('#'+personalId)} · ${turno==='N'?'NOCHE 18:00':'DÍA 06:00'}`);
  rAsistencia();
}
function registrarManualAsistencia(personalId,fecha){
  _manualAsiPersonalId=personalId;_manualAsiFecha=fecha;
  const p=DB.personal.find(x=>x.id===personalId);
  const reg=DB.asistencia.find(a=>a.personalId===personalId&&a.fecha===fecha);
  document.getElementById('manAsiNombre').textContent=p?`${p.ape}, ${p.nom} — ${fecha}`:'';
  // Registro manual: hora fija 07:00 por convención, para diferenciarlo de los escaneados (hora real)
  document.getElementById('manAsiEntrada').value=reg?.horaEntrada||'07:00';
  document.getElementById('manAsiSalida').value=reg?.horaSalida||'';
  document.getElementById('manAsiObs').value=reg?.obs||'';
  openM('mManualAsi');
}
async function gManualAsi(){
  const entrada=document.getElementById('manAsiEntrada').value;
  const salida=document.getElementById('manAsiSalida').value;
  const obs=document.getElementById('manAsiObs').value;
  if(!entrada){toast('Ingrese hora de entrada',true);return;}
  const p=DB.personal.find(x=>x.id===_manualAsiPersonalId);
  const fecha=_manualAsiFecha;
  const existing=DB.asistencia.find(a=>a.personalId===_manualAsiPersonalId&&a.fecha===fecha);
  if(existing){
    Object.assign(existing,{horaEntrada:entrada,horaSalida:salida,obs,registradoPor:CU.nombre});
    await supa.from('asistencia').update(toSnake(existing)).eq('id',existing.id);
  }else{
    const rec={personalId:_manualAsiPersonalId,fecha,horaEntrada:entrada,horaSalida:salida,guardia:p?.guardia||'',estado:'Presente',obs,registradoPor:CU.nombre};
    const{data}=await supa.from('asistencia').insert(toSnake(rec)).select().single();
    if(data){rec.id=data.id;DB.asistencia.push(rec);}
  }
  // El tareo NO se crea aquí: se registra en lote con el botón "✅ Registrar Tareo"
  closeM('mManualAsi');rAsistencia();toast('Asistencia manual guardada');
}

// ── EXPORTAR PDF TAREAJE ──
function exportTareajePDF(){
  const fecha=document.getElementById('asiDate').value||today();
  const guardia=document.getElementById('asiGuardia').value;
  const trabajadores=DB.personal.filter(p=>p.est==='Activo'&&(!guardia||p.guardia===guardia));
  const rows=trabajadores.map(p=>{
    const reg=DB.asistencia.find(a=>a.personalId===p.id&&a.fecha===fecha);
    const entrada=reg?.horaEntrada||'—';
    const salida=reg?.horaSalida||'—';
    const horas=reg?.horaEntrada&&reg?.horaSalida?calcHoras(reg.horaEntrada,reg.horaSalida):'—';
    const estado=!reg?.horaEntrada?'AUSENTE':!reg?.horaSalida?'EN TURNO':'COMPLETO';
    const color=estado==='AUSENTE'?'#ef4444':estado==='EN TURNO'?'#f59e0b':'#059669';
    return '<tr><td>'+p.dni+'</td><td>'+p.ape+', '+p.nom+'</td><td>'+(p.tipo||'—')+'</td><td>'+(p.guardia?'Grd.'+p.guardia:'—')+'</td><td style="color:#059669;font-weight:600">'+entrada+'</td><td style="color:#d97706;font-weight:600">'+salida+'</td><td>'+horas+'</td><td style="color:'+color+';font-weight:700">'+estado+'</td><td style="height:28px;border-bottom:1px solid #ccc;min-width:80px"></td></tr>';
  }).join('');
  const presentes=DB.asistencia.filter(a=>a.fecha===fecha&&a.horaEntrada).length;
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes para exportar PDF',true);return;}
  const S='<'+'/';
  const css='body{font-family:Arial,sans-serif;font-size:11px;padding:20px;color:#000}'
    +'.hdr{text-align:center;margin-bottom:12px;border-bottom:3px solid #1e3a6e;padding-bottom:8px}'
    +'h2{margin:0;font-size:15px;color:#1e3a6e}p{margin:3px 0;font-size:10px;color:#555}'
    +'table{width:100%;border-collapse:collapse}'
    +'th{background:#1e3a6e;color:#fff;padding:6px 4px;text-align:left;font-size:10px}'
    +'td{padding:5px 4px;border-bottom:1px solid #eee;font-size:10px}'
    +'tr:nth-child(even){background:#f9f9f9}'
    +'.footer{margin-top:16px;font-size:9px;color:#888;text-align:right}'
    +'@media print{button{display:none}}';
  let body='<div class="hdr"><h2>ECOSERMO — CONTROL DE ASISTENCIA / TAREAJE</h2>';
  body+='<p>Fecha: <strong>'+fecha+'</strong>'+(guardia?' · Guardia: '+guardia:'')+' · Generado por: '+CU.nombre+' · Presentes: '+presentes+'/'+trabajadores.length+'</p></div>';
  body+='<table><thead><tr><th>DNI</th><th>Apellidos y Nombres</th><th>Tipo</th><th>Guardia</th><th>Entrada</th><th>Salida</th><th>Horas</th><th>Estado</th><th>Firma / V°B°</th></tr></thead>';
  body+='<tbody>'+rows+'</tbody></table>';
  body+='<div class="footer">ECOSERMO · Sistema de Gestion Operativa</div>';
  const html='<!DOCTYPE html><html><head><meta charset=utf-8><title>Tareaje '+fecha+S+'title><style>'+css+S+'style>'+S+'head><body>'+body+S+'body>'+S+'html>';
  win.document.write(html);win.document.close();win.focus();
  setTimeout(function(){win.print();},400);
}


// ══ BIENESTAR ══
function rSocial(){document.getElementById('tbSocial').innerHTML=DB.social.map(r=>`<tr><td class="mono">${r.fecha}</td><td>${r.trab}</td><td><span class="badge b-pink">${r.tipo}</span></td><td>${r.desc}</td><td>${r.deriv}</td><td>${bge(r.est)}</td><td><button class="btn btn-del btn-sm" onclick="del('social',${r.id})">🗑</button></td></tr>`).join('');}
function gSocial(){DB.social.push({id:nid('social'),fecha:document.getElementById('soF').value||today(),trab:document.getElementById('soT').value,tipo:document.getElementById('soTi').value,desc:document.getElementById('soD').value,deriv:document.getElementById('soDr').value,est:document.getElementById('soE').value});syncSheet('saveSocial',DB.social[DB.social.length-1]);closeM('mSocial');rSocial();toast('Atención registrada');}

function rResidencia(){
  const ocu=DB.residencia.filter(r=>r.est==='Ocupado').length,tot=DB.residencia.length;
  document.getElementById('resKpis').innerHTML=[{l:'Total Hab.',v:tot,c:'#3b82f6'},{l:'Ocupadas',v:ocu,c:'#f59e0b'},{l:'Disponibles',v:tot-ocu,c:'#10b981'}].map(k=>`<div class="kpi" style="--kc:${k.c}"><div class="kpi-lbl">${k.l}</div><div class="kpi-val">${k.v}</div></div>`).join('');
  document.getElementById('tbResidencia').innerHTML=DB.residencia.map(r=>`<tr><td class="mono" style="color:var(--bsw);font-weight:700">Hab.${r.hab}</td><td>${r.trab||'<span class="text-muted">—</span>'}</td><td>${r.area||'—'}</td><td class="mono">${r.ing||'—'}</td><td class="mono">${r.sal||'—'}</td><td>${bge(r.est)}</td><td>${r.est==='Ocupado'?`<button class="btn btn-del btn-sm" onclick="libHab(${r.id})">↩ Liberar</button>`:''}</td></tr>`).join('');
}
function gResidencia(){const h=document.getElementById('rH').value.trim();if(!h){toast('Ingrese N° habitación',true);return;}DB.residencia.push({id:nid('res'),hab:h,trab:document.getElementById('rT').value,area:document.getElementById('rA').value,ing:document.getElementById('rI').value||today(),sal:document.getElementById('rS').value,est:'Ocupado'});syncSheet('saveResidencia',DB.residencia[DB.residencia.length-1]);closeM('mResidencia');rResidencia();toast('Habitación asignada');}
function libHab(id){const r=DB.residencia.find(x=>x.id===id);if(r){Object.assign(r,{est:'Disponible',trab:'',area:'',ing:'',sal:''});syncSheet('saveResidencia',r);}rResidencia();toast('Habitación liberada');}

function rAli(){
  // Pestañas Registro / Proyección Mensual (js/alimentacionProy.js)
  if(typeof _apyPintarTabs==='function')_apyPintarTabs();
  const t=DB.alimentacion.length;
  document.getElementById('aliKpis').innerHTML=[{l:'Registros del Mes',v:t,c:'#ec4899'},{l:'Desayunos',v:DB.alimentacion.filter(a=>a.des==='✔ Sí').length,c:'#f59e0b'},{l:'Almuerzos',v:DB.alimentacion.filter(a=>a.alm==='✔ Sí').length,c:'#10b981'}].map(k=>`<div class="kpi" style="--kc:${k.c}"><div class="kpi-lbl">${k.l}</div><div class="kpi-val">${k.v}</div></div>`).join('');
  document.getElementById('tbAli').innerHTML=DB.alimentacion.map(r=>`<tr><td class="mono">${r.fecha}</td><td><span class="badge b-blue">${r.turno}</span></td><td>${r.trab}</td><td>${r.area}</td><td>${r.des==='✔ Sí'?'<span class="badge b-green">✔ Sí</span>':'<span class="badge b-red">✘ No</span>'}</td><td>${r.alm==='✔ Sí'?'<span class="badge b-green">✔ Sí</span>':'<span class="badge b-red">✘ No</span>'}</td><td>${r.cen==='✔ Sí'?'<span class="badge b-green">✔ Sí</span>':'<span class="badge b-red">✘ No</span>'}</td><td>${r.obs||'—'}</td><td><button class="btn btn-del btn-sm" onclick="del('alimentacion',${r.id})">🗑</button></td></tr>`).join('');
}
function gAli(){DB.alimentacion.push({id:nid('ali'),fecha:document.getElementById('alF').value||today(),turno:document.getElementById('alTu').value,trab:document.getElementById('alT').value,area:document.getElementById('alA').value,des:document.getElementById('alD').value,alm:document.getElementById('alAl').value,cen:document.getElementById('alC').value,obs:document.getElementById('alO').value});syncSheet('saveAlimentacion',DB.alimentacion[DB.alimentacion.length-1]);closeM('mAli');rAli();toast('Alimentación registrada');}

function rHosp(){document.getElementById('tbHosp').innerHTML=DB.hospedaje.map(r=>`<tr><td class="mono">${r.fecha}</td><td>${r.trab}</td><td>${r.estab}</td><td class="mono tr">${r.noches} noc.</td><td class="mono tr">${fmt(r.costo)}</td><td>${bge(r.tipoCosto)}</td><td>${bge(r.est)}</td><td><button class="btn btn-del btn-sm" onclick="del('hospedaje',${r.id})">🗑</button></td></tr>`).join('');}
function gHosp(){DB.hospedaje.push({id:nid('hosp'),fecha:document.getElementById('hF').value||today(),trab:document.getElementById('hT').value,estab:document.getElementById('hEs').value,noches:+document.getElementById('hN').value||1,costo:+document.getElementById('hC').value||0,tipoCosto:document.getElementById('hTc').value,est:document.getElementById('hE').value});syncSheet('saveHospedaje',DB.hospedaje[DB.hospedaje.length-1]);closeM('mHosp');rHosp();toast('Hospedaje registrado');}

function rLav(){document.getElementById('tbLav').innerHTML=DB.lavanderia.map(r=>`<tr><td class="mono">${r.fecha}</td><td>${r.trab}</td><td><span class="badge b-blue">${r.prendas}</span></td><td class="mono tr">${r.cant}</td><td class="mono">${r.fEnt}</td><td>${bge(r.est)}</td><td><button class="btn btn-del btn-sm" onclick="del('lavanderia',${r.id})">🗑</button></td></tr>`).join('');}
function gLav(){DB.lavanderia.push({id:nid('lav'),fecha:document.getElementById('lvF').value||today(),trab:document.getElementById('lvT').value,prendas:document.getElementById('lvP').value,cant:+document.getElementById('lvC').value||1,fEnt:document.getElementById('lvFE').value,est:document.getElementById('lvE').value});syncSheet('saveLavanderia',DB.lavanderia[DB.lavanderia.length-1]);closeM('mLav');rLav();toast('Lavandería registrada');}

// ══════════════════════════════════════════════════════════════
// ROSTER DE GUARDIAS – Ciclo 14T / 7D proyectado
// ══════════════════════════════════════════════════════════════
let _rosterInicioVista=null;
const _ROSTER_CICLO_T=14, _ROSTER_CICLO_D=7, _ROSTER_CICLO=21;
let _rosterFiltroCargos=new Set(); // cargos seleccionados (vacío = todos)
let _rosterCargoDropEl=null;
const _ROSTER_GUARDIAS=['A','B','C'];

// ── Tipos que se pueden fijar a mano sobre el ciclo ──────────────────────────
// Los de "jornada" reemplazan lo que calcula el ciclo; los de "ausencia" sirven
// para dejar programada una ausencia ya conocida (vacaciones, permiso, DM…).
// Son las mismas marcas del Tareaje para que el roster y el tareo hablen igual.
const _ROSTER_TIPOS=[
  {t:'TD', ic:'☀️', l:'Turno Día',          g:'jor'},
  {t:'TN', ic:'🌙', l:'Turno Noche',        g:'jor'},
  {t:'DL', ic:'🔵', l:'Día Libre',          g:'jor'},
  {t:'DLT',ic:'💚', l:'DL Trabajado',       g:'jor'},
  {t:'A5', ic:'🟠', l:'Anexo 5',            g:'jor'},
  {t:'P',  ic:'📄', l:'Permiso',            g:'aus'},
  {t:'F',  ic:'❌', l:'Falta',              g:'aus'},
  {t:'S',  ic:'⛔', l:'Suspensión',         g:'aus'},
  {t:'DM', ic:'🏥', l:'Descanso Médico',    g:'aus'},
  {t:'V',  ic:'🏖️', l:'Vacaciones',         g:'aus'},
  {t:'LP', ic:'👶', l:'Lic. Paternidad',    g:'aus'},
  {t:'LM', ic:'🤱', l:'Lic. Maternidad',    g:'aus'},
  {t:'LF', ic:'🕯️', l:'Lic. Fallecimiento', g:'aus'}
];
const _ROSTER_AUS=_ROSTER_TIPOS.filter(x=>x.g==='aus').map(x=>x.t);
const _ROSTER_OBRA=['TD','TN','DLT','A5'];
// Color base de cada tipo: se toma del Tareaje para no tener dos paletas
function _rosterTipoCol(t){
  if(t==='TD')return'#10b981';
  if(t==='TN')return'#818cf8';
  if(t==='D'||t==='DL')return'#64748b';
  return(typeof _TARE_T!=='undefined'&&_TARE_T[t]&&_TARE_T[t].bg)||'#94a3b8';
}
// Cómo se pinta una celda de la grilla oscura
function _rosterCelda(t){
  if(!t)return{bg:'rgba(255,255,255,.02)',tx:'#374151',lbl:'·'};
  if(t==='TD')return{bg:'rgba(16,185,129,.18)',tx:'#10b981',lbl:'TD'};
  if(t==='TN')return{bg:'rgba(99,102,241,.18)',tx:'#818cf8',lbl:'TN'};
  if(t==='D'||t==='DL')return{bg:'rgba(239,68,68,.1)',tx:'#64748b',lbl:'DL'};
  const c=_rosterTipoCol(t);
  return{bg:c+'2e',tx:c,lbl:t};
}
// Normaliza EN SITIO las fechas de los días sobreescritos.
// La columna de Supabase guarda timestamp ("2026-08-20T00:00:00+00:00") y al
// volver ya no coincidía con la fecha corta de la grilla: el cambio estaba
// guardado pero no se veía. Se corre antes de cada render, es idempotente.
function _rosterNormOvr(){
  (DB.rosterOvr||[]).forEach(o=>{
    if(o&&typeof o.fecha==='string'&&o.fecha.length>10)o.fecha=o.fecha.slice(0,10);
  });
  // Mismo problema en las fechas de inicio de ciclo y de incorporación
  (DB.rosterConfig||[]).forEach(c=>{
    if(c&&typeof c.fechaInicio==='string'&&c.fechaInicio.length>10)c.fechaInicio=c.fechaInicio.slice(0,10);
  });
  (DB.personalRosterCfg||[]).forEach(c=>{
    if(c&&typeof c.fechaInicio==='string'&&c.fechaInicio.length>10)c.fechaInicio=c.fechaInicio.slice(0,10);
  });
}
// Busca el día sobreescrito de una persona.
// Dos precauciones aprendidas a la mala:
//  1) La fecha se recorta a 10 caracteres antes de comparar, por si la columna
//     devolviera el valor con hora.
//  2) Puede haber VARIAS filas para la misma persona y fecha: mientras la carga
//     estaba truncada en 1000 registros, al no encontrar el original se creaba
//     uno nuevo. Se toma SIEMPRE el de id más alto — el último guardado —, si no
//     la grilla mostraría el valor viejo y parecería que el cambio no se guardó.
const _rFec=f=>String(f||'').slice(0,10);
function _rosterOvrDe(personalId,fecha){
  const f=_rFec(fecha);
  let hit=null;
  (DB.rosterOvr||[]).forEach(o=>{
    if(+o.personalId!==+personalId||_rFec(o.fecha)!==f)return;
    if(!hit||+o.id>+hit.id)hit=o;
  });
  return hit;
}
// Filas repetidas de la misma persona+fecha: se conserva la última y se borran
// las anteriores, en memoria y en la base.
async function _rosterLimpiarDuplicados(){
  const porClave=new Map();
  (DB.rosterOvr||[]).forEach(o=>{
    const k=(+o.personalId)+'|'+_rFec(o.fecha);
    if(!porClave.has(k))porClave.set(k,[]);
    porClave.get(k).push(o);
  });
  const sobran=[];
  porClave.forEach(arr=>{
    if(arr.length<2)return;
    arr.sort((a,b)=>+b.id-+a.id);          // el más nuevo primero
    sobran.push(...arr.slice(1));
  });
  if(!sobran.length){toast('No hay días duplicados');return;}
  if(!confirm('Se encontraron '+sobran.length+' registro(s) duplicado(s) de dias del roster. Se conservara el mas reciente de cada dia y se borraran los anteriores. Continuar?'))return;
  const ids=new Set(sobran.map(o=>+o.id));
  DB.rosterOvr=(DB.rosterOvr||[]).filter(o=>!ids.has(+o.id));
  rRoster();
  toast('Limpiando '+sobran.length+' duplicados…');
  for(const o of sobran)await supaDelete('rosterOvr',o.id);
  toast('✓ '+sobran.length+' duplicado(s) eliminado(s)');
}
function _rosterTipoLbl(t){
  if(t==='D')return'DL';
  const o=_ROSTER_TIPOS.find(x=>x.t===t);
  return o?o.t+' – '+o.l:(t||'');
}

function _rosterLunes(d=new Date()){
  const dx=new Date(d);const day=dx.getDay();
  dx.setDate(dx.getDate()-day+(day===0?-6:1));
  return dx.toISOString().split('T')[0];
}
function _rosterAddDays(iso,n){
  const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().split('T')[0];
}
function _rosterFmt(iso){
  const[,m,d]=iso.split('-');return`${d}/${m}`;
}
function _rosterDia(iso){return new Date(iso+'T12:00:00').getDay();}
const _DN=['DO','LU','MA','MI','JU','VI','SA'];

// Configuración individual sobre la guardia:
//  · turno       → sobreescribe el turno (día / noche / mixto)
//  · fechaInicio → fecha de incorporación: antes de ella la persona no figura.
//    NO reinicia el ciclo: el ritmo TD/TN/DL sigue siendo el de la guardia,
//    para que descanse los mismos días que el resto de su grupo.
function _rosterTipoPersona(fecha,cfg,personalId){
  const pCfg=(DB.personalRosterCfg||[]).find(c=>+c.personalId===+personalId);
  if(pCfg&&pCfg.fechaInicio&&fecha<pCfg.fechaInicio)return null;
  if(pCfg&&pCfg.turno)return _rosterTipo(fecha,{...cfg,turno:pCfg.turno});
  return _rosterTipo(fecha,cfg);
}

function _rosterPersonaTurnoPicker(personalId,ev){
  ev.stopPropagation();
  const existing=document.getElementById('_pRosterPicker');if(existing)existing.remove();
  const p=(DB.personal||[]).find(x=>x.id===personalId);
  const pCfg=(DB.personalRosterCfg||[]).find(c=>+c.personalId===+personalId);
  const cur=pCfg?.turno||null;
  const div=document.createElement('div');
  div.id='_pRosterPicker';
  div.style.cssText='position:fixed;z-index:99999;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:.65rem .7rem;box-shadow:0 8px 32px rgba(0,0,0,.65);min-width:210px;font-family:inherit';
  const nm=p?(p.ape||'')+', '+((p.nom||'').split(' ')[0]):'—';
  const opts=[
    {v:'DIA',  ic:'☀️', lb:'Solo Día (TD)', co:'#f59e0b'},
    {v:'NOCHE',ic:'🌙', lb:'Solo Noche (TN)',co:'#818cf8'},
    {v:'MIXTO',ic:'☀️🌙',lb:'Mixto 7D+7N',  co:'#10b981'},
    {v:'MIXTO_NT',ic:'🌙☀️',lb:'Mixto 7N+7D',co:'#06b6d4'}
  ];
  const curIni=pCfg?.fechaInicio||'';
  const cfgGrd=p?_rosterGetCfg(p.guardia):null;
  const iniGrd=cfgGrd?.fechaInicio||'';
  div.innerHTML=`<div style="font-size:.68rem;font-weight:700;color:var(--text);margin-bottom:.1rem">${nm}</div>
    <div style="font-size:.58rem;color:var(--muted2);margin-bottom:.55rem">Configuración individual (sobreescribe la guardia)</div>
    <div style="display:flex;flex-direction:column;gap:.28rem">
      ${opts.map(o=>`<button onclick="_rosterSetPersonaTurno(${personalId},'${o.v}')" style="display:flex;align-items:center;gap:.5rem;background:${cur===o.v?'rgba(168,85,247,.2)':'rgba(255,255,255,.04)'};border:1px solid ${cur===o.v?'#a855f7':'var(--border)'};border-radius:6px;padding:.3rem .6rem;color:${cur===o.v?'#a855f7':o.co};cursor:pointer;font-size:.7rem;font-weight:${cur===o.v?'700':'500'};text-align:left"><span style="font-size:.8rem">${o.ic}</span>${o.lb}${cur===o.v?' ✓':''}</button>`).join('')}
      <button onclick="_rosterSetPersonaTurno(${personalId},null)" style="display:flex;align-items:center;gap:.5rem;background:${!cur?'rgba(168,85,247,.1)':'rgba(255,255,255,.03)'};border:1px solid ${!cur?'#a855f7':'var(--border)'};border-radius:6px;padding:.3rem .6rem;color:${!cur?'#a855f7':'var(--muted2)'};cursor:pointer;font-size:.7rem;font-weight:${!cur?'700':'400'};text-align:left"><span>↩</span>Heredar turno de guardia${!cur?' ✓':''}</button>
    </div>
    <div style="border-top:1px solid var(--border);margin:.6rem 0 .45rem"></div>
    <div style="font-size:.58rem;color:var(--muted2);margin-bottom:.3rem">Fecha de incorporación</div>
    <input type="date" id="_pRosterIni" value="${curIni}" class="date-ic-azul"
      style="width:100%;background:var(--panel2);border:1px solid ${curIni?'#a855f7':'var(--border)'};border-radius:6px;padding:.28rem .45rem;color:var(--text);font-size:.72rem;color-scheme:dark">
    <div style="display:flex;gap:.28rem;margin-top:.35rem">
      <button onclick="_rosterSetPersonaInicio(${personalId},document.getElementById('_pRosterIni').value)"
        style="flex:1;background:#a855f7;border:none;border-radius:6px;padding:.3rem;color:#fff;cursor:pointer;font-size:.68rem;font-weight:700">💾 Guardar</button>
      <button onclick="_rosterSetPersonaInicio(${personalId},null)"
        style="flex:1;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:6px;padding:.3rem;color:var(--muted2);cursor:pointer;font-size:.68rem">↩ Desde el inicio</button>
    </div>
    <div style="font-size:.55rem;color:var(--muted);margin-top:.35rem;line-height:1.4">
      ${curIni?`Figura desde el <strong style="color:#a855f7">${_rosterFmt(curIni)}</strong>. Antes de esa fecha queda en blanco.`:'Figura desde el inicio del ciclo de la guardia.'}
      <br>Sigue el ritmo de la <strong>Guardia ${p?.guardia||'—'}</strong>${iniGrd?` (ciclo desde ${_rosterFmt(iniGrd)})`:''}: descansa los mismos días que su grupo.
    </div>`;
  document.body.appendChild(div);
  const r=ev.target.getBoundingClientRect();
  let top=r.bottom+4,left=r.left;
  if(left+230>window.innerWidth)left=window.innerWidth-235;
  if(top+340>window.innerHeight)top=Math.max(6,r.top-345);
  div.style.top=top+'px';div.style.left=left+'px';
  setTimeout(()=>document.addEventListener('click',function h(e){if(!div.contains(e.target)){div.remove();document.removeEventListener('click',h);}},{capture:true,once:false}),50);
}

// Guarda o limpia un campo de la config individual; si queda vacía, borra el registro
function _rosterSetPersonaCfg(personalId,campo,valor,msg){
  document.getElementById('_pRosterPicker')?.remove();
  const existing=(DB.personalRosterCfg||[]).find(c=>+c.personalId===+personalId);
  if(existing){
    existing[campo]=valor||null;
    if(!existing.turno&&!existing.fechaInicio){
      DB.personalRosterCfg=DB.personalRosterCfg.filter(c=>c.id!==existing.id);
      supaDelete('personalRosterCfg',existing.id);
    }else syncSheet('savePersonalRosterCfg',existing);
  }else if(valor){
    // Solo se envía el campo que se está configurando: el otro queda sin definir
    const rec={id:nid('prc'),personalId};
    rec[campo]=valor;
    DB.personalRosterCfg.push(rec);syncSheet('savePersonalRosterCfg',rec);
  }
  rRoster();
  toast(msg);
}
function _rosterSetPersonaTurno(personalId,turno){
  _rosterSetPersonaCfg(personalId,'turno',turno,turno?'✓ Turno personal actualizado':'✓ Turno heredado de la guardia');
}
function _rosterSetPersonaInicio(personalId,fecha){
  if(fecha&&!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){toast('Fecha inválida',true);return;}
  _rosterSetPersonaCfg(personalId,'fechaInicio',fecha,fecha?'✓ Se incorpora el '+_rosterFmt(fecha):'✓ Figura desde el inicio del ciclo');
}

function _rosterTipo(fecha,cfg){
  if(!cfg||!cfg.fechaInicio)return null;
  const ini=new Date(cfg.fechaInicio+'T12:00:00');
  const f=new Date(fecha+'T12:00:00');
  const diff=Math.round((f-ini)/(86400000));
  if(diff<0)return null;
  const pos=((diff%_ROSTER_CICLO)+_ROSTER_CICLO)%_ROSTER_CICLO;
  if(cfg.turno==='MIXTO'){
    if(pos<7)return'TD';
    if(pos<14)return'TN';
    return'D';
  }
  // Mixto al revés: empieza de noche y termina de día
  if(cfg.turno==='MIXTO_NT'){
    if(pos<7)return'TN';
    if(pos<14)return'TD';
    return'D';
  }
  return pos<_ROSTER_CICLO_T?(cfg.turno==='NOCHE'?'TN':'TD'):'D';
}

function _rosterGetCfg(guardia){
  return (DB.rosterConfig||[]).find(r=>r.guardia===guardia&&r.activo!==false)||null;
}

// Tabs del Roster: 'grid' = cronograma de 35 días · 'fbnv' = cuadro de las tres
// guardias para un día, armado con la programación (no con el tareaje marcado)
// · 'turno' = el personal del día separado por turno, con su guardia
// (js/rosterTurnos.js) · 'trans' = capacidad de transporte por turno
// (js/rosterTransporte.js).
let _rosterTabAct='grid';
const _ROSTER_TABS={grid:'rosterBody',fbnv:'gdRosBody',turno:'rtnBody',trans:'rtBody',hist:'rhgBody',mov:'rhmBody'};
function _rosterTab(k){
  if(!_ROSTER_TABS[k])k='grid';
  _rosterTabAct=k;
  Object.entries(_ROSTER_TABS).forEach(([n,id])=>{
    const act=n===k;
    const el=document.getElementById(id);
    if(el)el.style.display=act?'':'none';
    const b=document.getElementById('rosterTabBtn-'+n);
    if(b){b.style.background=act?'var(--adm)':'transparent';b.style.color=act?'#fff':'var(--muted2)';}
  });
  if(k==='grid')rRoster();
  else if(k==='fbnv')rGuardiasRoster();
  else if(k==='turno'){if(typeof rRosterTurnos==='function')rRosterTurnos();}
  else if(k==='hist'){if(typeof rRosterHistograma==='function')rRosterHistograma();}
  else if(k==='mov'){if(typeof rRosterMovimiento==='function')rRosterMovimiento();}
  else if(typeof rRosterTransporte==='function')rRosterTransporte();
}

// ── Ancho de las columnas Nombre y Cargo del Cronograma ─────────────────────
// Se arrastra el borde del encabezado, como en Excel; con doble clic la columna
// toma el ancho del texto más largo. Vale para todas las guardias y la barra
// TD + TN (comparten las variables CSS de #rosterBody) y queda en este navegador.
const _ROSTER_COLS={nom:{def:215,min:110,max:480},car:{def:125,min:60,max:420}};
let _rosterAnchos=null;
function _rosterAncho(k){
  if(!_rosterAnchos){
    try{_rosterAnchos=JSON.parse(localStorage.getItem('_rosterAnchos'))||{};}catch(e){_rosterAnchos={};}
  }
  const c=_ROSTER_COLS[k],v=+_rosterAnchos[k];
  return v?Math.min(c.max,Math.max(c.min,Math.round(v))):c.def;
}
function _rosterPonerAnchos(){
  const el=document.getElementById('rosterBody');if(!el||!el.style.setProperty)return;
  Object.keys(_ROSTER_COLS).forEach(k=>el.style.setProperty('--ros-'+k,_rosterAncho(k)+'px'));
}
function _rosterFijarAncho(k,px,guardar){
  _rosterAncho(k);_rosterAnchos[k]=px;_rosterPonerAnchos();
  if(guardar)try{localStorage.setItem('_rosterAnchos',JSON.stringify(_rosterAnchos));}catch(e){}
}
function _rosterColArrastrar(ev,k){
  ev.preventDefault();ev.stopPropagation();
  const asa=ev.currentTarget,x0=ev.clientX,a0=_rosterAncho(k);let movio=false;
  try{asa.setPointerCapture(ev.pointerId);}catch(e){}
  const mover=e=>{if(Math.abs(e.clientX-x0)>2)movio=true;if(movio)_rosterFijarAncho(k,a0+e.clientX-x0);};
  const fin=()=>{
    asa.removeEventListener('pointermove',mover);asa.removeEventListener('pointerup',fin);asa.removeEventListener('pointercancel',fin);
    if(movio)_rosterFijarAncho(k,_rosterAncho(k),true);
  };
  asa.addEventListener('pointermove',mover);asa.addEventListener('pointerup',fin);asa.addEventListener('pointercancel',fin);
}
// Al ancho del texto más largo que se ve en la columna
function _rosterColAuto(k){
  let w=0;
  document.querySelectorAll('#rosterBody [data-ros="'+k+'"]').forEach(d=>{
    let t=0;[...d.children].forEach(c=>{t+=Math.max(c.scrollWidth,c.offsetWidth)+4;});
    if(t>w)w=t;
  });
  if(w)_rosterFijarAncho(k,w+20,true);
}
function _rosterColNormal(){
  _rosterAnchos={};try{localStorage.removeItem('_rosterAnchos');}catch(e){}
  _rosterPonerAnchos();
}
const _rosterColW=k=>`width:var(--ros-${k});min-width:var(--ros-${k});max-width:var(--ros-${k});box-sizing:border-box`;
const _rosterColAsa=k=>`<span onpointerdown="_rosterColArrastrar(event,'${k}')" ondblclick="_rosterColAuto('${k}')" title="Arrastre para cambiar el ancho · doble clic: ajustar al texto" style="position:absolute;top:0;right:0;bottom:0;width:10px;cursor:col-resize;touch-action:none;border-right:3px solid #3b82f6;opacity:.75"></span>`;

function rRoster(){
  _rosterPonerAnchos();
  _rosterNormOvr();   // fechas de Supabase pueden venir con hora
  if(!_rosterInicioVista)_rosterInicioVista=_rosterLunes();
  const hoy=today();
  const dias35=Array.from({length:35},(_,i)=>_rosterAddDays(_rosterInicioVista,i));
  const mesLabel=()=>{
    const meses=new Set(dias35.map(d=>d.slice(0,7)));
    return [...meses].map(m=>{const[y,mo]=m.split('-');return new Date(y,mo-1,1).toLocaleString('es-PE',{month:'long'}).replace(/^\w/,c=>c.toUpperCase())+' '+y;}).join(' / ');
  };

  const personalActivo=(DB.personal||[]).filter(p=>p.est==='Activo');
  const filtroGrd=document.getElementById('rosterFiltroGrd')?.value||'';
  const cargos=[...new Set(personalActivo.map(p=>(p.cargo||'Sin cargo').toUpperCase()))].sort();

  const personasFiltradas=personalActivo.filter(p=>{
    if(filtroGrd&&p.guardia!==filtroGrd)return false;
    if(_rosterFiltroCargos.size&&!_rosterFiltroCargos.has((p.cargo||'Sin cargo').toUpperCase()))return false;
    return true;
  });
  const _cargoLabel=_rosterFiltroCargos.size===0?'Todos los cargos':_rosterFiltroCargos.size===1?[..._rosterFiltroCargos][0].slice(0,20):`${_rosterFiltroCargos.size} cargos`;

  // ── cabecera de días ──
  const hdrs=dias35.map(d=>{
    const dow=_rosterDia(d);
    const esHoy=d===hoy;
    const esDom=dow===0;
    return`<th style="min-width:30px;width:30px;padding:2px 1px;text-align:center;font-size:.55rem;${esHoy?'background:#f59e0b20;color:#f59e0b;border-left:2px solid #f59e0b;border-right:2px solid #f59e0b':''}">${_rosterFmt(d)}<div style="font-size:.45rem;opacity:.7;${esDom?'color:#ef4444;font-weight:700':''}">${_DN[dow]}</div></th>`;
  }).join('');

  // ── secciones por guardia ──
  const secciones=_ROSTER_GUARDIAS.map(grd=>{
    if(filtroGrd&&filtroGrd!==grd)return'';
    const cfg=_rosterGetCfg(grd);
    const personas=personasFiltradas.filter(p=>p.guardia===grd);
    if(!personas.length&&!cfg)return'';

    const cfgLabel=cfg
      ?`<span style="font-size:.62rem;color:var(--muted2)">· Inicio ciclo: <strong style="color:#e2e8f0">${_rosterFmt(cfg.fechaInicio)}</strong> · <strong style="color:${cfg.turno==='NOCHE'?'#6366f1':cfg.turno==='MIXTO'?'#10b981':cfg.turno==='MIXTO_NT'?'#06b6d4':'#f59e0b'}">${cfg.turno==='NOCHE'?'🌙 Turno Noche':cfg.turno==='MIXTO'?'☀️🌙 Mixto 7D+7N':cfg.turno==='MIXTO_NT'?'🌙☀️ Mixto 7N+7D':'☀️ Turno Día'}</strong></span>`
      :`<span style="font-size:.6rem;color:#ef4444">⚠️ Sin configurar</span>`;

    const rows=personas.map(p=>{
      const pCfgPersona=(DB.personalRosterCfg||[]).find(c=>+c.personalId===+p.id);
      const cells=dias35.map(d=>{
        const tipoBase=_rosterTipoPersona(d,cfg,p.id);
        const ovr=_rosterOvrDe(p.id,d);
        const tipo=ovr?ovr.tipo:tipoBase;
        const esOvr=!!ovr;
        const esHoy=d===hoy;
        const dow=_rosterDia(d);
        const _cel=_rosterCelda(tipo);
        const bg=_cel.bg,tx=_cel.tx,lbl=_cel.lbl;
        const mKey=`${p.id}|${d}`;
        const isSel=_rosterMultiSel.has(mKey);
        return`<td onclick="${_rosterMultiMode?`_rosterMultiToggleCell('${mKey}',this)`:`_rosterOvrPicker(${p.id},'${d}',event)`}" title="${esOvr?'⚠️ Día sobreescrito':'Click para cambiar'}" style="text-align:center;padding:0;height:24px;font-size:.55rem;font-weight:700;background:${isSel?'rgba(168,85,247,.45)':bg};color:${isSel?'#fff':tx};${esHoy?'border-left:2px solid #f59e0b;border-right:2px solid #f59e0b':''};cursor:pointer;${isSel?'outline:2px solid #a855f7;outline-offset:-2px;':''}">${lbl}${esOvr&&!isSel?'<span style="font-size:.4rem;line-height:1;display:block;color:#f59e0b">✎</span>':''}</td>`;
      }).join('');
      const grdBadge=p.guardia?`<span style="flex:none;font-size:.5rem;padding:1px 4px;background:rgba(245,158,11,.15);color:#f59e0b;border-radius:3px;font-weight:700">${p.guardia}</span>`:'';
      const _pTurno=pCfgPersona?.turno;
      const _pIni=pCfgPersona?.fechaInicio;
      const _pTurnoIc=_pTurno==='DIA'?'☀️':_pTurno==='NOCHE'?'🌙':_pTurno==='MIXTO'?'⇄':_pTurno==='MIXTO_NT'?'⇆':null;
      const _pIc=(_pTurnoIc||'')+(_pIni?'📅':'')||'⚙';
      const _pTit=[_pTurno?'Turno personal: '+_pTurno:'',_pIni?'Se incorpora el '+_rosterFmt(_pIni):''].filter(Boolean).join(' · ')||'Click para configurar turno individual o fecha de incorporación';
      const _pAct=_pTurno||_pIni;
      const turnoBadge=`<span onclick="_rosterPersonaTurnoPicker(${p.id},event)" title="${_pTit}" style="flex:none;cursor:pointer;margin-left:2px;font-size:.45rem;padding:1px 4px;border-radius:3px;font-weight:700;${_pAct?'background:rgba(168,85,247,.2);color:#a855f7;border:1px solid rgba(168,85,247,.4)':'background:rgba(255,255,255,.05);color:var(--muted2);border:1px solid rgba(255,255,255,.1)'}">${_pIc}</span>`;
      const _tt=t=>String(t||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
      return`<tr>
        <td title="${_tt((p.ape||'')+', '+(p.nom||''))}" style="padding:.2rem .5rem;font-size:.68rem;font-weight:600;color:var(--text);${_rosterColW('nom')}"><div data-ros="nom" style="display:flex;align-items:center;gap:3px;white-space:nowrap"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${p.ape||''}, ${(p.nom||'').split(' ')[0]}</span>${grdBadge}${turnoBadge}</div></td>
        <td title="${_tt((p.cargo||'').toUpperCase())}" style="padding:.2rem .5rem;font-size:.62rem;color:var(--muted2);${_rosterColW('car')}"><div data-ros="car" style="display:flex;white-space:nowrap"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${(p.cargo||'').toUpperCase()}</span></div></td>
        ${cells}
      </tr>`;
    }).join('');

    const sinPersonas=personas.length===0
      ?`<tr><td colspan="${35+2}" style="text-align:center;font-size:.65rem;color:var(--muted2);padding:.6rem">Sin personal asignado a Guardia ${grd}</td></tr>`:'';

    const _tipoHoyBase=cfg?_rosterTipo(hoy,cfg):null;
    let _cTD=0,_cTN=0,_cDL=0,_cAus=0;
    personas.forEach(p=>{
      const ovr=_rosterOvrDe(p.id,hoy);
      const t=ovr?ovr.tipo:_tipoHoyBase;
      if(t==='TD')_cTD++;else if(t==='TN')_cTN++;
      else if(t==='D'||t==='DL')_cDL++;
      else if(_ROSTER_AUS.includes(t))_cAus++;
    });
    const _tipoHoy=_tipoHoyBase;
    const _badge=(n,lbl,bg,col)=>n>0?`<span style="font-size:.65rem;font-weight:700;background:${bg};color:${col};padding:2px 9px;border-radius:4px">${n} ${lbl}</span>`:'';
    const resumenHoy=_tipoHoy?`<div style="display:flex;align-items:center;gap:.35rem;margin-left:.4rem"><span style="font-size:.58rem;color:var(--muted2);font-weight:600">HOY:</span>${_badge(_cTD,'TD','rgba(16,185,129,.22)','#10b981')}${_badge(_cTN,'TN','rgba(99,102,241,.22)','#818cf8')}${_badge(_cDL,'DL','rgba(100,116,139,.22)','#94a3b8')}${_badge(_cAus,'AUS','rgba(239,68,68,.18)','#ef4444')}</div>`:'';
    return`<div style="margin-bottom:1.2rem">
      <div style="display:flex;align-items:center;gap:.6rem;padding:.4rem .6rem;background:rgba(245,158,11,.08);border-left:4px solid #f59e0b;border-radius:0 6px 6px 0;margin-bottom:.4rem;flex-wrap:wrap">
        <span style="font-size:.75rem;font-weight:800;color:#f59e0b">GUARDIA ${grd}</span>
        <span style="font-size:.62rem;color:var(--muted2)">· ${personas.length} persona${personas.length!==1?'s':''}</span>
        ${cfgLabel}
        ${resumenHoy}
        <button onclick="_rosterOpenCfg('${grd}')" style="margin-left:auto;background:rgba(99,102,241,.12);border:1px solid rgba(99,102,241,.3);color:#818cf8;border-radius:5px;padding:2px 8px;font-size:.6rem;cursor:pointer">⚙️ Configurar</button>
      </div>
      <div style="overflow-x:auto">
        <table style="border-collapse:collapse;table-layout:fixed;font-size:.65rem">
          <thead><tr>
            <th style="text-align:left;padding:.2rem .5rem;font-size:.6rem;color:var(--muted2);white-space:nowrap;position:relative;overflow:hidden;${_rosterColW('nom')}">Nombre${_rosterColAsa('nom')}</th>
            <th style="text-align:left;padding:.2rem .5rem;font-size:.6rem;color:var(--muted2);white-space:nowrap;position:relative;overflow:hidden;${_rosterColW('car')}">Cargo${_rosterColAsa('car')}</th>
            ${hdrs}
          </tr></thead>
          <tbody>${rows}${sinPersonas}</tbody>
        </table>
      </div>
    </div>`;
  }).join('');

  // ── KPI del día activo (hoy) ──
  let _kpiTD=0,_kpiTN=0,_kpiDL=0,_kpiAus=0;
  const _kpiAusDet={};
  personasFiltradas.filter(p=>p.guardia).forEach(p=>{
    const cfg=_rosterGetCfg(p.guardia);
    if(!cfg)return;
    const ovr=_rosterOvrDe(p.id,hoy);
    const t=ovr?ovr.tipo:_rosterTipo(hoy,cfg);
    if(t==='TD')_kpiTD++;
    else if(t==='TN')_kpiTN++;
    else if(t==='D'||t==='DL')_kpiDL++;
    else if(_ROSTER_AUS.includes(t)){_kpiAus++;_kpiAusDet[t]=(_kpiAusDet[t]||0)+1;}
  });
  const _ausSub=Object.entries(_kpiAusDet).map(([t,n])=>n+' '+t).join(' · ')||'ninguna';
  const _kpiCard=(lbl,val,col,sub)=>`<div style="background:var(--panel);border:1px solid ${col};border-top:3px solid ${col};border-radius:8px;padding:.55rem .9rem;display:flex;flex-direction:column;gap:.15rem;min-width:110px">
      <span style="font-size:.58rem;text-transform:uppercase;letter-spacing:.07em;color:var(--muted2)">${lbl}</span>
      <span style="font-size:1.8rem;font-weight:800;color:${col};line-height:1">${val}</span>
      <span style="font-size:.58rem;color:var(--muted2)">${sub}</span>
    </div>`;
  const kpiHoy=`<div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:.8rem">
    ${_kpiCard('TD · Hoy',_kpiTD,'#10b981','personas en obra')}
    ${_kpiCard('TN · Hoy',_kpiTN,'#818cf8','turno noche')}
    ${_kpiCard('DL · Hoy',_kpiDL,'#64748b','día libre')}
    ${_kpiCard('Ausencias · Hoy',_kpiAus,'#ef4444',_ausSub)}
    ${_kpiCard('Total activos',_kpiTD+_kpiTN+_kpiDL+_kpiAus,'#f59e0b','con guardia asignada')}
  </div>`;

  // ── barra resumen diario TD+TN ──
  const _sumaDia=dias35.map(d=>{
    let n=0;
    _ROSTER_GUARDIAS.forEach(g=>{
      const cfg=_rosterGetCfg(g);if(!cfg)return;
      personasFiltradas.filter(p=>p.guardia===g).forEach(p=>{
        const tipoBase=_rosterTipoPersona(d,cfg,p.id);
        const ovr=_rosterOvrDe(p.id,d);
        const t=ovr?ovr.tipo:tipoBase;
        if(_ROSTER_OBRA.includes(t))n++;   // TD, TN, DL trabajado y Anexo 5 van a obra
      });
    });
    return n;
  });
  const barraResumen=`<div style="overflow-x:auto;margin-bottom:.5rem">
    <table style="border-collapse:collapse;table-layout:fixed;font-size:.65rem">
      <tbody><tr>
        <td style="${_rosterColW('nom')};overflow:hidden;padding:.3rem .5rem;font-size:.6rem;font-weight:700;color:#10b981;white-space:nowrap;background:rgba(16,185,129,.07);border-left:4px solid #10b981;border-radius:0 4px 4px 0">TD + TN · TOTAL</td>
        <td style="${_rosterColW('car')};background:rgba(16,185,129,.07)"></td>
        ${dias35.map((d,i)=>{const n=_sumaDia[i];const esHoy=d===hoy;const dow=_rosterDia(d);const esDom=dow===0;return`<td style="text-align:center;width:30px;min-width:30px;padding:2px 0;font-size:.68rem;font-weight:800;color:${n>0?'#10b981':'var(--muted2)'};background:${esHoy?'rgba(245,158,11,.15)':n>0?'rgba(16,185,129,.07)':'transparent'};${esHoy?'border-left:2px solid #f59e0b;border-right:2px solid #f59e0b':''};${esDom?'color:#f87171':''}border-bottom:1px solid var(--border)">${n>0?n:'·'}</td>`;}).join('')}
      </tr></tbody>
    </table>
  </div>`;

  // ── leyenda ──
  // Solo se listan los tipos que realmente aparecen, para no llenar de chips inútiles
  const _tiposEnVista=new Set();
  _ROSTER_GUARDIAS.forEach(g=>{
    const cfg=_rosterGetCfg(g);if(!cfg)return;
    personasFiltradas.filter(p=>p.guardia===g).forEach(p=>{
      dias35.forEach(d=>{
        const ovr=_rosterOvrDe(p.id,d);
        const t=ovr?ovr.tipo:_rosterTipoPersona(d,cfg,p.id);
        if(t)_tiposEnVista.add(t==='D'?'DL':t);
      });
    });
  });
  const leyenda=`<div style="display:flex;gap:.45rem;flex-wrap:wrap;align-items:center;margin-bottom:.8rem;font-size:.65rem">
    ${_ROSTER_TIPOS.filter(o=>_tiposEnVista.has(o.t)).map(o=>{
      const c=_rosterTipoCol(o.t);
      return`<span style="background:${c}2e;color:${c};border:1px solid ${c}66;border-radius:4px;padding:2px 8px;font-weight:700">${o.t} = ${o.l}</span>`;
    }).join('')}
    <span style="background:#f59e0b20;color:#f59e0b;border-radius:4px;padding:2px 8px;font-weight:700;border:1px solid #f59e0b40">HOY</span>
    <span style="font-size:.58rem;color:var(--muted2);margin-left:.3rem">Ciclo: ${_ROSTER_CICLO_T} días trabajando · ${_ROSTER_CICLO_D} días descansando · ✎ = día fijado a mano</span>
    <button onclick="_rosterColAuto('nom');_rosterColAuto('car')" title="También puede arrastrar el borde azul de Nombre o Cargo" style="background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.4);color:#60a5fa;border-radius:5px;padding:2px 8px;font-size:.62rem;font-weight:700;cursor:pointer">↔ Ajustar columnas al texto</button>
    <button onclick="_rosterColNormal()" style="background:none;border:1px solid var(--border);color:var(--muted2);border-radius:5px;padding:2px 8px;font-size:.62rem;cursor:pointer">↺ Ancho normal</button>
  </div>`;

  document.getElementById('rosterBody').innerHTML=`
    <!-- Controles -->
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:flex-end;margin-bottom:.9rem">
      <div>
        <div style="font-size:.6rem;color:var(--muted2);margin-bottom:.2rem;text-transform:uppercase;letter-spacing:.05em">Guardia</div>
        <select id="rosterFiltroGrd" onchange="rRoster()" style="background:var(--panel2);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.3rem .65rem;font-size:.78rem">
          <option value="">Todas</option>
          <option value="A" ${filtroGrd==='A'?'selected':''}>Guardia A</option>
          <option value="B" ${filtroGrd==='B'?'selected':''}>Guardia B</option>
          <option value="C" ${filtroGrd==='C'?'selected':''}>Guardia C</option>
        </select>
      </div>
      <div style="position:relative">
        <div style="font-size:.6rem;color:var(--muted2);margin-bottom:.2rem;text-transform:uppercase;letter-spacing:.05em">Cargo</div>
        <button id="rosterCargoBtn" onclick="_rosterOpenCargoFilter(event)" style="background:var(--panel2);border:1px solid ${_rosterFiltroCargos.size?'#a855f7':'var(--border)'};border-radius:6px;color:${_rosterFiltroCargos.size?'#a855f7':'var(--text)'};padding:.3rem .65rem;font-size:.78rem;cursor:pointer;min-width:160px;text-align:left;display:flex;align-items:center;gap:.4rem">
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${_cargoLabel}</span>
          <span style="font-size:.6rem;color:var(--muted2)">▾</span>
          ${_rosterFiltroCargos.size?`<span onclick="event.stopPropagation();_rosterFiltroCargos.clear();rRoster()" style="font-size:.65rem;color:#ef4444;margin-left:.2rem" title="Limpiar filtro">✕</span>`:''}
        </button>
      </div>
      <div style="display:flex;align-items:center;gap:.4rem;margin-left:auto">
        <button onclick="_rosterNavegar(-35)" style="background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:.3rem .7rem;color:var(--text);cursor:pointer;font-size:.8rem" title="5 semanas atrás">«</button>
        <button onclick="_rosterNavegar(-7)" style="background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:.3rem .7rem;color:var(--text);cursor:pointer;font-size:.8rem">◀</button>
        <span style="font-size:.78rem;font-weight:700;color:var(--text);min-width:200px;text-align:center">${mesLabel()}</span>
        <button onclick="_rosterNavegar(7)" style="background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:.3rem .7rem;color:var(--text);cursor:pointer;font-size:.8rem">▶</button>
        <button onclick="_rosterNavegar(35)" style="background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:.3rem .7rem;color:var(--text);cursor:pointer;font-size:.8rem" title="5 semanas adelante">»</button>
        <button onclick="_rosterInicioVista=_rosterLunes();rRoster()" style="background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.3);border-radius:6px;padding:.3rem .7rem;color:#f59e0b;cursor:pointer;font-size:.72rem;font-weight:700">Hoy</button>
        <button onclick="_rosterPrintPDF()" style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.35);border-radius:6px;padding:.3rem .7rem;color:#ef4444;cursor:pointer;font-size:.72rem;font-weight:700">🖨️ PDF</button>
        <button onclick="_rosterOpenExport()" style="background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.35);border-radius:6px;padding:.3rem .7rem;color:#10b981;cursor:pointer;font-size:.72rem;font-weight:700">📥 Excel</button>
        <button onclick="_rosterLimpiarDuplicados()" title="Busca dias repetidos de la misma persona y deja solo el ultimo guardado" style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.35);border-radius:6px;padding:.3rem .7rem;color:#ef4444;cursor:pointer;font-size:.72rem;font-weight:700">🧹 Duplicados</button>
        <button onclick="_rosterToggleMulti()" style="background:${_rosterMultiMode?'rgba(168,85,247,.2)':'rgba(168,85,247,.08)'};border:1px solid ${_rosterMultiMode?'#a855f7':'rgba(168,85,247,.3)'};border-radius:6px;padding:.3rem .7rem;color:${_rosterMultiMode?'#a855f7':'#c084fc'};cursor:pointer;font-size:.72rem;font-weight:700">${_rosterMultiMode?'✕ Cancelar':'☰ Multi-selección'}</button>
      </div>
    </div>
    ${_rosterMultiMode?`<div style="position:sticky;top:0;z-index:100;display:flex;align-items:center;gap:.5rem;padding:.45rem .8rem;margin-bottom:.6rem;background:rgba(168,85,247,.12);border:1px solid rgba(168,85,247,.35);border-radius:8px;flex-wrap:wrap">
      <span style="font-size:.72rem;font-weight:700;color:#a855f7">☰ Multi-selección activa</span>
      <span id="rosterMultiCount" style="font-size:.68rem;color:var(--muted2)">${_rosterMultiSel.size} celda${_rosterMultiSel.size!==1?'s':''} seleccionada${_rosterMultiSel.size!==1?'s':''}</span>
      <div style="display:flex;gap:.3rem;margin-left:auto;flex-wrap:wrap;align-items:center">
        ${_ROSTER_TIPOS.map(o=>{
          const c=_rosterTipoCol(o.t);
          return`<button onclick="_rosterMultiApply('${o.t}')" title="${o.l}" style="background:${c}26;color:${c};border:1px solid ${c}66;border-radius:5px;padding:.25rem .55rem;font-size:.7rem;font-weight:700;cursor:pointer;white-space:nowrap">${o.ic} ${o.t}</button>`;
        }).join('')}
        <button onclick="_rosterMultiApply('RESET')" style="background:rgba(245,158,11,.12);color:#f59e0b;border:1px solid rgba(245,158,11,.3);border-radius:5px;padding:.25rem .65rem;font-size:.7rem;font-weight:700;cursor:pointer;white-space:nowrap">↺ Restaurar ciclo</button>
      </div>
    </div>`:''}
    ${kpiHoy}
    ${leyenda}
    ${barraResumen}
    ${secciones||'<div style="text-align:center;color:var(--muted2);padding:2rem">Sin personal activo con guardia asignada. Asigna guardias en el módulo Personal / RR.HH.</div>'}
    <!-- Modal export Excel -->
    <div id="rosterExportModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;align-items:center;justify-content:center">
      <div style="background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:1.4rem 1.6rem;min-width:320px;max-width:380px;box-shadow:0 16px 48px rgba(0,0,0,.7)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
          <span style="font-weight:700;font-size:.9rem;color:var(--text)">📥 Exportar Roster a Excel</span>
          <button onclick="_rosterCloseExport()" style="background:none;border:none;color:var(--muted2);cursor:pointer;font-size:1.1rem">✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:.8rem">
          <div>
            <label style="font-size:.65rem;color:var(--muted2);display:block;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.05em">Fecha inicio</label>
            <input type="date" id="rosterExportDesde" style="width:100%;background:var(--panel2);border:1px solid var(--border);border-radius:7px;color:var(--text);padding:.4rem .7rem;font-size:.82rem;box-sizing:border-box;color-scheme:dark">
          </div>
          <div>
            <label style="font-size:.65rem;color:var(--muted2);display:block;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.05em">Fecha fin</label>
            <input type="date" id="rosterExportHasta" style="width:100%;background:var(--panel2);border:1px solid var(--border);border-radius:7px;color:var(--text);padding:.4rem .7rem;font-size:.82rem;box-sizing:border-box;color-scheme:dark">
          </div>
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.3rem">
              <label style="font-size:.65rem;color:var(--muted2);text-transform:uppercase;letter-spacing:.05em">Cargos <span id="rosterExportNCargo" style="text-transform:none;letter-spacing:0"></span></label>
              <span style="display:flex;gap:.6rem">
                <button type="button" onclick="_rosterExportMarcar(true)" style="background:none;border:none;color:#a855f7;cursor:pointer;font-size:.68rem;padding:0">Todos</button>
                <button type="button" onclick="_rosterExportMarcar(false)" style="background:none;border:none;color:#a855f7;cursor:pointer;font-size:.68rem;padding:0">Ninguno</button>
              </span>
            </div>
            <div id="rosterExportCargos" style="max-height:170px;overflow-y:auto;background:var(--panel2);border:1px solid var(--border);border-radius:7px;padding:.25rem .3rem"></div>
          </div>
          <div>
            <label style="font-size:.65rem;color:var(--muted2);display:block;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.05em">Agrupar por</label>
            <div style="display:flex;gap:1rem;font-size:.78rem;color:var(--text)">
              <label style="display:flex;align-items:center;gap:.35rem;cursor:pointer;text-transform:none;letter-spacing:0;font-size:.78rem;color:var(--text)"><input type="radio" name="rosterExportAgr" value="guardia" checked style="width:auto;margin:0;accent-color:#10b981"> Guardia</label>
              <label style="display:flex;align-items:center;gap:.35rem;cursor:pointer;text-transform:none;letter-spacing:0;font-size:.78rem;color:var(--text)"><input type="radio" name="rosterExportAgr" value="cargo" style="width:auto;margin:0;accent-color:#10b981"> Cargo</label>
            </div>
          </div>
          <div style="font-size:.62rem;color:var(--muted2)">Máximo 90 días por exportación. Se incluye el personal activo con guardia de los cargos marcados.</div>
        </div>
        <div style="display:flex;gap:.6rem;justify-content:flex-end;margin-top:1.1rem">
          <button onclick="_rosterCloseExport()" style="background:var(--panel2);border:1px solid var(--border);border-radius:7px;padding:.4rem 1rem;color:var(--text);cursor:pointer;font-size:.8rem">Cancelar</button>
          <button onclick="_rosterDoExport()" style="background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.4);border-radius:7px;padding:.4rem 1rem;color:#10b981;cursor:pointer;font-size:.8rem;font-weight:700">📥 Exportar</button>
        </div>
      </div>
    </div>
    <!-- Modal config -->
    <div id="rosterCfgModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:none;align-items:center;justify-content:center">
      <div style="background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:1.4rem 1.6rem;min-width:320px;max-width:400px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
          <span id="rosterCfgTitle" style="font-weight:700;font-size:.9rem;color:var(--text)">⚙️ Configurar Guardia</span>
          <button onclick="_rosterCloseCfg()" style="background:none;border:none;color:var(--muted2);cursor:pointer;font-size:1.1rem">✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:.8rem">
          <div>
            <label style="font-size:.65rem;color:var(--muted2);display:block;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.05em">Fecha de inicio del ciclo (día 1 de los 14 trabajando)</label>
            <input type="date" id="rosterCfgFecha" style="width:100%;background:var(--panel2);border:1px solid var(--border);border-radius:7px;color:var(--text);padding:.4rem .7rem;font-size:.82rem;box-sizing:border-box;color-scheme:dark">
          </div>
          <div>
            <label style="font-size:.65rem;color:var(--muted2);display:block;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.05em">Tipo de turno</label>
            <div style="display:flex;flex-direction:column;gap:.4rem">
              <label style="cursor:pointer;display:flex;align-items:center;gap:.4rem;background:rgba(245,158,11,.07);border:1px solid rgba(245,158,11,.2);border-radius:6px;padding:.35rem .6rem">
                <input type="radio" name="rosterCfgTurno" value="DIA" style="accent-color:#f59e0b">
                <span style="font-size:.8rem;color:#f59e0b;font-weight:600">☀️ Turno Día — 14 días TD · 7 días DL</span>
              </label>
              <label style="cursor:pointer;display:flex;align-items:center;gap:.4rem;background:rgba(99,102,241,.07);border:1px solid rgba(99,102,241,.2);border-radius:6px;padding:.35rem .6rem">
                <input type="radio" name="rosterCfgTurno" value="NOCHE" style="accent-color:#6366f1">
                <span style="font-size:.8rem;color:#818cf8;font-weight:600">🌙 Turno Noche — 14 días TN · 7 días DL</span>
              </label>
              <label style="cursor:pointer;display:flex;align-items:center;gap:.4rem;background:rgba(16,185,129,.07);border:1px solid rgba(16,185,129,.2);border-radius:6px;padding:.35rem .6rem">
                <input type="radio" name="rosterCfgTurno" value="MIXTO" style="accent-color:#10b981">
                <span style="font-size:.8rem;color:#10b981;font-weight:600">☀️🌙 Mixto — 7 días TD · 7 días TN · 7 días DL</span>
              </label>
              <label style="cursor:pointer;display:flex;align-items:center;gap:.4rem;background:rgba(6,182,212,.07);border:1px solid rgba(6,182,212,.2);border-radius:6px;padding:.35rem .6rem">
                <input type="radio" name="rosterCfgTurno" value="MIXTO_NT" style="accent-color:#06b6d4">
                <span style="font-size:.8rem;color:#06b6d4;font-weight:600">🌙☀️ Mixto — 7 días TN · 7 días TD · 7 días DL</span>
              </label>
            </div>
          </div>
          <button onclick="_rosterGuardarCfg()" style="background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.4);color:#10b981;border-radius:8px;padding:.55rem;font-size:.82rem;font-weight:700;cursor:pointer;width:100%">✓ Guardar configuración</button>
        </div>
      </div>
    </div>
  `;
}

function _rosterNavegar(dias){
  _rosterInicioVista=_rosterAddDays(_rosterInicioVista||_rosterLunes(),dias);
  rRoster();
}

function _rosterPrintPDF(){
  const hoy=today();
  const desde=_rosterInicioVista||_rosterLunes();
  const dias35=Array.from({length:35},(_,i)=>_rosterAddDays(desde,i));
  const filtroGrd=document.getElementById('rosterFiltroGrd')?.value||'';
  const personalActivo=(DB.personal||[]).filter(p=>p.est==='Activo');
  const personasFiltradas=personalActivo.filter(p=>{
    if(filtroGrd&&p.guardia!==filtroGrd)return false;
    if(_rosterFiltroCargos.size&&!_rosterFiltroCargos.has((p.cargo||'Sin cargo').toUpperCase()))return false;
    return true;
  });
  const meses=new Set(dias35.map(d=>d.slice(0,7)));
  const mesLabel=[...meses].map(m=>{const[y,mo]=m.split('-');return new Date(y,+mo-1,1).toLocaleString('es-PE',{month:'long'}).replace(/^\w/,c=>c.toUpperCase())+' '+y;}).join(' / ');
  const DN=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const tdHdrs=dias35.map(d=>{
    const dow=new Date(d+'T12:00:00').getDay();
    const es=d===hoy,esDom=dow===0;
    return`<th style="text-align:center;width:19px;min-width:19px;padding:1px 0;font-size:5.5px;${es?'background:#fef3c7;color:#92400e;font-weight:900':esDom?'background:#fee2e2;color:#991b1b':'background:#1e3a5f;color:#fff'}">${+d.slice(8)}<br><span style="font-size:4.5px">${DN[dow]}</span></th>`;
  }).join('');
  let seccionesHTML='';
  _ROSTER_GUARDIAS.forEach(grd=>{
    if(filtroGrd&&filtroGrd!==grd)return;
    const cfg=_rosterGetCfg(grd);
    const personas=personasFiltradas.filter(p=>p.guardia===grd);
    if(!personas.length)return;
    const turnoLabel=cfg?(cfg.turno==='NOCHE'?'Turno Noche':cfg.turno==='MIXTO'?'Mixto 7D+7N':cfg.turno==='MIXTO_NT'?'Mixto 7N+7D':'Turno Día'):'Sin config.';
    const cicloLabel=cfg?`Inicio ciclo: ${cfg.fechaInicio}`:'';
    const hBg=grd==='A'?'#0c4a6e':grd==='B'?'#3b0764':'#064e3b';
    const rows=personas.map((p,idx)=>{
      const cells=dias35.map(d=>{
        const tipoBase=cfg?_rosterTipo(d,cfg):null;
        const ovr=_rosterOvrDe(p.id,d);
        const tipo=ovr?ovr.tipo:tipoBase;
        // Hoja blanca: fondo claro del color del tipo y texto del mismo tono oscuro
        let bg='',tx='#94a3b8',lbl='·';
        if(tipo==='TD'){bg='#d1fae5';tx='#065f46';lbl='TD';}
        else if(tipo==='TN'){bg='#e0e7ff';tx='#3730a3';lbl='TN';}
        else if(tipo==='D'||tipo==='DL'){bg='#f1f5f9';tx='#64748b';lbl='DL';}
        else if(tipo){const c=_rosterTipoCol(tipo);bg=c+'26';tx=c;lbl=tipo;}
        const esHoy=d===hoy;
        return`<td style="text-align:center;padding:0;height:16px;font-size:5.5px;font-weight:700;${bg?`background:${bg};color:${tx};`:'color:#cbd5e1;'}border:1px solid #e2e8f0;${esHoy?'outline:2px solid #f59e0b;outline-offset:-2px;':''}">${lbl}${ovr?'*':''}</td>`;
      }).join('');
      const rowBg=idx%2===0?'#ffffff':'#f8fafc';
      return`<tr style="background:${rowBg}"><td style="font-size:6.5px;font-weight:700;padding:1px 4px;border:1px solid #e2e8f0;white-space:nowrap">${idx+1}. ${p.ape||''}, ${(p.nom||'').split(' ')[0]}</td><td style="font-size:5.8px;padding:1px 3px;border:1px solid #e2e8f0;color:#64748b;white-space:nowrap">${(p.cargo||'—').slice(0,22)}</td>${cells}</tr>`;
    }).join('');
    seccionesHTML+=`<div style="margin-bottom:10px">
      <div style="background:${hBg};color:#fff;padding:4px 8px;border-radius:4px 4px 0 0;font-size:8px;font-weight:700;display:flex;justify-content:space-between">
        <span>GUARDIA ${grd} · ${personas.length} personas</span>
        <span style="font-weight:400;font-size:7px">${turnoLabel} · ${cicloLabel}</span>
      </div>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr style="background:#e2e8f0"><th style="text-align:left;font-size:6.5px;padding:2px 4px;border:1px solid #cbd5e1;min-width:120px">Nombre</th><th style="text-align:left;font-size:6.5px;padding:2px 3px;border:1px solid #cbd5e1;min-width:80px">Cargo</th>${tdHdrs}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  });
  const _logoUrl=window.location.href.replace(/[^\/\\]+$/,'')+EMPRESA.logo;
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Roster de Guardias</title>
<style>@page{size:A3 landscape;margin:.6cm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:8px;color:#111;margin:0}
.hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #1e3a5f;padding-bottom:6px;margin-bottom:8px}
.hdr img{height:40px;object-fit:contain}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>
<div class="hdr">
  <img src="${_logoUrl}" alt="Ecosermo">
  <div style="text-align:center"><div style="font-size:14px;font-weight:900;color:#1e3a5f">ROSTER DE GUARDIAS</div><div style="font-size:8px;color:#64748b">Cronograma de Rotación de Personal</div></div>
  <div style="text-align:right;font-size:7px;color:#64748b"><div style="font-weight:700;color:#1e3a5f;font-size:9px">${mesLabel}</div><div>Generado: ${new Date().toLocaleString('es-PE')}</div><div style="font-size:6px;margin-top:2px;background:#fef9c3;color:#854d0e;padding:1px 4px;border-radius:3px">* = día sobreescrito manualmente</div></div>
</div>
${seccionesHTML}
</body></html>`;
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes',true);return;}
  win.document.write(html);win.document.close();win.focus();setTimeout(()=>win.print(),600);
}

function _rosterOpenExport(){
  const modal=document.getElementById('rosterExportModal');
  if(!modal)return;
  // Fecha inicio: inicio de vista actual (la menor fecha visible)
  const desde=_rosterInicioVista||_rosterLunes();
  // Fecha fin: 34 días después (5 semanas = vista completa actual)
  const hasta=_rosterAddDays(desde,34);
  document.getElementById('rosterExportDesde').value=desde;
  document.getElementById('rosterExportHasta').value=hasta;
  // Cargos: los del personal activo con guardia. Vienen marcados los que filtra
  // la pantalla (o todos, si no hay filtro de cargo).
  const box=document.getElementById('rosterExportCargos');
  if(box){
    const cnt={};
    (DB.personal||[]).filter(p=>p.est==='Activo'&&_ROSTER_GUARDIAS.includes(p.guardia))
      .forEach(p=>{const k=(p.cargo||'Sin cargo').toUpperCase();cnt[k]=(cnt[k]||0)+1;});
    const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    box.innerHTML=Object.keys(cnt).sort().map(c=>`<label style="display:flex;align-items:center;gap:.45rem;padding:.2rem .3rem;cursor:pointer;text-transform:none;letter-spacing:0;font-size:.72rem;color:var(--text)">
      <input type="checkbox" class="rosterExpCargo" value="${esc(c)}" ${!_rosterFiltroCargos.size||_rosterFiltroCargos.has(c)?'checked':''} onchange="_rosterExportContar()" style="width:15px;height:15px;margin:0;flex:0 0 15px;accent-color:#a855f7">
      <span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c)}</span>
      <span style="font-size:.62rem;color:var(--muted2)">${cnt[c]}</span></label>`).join('')
      ||'<div style="font-size:.7rem;color:var(--muted2);padding:.3rem">Sin personal activo con guardia</div>';
  }
  _rosterExportContar();
  modal.style.display='flex';
}
function _rosterExportCargosSel(){return[...document.querySelectorAll('.rosterExpCargo')].filter(x=>x.checked).map(x=>x.value);}
function _rosterExportContar(){
  const el=document.getElementById('rosterExportNCargo');if(!el)return;
  const tot=document.querySelectorAll('.rosterExpCargo').length,n=_rosterExportCargosSel().length;
  el.textContent=`· ${n} de ${tot}`;
}
function _rosterExportMarcar(si){document.querySelectorAll('.rosterExpCargo').forEach(x=>{x.checked=si;});_rosterExportContar();}
function _rosterCloseExport(){
  const m=document.getElementById('rosterExportModal');
  if(m)m.style.display='none';
}
function _rosterDoExport(){
  const desde=document.getElementById('rosterExportDesde').value;
  const hasta=document.getElementById('rosterExportHasta').value;
  if(!desde||!hasta){toast('Selecciona ambas fechas',true);return;}
  if(desde>hasta){toast('La fecha inicio debe ser menor a la fecha fin',true);return;}
  const tot=document.querySelectorAll('.rosterExpCargo').length,sel=_rosterExportCargosSel();
  if(tot&&!sel.length){toast('Marque al menos un cargo',true);return;}
  const agrupar=document.querySelector('input[name="rosterExportAgr"]:checked')?.value==='cargo'?'cargo':'guardia';
  _rosterCloseExport();
  _rosterExportXLSX(desde,hasta,{cargos:sel.length<tot?new Set(sel):null,agrupar});
}

// opts.cargos: Set de cargos (en mayúsculas) a incluir; null = todos.
// opts.agrupar: 'guardia' (como siempre) o 'cargo' (un bloque por cargo).
function _rosterExportXLSX(desde,hasta,opts){
  opts=opts||{};
  // Construir rango de días
  const dias=[];let cur=desde;
  while(cur<=hasta){dias.push(cur);cur=_rosterAddDays(cur,1);}
  if(dias.length>91){toast('Máximo 90 días por exportación',true);return;}
  const _cargoDe=p=>(p.cargo||'Sin cargo').toUpperCase();
  const personalActivo=(DB.personal||[]).filter(p=>p.est==='Activo'&&(!opts.cargos||opts.cargos.has(_cargoDe(p))));
  const porCargo=opts.agrupar==='cargo';
  const DN=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const _fmt=iso=>{const[,m,d]=iso.split('-');return`${d}/${m}`;};
  const _dow=iso=>new Date(iso+'T12:00:00').getDay();
  const BOR={top:{style:'thin',color:{rgb:'CBD5E1'}},bottom:{style:'thin',color:{rgb:'CBD5E1'}},left:{style:'thin',color:{rgb:'CBD5E1'}},right:{style:'thin',color:{rgb:'CBD5E1'}}};
  const S=(v,bold,bg,color,align,sz)=>({v:v??'',t:'s',s:{font:{bold:!!bold,color:{rgb:color||'334155'},sz:sz||8},fill:bg?{fgColor:{rgb:bg}}:{},alignment:{horizontal:align||'left',vertical:'center',wrapText:false},border:BOR}});
  const nCols=2+dias.length;
  const wsData=[];
  // Títulos
  wsData.push([S('ROSTER DE GUARDIAS',true,'1E3A5F','FFFFFF','center',10),...Array(nCols-1).fill(S('',false,'1E3A5F','FFFFFF'))]);
  const _subt=(opts.cargos?`  ·  ${opts.cargos.size} cargo${opts.cargos.size===1?'':'s'}`:'')+(porCargo?'  ·  agrupado por cargo':'');
  wsData.push([S(`Período: ${_fmt(desde)} al ${_fmt(hasta)}  ·  ${dias.length} días${_subt}`,false,'EFF6FF','3B82F6','center'),...Array(nCols-1).fill(S('',false,'EFF6FF'))]);
  wsData.push([S(`Exportado: ${today()}`,false,'F8FAFC','64748b','center'),...Array(nCols-1).fill(S('',false,'F8FAFC'))]);
  wsData.push(Array(nCols).fill(S('')));
  const GRD_HDR={'A':['14532D','FFFFFF'],'B':['1E1B4B','FFFFFF'],'C':['7C2D12','FFFFFF']};
  const GRD_ROW={'A':['D1FAE5','10b981'],'B':['EDE9FE','6366F1'],'C':['FEE2E2','DC2626']};
  const merges=[{s:{r:0,c:0},e:{r:0,c:nCols-1}},{s:{r:1,c:0},e:{r:1,c:nCols-1}},{s:{r:2,c:0},e:{r:2,c:nCols-1}}];
  let curRow=4;
  // Bloques: uno por guardia (como siempre) o uno por cargo
  const _conGrd=personalActivo.filter(p=>_ROSTER_GUARDIAS.includes(p.guardia));
  const bloques=porCargo
    ?[...new Set(_conGrd.map(_cargoDe))].sort().map(c=>({titulo:`CARGO: ${c}`,col2:'GUARDIA',hdr:['1E3A5F','FFFFFF'],
        personas:_conGrd.filter(p=>_cargoDe(p)===c).sort((a,b)=>String(a.guardia).localeCompare(String(b.guardia))||String(a.ape||'').localeCompare(String(b.ape||'')))}))
    :_ROSTER_GUARDIAS.map(grd=>{const cfg=_rosterGetCfg(grd);
        const turno=cfg?(cfg.turno==='NOCHE'?'Turno Noche':cfg.turno==='MIXTO'?'Mixto 7D+7N':cfg.turno==='MIXTO_NT'?'Mixto 7N+7D':'Turno Día'):'Sin configurar';
        const ciclo=cfg?`· Inicio ciclo: ${cfg.fechaInicio}`:'';
        return{titulo:`GUARDIA ${grd}`,extra:`  ·  ${turno}  ${ciclo}`,col2:'CARGO',hdr:GRD_HDR[grd]||['1E3A5F','FFFFFF'],personas:_conGrd.filter(p=>p.guardia===grd)};});
  bloques.forEach(B=>{
    const personas=B.personas;
    if(!personas.length)return;
    const [hBg,hTx]=B.hdr;
    // Encabezado del bloque
    wsData.push([S(`${B.titulo}  ·  ${personas.length} persona${personas.length===1?'':'s'}${B.extra||''}`,true,hBg,hTx,'left',9),...Array(nCols-1).fill(S('',false,hBg))]);
    merges.push({s:{r:curRow,c:0},e:{r:curRow,c:nCols-1}});
    curRow++;
    // Cabecera columnas
    const dayHdrs=dias.map(d=>{const dow=_dow(d);return{v:`${_fmt(d)}\n${DN[dow]}`,t:'s',s:{font:{bold:true,color:{rgb:dow===0?'DC2626':'FFFFFF'},sz:7},fill:{fgColor:{rgb:'334155'}},alignment:{horizontal:'center',vertical:'center',wrapText:true},border:BOR}};});
    wsData.push([S('NOMBRE',true,'334155','FFFFFF'),S(B.col2,true,'334155','FFFFFF'),...dayHdrs]);
    curRow++;
    // Filas de personas
    personas.forEach((p,i)=>{
      const bg=i%2===0?'F8FAFC':'FFFFFF';
      const cfg=_rosterGetCfg(p.guardia);
      const dayCells=dias.map(d=>{
        const tipoBase=_rosterTipoPersona(d,cfg,p.id);
        const ovr=_rosterOvrDe(p.id,d);
        const t=ovr?ovr.tipo:tipoBase;
        const _esDL=t==='D'||t==='DL';
        // Los tipos extra (P, F, DM…) toman su color del Tareaje, sin el '#'
        const _hex=t?_rosterTipoCol(t).replace('#','').toUpperCase():'';
        const lbl=!t?'':_esDL?'DL':t;
        const col=!t?'CBD5E1':t==='TD'?'059669':t==='TN'?'4338CA':_esDL?'6B7280':_hex;
        const cb=!t?bg:t==='TD'?'D1FAE5':t==='TN'?'EDE9FE':_esDL?'F1F5F9':'FFFFFF';
        return{v:lbl,t:'s',s:{font:{bold:!!t,color:{rgb:col},sz:7},fill:{fgColor:{rgb:cb}},alignment:{horizontal:'center',vertical:'center'},border:BOR}};
      });
      wsData.push([S(`${p.ape||''}, ${p.nom||''}`,false,bg,'0F172A'),porCargo?S('Guardia '+p.guardia,false,bg,'334155','center'):S((p.cargo||'').toUpperCase().slice(0,22),false,bg,'334155'),...dayCells]);
      curRow++;
    });
    wsData.push(Array(nCols).fill(S('')));
    curRow++;
  });
  const ws=XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols']=[{wch:24},{wch:20},...dias.map(()=>({wch:5}))];
  ws['!merges']=merges;
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Roster');
  XLSX.writeFile(wb,`Roster_${porCargo?'por_Cargo':'Guardias'}${opts.cargos?'_'+(opts.cargos.size===1?[...opts.cargos][0].replace(/[^\w]+/g,'_').slice(0,30):opts.cargos.size+'_cargos'):''}_${desde}_${hasta}.xlsx`);
  toast(`✓ Excel exportado · ${dias.length} días · ${_conGrd.length} personas`);
}

let _rosterCfgGrd=null;
function _rosterOpenCfg(guardia){
  _rosterCfgGrd=guardia;
  const modal=document.getElementById('rosterCfgModal');
  if(!modal)return;
  const cfg=_rosterGetCfg(guardia);
  document.getElementById('rosterCfgTitle').textContent=`⚙️ Configurar Guardia ${guardia}`;
  document.getElementById('rosterCfgFecha').value=cfg?.fechaInicio||today();
  const turno=cfg?.turno||'DIA';
  document.querySelectorAll('input[name="rosterCfgTurno"]').forEach(r=>r.checked=r.value===turno);
  modal.style.display='flex';
}
function _rosterCloseCfg(){
  const modal=document.getElementById('rosterCfgModal');
  if(modal)modal.style.display='none';
  _rosterCfgGrd=null;
}
function _rosterGuardarCfg(){
  if(!_rosterCfgGrd)return;
  const fecha=document.getElementById('rosterCfgFecha').value;
  if(!fecha){toast('Selecciona la fecha de inicio del ciclo',true);return;}
  const turno=document.querySelector('input[name="rosterCfgTurno"]:checked')?.value||'DIA';
  let cfg=(DB.rosterConfig||[]).find(r=>r.guardia===_rosterCfgGrd);
  if(cfg){
    cfg.fechaInicio=fecha;cfg.turno=turno;cfg.activo=true;
  } else {
    cfg={id:nid('rc'),guardia:_rosterCfgGrd,fechaInicio:fecha,turno,activo:true};
    DB.rosterConfig.push(cfg);
  }
  syncSheet('saveRosterConfig',cfg);
  const _turnoLabel=turno==='NOCHE'?'Turno Noche':turno==='MIXTO'?'Mixto 7D+7N':turno==='MIXTO_NT'?'Mixto 7N+7D':'Turno Día';
  toast(`✓ Guardia ${_rosterCfgGrd} configurada · ${_turnoLabel} · inicio ${_rosterFmt(fecha)}`);
  _rosterCloseCfg();
  rRoster();
}

// ── MULTI-SELECCIÓN DEL ROSTER ───────────────────────────────────────────────
let _rosterMultiMode=false, _rosterMultiSel=new Set();

function _rosterOpenCargoFilter(ev){
  if(_rosterCargoDropEl){_rosterCargoDropEl.remove();_rosterCargoDropEl=null;return;}
  const personalActivo=(DB.personal||[]).filter(p=>p.est==='Activo');
  const cargos=[...new Set(personalActivo.map(p=>(p.cargo||'Sin cargo').toUpperCase()))].sort();
  const div=document.createElement('div');
  div.style.cssText='position:fixed;z-index:99990;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:.4rem .35rem;box-shadow:0 8px 32px rgba(0,0,0,.55);width:270px;max-height:360px;overflow-y:auto;font-family:inherit';
  const allChecked=_rosterFiltroCargos.size===0;
  const countByCargo={};
  personalActivo.forEach(p=>{const k=(p.cargo||'Sin cargo').toUpperCase();countByCargo[k]=(countByCargo[k]||0)+1;});

  function _mkRow(id,label,cnt,checked,isAll){
    const row=document.createElement('div');
    row.style.cssText='display:flex;flex-direction:row;align-items:center;padding:.3rem .45rem;border-radius:6px;cursor:pointer;gap:0';
    if(!isAll)row.style.borderBottom='none';
    const cb=document.createElement('input');
    cb.type='checkbox';cb.checked=checked;
    cb.style.cssText='flex:0 0 15px;width:15px;height:15px;margin:0;padding:0;cursor:pointer;accent-color:#a855f7;vertical-align:middle';
    const lbl=document.createElement('span');
    lbl.textContent=label;
    lbl.style.cssText='flex:1;margin-left:9px;font-size:.72rem;font-weight:'+(checked&&!isAll?'700':'500')+';color:'+(checked&&!isAll?'#a855f7':'var(--text)')+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3';
    row.appendChild(cb);row.appendChild(lbl);
    if(cnt!==null){
      const badge=document.createElement('span');
      badge.textContent=cnt;
      badge.style.cssText='flex:0 0 auto;margin-left:6px;font-size:.62rem;color:var(--muted2);background:rgba(255,255,255,.08);border-radius:9px;padding:1px 7px;min-width:22px;text-align:center;line-height:1.4';
      row.appendChild(badge);
    }
    if(checked&&!isAll)row.style.background='rgba(168,85,247,.13)';
    row.onmouseenter=function(){if(!row.style.background.includes('168'))row.style.background='rgba(255,255,255,.05)';};
    row.onmouseleave=function(){if(!row.style.background.includes('168'))row.style.background='';};
    if(isAll){cb.onchange=function(){_rosterCargoToggleAll(cb.checked);};row.onclick=function(e){if(e.target!==cb)cb.click();};}
    else{cb.onchange=function(){_rosterCargoToggle(label,cb.checked);};row.onclick=function(e){if(e.target!==cb)cb.click();};}
    return row;
  }

  const header=document.createElement('div');
  header.style.cssText='padding:.15rem .1rem .35rem;border-bottom:1px solid var(--border);margin-bottom:.2rem';
  header.appendChild(_mkRow('all','Todos los cargos',null,allChecked,true));
  div.appendChild(header);
  cargos.forEach(c=>{div.appendChild(_mkRow(c,c,countByCargo[c]||0,_rosterFiltroCargos.has(c),false));});

  document.body.appendChild(div);
  _rosterCargoDropEl=div;
  const btn=document.getElementById('rosterCargoBtn');
  const r=btn?btn.getBoundingClientRect():{top:100,left:100,bottom:130};
  let top=r.bottom+4,left=r.left;
  if(left+275>window.innerWidth)left=window.innerWidth-280;
  if(top+370>window.innerHeight)top=r.top-375;
  div.style.top=top+'px';div.style.left=left+'px';
  setTimeout(()=>document.addEventListener('click',function h(e){if(!div.contains(e.target)&&e.target.id!=='rosterCargoBtn'){div.remove();_rosterCargoDropEl=null;document.removeEventListener('click',h);}},{capture:true,once:false}),50);
}
function _rosterCargoToggle(cargo,checked){
  if(checked)_rosterFiltroCargos.add(cargo);
  else _rosterFiltroCargos.delete(cargo);
  rRoster();
  // Mantener dropdown abierto tras re-render
  setTimeout(()=>_rosterOpenCargoFilter({target:document.getElementById('rosterCargoBtn')}),10);
}
function _rosterCargoToggleAll(checked){
  _rosterFiltroCargos.clear();
  if(_rosterCargoDropEl){_rosterCargoDropEl.remove();_rosterCargoDropEl=null;}
  rRoster();
}
function _rosterToggleMulti(){
  _rosterMultiMode=!_rosterMultiMode;
  _rosterMultiSel.clear();
  rRoster();
}
function _rosterMultiToggleCell(key,el){
  if(_rosterMultiSel.has(key)){_rosterMultiSel.delete(key);el.style.background='';el.style.outline='';}
  else{_rosterMultiSel.add(key);el.style.background='rgba(168,85,247,.45)';el.style.color='#fff';el.style.outline='2px solid #a855f7';el.style.outlineOffset='-2px';}
  const cnt=document.getElementById('rosterMultiCount');
  if(cnt)cnt.textContent=`${_rosterMultiSel.size} celda${_rosterMultiSel.size!==1?'s':''} seleccionada${_rosterMultiSel.size!==1?'s':''}`;
}
async function _rosterMultiApply(tipo){
  if(!_rosterMultiSel.size)return;
  const claves=[..._rosterMultiSel];
  const _n=claves.length;
  _rosterMultiSel.clear();
  const pend=[];
  claves.forEach(key=>{
    const [pid,fecha]=key.split('|');
    const personalId=+pid;
    let rec=_rosterOvrDe(personalId,fecha);
    if(tipo==='RESET'){
      if(rec){DB.rosterOvr=DB.rosterOvr.filter(o=>o.id!==rec.id);pend.push(supaDelete('rosterOvr',rec.id));}
    }else{
      if(rec){rec.tipo=tipo;}
      else{rec={id:nidSeguro('rovr','rosterOvr'),personalId,fecha,tipo};DB.rosterOvr.push(rec);}
      pend.push(supaUpsert('rosterOvr',rec));
    }
  });
  rRoster();
  toast(`Guardando ${_n} día${_n===1?'':'s'}…`);
  // Se espera a que TODAS terminen para poder confirmar o avisar del fallo
  const res=await Promise.all(pend);
  const fallos=res.filter(Boolean).length;
  const _lbl=tipo==='RESET'?'restaurados al ciclo':'marcados como '+tipo;
  if(fallos)toast(`⚠ ${fallos} de ${_n} no se pudieron guardar`,true);
  else toast(`✓ ${_n} día${_n===1?'':'s'} ${_lbl}`);
}

// ── OVERRIDE DE DÍAS DEL ROSTER ──────────────────────────────────────────────
let _rosterOvrEl=null;
function _rosterOvrPicker(personalId,fecha,ev){
  if(_rosterOvrEl){_rosterOvrEl.remove();_rosterOvrEl=null;}
  const ovr=_rosterOvrDe(personalId,fecha);
  const p=(DB.personal||[]).find(x=>x.id===+personalId);
  const nm=p?`${p.ape||''}, ${(p.nom||'').split(' ')[0]}`:'';
  const div=document.createElement('div');
  div.style.cssText='position:fixed;z-index:99999;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:.5rem .55rem;box-shadow:0 8px 28px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:.22rem;width:186px;max-height:min(420px,80vh);overflow-y:auto;font-size:.7rem';
  const btn=o=>{
    const c=_rosterTipoCol(o.t);
    const act=ovr&&ovr.tipo===o.t;
    return`<button onclick="_rosterSaveOvr(${personalId},'${fecha}','${o.t}')"
      style="background:${act?c+'38':c+'1c'};color:${c};border:1px solid ${act?c:'transparent'};border-radius:5px;padding:.26rem .45rem;cursor:pointer;font-weight:700;text-align:left;display:flex;align-items:center;gap:.4rem;font-size:.7rem">
      <span style="font-size:.75rem">${o.ic}</span><span style="flex:1">${o.t} – ${o.l}</span>${act?'✓':''}</button>`;
  };
  const sep=t=>`<div style="font-size:.53rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.07em;padding:.3rem .1rem .1rem;border-top:1px solid var(--border);margin-top:.15rem">${t}</div>`;
  div.innerHTML=`<div style="font-size:.6rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.05em">${fecha}</div>
    ${nm?`<div style="font-size:.63rem;color:var(--text);font-weight:600;margin-bottom:.15rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nm}</div>`:''}
    ${sep('Jornada')}
    ${_ROSTER_TIPOS.filter(o=>o.g==='jor').map(btn).join('')}
    ${sep('Ausencias y licencias')}
    ${_ROSTER_TIPOS.filter(o=>o.g==='aus').map(btn).join('')}
    ${ovr?`<button onclick="_rosterDelOvr(${personalId},'${fecha}')" style="background:rgba(245,158,11,.12);color:#f59e0b;border:1px solid rgba(245,158,11,.35);border-radius:5px;padding:.28rem .45rem;cursor:pointer;font-weight:700;text-align:left;margin-top:.35rem">↺ Restaurar ciclo</button>`:''}`;
  document.body.appendChild(div);
  _rosterOvrEl=div;
  const r=ev.target.getBoundingClientRect();
  const h=Math.min(div.offsetHeight||420,window.innerHeight-16);
  let top=r.bottom+4,left=r.left;
  if(left+196>window.innerWidth)left=Math.max(8,window.innerWidth-200);
  if(top+h>window.innerHeight)top=Math.max(8,window.innerHeight-h-8);
  div.style.top=top+'px';div.style.left=left+'px';
  setTimeout(()=>document.addEventListener('click',function h(e){if(!div.contains(e.target)){div.remove();_rosterOvrEl=null;document.removeEventListener('click',h);}},{once:false}),10);
}
async function _rosterSaveOvr(personalId,fecha,tipo){
  if(_rosterOvrEl){_rosterOvrEl.remove();_rosterOvrEl=null;}
  let rec=_rosterOvrDe(personalId,fecha);
  const esNuevo=!rec;
  if(rec){rec.tipo=tipo;}
  // nidSeguro en vez de nid: el contador puede quedar corto y el upsert pisaría otra fila
  else{rec={id:nidSeguro('rovr','rosterOvr'),personalId:+personalId,fecha,tipo};DB.rosterOvr.push(rec);}
  rRoster();
  // Se espera la respuesta de la base: si falla hay que deshacer el cambio en
  // pantalla, o el usuario cree que quedó guardado y al recargar no está.
  const err=await supaUpsert('rosterOvr',rec);
  if(err){
    if(esNuevo)DB.rosterOvr=DB.rosterOvr.filter(o=>o.id!==rec.id);
    rRoster();
    return;
  }
  toast('✓ '+_rosterTipoLbl(tipo)+' guardado · '+_rosterFmt(fecha));
}
function _rosterDelOvr(personalId,fecha){
  if(_rosterOvrEl){_rosterOvrEl.remove();_rosterOvrEl=null;}
  const rec=_rosterOvrDe(personalId,fecha);
  if(!rec)return;
  DB.rosterOvr=DB.rosterOvr.filter(o=>o.id!==rec.id);
  supaDelete('rosterOvr',rec.id);
  rRoster();
}

