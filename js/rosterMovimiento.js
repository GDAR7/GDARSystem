// ══════════════════════════════════════════════════════════════════════════
//  RR.HH. · ROSTER DE GUARDIAS · 📄 HOJA DE MOVIMIENTO DE PERSONAL
//
//  Una hoja por cada persona que BAJA DE LIBRES en el rango elegido. Nadie se
//  escribe a mano: sale del mismo cálculo que pinta la grilla del Roster
//  (guardia, turno individual, fecha de incorporación y días cambiados a mano).
//
//    · Baja de libres el día X  = X es DL y el día anterior trabajó
//                                 (TD, TN, DLT o A5).
//    · Desde / Hasta            = primer y último DL seguidos.
//    · Empieza a laborar        = el día siguiente al último DL.
//
//  N° de hoja: correlativo guardado en la tabla hoja_movimiento
//  (sql/hoja_movimiento.sql). La misma persona con la misma fecha de salida
//  conserva su número aunque se vuelva a imprimir. Si la tabla todavía no
//  existe, la hoja se imprime igual con el N° en blanco.
//
//  Textos fijos (unidad, área, régimen): EMPRESA.hojaMov, en js/empresa.js.
//
//  Firmas de Administración y Residente: se eligen del mismo registro de
//  firmas que usa el EDP de proveedores (DB.firmas: nombre + imagen en el
//  bucket Equip_eco26/firmas). Se pueden subir desde aquí. La elección queda
//  recordada en este navegador. Sin firma elegida queda solo la línea.
//
//  Usa del Roster (js/personal.js): _rosterGetCfg, _rosterTipoPersona,
//  _rosterOvrDe, _rosterAddDays, _ROSTER_CICLO_T, _ROSTER_CICLO_D.
//
//  Prefijo _rhm.
// ══════════════════════════════════════════════════════════════════════════

const _RHM_TRAB=['TD','TN','DLT','A5'];
const _RHM_MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Setiembre','Octubre','Noviembre','Diciembre'];
const _RHM_DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const _RHM_MAX_LIBRES=60;          // tope de días seguidos que se buscan hacia adelante

let _rhmDesde='',_rhmHasta='';
let _rhmFuera=new Set();           // claves desmarcadas (no se imprimen)
let _rhmReg=null;                  // filas de hoja_movimiento; null = sin leer
let _rhmFalta=false;               // la tabla no existe todavía
let _rhmOcupado=false;
const _RHM_LS='gdar_rhm_firmas';    // {adm:id, res:id} recordado en el navegador
const _RHM_BUCKET='Equip_eco26';    // el mismo bucket de firmas del EDP de proveedores

const _rhmE=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _rhmHoy=()=>(typeof today==='function'?today():new Date().toISOString().slice(0,10));
const _rhmCfg=()=>Object.assign({unidad:'',area:'',regimen:''},(typeof EMPRESA!=='undefined'&&EMPRESA.hojaMov)||{});
const _rhmClave=(pid,desde)=>(+pid)+'|'+desde;

// "jueves, 3 de Setiembre de 2026"
function _rhmFechaLarga(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return'';
  const d=new Date(iso+'T12:00:00');
  return _RHM_DIAS[d.getDay()]+', '+d.getDate()+' de '+_RHM_MESES[d.getMonth()]+' de '+d.getFullYear();
}
function _rhmFechaCorta(iso){const[a,m,d]=String(iso||'').split('-');return d?d+'/'+m+'/'+a:'';}

// Tipo del día para una persona: el cambio a mano manda; si no, el ciclo
function _rhmTipo(p,fecha){
  const ovr=_rosterOvrDe(p.id,fecha);
  if(ovr)return ovr.tipo;
  const cfg=_rosterGetCfg(p.guardia);
  return cfg?_rosterTipoPersona(fecha,cfg,p.id):null;
}
const _rhmLibre=t=>t==='D'||t==='DL';

