// ══ REEMBOLSABLES B.S. — "Otros" (Bienestar Social) ═════════════════════════
// Mismo modelo y columnas que Reembolsables/Gastos de Almacén, pero contra la
// tabla reembolsables_bbss. El archivo se llamaba viaticos.js; por eso las
// funciones y los ids del modal conservan el prefijo _via / via*. Es solo un
// prefijo interno: la clave del módulo, el id de la página y la clave de DB
// siguen siendo 'viaticos' y están registradas así en config.js y utils.js.
let _viaFiltProv='',_viaFiltProy='',_viaFiltCod='',_viaFiltEdp='',_viaQ='',_viaEditId=null;
const _viaSel=new Set();   // ids marcados para eliminar en lote
// ── Eliminar solo durante las primeras 48 horas ──
// El reloj corre desde que se REGISTRÓ (columna creado_en, la pone la base al
// insertar; ver sql/reembolsables_bbss_creado_en.sql), no desde la fecha de la
// factura. Sin creado_en (registro recién creado aún no recargado, o el SQL
// todavía no se ejecutó) no se bloquea. El administrador siempre puede.
const _VIA_HORAS_ELIM=48;
function _viaEsAdmin(){return typeof CU!=='undefined'&&!!CU&&CU.codigo==='EIBEL25';}
function _viaNace(r){const t=r&&r.creadoEn?new Date(r.creadoEn).getTime():NaN;return isFinite(t)?t:null;}
function _viaPuedeEliminar(r){
  if(!r)return false;
  if(_viaEsAdmin())return true;
  const t=_viaNace(r);
  return t==null||(Date.now()-t)<=_VIA_HORAS_ELIM*3600000;
}
function _viaMotivoBloqueo(r){
  const t=_viaNace(r);const hs=t==null?0:Math.floor((Date.now()-t)/3600000);
  return`Ya no se puede eliminar: se registró hace ${hs} horas (el límite es ${_VIA_HORAS_ELIM})`;
}
// Tab activo y filtro de período — mismo modelo que Facturas/Boletas de Almacén
let _viaTab='reg';                 // 'reg' | 'detalle'
let _viaFDesde='',_viaFHasta='';
function _viaSetTab(t){_viaTab=t;rViaticos();}
function _viaSetFecha(tipo,val){if(tipo==='desde')_viaFDesde=val;else _viaFHasta=val;rViaticos();}
function _viaLimpiarFecha(){_viaFDesde='';_viaFHasta='';rViaticos();}
// El EDP filtra los dos tabs, igual que el período: Registro y Detalle por
// Código (y sus PDF) muestran lo mismo. El EDP llega a veces como número y a
// veces como texto, así que se compara en texto.
const _viaEdpDe=r=>String(r&&r.edp!=null?r.edp:'').trim();
function _viaEnEdp(r){return !_viaFiltEdp||_viaEdpDe(r)===_viaFiltEdp;}
// Los EDP que existen, ordenados como número (4 antes que 10)
function _viaEdps(){
  return [...new Set((DB.viaticos||[]).map(_viaEdpDe).filter(Boolean))]
    .sort((a,b)=>(+a||0)-(+b||0)||a.localeCompare(b));
}
function _viaEnRango(fecha){
  if(!_viaFDesde&&!_viaFHasta)return true;
  if(!fecha)return false;
  if(_viaFDesde&&fecha<_viaFDesde)return false;
  if(_viaFHasta&&fecha>_viaFHasta)return false;
  return true;
}
const _VIA_BUCKET='Reembolsables_BS_pdf'; // bucket de Supabase Storage para los PDF
function _viaStoragePath(url){
  if(!url)return null;
  const marker='/object/public/'+_VIA_BUCKET+'/';
  const i=url.indexOf(marker);
  return i!==-1?decodeURIComponent(url.slice(i+marker.length)):null;
}

// Nombre del cliente a la derecha del encabezado de los PDF: la B en verde y
// el resto en gris, como su logotipo. Para cambiar los colores, edite aquí.
const _VIA_CLIENTE_HTML=`<div style="text-align:right;font-family:Arial,sans-serif;font-size:17px;font-weight:700;letter-spacing:.04em;white-space:nowrap"><span style="color:#1f7a5a;font-size:22px;font-weight:900">B</span><span style="color:#6d6e71">UENAVENTURA</span></div>`;
const _viaDmy=iso=>{if(!iso||!iso.includes('-'))return iso||'';const[y,m,d]=iso.split('-');return`${d}-${m}-${y}`;};
const _viaN2=v=>Number(v||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const _viaN3=v=>Number(v||0).toLocaleString('es-PE',{minimumFractionDigits:3,maximumFractionDigits:3});

function _viaRows(){
  let rows=[...(DB.viaticos||[])].filter(r=>_viaEnRango(r.fecha)).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||b.id-a.id);
  if(_viaFiltProv)rows=rows.filter(r=>r.proveedor===_viaFiltProv);
  if(_viaFiltProy)rows=rows.filter(r=>r.proyecto===_viaFiltProy);
  if(_viaFiltCod)rows=rows.filter(r=>(r.codigo||'')===_viaFiltCod);
  rows=rows.filter(_viaEnEdp);
  if(_viaQ){const q=_viaQ.toLowerCase();rows=rows.filter(r=>`${r.proveedor||''} ${r.desc||''} ${r.serie||''} ${r.correlativo||''} ${r.ruc||''} ${r.codigo||''} ${r.nombreCodif||''}`.toLowerCase().includes(q));}
  return rows;
}

function rViaticos(){
  const pg=document.getElementById('page-viaticos');if(!pg)return;
  const all=[...(DB.viaticos||[])];
  const provs=[...new Set(all.map(r=>r.proveedor).filter(Boolean))].sort();
  const proys=[...new Set(all.map(r=>r.proyecto).filter(Boolean))].sort();
  const codMap={};all.forEach(r=>{if(r.codigo&&!codMap[r.codigo])codMap[r.codigo]=r.nombreCodif||'';});
  const cods=Object.keys(codMap).sort();
  const edps=_viaEdps();   // el selector vive en la barra de período, junto a la fecha
  if(_viaFiltProv&&!provs.includes(_viaFiltProv))_viaFiltProv='';
  if(_viaFiltProy&&!proys.includes(_viaFiltProy))_viaFiltProy='';
  if(_viaFiltCod&&!cods.includes(_viaFiltCod))_viaFiltCod='';
  if(_viaFiltEdp&&!edps.includes(_viaFiltEdp))_viaFiltEdp='';
  const rows=_viaRows();
  // La selección solo guarda filas visibles: si un filtro oculta una fila
  // marcada, se desmarca, para no borrar algo que no se está viendo.
  {const vis=new Set(rows.filter(_viaPuedeEliminar).map(r=>r.id));[..._viaSel].forEach(id=>{if(!vis.has(id))_viaSel.delete(id);});}
  const _selables=rows.filter(_viaPuedeEliminar);
  const _todasSel=_selables.length>0&&_selables.every(r=>_viaSel.has(r.id));

  const totSin=rows.reduce((a,r)=>a+(+r.importe||0),0);
  const totCon=rows.reduce((a,r)=>a+(+r.importe||0)*1.18,0);
  const nDoc=new Set(rows.map(r=>(r.serie||'')+'-'+(r.correlativo||''))).size;
  const nProv=new Set(rows.map(r=>r.ruc||r.proveedor)).size;
  const kpis=[
    {l:'Total S/ (sin IGV)','v':'S/ '+_viaN2(totSin),c:'#10b981'},
    {l:'Total S/ (inc. IGV)','v':'S/ '+_viaN2(totCon),c:'#06b6d4'},
    {l:'Registros',v:rows.length,c:'#ec4899'},
    {l:'Docs / Proveedores',v:nDoc+' / '+nProv,c:'#8b5cf6'},
  ];

  const TDs='padding:.4rem .55rem;border-bottom:1px solid var(--border);font-size:.74rem;white-space:nowrap;vertical-align:middle';
  const THs='background:var(--panel2);color:var(--muted2);font-size:.62rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding:.45rem .55rem;white-space:nowrap;position:sticky;top:0;z-index:2';
  const tbody=rows.map(r=>{
    const punit=+r.precioUnit||0;
    const subTotal=+r.importe||0;
    const cUnitIgv=punit*1.18;
    const igvUnit=punit*0.18;
    const totSoles=subTotal*1.18;
    const tc=+r.tc||0;
    const factura=`${r.serie||''} - ${r.correlativo||''}`.trim();
    const totDol=tc>0?_viaN2(totSoles/tc):'—';
    const subDol=tc>0?_viaN2(subTotal/tc):'—';
    return`<tr data-via-id="${r.id}" style="${_viaSel.has(r.id)?'background:rgba(239,68,68,.10)':''}">
      <td style="${TDs};text-align:center">${_viaPuedeEliminar(r)
        ?`<input type="checkbox" class="viaChk" ${_viaSel.has(r.id)?'checked':''} onclick="_viaSelToggle(${r.id},this.checked)" style="cursor:pointer;width:15px;height:15px;accent-color:#ef4444">`
        :`<span title="${_viaMotivoBloqueo(r)}" style="cursor:help;font-size:.8rem">🔒</span>`}</td>
      <td style="${TDs};font-family:monospace;color:var(--muted2)">${r.id}</td>
      <td style="${TDs};color:#a78bfa">${r.proyecto||'—'}</td>
      <td style="${TDs};text-align:center">${r.edp||'—'}</td>
      <td style="${TDs};font-size:.68rem">${r.moneda||'SOLES'}</td>
      <td style="${TDs};font-family:monospace">${_viaDmy(r.fecha)}</td>
      <td style="${TDs};max-width:130px;overflow:hidden;text-overflow:ellipsis" title="${(r.obs||'').replace(/"/g,'&quot;')}">${r.obs||'—'}</td>
      <td style="${TDs};text-align:center"><span class="badge b-pink" style="font-size:.62rem">${r.tipoCp||'FE'}</span></td>
      <td style="${TDs};font-family:monospace;font-weight:700">${r.serie||'—'}</td>
      <td style="${TDs};font-family:monospace">${r.correlativo||'—'}</td>
      <td style="${TDs};font-family:monospace;font-size:.68rem;color:var(--muted2)">${_viaDmy(r.fecha)}(${factura})</td>
      <td style="${TDs};font-family:monospace;font-weight:700;color:var(--bsw)">${factura}</td>
      <td style="${TDs};font-family:monospace">${r.ruc||'—'}</td>
      <td style="${TDs}">${r.proveedor||'—'}</td>
      <td style="${TDs};font-family:monospace;text-align:center">${r.codigo||'—'}</td>
      <td style="${TDs};max-width:160px;overflow:hidden;text-overflow:ellipsis" title="${(r.nombreCodif||'').replace(/"/g,'&quot;')}">${r.nombreCodif||'—'}</td>
      <td style="${TDs};font-family:monospace;text-align:center">${r.itemFac||'—'}</td>
      <td style="${TDs};max-width:220px;overflow:hidden;text-overflow:ellipsis" title="${(r.desc||'').replace(/"/g,'&quot;')}">${r.desc||''}</td>
      <td style="${TDs};text-align:right;font-family:monospace;font-weight:700">${(+r.cantidad||0).toLocaleString('es-PE')}</td>
      <td style="${TDs};text-align:center;font-size:.68rem;color:var(--muted2)">${r.unidad||'—'}</td>
      <td style="${TDs};text-align:right;font-family:monospace">S/ ${_viaN3(punit)}</td>
      <td style="${TDs};text-align:right;font-family:monospace;font-weight:700;color:#10b981">S/ ${_viaN2(subTotal)}</td>
      <td style="${TDs};text-align:right;font-family:monospace">S/ ${_viaN2(cUnitIgv)}</td>
      <td style="${TDs};text-align:right;font-family:monospace;color:#f59e0b">S/ ${_viaN2(igvUnit)}</td>
      <td style="${TDs};text-align:right;font-family:monospace;font-weight:900;color:#06b6d4">S/ ${_viaN2(totSoles)}</td>
      <td style="${TDs};text-align:right;font-family:monospace">${totDol}</td>
      <td style="${TDs};text-align:right;font-family:monospace;color:var(--muted2)">${tc>0?_viaN3(tc):'—'}</td>
      <td style="${TDs};text-align:right;font-family:monospace">${subDol}</td>
      <td style="${TDs};text-align:center">${r.pdfUrl?`<a href="${r.pdfUrl}" target="_blank" rel="noopener" title="Ver PDF: ${(r.pdfName||'comprobante').replace(/"/g,'&quot;')}" style="text-decoration:none;font-size:1rem">📄</a>`:'<span style="color:var(--muted)">—</span>'}</td>
      <td style="${TDs};white-space:nowrap">
        <button onclick="_viaEdit(${r.id})" title="Editar" style="background:none;border:1px solid #f59e0b50;border-radius:5px;color:#f59e0b;cursor:pointer;font-size:.75rem;padding:.15rem .4rem;margin-right:.25rem">✏</button>
        ${_viaPuedeEliminar(r)?`<button class="btn btn-del btn-sm" onclick="_viaDel(${r.id})">🗑</button>`
          :`<span title="${_viaMotivoBloqueo(r)}" style="display:inline-block;padding:.15rem .45rem;border:1px solid var(--border);border-radius:5px;color:var(--muted2);font-size:.75rem;cursor:help">🔒</span>`}
      </td>
    </tr>`;
  }).join('');

  const cols=['ID','Proyecto','EDP','Moneda','Fecha de Fact.','Observaciones','Tipo CP','Serie','Correlativo','Factura y Fecha','Factura','RUC','Proveedor','Cód. Reemb','Nombre Codif.','Ítem Fac','Descripción','Cantidad','Unidad','P. Unit s/IGV','Subtotal S/ sin IGV','Costo Unit c/IGV','IGV','Total S/ (Inc. IGV)','Total $','TC','Subtotal $ (sin IGV)','PDF'];

  const _htmlReg=`
    <div class="kpi-row">${kpis.map(k=>`<div class="kpi" style="--kc:${k.c}"><div class="kpi-lbl">${k.l}</div><div class="kpi-val" style="font-size:${k.v.toString().length>9?'1.2rem':'1.85rem'}">${k.v}</div></div>`).join('')}</div>
    <div class="card">
      <div class="card-head" style="flex-wrap:wrap;gap:.5rem">
        <span class="card-title">🧾 Registro de Reembolsables B.S.</span>
        <div style="display:flex;align-items:center;gap:.4rem;flex-wrap:wrap">
          <span style="font-size:.62rem;letter-spacing:.08em;color:var(--muted2);text-transform:uppercase">Proyecto</span>
          <select onchange="_viaFiltProy=this.value;rViaticos()" style="background:var(--panel2);border:1px solid ${_viaFiltProy?'#10b981':'var(--border)'};border-radius:6px;color:var(--text);padding:.3rem .55rem;font-size:.74rem;max-width:200px;cursor:pointer;outline:none">
            <option value="">— Todos —</option>${proys.map(p=>`<option value="${p.replace(/"/g,'&quot;')}" ${p===_viaFiltProy?'selected':''}>${p}</option>`).join('')}
          </select>
          <span style="font-size:.62rem;letter-spacing:.08em;color:var(--muted2);text-transform:uppercase">Cód. Reemb</span>
          <select onchange="_viaFiltCod=this.value;rViaticos()" style="background:var(--panel2);border:1px solid ${_viaFiltCod?'#10b981':'var(--border)'};border-radius:6px;color:var(--text);padding:.3rem .55rem;font-size:.74rem;max-width:200px;cursor:pointer;outline:none;font-family:monospace">
            <option value="">— Todos —</option>${cods.map(c=>`<option value="${c.replace(/"/g,'&quot;')}" ${c===_viaFiltCod?'selected':''}>${c}${codMap[c]?' — '+codMap[c]:''}</option>`).join('')}
          </select>
          <span style="font-size:.62rem;letter-spacing:.08em;color:var(--muted2);text-transform:uppercase">Proveedor</span>
          <select onchange="_viaFiltProv=this.value;rViaticos()" style="background:var(--panel2);border:1px solid ${_viaFiltProv?'#10b981':'var(--border)'};border-radius:6px;color:var(--text);padding:.3rem .55rem;font-size:.74rem;max-width:200px;cursor:pointer;outline:none">
            <option value="">— Todos —</option>${provs.map(p=>`<option value="${p.replace(/"/g,'&quot;')}" ${p===_viaFiltProv?'selected':''}>${p}</option>`).join('')}
          </select>
          ${(_viaFiltProv||_viaFiltProy||_viaFiltCod||_viaFiltEdp)?`<button onclick="_viaFiltProv='';_viaFiltProy='';_viaFiltCod='';_viaFiltEdp='';rViaticos()" style="background:transparent;border:1px solid var(--border);border-radius:6px;color:var(--muted2);padding:.3rem .55rem;font-size:.7rem;cursor:pointer">✕ Limpiar</button>`:''}
          <button onclick="_viaPrintDetalle()" style="background:transparent;border:1px solid #ef444460;border-radius:6px;color:#ef4444;padding:.3rem .7rem;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap" title="Imprime el detalle agrupado Código → Proveedor → Factura, respetando los filtros activos">🖨 PDF</button>
          <button id="viaBtnUnir" onclick="_viaUnirPdf()" style="background:transparent;border:1px solid #f9731660;border-radius:6px;color:#f97316;padding:.3rem .7rem;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap" title="Une en un solo PDF los comprobantes de las facturas filtradas, ordenados por factura de menor a mayor">📎 Unir PDF</button>
          <input type="file" id="riFile" accept=".csv,.txt" style="display:none" onchange="_riArchivo(this)">
          <button onclick="_riAbrir()" style="background:transparent;border:1px solid #06b6d460;border-radius:6px;color:#06b6d4;padding:.3rem .7rem;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap" title="Cargar registros desde un archivo CSV">📥 Importar CSV</button>
          <button onclick="_viaExportXls()" style="background:#166534;border:none;border-radius:6px;color:#fff;padding:.3rem .7rem;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap">📊 Excel</button>
          <button id="viaBtnDelSel" onclick="_viaDelSel()" style="display:${_viaSel.size?'':'none'};background:#ef4444;border:none;border-radius:6px;color:#fff;padding:.3rem .7rem;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap" title="Elimina los registros marcados">🗑 Eliminar seleccionados (<span id="viaNSel">${_viaSel.size}</span>)</button>
          <button class="btn btn-a" style="--ba:var(--bsw)" onclick="_viaNuevo()">＋ Nuevo Registro</button>
          <div class="search-wrap"><span>🔍</span><input id="viaBuscar" class="search-input" placeholder="Buscar..." value="${_viaQ}" oninput="_viaQ=this.value;buscarFoco('viaBuscar',rViaticos)"></div>
        </div>
      </div>
      <div class="card-body" style="padding:0"><div class="tbl-wrap" style="max-height:70vh;overflow:auto">
        <table style="min-width:100%;border-collapse:collapse">
          <thead><tr><th style="${THs};text-align:center"><input type="checkbox" id="viaChkTodos" ${_todasSel?'checked':''} onclick="_viaSelTodos(this.checked)" title="Marcar / desmarcar todos los visibles" style="cursor:pointer;width:15px;height:15px;accent-color:#ef4444"></th>${cols.map(c=>`<th style="${THs}">${c}</th>`).join('')}<th style="${THs}"></th></tr></thead>
          <tbody>${tbody||`<tr><td colspan="${cols.length+2}"style="text-align:center;padding:2.5rem;color:var(--muted2)">Sin reembolsables registrados. Usa <b style="color:var(--bsw)">＋ Nuevo Registro</b> para agregar.</td></tr>`}</tbody>
        </table>
      </div></div>
    </div>`;

  pg.innerHTML=`
    <div class="ph"><div class="ph-title" style="color:var(--bsw)">🧾 Reembolsables B.S.</div><div class="ph-sub">Reembolsables de Bienestar Social: viáticos, alimentación, hospedaje y habitación</div></div>
    ${_viaTabBar()}
    ${_viaFechaBar()}
    ${_viaTab==='detalle'?_viaDetHtml():_htmlReg}`;
}

// Barra de tabs — activo en el color del módulo (var --bsw)
function _viaTabBar(){
  const b=(t,lbl)=>{const on=_viaTab===t;return`<button onclick="_viaSetTab('${t}')" style="padding:.4rem 1rem;border:none;border-radius:7px 7px 0 0;cursor:pointer;font-size:.8rem;font-weight:700;background:${on?'var(--bsw)':'transparent'};color:${on?'#fff':'var(--muted2)'}">${lbl}</button>`;};
  return`<div style="display:flex;gap:.2rem;border-bottom:2px solid var(--border);margin-bottom:.9rem">
    ${b('reg','🧾 Registro')}${b('detalle','📊 Detalle por Código')}
  </div>`;
}
// Filtro de período — compartido por los dos tabs
function _viaFechaBar(){
  const act=_viaFDesde||_viaFHasta;
  const et=act?`${_viaFDesde?_viaDmy(_viaFDesde):'inicio'} → ${_viaFHasta?_viaDmy(_viaFHasta):'hoy'}`:'';
  const inp='background:var(--panel);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.28rem .5rem;font-size:.76rem;width:auto';
  return`<div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.9rem;padding:.45rem .7rem;background:var(--panel2);border:1px solid var(--border);border-radius:8px">
    <span style="font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em">Período</span>
    <span style="font-size:.7rem;color:var(--muted2)">Desde</span>
    <input type="date" value="${_viaFDesde}" onchange="_viaSetFecha('desde',this.value)" style="${inp}">
    <span style="font-size:.7rem;color:var(--muted2)">Hasta</span>
    <input type="date" value="${_viaFHasta}" onchange="_viaSetFecha('hasta',this.value)" style="${inp}">
    <span style="font-size:.72rem;color:var(--bsw);font-weight:700">${et}</span>
    <div style="width:1px;height:18px;background:var(--border)"></div>
    <span style="font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em">EDP</span>
    <select onchange="_viaFiltEdp=this.value;rViaticos()" style="background:var(--panel);border:1px solid ${_viaFiltEdp?'#10b981':'var(--border)'};border-radius:6px;color:var(--text);padding:.28rem .5rem;font-size:.76rem;cursor:pointer;outline:none;font-family:monospace">
      <option value="">— Todos —</option>${_viaEdps().map(e=>`<option value="${e.replace(/"/g,'&quot;')}" ${e===_viaFiltEdp?'selected':''}>N° ${e}</option>`).join('')}
    </select>
    ${act?`<button onclick="_viaLimpiarFecha()" style="font-size:.7rem;padding:.22rem .55rem;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted2);cursor:pointer">✕ Limpiar período</button>`:''}
  </div>`;
}

// ── Nuevo / Editar ──
function _viaNuevo(){
  _viaEditId=null;
  _viaFill({fecha:today(),moneda:'SOLES',tipoCp:'FE',proyecto:(DB.proyectos&&DB.proyectos[0]?DB.proyectos[0].nombre:'')});
  document.getElementById('viaMtl').textContent='＋ Nuevo Registro';
  openM('mViatico');
}
function _viaEdit(id){
  const r=(DB.viaticos||[]).find(x=>x.id===id);if(!r)return;
  _viaEditId=id;_viaFill(r);
  document.getElementById('viaMtl').textContent='✏️ Editar Registro';
  openM('mViatico');
}
// Mapa proveedor→RUC construido de los registros ya guardados (para autocompletar)
function _viaProvMap(){
  const map={};
  (DB.viaticos||[]).forEach(r=>{if(r.proveedor&&map[r.proveedor]==null)map[r.proveedor]=r.ruc||'';});
  return map;
}
function _viaPopulateProvList(){
  const dl=document.getElementById('dlViaProv');if(!dl)return;
  const map=_viaProvMap();
  dl.innerHTML=Object.keys(map).sort().map(p=>`<option value="${p.replace(/"/g,'&quot;')}">`).join('');
}
// Al elegir/escribir un proveedor ya registrado, autocompleta su RUC
function _viaProvPick(){
  const v=(document.getElementById('viaProv').value||'').trim();
  const map=_viaProvMap();
  if(map[v])document.getElementById('viaRuc').value=map[v];
}
function _viaFill(r){
  if(typeof _fePopulateDatalist==='function')_fePopulateDatalist(); // reusa catálogo Cód. Reemb (R01-R18)
  _viaPopulateProvList(); // buscador de proveedores ya registrados (autocompleta RUC)
  // Poblar selector de Proyecto desde la base de datos de proyectos
  const proySel=document.getElementById('viaProy');
  if(proySel){
    const cur=r.proyecto||'';
    let opts='<option value="">— Seleccionar proyecto —</option>'+(DB.proyectos||[]).map(p=>`<option value="${(p.nombre||'').replace(/"/g,'&quot;')}">${p.codigo?'['+p.codigo+'] ':''}${p.nombre||''}</option>`).join('');
    if(cur&&!(DB.proyectos||[]).some(p=>(p.nombre||'')===cur))opts+=`<option value="${cur.replace(/"/g,'&quot;')}">${cur}</option>`; // conservar proyecto guardado aunque ya no esté en el catálogo
    proySel.innerHTML=opts;
  }
  const s=(id,v)=>{const el=document.getElementById(id);if(el)el.value=(v==null?'':v);};
  s('viaProy',r.proyecto);s('viaMoneda',r.moneda||'SOLES');s('viaFecha',r.fecha||today());
  s('viaTipoCp',r.tipoCp||'FE');s('viaSerie',r.serie);s('viaCorrel',r.correlativo);
  s('viaRuc',r.ruc);s('viaProv',r.proveedor);s('viaCod',r.codigo);s('viaCodif',r.nombreCodif);
  s('viaItemFac',r.itemFac);s('viaDesc',r.desc);s('viaCant',r.cantidad!=null?r.cantidad:1);
  s('viaUnd',r.unidad||'UND');s('viaPunit',r.precioUnit!=null?r.precioUnit:0);s('viaEdp',r.edp);
  s('viaTc',r.tc);s('viaObs',r.obs);
  // PDF: limpiar el input de archivo y mostrar el estado del PDF actual
  const fi=document.getElementById('viaPdf');if(fi)fi.value='';
  const pi=document.getElementById('viaPdfActual');
  if(pi)pi.innerHTML=r.pdfUrl?`<a href="${r.pdfUrl}" target="_blank" rel="noopener" style="color:var(--bsw)">📄 Ver PDF actual</a> <span style="color:var(--muted2)">· sube otro para reemplazarlo</span>`:'<span style="color:var(--muted2)">Sin PDF adjunto</span>';
  _viaCalc();
}
function _viaCod(){
  const el=document.getElementById('viaCod'),out=document.getElementById('viaCodif');
  const v=(el.value||'').trim().toUpperCase();
  if(!v){out.value='';return;}
  const cat=(typeof _feCatalogo==='function')?_feCatalogo():[];
  let hit=cat.find(c=>(c.codigo||'').toUpperCase()===v);
  if(!hit)hit=cat.find(c=>(c.desc||'').toUpperCase().includes(v));
  if(hit){el.value=hit.codigo;out.value=hit.desc;}
}
function _viaCalc(){
  const cant=+document.getElementById('viaCant').value||0;
  const punit=+document.getElementById('viaPunit').value||0;
  const sub=cant*punit;
  document.getElementById('viaSub').textContent=`SubTotal: S/ ${sub.toFixed(2)} sin IGV · S/ ${(sub*1.18).toFixed(2)} inc. IGV`;
}
// ── Alta segura ──────────────────────────────────────────────────────────
// El ID de un registro nuevo se calcula con el mayor ID de la BASE (no solo con
// lo que tiene cargado esta pestaña) y se INSERTA, no se hace upsert. Así, si
// otra pestaña u otra persona ya usó ese número, la base lo rechaza en vez de
// reemplazar el registro guardado, y se reintenta con el siguiente libre.
async function _viaInsertar(r){
  const tabla=SUPA_TABLES.viaticos;
  let ultimo=null;
  for(let i=0;i<8;i++){
    let maxBase=0;
    try{
      const{data,error}=await supa.from(tabla).select('id').order('id',{ascending:false}).limit(1);
      if(error)return error;
      maxBase=data&&data[0]?+data[0].id||0:0;
    }catch(e){return e;}
    const maxLocal=(DB.viaticos||[]).reduce((m,x)=>Math.max(m,+x.id||0),0);
    r.id=Math.max(maxBase,maxLocal,ultimo||0)+1;
    try{
      const{error}=await supa.from(tabla).insert(toSnake(r));
      if(!error){if(DB.nx&&DB.nx.via!==undefined)DB.nx.via=r.id+1;return null;}
      if(error.code!=='23505')return error;          // 23505 = ese ID ya existe: probar el siguiente
      ultimo=r.id;
    }catch(e){return e;}
  }
  return new Error('No se encontró un ID libre. Recargue la página e intente de nuevo.');
}
let _viaGuardando=false;
async function _viaSave(){
  if(_viaGuardando)return;                            // evita doble clic = registro doble
  _viaGuardando=true;
  try{await _viaSaveCore();}finally{_viaGuardando=false;}
}
async function _viaSaveCore(){
  const g=id=>(document.getElementById(id).value||'').trim();
  const desc=g('viaDesc');
  const cant=+document.getElementById('viaCant').value||0;
  const punit=+document.getElementById('viaPunit').value||0;
  if(!desc){toast('Ingrese la descripción',true);return;}
  if(cant<=0||punit<=0){toast('Cantidad y P. Unit deben ser mayores a 0',true);return;}
  const editing=_viaEditId!==null;
  const existing=editing?(DB.viaticos||[]).find(x=>x.id===_viaEditId):null;
  if(editing&&!existing)return;
  // Subir PDF (si se eligió uno) antes de guardar el registro
  const file=document.getElementById('viaPdf')?.files[0];
  let pdfUrl=null,pdfName=null;
  if(file){
    if(existing){const _old=_viaStoragePath(existing.pdfUrl);if(_old)await supa.storage.from(_VIA_BUCKET).remove([_old]);}
    toast('Subiendo PDF...');
    const ext=(file.name.split('.').pop()||'pdf').toLowerCase();
    const path=((g('viaSerie')+'_'+g('viaCorrel')+'_'+Date.now())||'reemb').replace(/[^a-zA-Z0-9_-]/g,'_')+'.'+ext;
    const{error:upErr}=await supa.storage.from(_VIA_BUCKET).upload(path,file,{upsert:true});
    if(upErr){toast('Error al subir PDF: '+upErr.message,true);return;}
    const{data:urlData}=supa.storage.from(_VIA_BUCKET).getPublicUrl(path);
    pdfUrl=urlData.publicUrl;pdfName=file.name;
  }
  const r=editing?existing:{};
  r.proyecto=g('viaProy');r.moneda=g('viaMoneda');r.fecha=g('viaFecha');r.tipoCp=g('viaTipoCp');
  r.serie=g('viaSerie').toUpperCase();r.correlativo=g('viaCorrel');r.ruc=g('viaRuc');r.proveedor=g('viaProv');
  r.codigo=g('viaCod').toUpperCase();r.nombreCodif=g('viaCodif');
  r.itemFac=g('viaItemFac')||String((DB.viaticos||[]).filter(x=>x.serie===r.serie&&x.correlativo===r.correlativo).length+(editing?0:1)).padStart(2,'0');
  r.desc=desc;r.cantidad=cant;r.unidad=g('viaUnd');r.precioUnit=punit;r.importe=+(cant*punit).toFixed(2);
  r.tc=+document.getElementById('viaTc').value||0;r.edp=g('viaEdp');r.obs=g('viaObs');
  if(pdfUrl){r.pdfUrl=pdfUrl;r.pdfName=pdfName;}
  if(editing)syncSheet('saveViatico',r);
  else{
    const e=await _viaInsertar(r);
    if(e){
      const _p=pdfUrl&&_viaStoragePath(pdfUrl);
      if(_p){try{await supa.storage.from(_VIA_BUCKET).remove([_p]);}catch(x){}}
      toast('No se guardó: '+(e.message||e),true);return;
    }
    DB.viaticos.push(r);
  }
  closeM('mViatico');rViaticos();
  toast(editing?'Registro actualizado':'Registro guardado');
}
async function _viaDel(id){
  const r=(DB.viaticos||[]).find(x=>x.id===id);if(!r)return;
  if(!_viaPuedeEliminar(r)){toast(_viaMotivoBloqueo(r),true);return;}
  if(!confirm('¿Eliminar este registro?'+(r.pdfUrl?'\n\nTambién se eliminará su PDF adjunto.':'')))return;
  const _p=_viaStoragePath(r.pdfUrl);
  if(_p){try{await supa.storage.from(_VIA_BUCKET).remove([_p]);}catch(e){}}
  DB.viaticos=DB.viaticos.filter(x=>x.id!==id);
  supaDelete('viaticos',id);
  rViaticos();toast('Registro eliminado');
}