// Personas que bajan de libres entre desde y hasta (fecha de salida = 1er DL)
function _rhmBajadas(desde,hasta){
  const L=[];
  if(!desde||!hasta||desde>hasta)return L;
  (DB.personal||[]).forEach(p=>{
    if(p.est!=='Activo'||!p.guardia)return;
    let f=desde,vuelta=0;
    while(f<=hasta&&vuelta++<400){
      if(p.fCese&&f>=String(p.fCese).slice(0,10))break;
      const t=_rhmTipo(p,f);
      if(_rhmLibre(t)&&_RHM_TRAB.includes(_rhmTipo(p,_rosterAddDays(f,-1)))){
        let h=f,n=0;
        while(n++<_RHM_MAX_LIBRES&&_rhmLibre(_rhmTipo(p,_rosterAddDays(h,1))))h=_rosterAddDays(h,1);
        L.push({p,desde:f,hasta:h,retorno:_rosterAddDays(h,1)});
        f=_rosterAddDays(h,1);
        continue;
      }
      f=_rosterAddDays(f,1);
    }
  });
  return L.sort((a,b)=>a.desde.localeCompare(b.desde)||String(a.p.guardia).localeCompare(String(b.p.guardia))||String(a.p.ape||'').localeCompare(String(b.p.ape||'')));
}

// ── Correlativo (tabla hoja_movimiento) ──────────────────────────────────
async function _rhmCargar(){
  if(typeof supa==='undefined'){_rhmReg=[];return;}
  try{
    const filas=[];
    for(let d=0;;d+=1000){
      const{data,error}=await supa.from('hoja_movimiento').select('*').order('id').range(d,d+999);
      if(error)throw error;
      filas.push(...(data||[]));
      if(!data||data.length<1000)break;
    }
    _rhmReg=filas;_rhmFalta=false;
  }catch(e){
    _rhmReg=[];
    _rhmFalta=/hoja_movimiento|does not exist|schema cache/i.test(e&&e.message||'');
    if(!_rhmFalta&&typeof toast==='function')toast('No se pudo leer el correlativo de hojas: '+(e&&e.message||e),true);
  }
}
function _rhmNumDe(pid,desde){
  const r=(_rhmReg||[]).find(x=>+x.personal_id===+pid&&String(x.desde).slice(0,10)===desde&&(x.motivo||'DIAS LIBRES')==='DIAS LIBRES');
  return r?+r.numero:null;
}
function _rhmMaxNum(){return(_rhmReg||[]).reduce((m,x)=>Math.max(m,+x.numero||0),0);}

// Da número a las hojas que no lo tienen; devuelve false si no se pudo
async function _rhmNumerar(items){
  if(_rhmFalta)return true;
  const nuevos=items.filter(it=>_rhmNumDe(it.p.id,it.desde)==null);
  if(!nuevos.length)return true;
  for(let intento=0;intento<2;intento++){
    let base=_rhmMaxNum();
    if(!base){
      const v=+(document.getElementById('rhmPrimero')||{}).value||1;
      base=Math.max(1,Math.floor(v))-1;
    }
    const por=(typeof CU!=='undefined'&&CU&&(CU.nombre||CU.codigo))||null;
    const filas=nuevos.map((it,i)=>({numero:base+i+1,personal_id:+it.p.id,desde:it.desde,hasta:it.hasta,retorno:it.retorno,motivo:'DIAS LIBRES',por}));
    const{error}=await supa.from('hoja_movimiento').insert(filas);
    if(!error){await _rhmCargar();return true;}
    // Otro usuario numeró al mismo tiempo: se relee y se intenta una vez más
    await _rhmCargar();
    if(intento===1||!/duplicate|unique/i.test(error.message||'')){
      if(typeof toast==='function')toast('No se pudo guardar el N° de las hojas: '+(error.message||error),true);
      return false;
    }
  }
  return false;
}