// ── Selección múltiple y eliminación en lote ──
// Marcar no vuelve a dibujar la tabla (así no se pierde el scroll): solo
// actualiza la fila, la casilla de "todos" y el botón.
function _viaSelUi(){
  const n=_viaSel.size;
  const b=document.getElementById('viaBtnDelSel');if(b)b.style.display=n?'':'none';
  const c=document.getElementById('viaNSel');if(c)c.textContent=n;
  const chks=[...document.querySelectorAll('.viaChk')];
  const t=document.getElementById('viaChkTodos');if(t)t.checked=chks.length>0&&chks.every(x=>x.checked);
}
function _viaSelToggle(id,on){
  if(on&&!_viaPuedeEliminar((DB.viaticos||[]).find(x=>x.id===id)))on=false;
  if(on)_viaSel.add(id);else _viaSel.delete(id);
  const tr=document.querySelector(`tr[data-via-id="${id}"]`);
  if(tr)tr.style.background=on?'rgba(239,68,68,.10)':'';
  _viaSelUi();
}
function _viaSelTodos(on){
  _viaRows().forEach(r=>{if(on&&_viaPuedeEliminar(r))_viaSel.add(r.id);else _viaSel.delete(r.id);});
  document.querySelectorAll('tr[data-via-id]').forEach(tr=>{
    const c=tr.querySelector('.viaChk');if(!c)return;   // fila bloqueada: sin casilla
    tr.style.background=on?'rgba(239,68,68,.10)':'';
    c.checked=on;
  });
  _viaSelUi();
}
async function _viaDelSel(){
  const vis=new Set(_viaRows().filter(_viaPuedeEliminar).map(r=>r.id));
  const ids=[..._viaSel].filter(id=>vis.has(id));
  if(!ids.length){toast('No hay registros seleccionados',true);return;}
  const sel=(DB.viaticos||[]).filter(r=>ids.includes(r.id));
  const tot=sel.reduce((s,r)=>s+(+r.importe||0),0);
  const nPdf=sel.filter(r=>r.pdfUrl).length;
  if(!confirm(`¿Eliminar ${ids.length} registro${ids.length>1?'s':''}?\n\nSubtotal sin IGV: S/ ${_viaN2(tot)}`
    +(nPdf?`\n${nPdf} tienen PDF adjunto; se borra si ningún otro registro lo usa.`:'')
    +'\n\nEsta acción no se puede deshacer.'))return;
  const table=SUPA_TABLES.viaticos;
  let borrados=[];
  try{
    const{data,error}=await supa.from(table).delete().in('id',ids).select('id');
    if(error){toast('Error al eliminar: '+error.message,true);return;}
    borrados=(data||[]).map(d=>+d.id);
  }catch(e){toast('Error al eliminar: '+e.message,true);return;}
  const ok=new Set(borrados);
  DB.viaticos=DB.viaticos.filter(x=>!ok.has(x.id));
  // PDF: solo los que ya no usa ningún registro que quedó
  const enUso=new Set(DB.viaticos.map(r=>_viaStoragePath(r.pdfUrl)).filter(Boolean));
  const paths=[...new Set(sel.filter(r=>ok.has(r.id)).map(r=>_viaStoragePath(r.pdfUrl)).filter(p=>p&&!enUso.has(p)))];
  if(paths.length){try{await supa.storage.from(_VIA_BUCKET).remove(paths);}catch(e){}}
  ids.forEach(id=>_viaSel.delete(id));
  rViaticos();
  if(ok.size===ids.length)toast(`${ok.size} registro${ok.size>1?'s':''} eliminado${ok.size>1?'s':''}`);
  else toast(`Se eliminaron ${ok.size} de ${ids.length}. Los demás no se pudieron borrar (revise permisos).`,true);
}