// ── Firmas (registro compartido con el EDP de proveedores) ───────────────
function _rhmFirmasElegidas(){
  try{return JSON.parse(localStorage.getItem(_RHM_LS)||'{}')||{};}catch(e){return{};}
}
function _rhmFirma(k){
  const id=_rhmFirmasElegidas()[k];
  return id?(DB.firmas||[]).find(f=>+f.id===+id)||null:null;
}
function _rhmElegirFirma(k,id){
  const s=_rhmFirmasElegidas();
  if(id)s[k]=+id;else delete s[k];
  try{localStorage.setItem(_RHM_LS,JSON.stringify(s));}catch(e){}
}
function _rhmSubirFirma(k){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';inp.style.display='none';
  inp.addEventListener('change',async()=>{
    const file=inp.files[0];inp.remove();if(!file)return;
    const titulo=k==='adm'?'Administración':'Residente';
    const nombre=(prompt('Nombre del firmante de '+titulo+' (aparecerá bajo la línea):','')||'').trim();
    if(!nombre){toast('Se necesita el nombre del firmante',true);return;}
    toast('Subiendo firma...');
    const ext=(file.name.split('.').pop()||'png').toLowerCase();
    const path='firmas/'+Date.now()+'_'+Math.random().toString(36).slice(2)+'.'+ext;
    const{error}=await supa.storage.from(_RHM_BUCKET).upload(path,file,{upsert:false});
    if(error){toast('Error al subir: '+error.message,true);return;}
    const{data:{publicUrl}}=supa.storage.from(_RHM_BUCKET).getPublicUrl(path);
    const rec={id:nidSeguro('frm','firmas'),rol:k==='adm'?'ADMINISTRACION':'RESIDENTE',nombre,imgUrl:publicUrl,imgPath:path,creadoEn:new Date().toISOString()};
    if(await supaUpsert('firmas',rec))return;
    (DB.firmas=DB.firmas||[]).push(rec);
    _rhmElegirFirma(k,rec.id);
    toast('✓ Firma guardada');
    rRosterMovimiento();
  });
  document.body.appendChild(inp);inp.click();
}

// ── Pantalla ─────────────────────────────────────────────────────────────
function _rhmRango(){
  if(!_rhmDesde){_rhmDesde=_rhmHoy();_rhmHasta=_rosterAddDays(_rhmDesde,6);}
}
function _rhmSet(k,v){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return;
  if(k==='desde'){_rhmDesde=v;if(_rhmHasta<v)_rhmHasta=v;}
  else{_rhmHasta=v;if(_rhmDesde>v)_rhmDesde=v;}
  rRosterMovimiento();
}
function _rhmMarcar(clave,si){si?_rhmFuera.delete(clave):_rhmFuera.add(clave);_rhmContar();}
function _rhmTodos(si){
  _rhmBajadas(_rhmDesde,_rhmHasta).forEach(it=>{const k=_rhmClave(it.p.id,it.desde);si?_rhmFuera.delete(k):_rhmFuera.add(k);});
  rRosterMovimiento();
}
function _rhmContar(){
  const L=_rhmBajadas(_rhmDesde,_rhmHasta);
  const n=L.filter(it=>!_rhmFuera.has(_rhmClave(it.p.id,it.desde))).length;
  const b=document.getElementById('rhmBtnImp');
  if(b){b.textContent='🖨️ Imprimir '+n+' hoja'+(n===1?'':'s');b.disabled=!n;b.style.opacity=n?'1':'.5';}
}

async function rRosterMovimiento(){
  const el=document.getElementById('rhmBody');
  if(!el)return;
  _rhmRango();
  if(_rhmReg===null){
    el.innerHTML='<div style="padding:1.2rem;color:var(--muted2);font-size:.8rem">Cargando…</div>';
    await _rhmCargar();
  }
  const L=_rhmBajadas(_rhmDesde,_rhmHasta);
  const inp='background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:.25rem .5rem;color:var(--text);font-size:.78rem;color-scheme:dark';
  const btn='background:none;border:1px solid var(--border);border-radius:6px;padding:.25rem .6rem;color:var(--muted2);font-size:.75rem;cursor:pointer';
  const sinNum=!_rhmFalta&&!_rhmMaxNum();
  const porGuardia={};L.forEach(it=>{porGuardia[it.p.guardia]=(porGuardia[it.p.guardia]||0)+1;});
  const kpi=(l,v,c,s)=>`<div style="background:var(--panel2);border:1px solid ${c};border-radius:8px;padding:.55rem .9rem;min-width:130px">
      <div style="font-size:.6rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted2);margin-bottom:.25rem">${l}</div>
      <div style="font-size:1.35rem;font-weight:800;color:${c};line-height:1">${v}</div>
      <div style="font-size:.6rem;color:var(--muted);margin-top:.2rem">${s}</div></div>`;
  el.innerHTML=`
  <div class="card">
    <div class="card-head"><span class="card-title">📄 Hoja de movimiento de personal · Días libres</span>
      <div class="card-head-right">
        <button id="rhmBtnImp" class="btn btn-a" style="--ba:var(--adm)" onclick="_rhmImprimir()">🖨️ Imprimir</button>
      </div>
    </div>
    <div style="padding:.5rem 1rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--border)">
      <span style="font-size:.72rem;color:var(--muted2)">Bajan desde</span>
      <input type="date" value="${_rhmDesde}" onchange="_rhmSet('desde',this.value)" style="${inp}">
      <span style="font-size:.72rem;color:var(--muted2)">hasta</span>
      <input type="date" value="${_rhmHasta}" onchange="_rhmSet('hasta',this.value)" style="${inp}">
      <button onclick="_rhmTodos(true)" style="${btn}">☑ Marcar todos</button>
      <button onclick="_rhmTodos(false)" style="${btn}">☐ Ninguno</button>
      ${sinNum?`<span style="font-size:.72rem;color:var(--muted2);margin-left:auto">Primer N°</span><input id="rhmPrimero" type="number" min="1" value="1" style="${inp};width:80px" title="Todavía no se imprimió ninguna hoja: el correlativo empieza en este número">`:''}
    </div>
    <div style="padding:.5rem 1rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--border)">
      ${['adm','res'].map(k=>{const sel=_rhmFirma(k);return`<span style="font-size:.72rem;color:var(--muted2)">Firma ${k==='adm'?'Administración':'Residente'}</span>
      <select onchange="_rhmElegirFirma('${k}',this.value)" style="${inp};min-width:190px">
        <option value="">— Sin firma (solo la línea) —</option>
        ${(DB.firmas||[]).map(f=>`<option value="${f.id}"${sel&&+sel.id===+f.id?' selected':''}>${_rhmE(f.nombre)}</option>`).join('')}
      </select>
      <button onclick="_rhmSubirFirma('${k}')" style="font-size:.72rem;padding:.25rem .6rem;border-radius:6px;border:1px solid #3b82f650;background:rgba(59,130,246,.1);color:#3b82f6;cursor:pointer;font-weight:700;margin-right:.8rem">⬆ Subir firma</button>`;}).join('')}
    </div>
    ${_rhmFalta?`<div style="margin:.6rem 1rem 0;padding:.5rem .8rem;border:1px solid #f59e0b;border-radius:8px;color:#fbbf24;font-size:.75rem">⚠️ Falta ejecutar <b>sql/hoja_movimiento.sql</b> en Supabase. Mientras tanto las hojas salen con el N° en blanco.</div>`:''}
    <div style="display:flex;gap:.7rem;flex-wrap:wrap;padding:.7rem 1rem .4rem">
      ${kpi('Bajan de libres',L.length,'#3b82f6','en el rango elegido')}
      ${Object.keys(porGuardia).sort().map(g=>kpi('Guardia '+_rhmE(g),porGuardia[g],'#8b5cf6','personas')).join('')}
    </div>
    <div class="card-body"><div class="tbl-wrap"><table>
      <thead><tr><th style="width:34px"></th><th>N°</th><th>Apellidos y nombres</th><th>DNI</th><th>Cargo</th><th>Guardia</th><th>Desde</th><th>Hasta</th><th>Empieza a laborar</th></tr></thead>
      <tbody>${L.length?L.map(it=>{
        const k=_rhmClave(it.p.id,it.desde),num=_rhmNumDe(it.p.id,it.desde);
        return`<tr>
          <td><input type="checkbox" ${_rhmFuera.has(k)?'':'checked'} onchange="_rhmMarcar('${k}',this.checked)" style="cursor:pointer;accent-color:var(--adm)"></td>
          <td class="mono">${num!=null?num:'<span style="color:var(--muted)">nuevo</span>'}</td>
          <td><strong>${_rhmE(it.p.ape)}, ${_rhmE(it.p.nom)}</strong></td>
          <td class="mono">${_rhmE(it.p.dni||'—')}</td>
          <td>${_rhmE(it.p.cargo||'—')}</td>
          <td><span class="badge b-cyan">${_rhmE(it.p.guardia)}</span></td>
          <td class="mono">${_rhmFechaCorta(it.desde)}</td>
          <td class="mono">${_rhmFechaCorta(it.hasta)}</td>
          <td class="mono" style="color:#10b981;font-weight:700">${_rhmFechaCorta(it.retorno)}</td>
        </tr>`;}).join(''):'<tr><td colspan="9" class="text-muted" style="text-align:center;padding:1rem">Nadie baja de libres en este rango.</td></tr>'}</tbody>
    </table></div></div>
  </div>`;
  _rhmContar();
}