// ── Unir PDF: los comprobantes de lo filtrado en un solo archivo ─────────
//  Toma las filas que se ven con los filtros, deja un PDF por enlace (una
//  factura con varios ítems comparte el mismo PDF) y los ordena por serie y
//  número de menor a mayor (RCU 07-2, RCU 07-3 … RCU 07-21). La librería
//  pdf-lib se descarga solo al pulsar el botón. No escribe nada en la base.
const _VIA_PDFLIB='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
let _viaUniendo=false,_viaPdfLibP=null;
function _viaCargarPdfLib(){
  if(typeof PDFLib!=='undefined')return Promise.resolve(PDFLib);
  if(!_viaPdfLibP)_viaPdfLibP=new Promise((ok,mal)=>{
    const s=document.createElement('script');s.src=_VIA_PDFLIB;
    s.onload=()=>typeof PDFLib!=='undefined'?ok(PDFLib):mal(new Error('pdf-lib no cargó'));
    s.onerror=()=>{_viaPdfLibP=null;mal(new Error('No se pudo descargar pdf-lib (¿sin internet?)'));};
    document.head.appendChild(s);
  });
  return _viaPdfLibP;
}
const _viaFacTxt=r=>`${r.serie||''} - ${r.correlativo||''}`.trim();
function _viaOrdenFactura(a,b){
  const s=String(a.serie||'').localeCompare(String(b.serie||''),'es',{numeric:true,sensitivity:'base'});
  if(s)return s;
  const na=parseInt(a.correlativo,10),nb=parseInt(b.correlativo,10);
  if(isFinite(na)&&isFinite(nb)&&na!==nb)return na-nb;
  return String(a.correlativo||'').localeCompare(String(b.correlativo||''),'es',{numeric:true})||(a.id-b.id);
}
// Devuelve {docs:[{url,factura,proveedor}], sinPdf:['RCU 07 - 5', …]}
function _viaFacturasPdf(rows){
  const orden=rows.slice().sort(_viaOrdenFactura);
  const vistos=new Set(),docs=[],conPdf=new Set(),sinPdf=[];
  orden.forEach(r=>{
    if(!r.pdfUrl)return;
    conPdf.add(_viaFacTxt(r));
    if(vistos.has(r.pdfUrl))return;
    vistos.add(r.pdfUrl);docs.push({url:r.pdfUrl,factura:_viaFacTxt(r),proveedor:r.proveedor||''});
  });
  orden.forEach(r=>{const f=_viaFacTxt(r);if(!r.pdfUrl&&!conPdf.has(f)&&!sinPdf.includes(f))sinPdf.push(f);});
  return{docs,sinPdf};
}
async function _viaUnirPdf(){
  if(_viaUniendo)return;
  const{docs,sinPdf}=_viaFacturasPdf(_viaRows());
  if(!docs.length){toast('Las facturas filtradas no tienen PDF adjunto',true);return;}
  if(!confirm(`Se unirán ${docs.length} PDF en un solo archivo, ordenados por factura (${docs[0].factura} … ${docs[docs.length-1].factura}).`
    +(sinPdf.length?`\n\n${sinPdf.length} factura(s) sin PDF quedan fuera: ${sinPdf.slice(0,8).join(', ')}${sinPdf.length>8?'…':''}`:'')))return;
  _viaUniendo=true;
  const btn=document.getElementById('viaBtnUnir');if(btn)btn.disabled=true;
  const fallidos=[];
  try{
    toast('Preparando la unión de PDF…');
    const L=await _viaCargarPdfLib();
    const out=await L.PDFDocument.create();
    for(let i=0;i<docs.length;i++){
      const d=docs[i];
      if(btn)btn.textContent=`📎 Uniendo ${i+1}/${docs.length}…`;
      try{
        const res=await fetch(d.url);
        if(!res.ok)throw new Error('HTTP '+res.status);
        const src=await L.PDFDocument.load(await res.arrayBuffer(),{ignoreEncryption:true});
        const pags=await out.copyPages(src,src.getPageIndices());
        pags.forEach(p=>out.addPage(p));
      }catch(e){fallidos.push(d.factura);console.warn('Unir PDF: no se pudo agregar',d.factura,e);}
    }
    if(!out.getPageCount()){toast('No se pudo leer ninguno de los PDF',true);return;}
    const bytes=await out.save();
    const nom=('Reembolsables_'+(_viaFiltCod||'todos')+'_'+(typeof today==='function'?today():new Date().toISOString().slice(0,10))).replace(/[^\w-]+/g,'_')+'.pdf';
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const a=document.createElement('a');a.href=url;a.download=nom;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    if(fallidos.length)alert(`PDF unido con ${docs.length-fallidos.length} de ${docs.length} comprobantes.\n\nNo se pudieron leer: ${fallidos.join(', ')}.\nRevise que esos archivos abran bien desde el 📄 de su fila.`);
    else toast(`PDF unido: ${docs.length} comprobantes, ${out.getPageCount()} páginas`);
  }catch(e){toast('Error al unir PDF: '+e.message,true);}
  finally{
    _viaUniendo=false;
    const b=document.getElementById('viaBtnUnir');if(b){b.disabled=false;b.textContent='📎 Unir PDF';}
  }
}