// ── Impresión: una hoja por persona ──────────────────────────────────────
function _rhmUrl(ruta){
  if(!ruta)return'';
  if(/^(https?:|data:)/i.test(ruta))return ruta;
  return window.location.href.split(/[?#]/)[0].replace(/[^\/\\]+$/,'')+ruta;
}
function _rhmHoja(it,num){
  const c=_rhmCfg(),p=it.p,E=_rhmE;
  const logo=typeof EMPRESA!=='undefined'&&EMPRESA.logo?`<img src="${E(_rhmUrl(EMPRESA.logo))}" alt="" class="logo">`:'';
  const caja=(x,t)=>`<td class="x">${x?'X':''}</td><td>${t}</td>`;
  const firma=(f,t)=>`<div class="fi"><div class="fimg">${f&&f.imgUrl?`<img src="${E(_rhmUrl(f.imgUrl))}" alt="" onerror="this.remove()">`:''}</div><div class="fl"></div><div class="fn">${f?E(f.nombre):''}</div><b>${t}</b></div>`;
  return`<section class="hoja">
  <table class="t">
    <colgroup><col style="width:28%"><col style="width:26%"><col style="width:17%"><col style="width:29%"></colgroup>
    <tr class="cab"><td colspan="2" class="lg">${logo}</td><td colspan="2" class="tit">HOJA DE MOVIMIENTO DE PERSONAL</td></tr>
    <tr><td class="l">UNIDAD DE PRODUCCIÓN:</td><td class="c">${E(c.unidad)}</td><td class="c b">N°</td><td class="c">${num!=null?num:''}</td></tr>
    <tr><td class="l">APELLIDOS Y NOMBRES:</td><td>${E(p.ape)}, ${E(p.nom)}</td><td class="l">D.N.I. N°:</td><td>${E(p.dni||'')}</td></tr>
    <tr><td class="l">ÁREA DE TRABAJO:</td><td>${E(c.area)}</td><td class="l">CARGO:</td><td>${E(String(p.cargo||'').toUpperCase())}</td></tr>
    <tr><td class="l">SISTEMA:</td><td>${_ROSTER_CICLO_T}X${_ROSTER_CICLO_D}</td><td class="l">MOTIVO:</td><td>DIAS LIBRES</td></tr>
    <tr><td class="l">CATEGORIA</td><td>${E(String(p.tipo||'').toUpperCase())}</td><td class="l">REGIMEN</td><td>${E(c.regimen)}</td></tr>
    <tr class="sp"><td colspan="4"></td></tr>
  </table>
  <table class="t ck">
    <colgroup><col style="width:4%"><col style="width:46%"><col style="width:4%"><col style="width:46%"></colgroup>
    <tr>${caja(0,'VACACIONES')}${caja(0,'SUSPENSION (Sancion Diciplinaria)')}</tr>
    <tr>${caja(0,'PERMISO (Asuntos personales)')}${caja(0,'LICENCIA (Con goce haber)')}</tr>
    <tr>${caja(0,'PERMISO EXTRAORDINARIA (Licencia por paternidad, fallecimiento)')}${caja(0,'LICENCIA (Sin goce haber)')}</tr>
    <tr>${caja(0,'DESCANSO MEDICO')}${caja(0,'AMONESTACION VERBAL')}</tr>
    <tr>${caja(1,'DIAS LIBRES')}${caja(0,'TERMINO DE CONTRATO')}</tr>
  </table>
  <table class="t">
    <colgroup><col style="width:28%"><col style="width:26%"><col style="width:17%"><col style="width:29%"></colgroup>
    <tr class="sp"><td colspan="4"></td></tr>
    <tr class="obs"><td colspan="4"><svg viewBox="0 0 100 10" preserveAspectRatio="none"><line x1="0" y1="1" x2="96" y2="9" stroke="#2f5597" stroke-width=".6" vector-effect="non-scaling-stroke"/></svg></td></tr>
    <tr class="sp"><td colspan="4"></td></tr>
    <tr><td class="b">DESDE:</td><td class="c">${_rhmFechaLarga(it.desde)}</td><td class="c b">HASTA:</td><td class="c">${_rhmFechaLarga(it.hasta)}</td></tr>
    <tr><td class="b">EMPIEZA A LABORAR:</td><td class="c">${_rhmFechaLarga(it.retorno)}</td><td class="c b">GUARDIA:</td><td class="c">${E(p.guardia)}</td></tr>
    <tr class="fir"><td colspan="4"><div class="fs">${firma(_rhmFirma('adm'),'FIRMA ADMINISTRACION')}${firma(_rhmFirma('res'),'RESIDENTE')}${firma({nombre:(p.ape||'')+', '+(p.nom||'')},'FIRMA DEL TRABAJADOR')}</div></td></tr>
  </table>
  </section>`;
}
function _rhmDocumento(items){
  const hojas=items.map(it=>_rhmHoja(it,_rhmNumDe(it.p.id,it.desde))).join('');
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Hoja de movimiento de personal · ${_rhmFechaCorta(_rhmDesde)} al ${_rhmFechaCorta(_rhmHasta)}</title><style>
  @page{size:A4 landscape;margin:12mm}
  *{box-sizing:border-box}
  body{margin:0;font-family:Calibri,Arial,sans-serif;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hoja{page-break-after:always;break-after:page;max-width:1100px;margin:0 auto 24px;border:1.4px solid #000}
  .hoja:last-child{page-break-after:auto;break-after:auto}
  .t{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13.5px}
  .t td{border:1px solid #000;padding:3px 5px;height:24px;vertical-align:middle;overflow:hidden}
  .t .l{background:#e2efda;font-weight:700}
  .t .b{font-weight:700}
  .t .c{text-align:center}
  .t .x{text-align:center;font-weight:700}
  .cab td{height:72px}
  .lg{padding:6px 18px!important}.logo{max-height:58px;max-width:100%;object-fit:contain}
  .tit{text-align:center;font-size:20px;font-weight:700}
  .t tr:first-child td{border-top:0}
  .t td:first-child{border-left:0}.t td:last-child{border-right:0}
  .sp td{height:20px;border-left:0!important;border-right:0!important}
  .obs td{height:72px;padding:0}.obs svg{display:block;width:100%;height:72px}
  .fir td{border-bottom:0;height:auto;padding:6px 0 10px}
  .fs{display:flex;justify-content:space-around}
  .fi{width:26%;text-align:center;font-size:12px}
  .fimg{height:78px;display:flex;align-items:flex-end;justify-content:center}
  .fimg img{max-height:78px;max-width:100%;object-fit:contain}
  .fl{border-top:1px solid #000;margin:2px 8% 3px}
  .fn{min-height:15px;font-size:11.5px;margin-bottom:2px}
  @media screen{body{padding:18px;background:#e5e7eb}.hoja{background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)}}
  </style></head><body>${hojas}<script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script></body></html>`;
}
async function _rhmImprimir(){
  if(_rhmOcupado)return;
  const items=_rhmBajadas(_rhmDesde,_rhmHasta).filter(it=>!_rhmFuera.has(_rhmClave(it.p.id,it.desde)));
  if(!items.length){if(typeof toast==='function')toast('Marque al menos una persona',true);return;}
  // La ventana se abre antes de esperar a Supabase: si no, el navegador la bloquea
  const w=window.open('','_blank','width=1150,height=800');
  if(!w){if(typeof toast==='function')toast('El navegador bloqueó la ventana de impresión',true);return;}
  w.document.write('<p style="font-family:sans-serif;padding:2rem">Preparando hojas…</p>');
  _rhmOcupado=true;
  try{
    const ok=await _rhmNumerar(items);
    if(!ok){w.close();return;}
    w.document.open();w.document.write(_rhmDocumento(items));w.document.close();
    rRosterMovimiento();
  }finally{_rhmOcupado=false;}
}