function _viaExportXls(){
  if(typeof XLSX==='undefined'){toast('Librería Excel no disponible',true);return;}
  const rows=_viaRows();
  if(!rows.length){toast('Sin datos para exportar',true);return;}
  const aoa=[
    ['REEMBOLSABLES B.S.'+(_viaFiltProy?' — Proyecto: '+_viaFiltProy:'')+(_viaFiltProv?' — Proveedor: '+_viaFiltProv:'')],
    ['ID','PROYECTO','EDP','MONEDA','FECHA DE FACT.','OBSERVACIONES','TIPO DE CP','SERIE','CORRELATIVO','FACTURA Y FECHA','FACTURA','RUC','PROVEEDOR','CÓD. REEMB','NOMBRE CODIF.','ÍTEM FAC','DESCRIPCIÓN','CANTIDAD','UNIDAD','P. UNIT S/IGV','SUBTOTAL S/ SIN IGV','COSTO UNIT C/IGV','IGV','TOTAL S/ (INC. IGV)','TOTAL $','TC','SUBTOTAL $ (SIN IGV)'],
    ...rows.map(r=>{
      const punit=+r.precioUnit||0,subTotal=+r.importe||0,tc=+r.tc||0;
      const factura=`${r.serie||''} - ${r.correlativo||''}`.trim();
      return[r.id,r.proyecto||'',r.edp||'',r.moneda||'SOLES',_viaDmy(r.fecha),r.obs||'',r.tipoCp||'FE',
        r.serie||'',r.correlativo||'',`${_viaDmy(r.fecha)}(${factura})`,factura,r.ruc||'',r.proveedor||'',
        r.codigo||'',r.nombreCodif||'',r.itemFac||'',r.desc||'',+r.cantidad||0,r.unidad||'',
        +punit.toFixed(4),+subTotal.toFixed(2),+(punit*1.18).toFixed(2),+(punit*0.18).toFixed(2),+(subTotal*1.18).toFixed(2),
        tc>0?+(subTotal*1.18/tc).toFixed(2):'',tc>0?+tc.toFixed(3):'',tc>0?+(subTotal/tc).toFixed(2):''];
    }),
    ['','','','','','','','','','','','','','','','','TOTAL','','','',+rows.reduce((a,r)=>a+(+r.importe||0),0).toFixed(2),'','',+rows.reduce((a,r)=>a+(+r.importe||0)*1.18,0).toFixed(2),'','','']
  ];
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'ReembolsablesBS');
  XLSX.writeFile(wb,'reembolsables_bs.xlsx');
}

// ── PDF: Detalle de Reembolsables, agrupado Código → Proveedor → Factura (respeta los filtros activos) ──
function _viaPrintDetalle(){
  const rows=_viaRows();
  if(!rows.length){toast('No hay registros para imprimir con los filtros actuales',true);return;}

  // Agrupar: código → proveedor → factura (serie-correlativo+fecha) → ítems
  const byCod={};
  rows.forEach(r=>{
    const cod=r.codigo||'(Sin código)';
    if(!byCod[cod])byCod[cod]={nombre:r.nombreCodif||'',total:0,provs:{}};
    const g=byCod[cod];g.total+=+r.importe||0;
    if(!g.nombre&&r.nombreCodif)g.nombre=r.nombreCodif;
    const prov=r.proveedor||'(Sin proveedor)';
    if(!g.provs[prov])g.provs[prov]={total:0,facts:{}};
    const gp=g.provs[prov];gp.total+=+r.importe||0;
    const fk=(r.serie||'')+' - '+(r.correlativo||'');
    if(!gp.facts[fk])gp.facts[fk]={fecha:r.fecha||'',total:0,items:[]};
    const gf=gp.facts[fk];gf.total+=+r.importe||0;gf.items.push(r);
  });
  const codsOrd=Object.keys(byCod).sort();

  const AZ='#1e3a5f';
  const TH=`background:${AZ};color:#fff;padding:4px 6px;font-size:8.5px;text-transform:uppercase;letter-spacing:.02em`;
  const TD='border:1px solid #cbd5e1;padding:2px 6px;font-size:9px;vertical-align:middle';
  // Fila con las 7 columnas reales (Código · Proveedor · Factura y Fecha · Descripción · Cantidad · P.Unit · SubTotal)
  const fila=(cod,prov,fact,desc,cant,punit,tot,estilo)=>`<tr style="${estilo||''}">
    <td style="${TD}">${cod||''}</td>
    <td style="${TD}">${prov||''}</td>
    <td style="${TD}">${fact||''}</td>
    <td style="${TD}">${desc||''}</td>
    <td style="${TD};text-align:center">${cant||''}</td>
    <td style="${TD};text-align:right">${punit||''}</td>
    <td style="${TD};text-align:right">${tot}</td>
  </tr>`;
  let body='';
  codsOrd.forEach(cod=>{
    const g=byCod[cod];
    body+=fila(cod,'','','','','',`<b style="color:${AZ}">S/ ${_viaN2(g.total)}</b>`,`background:#c7d2e0;font-weight:900;color:${AZ}`);
    const provsOrd=Object.keys(g.provs).sort();
    provsOrd.forEach(prov=>{
      const gp=g.provs[prov];
      body+=fila('',prov,'','','','',`<b>S/ ${_viaN2(gp.total)}</b>`,'font-weight:700');
      const factsOrd=Object.keys(gp.facts).sort((a,b)=>(gp.facts[a].fecha||'').localeCompare(gp.facts[b].fecha||''));
      factsOrd.forEach(fk=>{
        const gf=gp.facts[fk];
        body+=fila('','',_viaDmy(gf.fecha)+' // '+fk,'','','',`S/ ${_viaN2(gf.total)}`,'color:#334155');
        gf.items.forEach(it=>{
          body+=fila('','','',it.desc||'',(+it.cantidad||0).toLocaleString('es-PE'),'S/ '+_viaN2(it.precioUnit),`<b>S/ ${_viaN2(it.importe)}</b>`);
        });
      });
    });
  });
  const totGen=rows.reduce((s,r)=>s+(+r.importe||0),0);
  const subtitulo=_viaFiltCod
    ?`${_viaFiltCod}${byCod[_viaFiltCod]&&byCod[_viaFiltCod].nombre?' - '+byCod[_viaFiltCod].nombre.toUpperCase():''}`
    :(codsOrd.length===1?codsOrd[0]:'TODOS LOS CÓDIGOS');
  const _logoUrl=window.location.href.replace(/[^\/\\]+$/,'')+EMPRESA.logo;

  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Detalle de Reembolsables</title>
  <style>@page{size:A4 landscape;margin:1cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  body{font-family:Arial,sans-serif;font-size:9px;color:#111;margin:0}
  table{width:100%;border-collapse:collapse}
  tr{page-break-inside:avoid}</style></head><body>
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid ${AZ};padding-bottom:6px;margin-bottom:6px">
    <img src="${_logoUrl}" style="height:44px;object-fit:contain">
    <div style="text-align:center;flex:1">
      <div style="font-size:14px;font-weight:900;color:${AZ};letter-spacing:.03em">DETALLE DE REEMBOLSABLES</div>
      <div style="font-size:10px;font-weight:800;color:#b91c1c;margin-top:2px">${subtitulo}</div>
    </div>
    ${_VIA_CLIENTE_HTML}
  </div>
  <table>
    <thead><tr>
      <th style="${TH};text-align:left">Código</th>
      <th style="${TH};text-align:left">Proveedor</th>
      <th style="${TH};text-align:left">Factura y Fecha</th>
      <th style="${TH};text-align:left">Descripción</th>
      <th style="${TH};text-align:center">Cantidad</th>
      <th style="${TH};text-align:right">Precio Unit. S/IGV</th>
      <th style="${TH};text-align:right">SubTotal S/. sin IGV</th>
    </tr></thead>
    <tbody>${body}</tbody>
    <tbody><tr><td style="${TD};background:#dbeafe;font-weight:900" colspan="6">TOTAL GENERAL</td><td style="${TD};background:#dbeafe;font-weight:900;text-align:right;color:${AZ}">S/ ${_viaN2(totGen)}</td></tr></tbody>
  </table>
  <div style="margin-top:10px;font-size:7.5px;color:#64748b">${(_viaFiltProy?'Proyecto: '+_viaFiltProy+' · ':'')}${(_viaFiltProv?'Proveedor: '+_viaFiltProv+' · ':'')}Emitido: ${new Date().toLocaleDateString('es-PE')}</div>
  </body></html>`;
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes para imprimir',true);return;}
  win.document.write(html);win.document.close();win.focus();
  setTimeout(()=>win.print(),400);
}

// ══ TAB: DETALLE POR CÓDIGO ═════════════════════════════════════════════════
// Misma vista que Facturas/Boletas de Almacén: se agrupa Código → Proveedor →
// Factura → ítems y se pinta en una hoja A4 horizontal lista para imprimir.
// Filtra por período y EDP (barra superior), por su propio selector de
// proyecto y por el chip de código; proveedor/búsqueda son del tab de Registro.
let _viaDetCod='',_viaDetProy='';
function _viaDetSetCod(c){_viaDetCod=c;rViaticos();}
function _viaDetSetProy(p){_viaDetProy=p;rViaticos();}
function _viaDetBase(){
  return(DB.viaticos||[]).filter(r=>_viaEnRango(r.fecha)&&_viaEnEdp(r)&&(!_viaDetProy||r.proyecto===_viaDetProy));
}
function _viaDetGrupos(){
  const all=_viaDetBase();
  const rows=_viaDetCod?all.filter(r=>(r.codigo||'(Sin código)')===_viaDetCod):all;
  const byCod={};
  rows.forEach(r=>{
    const cod=r.codigo||'(Sin código)';
    if(!byCod[cod])byCod[cod]={nombre:r.nombreCodif||'',total:0,provs:{}};
    const g=byCod[cod];g.total+=+r.importe||0;
    if(!g.nombre&&r.nombreCodif)g.nombre=r.nombreCodif;
    const prov=r.proveedor||'(Sin proveedor)';
    if(!g.provs[prov])g.provs[prov]={total:0,facts:{}};
    const gp=g.provs[prov];gp.total+=+r.importe||0;
    const fk=(r.serie||'')+' - '+(r.correlativo||'');
    if(!gp.facts[fk])gp.facts[fk]={fecha:r.fecha||'',total:0,items:[]};
    const gf=gp.facts[fk];gf.total+=+r.importe||0;gf.items.push(r);
  });
  return{rows,byCod,codsOrd:Object.keys(byCod).sort(),totGen:rows.reduce((s,r)=>s+(+r.importe||0),0)};
}
// enc: bloque del logo y título. Va dentro del <thead> para que al imprimir
// se repita en cada hoja junto con la fila de columnas.
function _viaDetTablaHtml(enc){
  const{rows,byCod,codsOrd,totGen}=_viaDetGrupos();
  const AZ='#1e3a5f';
  const TH=`background:${AZ};color:#fff;padding:4px 6px;font-size:8.5px;text-transform:uppercase;letter-spacing:.02em;border:1px solid ${AZ}`;
  const TD='border:1px solid #cbd5e1;padding:3px 6px;font-size:9px;vertical-align:middle;color:#111';
  const fila=(cod,prov,fact,desc,cant,punit,tot,estilo)=>`<tr style="${estilo||''}">
    <td style="${TD}">${cod||''}</td><td style="${TD}">${prov||''}</td><td style="${TD}">${fact||''}</td>
    <td style="${TD}">${desc||''}</td><td style="${TD};text-align:center">${cant||''}</td>
    <td style="${TD};text-align:right">${punit||''}</td><td style="${TD};text-align:right">${tot}</td>
  </tr>`;
  let body='';
  codsOrd.forEach(cod=>{
    const g=byCod[cod];
    body+=fila(cod+(g.nombre?' - '+g.nombre.toUpperCase():''),'','','','','',`<b style="color:${AZ}">S/ ${_viaN2(g.total)}</b>`,`background:#c7d2e0;font-weight:900;color:${AZ}`);
    Object.keys(g.provs).sort().forEach(prov=>{
      const gp=g.provs[prov];
      body+=fila('',prov,'','','','',`<b>S/ ${_viaN2(gp.total)}</b>`,'font-weight:700');
      Object.keys(gp.facts).sort((a,b)=>(gp.facts[a].fecha||'').localeCompare(gp.facts[b].fecha||'')).forEach(fk=>{
        const gf=gp.facts[fk];
        body+=fila('','',_viaDmy(gf.fecha)+' // '+fk,'','','',`S/ ${_viaN2(gf.total)}`,'color:#334155');
        gf.items.forEach(it=>{
          body+=fila('','','',it.desc||'',(+it.cantidad||0).toLocaleString('es-PE'),'S/ '+_viaN2(it.precioUnit),`<b>S/ ${_viaN2(it.importe)}</b>`);
        });
      });
    });
  });
  return`<table style="width:100%;border-collapse:collapse">
    <thead>${enc?`<tr><th colspan="7" style="padding:0 0 6px;border:none;background:#fff;font-weight:normal;text-align:left">${enc}</th></tr>`:''}<tr>
      <th style="${TH};text-align:left">Código</th><th style="${TH};text-align:left">Proveedor</th>
      <th style="${TH};text-align:left">Factura y Fecha</th><th style="${TH};text-align:left">Descripción</th>
      <th style="${TH};text-align:center">Cantidad</th><th style="${TH};text-align:right">Precio Unit. S/IGV</th>
      <th style="${TH};text-align:right">SubTotal S/. sin IGV</th>
    </tr></thead>
    <tbody>${body||`<tr><td colspan="7" style="${TD};text-align:center;color:#777">Sin registros para este código</td></tr>`}</tbody>
    ${rows.length?`<tbody><tr><td style="${TD};background:#dbeafe;font-weight:900" colspan="6">TOTAL GENERAL</td><td style="${TD};background:#dbeafe;font-weight:900;text-align:right;color:${AZ}">S/ ${_viaN2(totGen)}</td></tr></tbody>`:''}
  </table>`;
}
function _viaDetDocHtml(){
  const{codsOrd,byCod}=_viaDetGrupos();
  const AZ='#1e3a5f';
  const subtitulo=_viaDetCod
    ?`${_viaDetCod}${byCod[_viaDetCod]&&byCod[_viaDetCod].nombre?' - '+byCod[_viaDetCod].nombre.toUpperCase():''}`
    :(codsOrd.length===1?codsOrd[0]:'TODOS LOS CÓDIGOS');
  const _logoUrl=window.location.href.replace(/[^\/\\]+$/,'')+EMPRESA.logo;
  const enc=`<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid ${AZ};padding-bottom:6px">
      <img src="${_logoUrl}" style="height:44px;object-fit:contain">
      <div style="text-align:center;flex:1">
        <div style="font-size:14px;font-weight:900;color:${AZ};letter-spacing:.03em">DETALLE DE REEMBOLSABLES B.S.</div>
        <div style="font-size:10px;font-weight:800;color:#b91c1c;margin-top:2px">${subtitulo}${_viaFiltEdp?' · EDP N° '+_viaFiltEdp:''}</div>
        ${_viaDetProy?`<div style="font-size:8.5px;font-weight:700;color:#334155;margin-top:2px">PROYECTO: ${_viaDetProy}</div>`:''}
      </div>
      ${_VIA_CLIENTE_HTML}
    </div>`;
  const pie=`${(_viaFDesde||_viaFHasta)?`Período: ${_viaFDesde?_viaDmy(_viaFDesde):'inicio'} al ${_viaFHasta?_viaDmy(_viaFHasta):'hoy'} · `:''}${_viaDetProy?`Proyecto: ${_viaDetProy} · `:''}${_viaFiltEdp?`EDP N° ${_viaFiltEdp}`:''}`.replace(/ · $/,'');
  return`<div style="font-family:Arial,sans-serif;color:#111">
    ${_viaDetTablaHtml(enc)}
    ${pie?`<div style="margin-top:10px;font-size:7.5px;color:#64748b">${pie}</div>`:''}
  </div>`;
}
function _viaDetPrint(){
  const{rows}=_viaDetGrupos();
  if(!rows.length){toast('No hay registros para imprimir con este código',true);return;}
  // "Página X de Y" en el pie de cada hoja (cuadro de margen de @page)
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Detalle de Reembolsables B.S.</title>
  <style>@page{size:A4 landscape;margin:1cm 1cm 1.2cm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font-family:Arial,sans-serif;font-size:8px;color:#334155}}
  thead{display:table-header-group}*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  body{font-family:Arial,sans-serif;font-size:9px;color:#111;margin:0}
  tr{page-break-inside:avoid}</style></head><body>${_viaDetDocHtml()}</body></html>`;
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes para imprimir',true);return;}
  win.document.write(html);win.document.close();win.focus();
  setTimeout(()=>win.print(),400);
}
function _viaDetHtml(){
  // Proyectos disponibles según período y EDP (sin aplicar el propio filtro)
  const proys=[...new Set((DB.viaticos||[]).filter(r=>_viaEnRango(r.fecha)&&_viaEnEdp(r)).map(r=>r.proyecto).filter(Boolean))].sort();
  if(_viaDetProy&&!proys.includes(_viaDetProy))_viaDetProy='';
  const all=_viaDetBase();
  const codMap={};all.forEach(r=>{const c=r.codigo||'(Sin código)';if(!codMap[c])codMap[c]=r.nombreCodif||'';});
  const cods=Object.keys(codMap).sort();
  if(_viaDetCod&&!cods.includes(_viaDetCod))_viaDetCod='';   // el período o el proyecto pudo dejar fuera ese código
  const selProy=`<span style="font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em">Proyecto</span>
      <select onchange="_viaDetSetProy(this.value)" style="background:var(--panel);border:1px solid ${_viaDetProy?'#10b981':'var(--border)'};border-radius:6px;color:var(--text);padding:.3rem .55rem;font-size:.74rem;max-width:280px;cursor:pointer;outline:none">
        <option value="">— Todos —</option>${proys.map(p=>`<option value="${p.replace(/"/g,'&quot;')}" ${p===_viaDetProy?'selected':''}>${p}</option>`).join('')}
      </select>
      <span style="width:1px;height:20px;background:var(--border);margin:0 .3rem"></span>`;
  const chip=(val,lbl)=>{const sel=_viaDetCod===val;return`<button onclick="_viaDetSetCod('${val.replace(/'/g,"\\'")}')" style="font-size:.72rem;padding:.32rem .8rem;border-radius:20px;border:1px solid ${sel?'var(--bsw)':'var(--border)'};background:${sel?'var(--bsw)':'var(--panel2)'};color:${sel?'#fff':'var(--muted2)'};cursor:pointer;font-weight:${sel?'800':'500'};white-space:nowrap">${lbl}</button>`;};
  return`
    <div style="display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin-bottom:.9rem;padding:.5rem .7rem;background:var(--panel2);border:1px solid var(--border);border-radius:8px">
      ${selProy}
      <span style="font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em">Código</span>
      ${chip('','Todos')}
      ${cods.map(c=>chip(c,c+(codMap[c]?' — '+codMap[c]:''))).join('')}
      <button onclick="_viaDetPrint()" style="margin-left:auto;font-size:.72rem;padding:.32rem .9rem;border-radius:6px;border:none;background:#b91c1c;color:#fff;cursor:pointer;font-weight:800;white-space:nowrap">🖨 Imprimir / PDF</button>
    </div>
    <div style="background:#fff;border-radius:8px;padding:1rem 1.2rem;max-width:1200px;overflow-x:auto;box-shadow:0 4px 18px rgba(0,0,0,.45)">${_viaDetDocHtml()}</div>`;
}
