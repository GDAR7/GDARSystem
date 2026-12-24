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
//  «＋ Agregar firma» suma firmas adicionales: el nombre se elige del personal
//  (su cargo va como título) y la imagen de firma es opcional.
//
//  «Solo los que inician libres el día Desde» deja fuera a quienes salen
//  después, dentro del rango.
//
//  Cada página A4 vertical lleva la hoja dos veces: arriba la del trabajador y
//  abajo la de cargo, marcada «CARGO» en rojo arriba a la derecha.
//
//  Observaciones: 💬 en cada fila (propia) y «Observación general» para quien
//  no tiene propia. Sale dentro del recuadro de la línea diagonal; sin texto
//  queda la diagonal. Se guarda con el N° (columna observacion,
//  sql/hoja_movimiento_obs.sql).
//
//  Otros formatos: «Lista consolidada por guardia» (una tabla por guardia con
//  columna de firma, para garita y transporte), vista previa sin imprimir,
//  una sola hoja desde su fila y exportar a Excel. Ninguno de esos asigna N°.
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
let _rhmSoloDia=false;             // solo quienes inician libres el día Desde
let _rhmObs={};                    // observaciones escritas en pantalla: clave → texto
let _rhmObsGen='';                 // observación general (para quien no tiene propia)
let _rhmObsAbierta=null;           // fila con el campo de observación abierto
let _rhmSinObs=false;              // falta la columna observacion (sql/hoja_movimiento_obs.sql)
const _RHM_OBS_MAX=240;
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
    if(filas.length)_rhmSinObs=!('observacion' in filas[0]);
  }catch(e){
    _rhmReg=[];
    _rhmFalta=/hoja_movimiento|does not exist|schema cache/i.test(e&&e.message||'');
    if(!_rhmFalta&&typeof toast==='function')toast('No se pudo leer el correlativo de hojas: '+(e&&e.message||e),true);
  }
}
function _rhmRegDe(pid,desde){
  return(_rhmReg||[]).find(x=>+x.personal_id===+pid&&String(x.desde).slice(0,10)===desde&&(x.motivo||'DIAS LIBRES')==='DIAS LIBRES')||null;
}
function _rhmNumDe(pid,desde){const r=_rhmRegDe(pid,desde);return r?+r.numero:null;}
// Observación propia: lo escrito en pantalla manda; si no, lo guardado con la hoja
function _rhmObsPropia(it){
  const k=_rhmClave(it.p.id,it.desde);
  if(k in _rhmObs)return String(_rhmObs[k]||'').trim();
  const r=_rhmRegDe(it.p.id,it.desde);
  return String(r&&r.observacion||'').trim();
}
// La que sale en la hoja: la propia o, si no tiene, la general
function _rhmObsDe(it){return(_rhmObsPropia(it)||String(_rhmObsGen||'').trim()).slice(0,_RHM_OBS_MAX);}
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
    const filas=nuevos.map((it,i)=>{const o={numero:base+i+1,personal_id:+it.p.id,desde:it.desde,hasta:it.hasta,retorno:it.retorno,motivo:'DIAS LIBRES',por};
      if(!_rhmSinObs)o.observacion=_rhmObsDe(it)||null;return o;});
    const{error}=await supa.from('hoja_movimiento').insert(filas);
    if(!error){await _rhmCargar();return true;}
    // Falta la columna observacion: se numera igual, sin guardarla
    if(!_rhmSinObs&&/observacion/i.test(error.message||'')){_rhmSinObs=true;intento--;continue;}
    // Otro usuario numeró al mismo tiempo: se relee y se intenta una vez más
    await _rhmCargar();
    if(intento===1||!/duplicate|unique/i.test(error.message||'')){
      if(typeof toast==='function')toast('No se pudo guardar el N° de las hojas: '+(error.message||error),true);
      return false;
    }
  }
  return false;
}

// Hojas que ya tenían N°: guarda la observación si cambió
async function _rhmGuardarObs(items){
  if(_rhmFalta||_rhmSinObs||typeof supa==='undefined')return;
  for(const it of items){
    const r=_rhmRegDe(it.p.id,it.desde),o=_rhmObsDe(it)||null;
    if(!r||(r.observacion||null)===o)continue;
    const{error}=await supa.from('hoja_movimiento').update({observacion:o}).eq('id',r.id);
    if(error){if(/observacion/i.test(error.message||'')){_rhmSinObs=true;return;}
      if(typeof toast==='function')toast('No se pudo guardar la observación: '+(error.message||error),true);return;}
    r.observacion=o;
  }
}
function _rhmObsSet(clave,v){_rhmObs[clave]=String(v||'').slice(0,_RHM_OBS_MAX);}
function _rhmObsAbrir(clave){_rhmObsAbierta=_rhmObsAbierta===clave?null:clave;_rhmPintarLista();
  if(_rhmObsAbierta){const x=document.getElementById('rhmObsIn');if(x&&x.focus)x.focus();}}
function _rhmObsGenSet(v){_rhmObsGen=String(v||'').slice(0,_RHM_OBS_MAX);}

// ── Firmas (registro compartido con el EDP de proveedores) ───────────────
function _rhmFirmasElegidas(){
  try{return JSON.parse(localStorage.getItem(_RHM_LS)||'{}')||{};}catch(e){return{};}
}
function _rhmFirma(k){
  const id=_rhmFirmasElegidas()[k];
  return id?(DB.firmas||[]).find(f=>+f.id===+id)||null:null;
}
function _rhmGuardarFirmas(s){try{localStorage.setItem(_RHM_LS,JSON.stringify(s));}catch(e){}}
function _rhmElegirFirma(k,id){
  const s=_rhmFirmasElegidas();
  if(id)s[k]=+id;else delete s[k];
  _rhmGuardarFirmas(s);
}
// Firmas adicionales: [{pid: persona, fid: imagen de firma (opcional)}]
function _rhmExtras(){const x=_rhmFirmasElegidas().extra;return Array.isArray(x)?x:[];}
function _rhmAgregarFirma(){
  const s=_rhmFirmasElegidas();
  s.extra=_rhmExtras().concat([{pid:0,fid:0}]);
  _rhmGuardarFirmas(s);rRosterMovimiento();
}
function _rhmSetExtra(i,campo,v){
  const s=_rhmFirmasElegidas(),x=_rhmExtras();
  if(!x[i])return;
  x[i][campo]=+v||0;s.extra=x;_rhmGuardarFirmas(s);
}
function _rhmQuitarExtra(i){
  const s=_rhmFirmasElegidas(),x=_rhmExtras();
  x.splice(i,1);
  if(x.length)s.extra=x;else delete s.extra;
  _rhmGuardarFirmas(s);rRosterMovimiento();
}
// Todas las firmas del pie, en orden, sin la del trabajador
function _rhmPie(){
  const img=id=>id?(DB.firmas||[]).find(f=>+f.id===+id)||null:null;
  const a=_rhmFirma('adm'),r=_rhmFirma('res');
  const L=[{f:a,nombre:a?a.nombre:'',titulo:'FIRMA ADMINISTRACION'},{f:r,nombre:r?r.nombre:'',titulo:'RESIDENTE'}];
  _rhmExtras().forEach(x=>{
    const p=(DB.personal||[]).find(q=>+q.id===+x.pid);
    if(!p)return;
    L.push({f:img(x.fid),nombre:(p.ape||'')+', '+(p.nom||''),titulo:String(p.cargo||'FIRMA').toUpperCase()});
  });
  return L;
}
function _rhmSubirFirma(k){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';inp.style.display='none';
  inp.addEventListener('change',async()=>{
    const file=inp.files[0];inp.remove();if(!file)return;
    const ix=/^x\d+$/.test(k)?+k.slice(1):-1,ex=ix>=0?_rhmExtras()[ix]:null;
    const pe=ex?(DB.personal||[]).find(q=>+q.id===+ex.pid):null;
    const titulo=k==='adm'?'Administración':k==='res'?'Residente':'la firma adicional';
    const nombre=(prompt('Nombre del firmante de '+titulo+':',pe?(pe.ape||'')+', '+(pe.nom||''):'')||'').trim();
    if(!nombre){toast('Se necesita el nombre del firmante',true);return;}
    toast('Subiendo firma...');
    const ext=(file.name.split('.').pop()||'png').toLowerCase();
    const path='firmas/'+Date.now()+'_'+Math.random().toString(36).slice(2)+'.'+ext;
    const{error}=await supa.storage.from(_RHM_BUCKET).upload(path,file,{upsert:false});
    if(error){toast('Error al subir: '+error.message,true);return;}
    const{data:{publicUrl}}=supa.storage.from(_RHM_BUCKET).getPublicUrl(path);
    const rec={id:nidSeguro('frm','firmas'),rol:k==='adm'?'ADMINISTRACION':k==='res'?'RESIDENTE':'OTRO',nombre,imgUrl:publicUrl,imgPath:path,creadoEn:new Date().toISOString()};
    if(await supaUpsert('firmas',rec))return;
    (DB.firmas=DB.firmas||[]).push(rec);
    if(ix>=0)_rhmSetExtra(ix,'fid',rec.id);else _rhmElegirFirma(k,rec.id);
    toast('✓ Firma guardada');
    rRosterMovimiento();
  });
  document.body.appendChild(inp);inp.click();
}

// ── Pantalla ─────────────────────────────────────────────────────────────
//  Arriba: título y botones (Excel, vista previa, imprimir). Debajo: fechas,
//  botones por guardia, «solo los que inician…» y buscador. Al centro la
//  lista agrupada por guardia (cada grupo se pliega); a la derecha el resumen,
//  las firmas y el formato de impresión.
//  Se imprime / exporta lo MARCADO que está a la vista (guardia + buscador).
let _rhmG='';                      // guardia elegida en los botones ('' = todas)
let _rhmQ='';                      // texto del buscador
let _rhmPleg=new Set();            // guardias plegadas
let _rhmEdit=null;                 // firma abierta para cambiar ('adm' o 'res')
const _RHM_FMT='gdar_rhm_fmt';     // formato de impresión recordado: hoja | lista
const _RHM_GCOL={A:'#38bdf8',B:'#fbbf24',C:'#a78bfa',D:'#34d399'};
const _RHM_GCOL_X=['#f472b6','#fb923c','#22d3ee','#a3e635'];
const _RHM_DIA3=['dom','lun','mar','mié','jue','vie','sáb'];

function _rhmColor(g){
  if(_RHM_GCOL[g])return _RHM_GCOL[g];
  let h=0;String(g||'').split('').forEach(c=>h+=c.charCodeAt(0));
  return _RHM_GCOL_X[h%_RHM_GCOL_X.length];
}
const _RHM_FMTS=['hoja','moderna','lista'];   // hoja = clásica · moderna = segunda presentación
function _rhmFmt(){try{const v=localStorage.getItem(_RHM_FMT);return _RHM_FMTS.includes(v)?v:'hoja';}catch(e){return'hoja';}}
function _rhmFmtSet(v){try{localStorage.setItem(_RHM_FMT,_RHM_FMTS.includes(v)?v:'hoja');}catch(e){}rRosterMovimiento();}
function _rhmDiaSem(iso){return _RHM_DIA3[new Date(iso+'T12:00:00').getDay()]||'';}
function _rhmDM(iso){const[,m,d]=String(iso||'').split('-');return d?d+'/'+m:'';}
function _rhmDias(it){return Math.round((new Date(it.hasta+'T12:00:00')-new Date(it.desde+'T12:00:00'))/864e5)+1;}

function _rhmRango(){
  if(!_rhmDesde){_rhmDesde=_rhmHoy();_rhmHasta=_rosterAddDays(_rhmDesde,6);}
}
function _rhmSet(k,v){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return;
  if(k==='desde'){_rhmDesde=v;if(_rhmHasta<v)_rhmHasta=v;}
  else{_rhmHasta=v;if(_rhmDesde>v)_rhmDesde=v;}
  rRosterMovimiento();
}
function _rhmLista(){
  const L=_rhmBajadas(_rhmDesde,_rhmHasta);
  return _rhmSoloDia?L.filter(it=>it.desde===_rhmDesde):L;
}
// Lo que se ve: la lista con el filtro de guardia y el buscador
function _rhmVisibles(){
  const q=_rhmQ.trim().toLowerCase();
  return _rhmLista().filter(it=>(!_rhmG||it.p.guardia===_rhmG)&&
    (!q||[it.p.ape,it.p.nom,it.p.dni,it.p.cargo].join(' ').toLowerCase().includes(q)));
}
const _rhmMarcado=it=>!_rhmFuera.has(_rhmClave(it.p.id,it.desde));
// Mismo orden que la pantalla: guardia, fecha de salida, apellido
function _rhmOrden(L){return L.slice().sort((a,b)=>String(a.p.guardia).localeCompare(String(b.p.guardia))||a.desde.localeCompare(b.desde)||String(a.p.ape||'').localeCompare(String(b.p.ape||'')));}
function _rhmElegidos(){return _rhmOrden(_rhmVisibles().filter(_rhmMarcado));}

function _rhmSoloDiaSet(v){_rhmSoloDia=!!v;rRosterMovimiento();}
function _rhmGuardiaSet(g){_rhmG=g||'';rRosterMovimiento();}
function _rhmBuscar(v){_rhmQ=String(v||'');_rhmPintarLista();_rhmContar();}
function _rhmPlegar(g){_rhmPleg.has(g)?_rhmPleg.delete(g):_rhmPleg.add(g);_rhmPintarLista();}
function _rhmMarcar(clave,si){si?_rhmFuera.delete(clave):_rhmFuera.add(clave);_rhmPintarLista();_rhmContar();}
function _rhmMarcarVarios(L,si){L.forEach(it=>{const k=_rhmClave(it.p.id,it.desde);si?_rhmFuera.delete(k):_rhmFuera.add(k);});_rhmPintarLista();_rhmContar();}
function _rhmMarcarGrupo(g,si){_rhmMarcarVarios(_rhmVisibles().filter(it=>it.p.guardia===g),si);}
function _rhmTodos(si){_rhmMarcarVarios(_rhmVisibles(),si);}
function _rhmEditar(k){_rhmEdit=_rhmEdit===k?null:k;rRosterMovimiento();}
function _rhmCambiarFirma(k,id){_rhmElegirFirma(k,id);_rhmEdit=null;rRosterMovimiento();}

function _rhmContar(){
  const n=_rhmElegidos().length,lista=_rhmFmt()==='lista';
  const b=document.getElementById('rhmBtnImp');
  if(b){
    const t=b.querySelector('span');
    if(t)t.textContent=lista?'Imprimir lista · '+n:'Imprimir '+n+' hoja'+(n===1?'':'s');
    b.disabled=!n;
  }
  ['rhmBtnVer','rhmBtnXls'].forEach(id=>{const x=document.getElementById(id);if(x)x.disabled=!n;});
}

const _RHM_SVG_DOC='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>';
const _RHM_SVG_OBS='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const _RHM_SVG_IMP='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>';
const _RHM_SVG_BUS='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const _RHM_SVG_CHEV='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

const _RHM_CSS=`<style>
.rhm{display:flex;flex-direction:column;gap:1rem;color:var(--text)}
.rhm input,.rhm select{width:auto}
.rhm label{letter-spacing:normal;text-transform:none}
.rhm button:focus-visible,.rhm input:focus-visible,.rhm select:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}
.rhm-top{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap}
.rhm-eye{font-size:.68rem;letter-spacing:.16em;text-transform:uppercase;color:var(--muted2);font-weight:700}
.rhm-h{font-size:1.8rem;font-weight:800;line-height:1.1;margin:.3rem 0 .3rem;text-wrap:balance}
.rhm-sub{font-size:.86rem;color:var(--muted2)}.rhm-sub b{color:var(--text)}
.rhm-acc{display:flex;gap:.6rem;flex-wrap:wrap}
.rhm-b{display:inline-flex;align-items:center;gap:.55rem;background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:9px;padding:.65rem 1.15rem;font-weight:700;font-size:.86rem;cursor:pointer;font-family:inherit}
.rhm-b:hover:not(:disabled){border-color:#3b82f6}
.rhm-b:disabled{opacity:.45;cursor:default}
.rhm-bp{background:#3b82f6;border-color:#3b82f6;color:#06122b}
.rhm-bp:hover:not(:disabled){background:#60a5fa;border-color:#60a5fa}
.rhm-fil{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:.8rem 1rem;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}
.rhm-lbl{font-size:.8rem;color:var(--muted2);white-space:nowrap}
.rhm-in{background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:.45rem .7rem;color:var(--text);font-size:.85rem;font-family:'Roboto Mono',monospace;color-scheme:dark}
.rhm-in:disabled{opacity:.45}
.rhm-sep{width:1px;align-self:stretch;background:var(--border);margin:0 .15rem}
.rhm-chip{display:inline-flex;align-items:center;gap:.45rem;background:transparent;border:1px solid var(--border);border-radius:8px;padding:.45rem .8rem;color:var(--text);font-weight:700;font-size:.82rem;cursor:pointer;font-family:inherit}
.rhm-chip:hover{border-color:#3b82f680}
.rhm-chip.on{border-color:#3b82f6;background:rgba(59,130,246,.14)}
.rhm-chip .n{font-variant-numeric:tabular-nums}
.rhm-dot{width:8px;height:8px;border-radius:50%;flex:none}
.rhm-ck{display:flex;align-items:center;gap:.45rem;font-size:.8rem;color:var(--muted2);cursor:pointer;line-height:1.25}
.rhm-ck.on{color:var(--text)}
.rhm input[type=checkbox],.rhm input[type=radio]{width:16px;height:16px;margin:0;accent-color:#3b82f6;cursor:pointer;flex:none}
.rhm-bus{margin-left:auto;position:relative;flex:0 1 330px;min-width:220px}
.rhm-bus input{width:100%;padding-left:2.1rem;font-family:inherit}
.rhm-bus svg{position:absolute;left:.7rem;top:50%;transform:translateY(-50%);color:var(--muted2)}
.rhm-av{border:1px solid #f59e0b;border-radius:10px;padding:.55rem .9rem;color:#fbbf24;font-size:.8rem}
.rhm-grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:1rem;align-items:start}
@media(max-width:1150px){.rhm-grid{grid-template-columns:minmax(0,1fr)}}
.rhm-main{display:flex;flex-direction:column;gap:.8rem;min-width:0}
.rhm-sel{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:.6rem 1rem;display:flex;align-items:center;gap:1rem;font-size:.82rem;color:var(--muted2);flex-wrap:wrap}
.rhm-sel b{color:var(--text);font-variant-numeric:tabular-nums}
.rhm-sel .der{margin-left:auto}
.rhm-lk{background:none;border:0;color:#60a5fa;text-decoration:underline;cursor:pointer;font-size:.8rem;font-family:inherit;padding:0}
.rhm-lk.rojo{color:#f87171}
.rhm-g{background:var(--panel);border:1px solid var(--gc);border-radius:12px;overflow:hidden}
.rhm-gh{display:flex;align-items:center;gap:.8rem;padding:.7rem 1rem;cursor:pointer;user-select:none;width:100%;background:none;border:0;color:inherit;font-family:inherit;text-align:left}
.rhm-chev{color:var(--muted2);display:grid;transition:transform .15s}
.rhm-g.pleg .rhm-chev{transform:rotate(-90deg)}
.rhm-gb{width:30px;height:30px;border-radius:7px;border:1px solid var(--gc);color:var(--gc);display:grid;place-items:center;font-weight:800;font-size:.85rem;background:color-mix(in srgb,var(--gc) 12%,transparent);flex:none}
.rhm-gn{font-weight:800;font-size:1.05rem;white-space:nowrap}
.rhm-gi{font-size:.8rem;color:var(--muted2)}
.rhm-gc{margin-left:auto;font-size:.78rem;color:var(--muted2);white-space:nowrap;font-variant-numeric:tabular-nums}
.rhm-tw{overflow-x:auto}
.rhm-t{width:100%;border-collapse:collapse;table-layout:fixed;min-width:760px}
.rhm-t th{font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted2);text-align:left;font-weight:700;padding:.55rem .6rem;border-top:1px solid var(--border);border-bottom:1px solid var(--border);white-space:nowrap}
.rhm-t td{padding:.6rem .6rem;border-bottom:1px solid var(--border);font-size:.85rem;vertical-align:middle}
.rhm-t tr:last-child td{border-bottom:0}
.rhm-t tr.off td:not(:first-child){opacity:.4}
.rhm-t .w{width:44px;padding-left:1rem}
.rhm-nm{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rhm-dni{font-family:'Roboto Mono',monospace;font-size:.72rem;color:var(--muted2);margin-top:.12rem}
.rhm-mo{font-family:'Roboto Mono',monospace;font-size:.8rem;white-space:nowrap;font-variant-numeric:tabular-nums}
.rhm-pill{font-size:.7rem;color:var(--muted2);background:var(--panel2);border:1px solid var(--border);border-radius:999px;padding:.12rem .5rem;white-space:nowrap;margin-left:.6rem;font-family:'Barlow',sans-serif}
.rhm-ds{color:var(--muted2);margin-left:.4rem}
.rhm-ret{color:#34d399;font-weight:700}
.rhm-ico{width:34px;height:34px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted2);cursor:pointer;display:grid;place-items:center;margin-left:auto}
.rhm-ico:hover{color:var(--text);border-color:#3b82f6}
.rhm-num{font-family:'Roboto Mono',monospace;font-size:.8rem;color:var(--muted2)}
.rhm-nuevo{font-size:.64rem;color:#60a5fa;border:1px dashed #3b82f680;border-radius:5px;padding:.05rem .3rem;white-space:nowrap}
.rhm-vac{padding:2rem;text-align:center;color:var(--muted2);background:var(--panel);border:1px solid var(--border);border-radius:12px;font-size:.88rem}
.rhm-side{display:flex;flex-direction:column;gap:1rem}
.rhm-c{background:var(--panel);border:1px solid var(--cc);border-radius:12px;padding:1rem}
.rhm-ct{font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted2);font-weight:700;display:flex;justify-content:space-between;align-items:baseline;gap:.5rem}
.rhm-ct .rhm-lk{letter-spacing:0;text-transform:none;font-weight:600}
.rhm-big{display:flex;align-items:baseline;gap:.6rem;margin:.6rem 0 .75rem}
.rhm-big b{font-size:2.7rem;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.rhm-big span{font-size:.85rem;color:var(--muted2);line-height:1.2}
.rhm-bar{display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;background:var(--panel2)}
.rhm-bar i{display:block;height:100%}
.rhm-leg{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:.5rem;margin-top:.75rem}
.rhm-leg div{font-size:.75rem;color:var(--muted2);display:flex;flex-wrap:wrap;align-items:center;gap:.35rem}
.rhm-leg b{flex-basis:100%;font-size:1.4rem;color:var(--text);font-variant-numeric:tabular-nums}
.rhm-f{padding:.7rem 0 .2rem;border-top:1px solid var(--border);margin-top:.7rem}
.rhm-fr{font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted2);font-weight:700;display:flex;justify-content:space-between;align-items:baseline}
.rhm-fr .rhm-lk{letter-spacing:0;text-transform:none;font-weight:600}
.rhm-fn{font-weight:700;margin:.25rem 0 .15rem;font-size:.92rem}
.rhm-fn.vacio{color:var(--muted2);font-weight:500}
.rhm-fe{display:flex;justify-content:space-between;align-items:center;font-size:.76rem;gap:.5rem}
.rhm-ok{color:#34d399}.rhm-no{color:#fbbf24}
.rhm-ed{display:flex;flex-direction:column;gap:.4rem;margin-top:.5rem}
.rhm-ed select{width:100%;font-family:inherit;font-size:.8rem}
.rhm-bs{background:rgba(59,130,246,.1);border:1px solid #3b82f650;color:#60a5fa;border-radius:7px;padding:.4rem .6rem;font-size:.76rem;font-weight:700;cursor:pointer;font-family:inherit}
.rhm-tt{font-size:.7rem;color:var(--muted2)}.rhm-tt b{color:var(--text)}
.rhm-ta{width:100%!important;margin-top:.6rem;font-family:inherit;font-size:.82rem;resize:vertical;min-height:64px}
.rhm-obs{font-size:.74rem;color:#fbbf24;margin-top:.2rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rhm-obs.gen{color:var(--muted2);font-style:italic}
.rhm-acc2{display:flex;gap:.4rem;justify-content:flex-end}
.rhm-ico.on{color:#fbbf24;border-color:#f59e0b}
.rhm-t tr.obsrow td{background:var(--panel2);padding:.6rem 1rem}
.rhm-obsed{display:flex;gap:.6rem;align-items:center}
.rhm-obsed input{flex:1;font-family:inherit}
.rhm-op{color:var(--text);display:flex;gap:.65rem;align-items:flex-start;border:1px solid var(--border);border-radius:10px;padding:.7rem .85rem;cursor:pointer;margin-top:.6rem}
.rhm-op input{margin-top:.15rem!important}
.rhm-op.on{border-color:#3b82f6;background:rgba(59,130,246,.09)}
.rhm-op b{display:block;font-size:.88rem}
.rhm-op span{font-size:.75rem;color:var(--muted2)}
</style>`;

async function rRosterMovimiento(){
  const el=document.getElementById('rhmBody');
  if(!el)return;
  _rhmRango();
  if(_rhmReg===null){
    el.innerHTML='<div style="padding:1.2rem;color:var(--muted2);font-size:.8rem">Cargando…</div>';
    await _rhmCargar();
  }
  const L=_rhmLista(),E=_rhmE,fmt=_rhmFmt();
  if(_rhmG&&!L.some(it=>it.p.guardia===_rhmG))_rhmG='';
  const porG={};L.forEach(it=>{porG[it.p.guardia]=(porG[it.p.guardia]||0)+1;});
  const gs=Object.keys(porG).sort();
  const sinNum=!_rhmFalta&&!_rhmMaxNum();
  const chip=(g,txt,n)=>`<button type="button" class="rhm-chip${_rhmG===g?' on':''}" onclick="_rhmGuardiaSet('${E(g)}')" aria-pressed="${_rhmG===g}">${g?`<span class="rhm-dot" style="background:${_rhmColor(g)}"></span>`:''}${txt} <span class="n">${n}</span></button>`;
  const sub=_rhmSoloDia
    ?`Personal que inicia días libres el <b>${_rhmFechaCorta(_rhmDesde)}</b>`
    :`Personal que baja de días libres entre el <b>${_rhmFechaCorta(_rhmDesde)}</b> y el <b>${_rhmFechaCorta(_rhmHasta)}</b>`;

  // Firmas
  const opFirmas=sel=>'<option value="">— Sin imagen (solo la línea) —</option>'+(DB.firmas||[]).map(f=>`<option value="${f.id}"${+sel===+f.id?' selected':''}>${E(f.nombre)}</option>`).join('');
  const per=(DB.personal||[]).filter(p=>p.est==='Activo').sort((a,b)=>String(a.ape||'').localeCompare(String(b.ape||'')));
  const bloqueFirma=(k,rol)=>{
    const f=_rhmFirma(k),abierto=_rhmEdit===k||!f;
    return`<div class="rhm-f">
      <div class="rhm-fr">${rol}</div>
      <div class="rhm-fn${f?'':' vacio'}">${f?E(f.nombre):'Sin firma elegida'}</div>
      <div class="rhm-fe">${f?(f.imgUrl?'<span class="rhm-ok">✓ Firma cargada</span>':'<span class="rhm-no">Sin imagen: solo la línea</span>'):'<span class="rhm-no">Se imprime solo la línea</span>'}
        ${f?`<button type="button" class="rhm-lk" onclick="_rhmEditar('${k}')">${_rhmEdit===k?'Listo':'Cambiar'}</button>`:''}</div>
      ${abierto?`<div class="rhm-ed">
        <select onchange="_rhmCambiarFirma('${k}',this.value)" class="rhm-in" aria-label="Firma de ${rol}">${opFirmas(f?f.id:0)}</select>
        <button type="button" class="rhm-bs" onclick="_rhmSubirFirma('${k}')">⬆ Subir firma nueva</button></div>`:''}
    </div>`;
  };
  const extras=_rhmExtras().map((x,i)=>{
    const p=(DB.personal||[]).find(q=>+q.id===+x.pid);
    return`<div class="rhm-f">
      <div class="rhm-fr">Firma adicional ${i+1} <button type="button" class="rhm-lk rojo" onclick="_rhmQuitarExtra(${i})">Quitar</button></div>
      <div class="rhm-ed">
        <select class="rhm-in" onchange="_rhmSetExtra(${i},'pid',this.value);rRosterMovimiento()" aria-label="Persona de la firma adicional ${i+1}">
          <option value="">— Elegir persona del personal —</option>
          ${per.map(q=>`<option value="${q.id}"${+x.pid===+q.id?' selected':''}>${E(q.ape)}, ${E(q.nom)}${q.cargo?' · '+E(q.cargo):''}</option>`).join('')}
        </select>
        <select class="rhm-in" onchange="_rhmSetExtra(${i},'fid',this.value)" aria-label="Imagen de la firma adicional ${i+1}">${opFirmas(x.fid)}</select>
        <button type="button" class="rhm-bs" onclick="_rhmSubirFirma('x${i}')">⬆ Subir firma nueva</button>
        ${p?`<div class="rhm-tt">Título en la hoja: <b>${E(String(p.cargo||'FIRMA').toUpperCase())}</b></div>`:'<div class="rhm-tt rhm-no">Sin persona elegida: no se imprime</div>'}
      </div></div>`;
  }).join('');

  el.innerHTML=`${_RHM_CSS}<div class="rhm">
  <div class="rhm-top">
    <div>
      <div class="rhm-eye">Roster de guardias · Ciclo ${_ROSTER_CICLO_T}×${_ROSTER_CICLO_D}</div>
      <h2 class="rhm-h">Hoja de movimiento de personal</h2>
      <div class="rhm-sub">${sub}</div>
    </div>
    <div class="rhm-acc">
      <button type="button" id="rhmBtnXls" class="rhm-b" onclick="_rhmExcel()">Exportar Excel</button>
      <button type="button" id="rhmBtnVer" class="rhm-b" onclick="_rhmVistaPrevia()">Vista previa</button>
      <button type="button" id="rhmBtnImp" class="rhm-b rhm-bp" onclick="_rhmImprimir()">${_RHM_SVG_IMP}<span>Imprimir</span></button>
    </div>
  </div>

  <div class="rhm-fil">
    <span class="rhm-lbl">Bajan del</span>
    <input type="date" class="rhm-in" value="${_rhmDesde}" onchange="_rhmSet('desde',this.value)" aria-label="Bajan desde">
    <span class="rhm-lbl">al</span>
    <input type="date" class="rhm-in" value="${_rhmHasta}" onchange="_rhmSet('hasta',this.value)" aria-label="Bajan hasta"${_rhmSoloDia?' disabled title="Desmarque «Solo los que inician…» para usar el rango"':''}>
    <span class="rhm-sep"></span>
    ${chip('','Todas',L.length)}
    ${gs.map(g=>chip(g,'Guardia '+E(g),porG[g])).join('')}
    <label class="rhm-ck${_rhmSoloDia?' on':''}"><input type="checkbox" ${_rhmSoloDia?'checked':''} onchange="_rhmSoloDiaSet(this.checked)">Solo los que inician el ${_rhmDM(_rhmDesde)}</label>
    ${sinNum?`<span class="rhm-lbl" title="Todavía no se imprimió ninguna hoja: el correlativo empieza en este número">Primer N°</span><input id="rhmPrimero" type="number" min="1" value="1" class="rhm-in" style="width:80px" aria-label="Primer número de hoja">`:''}
    <div class="rhm-bus">${_RHM_SVG_BUS}<input type="search" class="rhm-in" placeholder="Buscar por nombre, DNI o cargo" value="${E(_rhmQ)}" oninput="_rhmBuscar(this.value)" aria-label="Buscar"></div>
  </div>

  ${_rhmFalta?`<div class="rhm-av">⚠️ Falta ejecutar <b>sql/hoja_movimiento.sql</b> en Supabase. Mientras tanto las hojas salen con el N° en blanco.</div>`:''}
  ${!_rhmFalta&&_rhmSinObs?`<div class="rhm-av">⚠️ Falta ejecutar <b>sql/hoja_movimiento_obs.sql</b> en Supabase. Las observaciones salen impresas, pero no se guardan con la hoja.</div>`:''}

  <div class="rhm-grid">
    <div class="rhm-main" id="rhmMain"></div>
    <aside class="rhm-side">
      <section class="rhm-c" style="--cc:#3b82f6">
        <div class="rhm-ct">Resumen de la bajada</div>
        <div class="rhm-big"><b>${L.length}</b><span>persona${L.length===1?'':'s'} baja${L.length===1?'':'n'} de libres</span></div>
        <div class="rhm-bar">${L.length?gs.map(g=>`<i style="flex:${porG[g]};background:${_rhmColor(g)}" title="Guardia ${E(g)}: ${porG[g]}"></i>`).join(''):''}</div>
        <div class="rhm-leg">${gs.map(g=>`<div><span class="rhm-dot" style="background:${_rhmColor(g)}"></span>Guardia ${E(g)}<b>${porG[g]}</b></div>`).join('')}</div>
      </section>
      <section class="rhm-c" style="--cc:#10b981">
        <div class="rhm-ct">Firmas en la hoja <button type="button" class="rhm-lk" onclick="_rhmAgregarFirma()">＋ Agregar firma</button></div>
        ${bloqueFirma('adm','Administración')}
        ${bloqueFirma('res','Residente')}
        ${extras}
      </section>
      <section class="rhm-c" style="--cc:#f59e0b">
        <div class="rhm-ct">Observación general</div>
        <textarea class="rhm-in rhm-ta" rows="3" maxlength="${_RHM_OBS_MAX}" placeholder="Ej.: Retorna en el bus de las 6:00 a.m." oninput="_rhmObsGenSet(this.value)" aria-label="Observación general">${E(_rhmObsGen)}</textarea>
        <div class="rhm-tt" style="margin-top:.4rem">Sale en las hojas de quienes no tienen observación propia (💬 en su fila). Sin texto, la hoja lleva la línea diagonal.</div>
      </section>
      <section class="rhm-c" style="--cc:#a78bfa">
        <div class="rhm-ct">Formato de impresión</div>
        <label class="rhm-op${fmt==='hoja'?' on':''}"><input type="radio" name="rhmFmt" ${fmt==='hoja'?'checked':''} onchange="_rhmFmtSet('hoja')"><div><b>Una hoja por trabajador</b><span>Original y cargo en cada página, para firma individual</span></div></label>
        <label class="rhm-op${fmt==='moderna'?' on':''}"><input type="radio" name="rhmFmt" ${fmt==='moderna'?'checked':''} onchange="_rhmFmtSet('moderna')"><div><b>Una hoja por trabajador · diseño moderno</b><span>Los mismos datos y el mismo N°, con fechas destacadas</span></div></label>
        <label class="rhm-op${fmt==='lista'?' on':''}"><input type="radio" name="rhmFmt" ${fmt==='lista'?'checked':''} onchange="_rhmFmtSet('lista')"><div><b>Lista consolidada por guardia</b><span>Un documento para control de garita y transporte</span></div></label>
      </section>
    </aside>
  </div>
  </div>`;
  _rhmPintarLista();
  _rhmContar();
}

// La lista central (se repinta sola al marcar, plegar o buscar)
function _rhmPintarLista(){
  const box=document.getElementById('rhmMain');
  if(!box)return;
  const E=_rhmE,V=_rhmOrden(_rhmVisibles());
  if(!V.length){
    const todo=_rhmLista().length;
    box.innerHTML=`<div class="rhm-vac">${todo?'Nadie coincide con la búsqueda o la guardia elegida.':'Nadie baja de libres '+(_rhmSoloDia?'el '+_rhmFechaCorta(_rhmDesde):'en este rango')+'.'}</div>`;
    return;
  }
  const marc=V.filter(_rhmMarcado).length;
  const grupos={};V.forEach(it=>(grupos[it.p.guardia]=grupos[it.p.guardia]||[]).push(it));
  const rango=(a,b,f)=>a===b?f(a):f(a)+' al '+f(b);
  const html=Object.keys(grupos).sort().map(g=>{
    const G=grupos[g],c=_rhmColor(g),pleg=_rhmPleg.has(g);
    const mg=G.filter(_rhmMarcado).length;
    const sal=G.map(x=>x.desde).sort(),ret=G.map(x=>x.retorno).sort();
    const info=`${G.length} persona${G.length===1?'':'s'} · bajan ${rango(sal[0],sal[sal.length-1],_rhmDM)} · retornan ${rango(ret[0],ret[ret.length-1],_rhmFechaCorta)}`;
    return`<section class="rhm-g${pleg?' pleg':''}" style="--gc:${c}">
      <button type="button" class="rhm-gh" onclick="_rhmPlegar('${E(g)}')" aria-expanded="${!pleg}">
        <span class="rhm-chev">${_RHM_SVG_CHEV}</span>
        <span class="rhm-gb">${E(g)}</span>
        <span class="rhm-gn">Guardia ${E(g)}</span>
        <span class="rhm-gi">${info}</span>
        <span class="rhm-gc">${mg} de ${G.length} seleccionada${G.length===1?'':'s'}</span>
      </button>
      ${pleg?'':`<div class="rhm-tw"><table class="rhm-t"><colgroup><col style="width:48px"><col style="width:72px"><col><col style="width:18%"><col style="width:21%"><col style="width:19%"><col style="width:96px"></colgroup>
        <thead><tr>
          <th class="w"><input type="checkbox" ${mg===G.length?'checked':''} ${mg&&mg<G.length?'data-ind="1"':''} onchange="_rhmMarcarGrupo('${E(g)}',this.checked)" aria-label="Marcar toda la guardia ${E(g)}"></th>
          <th>N°</th><th>Trabajador</th><th>Cargo</th><th>Días libres</th><th>Retorna a laborar</th><th></th>
        </tr></thead>
        <tbody>${G.map(it=>{
          const k=_rhmClave(it.p.id,it.desde),n=_rhmNumDe(it.p.id,it.desde),si=_rhmMarcado(it),d=_rhmDias(it);
          const op=_rhmObsPropia(it),og=String(_rhmObsGen||'').trim(),ab=_rhmObsAbierta===k;
          return`<tr class="${si?'':'off'}">
            <td class="w"><input type="checkbox" ${si?'checked':''} onchange="_rhmMarcar('${k}',this.checked)" aria-label="Incluir a ${E(it.p.ape)}"></td>
            <td class="rhm-num">${n!=null?n:'<span class="rhm-nuevo" title="El N° se asigna al imprimir">nuevo</span>'}</td>
            <td><div class="rhm-nm">${E(it.p.ape)}, ${E(it.p.nom)}</div><div class="rhm-dni">DNI ${E(it.p.dni||'—')}</div>${op?`<div class="rhm-obs" title="${E(op)}">💬 ${E(op)}</div>`:og?`<div class="rhm-obs gen" title="Observación general">💬 ${E(og)}</div>`:''}</td>
            <td>${E(String(it.p.cargo||'—').toUpperCase())}</td>
            <td class="rhm-mo">${_rhmDM(it.desde)} → ${_rhmDM(it.hasta)}<span class="rhm-pill">${d} día${d===1?'':'s'}</span></td>
            <td class="rhm-mo"><span class="rhm-ret">${_rhmFechaCorta(it.retorno)}</span><span class="rhm-ds">${_rhmDiaSem(it.retorno)}</span></td>
            <td><div class="rhm-acc2"><button type="button" class="rhm-ico${op||ab?' on':''}" onclick="_rhmObsAbrir('${k}')" title="Observación de esta hoja" aria-label="Observación de ${E(it.p.ape)}" aria-expanded="${ab}">${_RHM_SVG_OBS}</button><button type="button" class="rhm-ico" onclick="_rhmImprimirUno('${k}')" title="Imprimir solo esta hoja" aria-label="Imprimir solo la hoja de ${E(it.p.ape)}">${_RHM_SVG_DOC}</button></div></td>
          </tr>${ab?`<tr class="obsrow"><td colspan="7"><div class="rhm-obsed"><span class="rhm-lbl">Observación</span><input id="rhmObsIn" type="text" class="rhm-in" maxlength="${_RHM_OBS_MAX}" value="${E(op)}" placeholder="${og?'Vacío: sale la general':'Vacío: sale la línea diagonal'}" oninput="_rhmObsSet('${k}',this.value)" onkeydown="if(event.key==='Enter')_rhmObsAbrir('${k}')" aria-label="Observación de ${E(it.p.ape)}"><button type="button" class="rhm-bs" onclick="_rhmObsAbrir('${k}')">Listo</button></div></td></tr>`:''}`;}).join('')}</tbody>
      </table></div>`}
    </section>`;
  }).join('');
  box.innerHTML=`<div class="rhm-sel">
      <input type="checkbox" ${marc===V.length?'checked':''} ${marc&&marc<V.length?'data-ind="1"':''} onchange="_rhmTodos(this.checked)" aria-label="Marcar todos">
      <span><b>${marc}</b> de ${V.length} seleccionada${V.length===1?'':'s'}</span>
      <button type="button" class="rhm-lk" onclick="_rhmTodos(true)">Todos</button>
      <button type="button" class="rhm-lk" onclick="_rhmTodos(false)">Ninguno</button>
      <span class="der">Ordenado por guardia, fecha de salida y apellido</span>
    </div>${html}`;
  box.querySelectorAll('[data-ind]').forEach(x=>{x.indeterminate=true;});
}

// ── Impresión: una hoja por persona ──────────────────────────────────────
function _rhmUrl(ruta){
  if(!ruta)return'';
  if(/^(https?:|data:)/i.test(ruta))return ruta;
  return window.location.href.split(/[?#]/)[0].replace(/[^\/\\]+$/,'')+ruta;
}
function _rhmHoja(it,num,cargo){
  const c=_rhmCfg(),p=it.p,E=_rhmE,obs=_rhmObsDe(it);
  const logo=typeof EMPRESA!=='undefined'&&EMPRESA.logo?`<img src="${E(_rhmUrl(EMPRESA.logo))}" alt="" class="logo">`:'';
  const caja=(x,t)=>`<td class="x">${x?'X':''}</td><td>${t}</td>`;
  const firma=(f,nombre,t)=>`<div class="fi"><div class="fimg">${f&&f.imgUrl?`<img src="${E(_rhmUrl(f.imgUrl))}" alt="" onerror="this.remove()">`:''}</div><div class="fl"></div><div class="fn">${E(nombre)}</div><b>${E(t)}</b></div>`;
  return`<div class="hoja">
  <table class="t">
    <colgroup><col style="width:28%"><col style="width:26%"><col style="width:17%"><col style="width:29%"></colgroup>
    <tr class="cab"><td colspan="2" class="lg">${logo}</td><td colspan="2" class="tit">HOJA DE MOVIMIENTO DE PERSONAL${cargo?'<span class="cargo">CARGO</span>':''}</td></tr>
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
    <tr class="obs"><td colspan="4">${obs?`<div class="ot"><b>OBSERVACIONES:</b> ${E(obs)}</div>`:'<svg viewBox="0 0 100 10" preserveAspectRatio="none"><line x1="0" y1="1" x2="96" y2="9" stroke="#2f5597" stroke-width=".6" vector-effect="non-scaling-stroke"/></svg>'}</td></tr>
    <tr class="sp"><td colspan="4"></td></tr>
    <tr><td class="b">DESDE:</td><td class="c">${_rhmFechaLarga(it.desde)}</td><td class="c b">HASTA:</td><td class="c">${_rhmFechaLarga(it.hasta)}</td></tr>
    <tr><td class="b">EMPIEZA A LABORAR:</td><td class="c">${_rhmFechaLarga(it.retorno)}</td><td class="c b">GUARDIA:</td><td class="c">${E(p.guardia)}</td></tr>
    <tr class="fir"><td colspan="4"><div class="fs">${_rhmPie().map(x=>firma(x.f,x.nombre,x.titulo)).join('')}${firma(null,(p.ape||'')+', '+(p.nom||''),'FIRMA DEL TRABAJADOR')}</div></td></tr>
  </table>
  </div>`;
}
function _rhmDocumento(items,vista){
  const hojas=items.map(it=>{const n=_rhmNumDe(it.p.id,it.desde);
    return`<section class="pag">${_rhmHoja(it,n,false)}<div class="corte"></div>${_rhmHoja(it,n,true)}</section>`;}).join('');
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Hoja de movimiento de personal · ${_rhmFechaCorta(_rhmDesde)} al ${_rhmFechaCorta(_rhmHasta)}</title><style>
  @page{size:A4 portrait;margin:8mm 9mm}
  *{box-sizing:border-box}
  body{margin:0;font-family:Calibri,Arial,sans-serif;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .pag{height:280mm;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;break-after:page;overflow:hidden}
  .pag:last-child{page-break-after:auto;break-after:auto}
  .hoja{border:1.2px solid #000}
  .corte{position:relative;border-top:1px dashed #777;margin:0 -2mm;height:0}
  .tit{position:relative}
  .cargo{position:absolute;top:3px;right:7px;color:#e00000;font-size:14px;font-weight:800;letter-spacing:.08em}
  .t{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11.5px}
  .t td{border:1px solid #000;padding:1px 4px;height:19.5px;vertical-align:middle;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .t .l{background:#e2efda;font-weight:700}
  .t .b{font-weight:700}
  .t .c{text-align:center}
  .t .x{text-align:center;font-weight:700}
  .cab td{height:58px}
  .lg{padding:4px 12px!important}.logo{max-height:48px;max-width:100%;object-fit:contain}
  .tit{text-align:center;font-size:16.5px;font-weight:700}
  .t tr:first-child td{border-top:0}
  .t td:first-child{border-left:0}.t td:last-child{border-right:0}
  .sp td{height:9px;border-left:0!important;border-right:0!important}
  .obs td{height:44px;padding:0;white-space:normal}.obs svg{display:block;width:100%;height:44px}
  .ot{height:44px;overflow:hidden;padding:3px 6px;font-size:10.5px;line-height:1.27;color:#1f3a7a;word-wrap:break-word}
  .fir td{border-bottom:0;height:auto;padding:2px 0 6px;white-space:normal}
  .fs{display:flex;justify-content:space-around}
  .fs{gap:2%;padding:0 2%}
  .fi{flex:1 1 0;max-width:30%;text-align:center;font-size:9.5px}
  .fimg{height:62px;display:flex;align-items:flex-end;justify-content:center}
  .fimg img{max-height:62px;max-width:100%;object-fit:contain}
  .fl{border-top:1px solid #000;margin:1px 6% 2px}
  .fn{min-height:12px;font-size:9.5px;margin-bottom:1px;line-height:1.15}
  .vp{font-family:Arial,sans-serif;font-size:12px;background:#fff7d6;border:1px solid #e0b100;color:#5c4400;padding:8px 12px;border-radius:6px;width:192mm;margin:0 auto 12px}
  @media print{.vp{display:none}}
  @media screen{body{padding:18px;background:#e5e7eb}.pag{width:192mm;margin:0 auto 18px;padding:6mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15);height:auto;gap:12mm}}
  </style></head><body>${vista?'<div class="vp">Vista previa. Las hojas nuevas no tienen N° todavía: se asigna al imprimir desde GDAR.</div>':''}${hojas}${vista?'':'<script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script>'}</body></html>`;
}
// ── Segunda presentación: hoja de diseño moderno ─────────────────────────
//  Los mismos datos, N° correlativo, observación y firmas que la hoja clásica,
//  con otra composición: datos en grilla, recuadro del motivo con las tres
//  fechas y los tipos de movimiento en dos filas. Original y cargo por página.
const _RHM_TIPOS_MOV=[
  ['VACACIONES',''],['PERMISO','(asuntos personales)'],['PERMISO EXTRAORDINARIO',''],['DESCANSO MÉDICO',''],['DÍAS LIBRES','',1],
  ['SUSPENSIÓN','(sanción disciplinaria)'],['LICENCIA','con goce de haber'],['LICENCIA','sin goce de haber'],['AMONESTACIÓN VERBAL',''],['TÉRMINO DE CONTRATO','']
];
function _rhmHojaModerna(it,num,cargo){
  const c=_rhmCfg(),p=it.p,E=_rhmE,obs=_rhmObsDe(it),dias=_rhmDias(it);
  const logo=typeof EMPRESA!=='undefined'&&EMPRESA.logo?`<img src="${E(_rhmUrl(EMPRESA.logo))}" alt="" class="logo">`:'';
  const sub=c.subtitulo||c.unidad;
  const dia=iso=>_RHM_DIAS[new Date(iso+'T12:00:00').getDay()]||'';
  const dato=(l,v,cls)=>`<div class="d${cls?' '+cls:''}"><span>${l}</span><b>${v}</b></div>`;
  const fecha=(l,iso,cls)=>`<div class="fe${cls?' '+cls:''}"><span>${l}</span><i>${dia(iso)}</i><b>${_rhmFechaCorta(iso)}</b></div>`;
  const flecha='<svg class="fx" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const caja=t=>`<div class="tm${t[2]?' on':''}"><i>${t[2]?'<svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}</i><span>${t[0]}${t[1]?' <small>'+t[1]+'</small>':''}</span></div>`;
  const firma=(f,nombre,t)=>`<div class="fi"><div class="fimg">${f&&f.imgUrl?`<img src="${E(_rhmUrl(f.imgUrl))}" alt="" onerror="this.remove()">`:''}</div><div class="fl"></div><div class="fn">${E(nombre)}</div><div class="ft">${E(t)}</div></div>`;
  return`<div class="hm">
  <div class="hc">
    <div class="lg">${logo}</div>
    <div class="tt"><h1>HOJA DE MOVIMIENTO DE PERSONAL</h1>${sub?`<p>${E(sub)}</p>`:''}</div>
    <div class="nr">${cargo?'<span class="cargo">CARGO</span>':''}<div class="nb"><span>N°</span><b>${num!=null?num:''}</b></div></div>
  </div>
  <div class="dg">
    ${dato('APELLIDOS Y NOMBRES',E(p.ape)+', '+E(p.nom),'w2 big')}${dato('D.N.I.',E(p.dni||''),'big')}${dato('GUARDIA',E(p.guardia),'big')}
    ${dato('CARGO',E(String(p.cargo||'').toUpperCase()))}${dato('ÁREA DE TRABAJO',E(c.area))}${dato('SISTEMA · RÉGIMEN',_ROSTER_CICLO_T+'X'+_ROSTER_CICLO_D+(c.regimen?' · '+E(c.regimen):''))}${dato('CATEGORÍA',E(String(p.tipo||'').toUpperCase()))}
  </div>
  <div class="mv">
    <div class="mo"><span>MOTIVO</span><b>DÍAS LIBRES</b><i>${dias} día${dias===1?'':'s'}</i></div>
    ${fecha('DESDE',it.desde)}${flecha}${fecha('HASTA',it.hasta)}${flecha}${fecha('EMPIEZA A LABORAR',it.retorno,'ret')}
  </div>
  <div class="tl">TIPO DE MOVIMIENTO</div>
  <div class="tg">${_RHM_TIPOS_MOV.map(caja).join('')}</div>
  <div class="ob"><span>OBSERVACIONES</span><div>${obs?E(obs):''}</div></div>
  <div class="fs">${_rhmPie().map(x=>firma(x.f,x.nombre,x.titulo)).join('')}${firma(null,(p.ape||'')+', '+(p.nom||''),'FIRMA DEL TRABAJADOR')}</div>
  <div class="pi"><span>${E(typeof EMPRESA!=='undefined'&&EMPRESA.nombre?EMPRESA.nombre:'')} · Generado por el sistema GDAR</span><span>Original: Administración · Copia: Trabajador</span></div>
  </div>`;
}
function _rhmDocModerno(items,vista){
  const hojas=items.map(it=>{const n=_rhmNumDe(it.p.id,it.desde);
    return`<section class="pag">${_rhmHojaModerna(it,n,false)}<div class="corte"></div>${_rhmHojaModerna(it,n,true)}</section>`;}).join('');
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Hoja de movimiento de personal · ${_rhmFechaCorta(_rhmDesde)} al ${_rhmFechaCorta(_rhmHasta)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet"><style>
  @page{size:A4 portrait;margin:8mm 9mm}
  *{box-sizing:border-box}
  body{margin:0;font-family:Barlow,Arial,sans-serif;color:#0f1d3a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .pag{height:280mm;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;break-after:page;overflow:hidden}
  .pag:last-child{page-break-after:auto;break-after:auto}
  .corte{border-top:1px dashed #9aa3b5;margin:0 -2mm;height:0}
  .hm{height:133mm;display:flex;flex-direction:column;font-size:11px}
  .hc{display:grid;grid-template-columns:42mm 1fr 42mm;align-items:center;padding-bottom:7px;border-bottom:1.4px solid #0f1d3a}
  .logo{max-height:15mm;max-width:40mm;object-fit:contain;display:block}
  .tt{text-align:center}
  .tt h1{margin:0;font-size:19px;font-weight:700;letter-spacing:.01em}
  .tt p{margin:2px 0 0;font-size:9.5px;color:#5b6478}
  .nr{display:flex;justify-content:flex-end;align-items:center;gap:8px}
  .cargo{color:#e00000;font-size:14px;font-weight:700;letter-spacing:.1em}
  .nb{border:1.4px solid #0f1d3a;border-radius:7px;min-width:15mm;padding:2px 8px 3px;text-align:center;line-height:1.05}
  .nb span{display:block;font-size:8px}
  .nb b{display:block;font-size:17px;min-height:18px}
  .dg{display:grid;grid-template-columns:repeat(4,1fr);margin-top:6px;border-top:1px solid #e1e5ee}
  .d{padding:4px 2px 4px;border-bottom:1px solid #e1e5ee;min-width:0}
  .d.w2{grid-column:span 2}
  .d span{display:block;font-size:8px;letter-spacing:.09em;color:#2f5597;font-weight:600}
  .d b{display:block;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .d.big b{font-size:15px}
  .mv{display:flex;align-items:center;gap:10px;margin-top:8px;border:1.3px solid #2f5597;border-radius:8px;background:#f3f6fc;padding:7px 12px}
  .mo{text-align:center;padding-right:14px;border-right:1px solid #b9c6e2;min-width:28mm}
  .mo span{display:block;font-size:8px;letter-spacing:.09em;font-weight:600}
  .mo b{display:block;font-size:13px;color:#2f5597;font-weight:700}
  .mo i{display:block;font-style:normal;font-size:9px;color:#5b6478}
  .fe{flex:1 1 0}
  .fe span{display:block;font-size:8px;letter-spacing:.09em;font-weight:600}
  .fe.ret span{color:#2f5597}
  .fe i{display:block;font-style:normal;font-size:9.5px;color:#5b6478}
  .fe b{display:block;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
  .fx{width:16px;height:16px;color:#9aa3b5;flex:0 0 auto}
  .tl{margin-top:7px;font-size:8px;letter-spacing:.09em;font-weight:700}
  .tg{display:grid;grid-template-columns:repeat(5,1fr);gap:5px 10px;margin-top:4px}
  .tm{display:flex;align-items:center;gap:6px;font-size:8.6px;color:#3b4459;line-height:1.15}
  .tm i{flex:0 0 auto;width:11px;height:11px;border:1px solid #8a93a6;border-radius:2px;display:flex}
  .tm i svg{width:100%;height:100%}
  .tm small{font-size:8.2px;text-transform:none}
  .tm.on{color:#2f5597;font-weight:700}
  .tm.on i{background:#2f5597;border-color:#2f5597}
  .ob{display:flex;gap:10px;align-items:baseline;margin-top:7px;border:1px solid #dfe3ec;border-radius:7px;padding:6px 10px;min-height:9mm}
  .ob span{font-size:8px;letter-spacing:.09em;font-weight:700;color:#2f5597;flex:0 0 auto}
  .ob div{font-size:10px;line-height:1.3;max-height:2.6em;overflow:hidden;word-wrap:break-word}
  .fs{display:flex;justify-content:space-between;gap:6%;margin-top:auto}
  .fi{flex:1 1 0;max-width:30%;text-align:center}
  .fimg{height:15mm;display:flex;align-items:flex-end;justify-content:center}
  .fimg img{max-height:15mm;max-width:100%;object-fit:contain}
  .fl{border-top:1px solid #0f1d3a}
  .fn{font-size:9.5px;font-weight:600;margin-top:3px;min-height:12px;line-height:1.15}
  .ft{font-size:8px;letter-spacing:.09em;color:#3b4459;margin-top:1px}
  .pi{display:flex;justify-content:space-between;font-size:7.5px;color:#7a8396;margin-top:6px}
  .vp{font-family:Arial,sans-serif;font-size:12px;background:#fff7d6;border:1px solid #e0b100;color:#5c4400;padding:8px 12px;border-radius:6px;width:192mm;margin:0 auto 12px}
  @media print{.vp{display:none}}
  @media screen{body{padding:18px;background:#e5e7eb}.pag{width:192mm;margin:0 auto 18px;padding:6mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15);height:auto;gap:12mm}}
  </style></head><body>${vista?'<div class="vp">Vista previa. Las hojas nuevas no tienen N° todavía: se asigna al imprimir desde GDAR.</div>':''}${hojas}${vista?'':'<script>window.onload=function(){setTimeout(function(){window.print();},700);};<\/script>'}</body></html>`;
}
// ── Lista consolidada por guardia (control de garita y transporte) ──────
//  Una tabla por guardia con una columna para que cada trabajador firme, y al
//  pie las mismas firmas de la hoja. No usa ni asigna el N° correlativo: la
//  numeración de la lista es solo el orden dentro de cada guardia.
function _rhmListaDoc(items,vista){
  const c=_rhmCfg(),E=_rhmE;
  const logo=typeof EMPRESA!=='undefined'&&EMPRESA.logo?`<img src="${E(_rhmUrl(EMPRESA.logo))}" alt="" class="logo">`:'';
  const grupos={};items.forEach(it=>(grupos[it.p.guardia]=grupos[it.p.guardia]||[]).push(it));
  const firma=x=>`<div class="fi"><div class="fimg">${x.f&&x.f.imgUrl?`<img src="${E(_rhmUrl(x.f.imgUrl))}" alt="" onerror="this.remove()">`:''}</div><div class="fl"></div><div class="fn">${E(x.nombre)}</div><b>${E(x.titulo)}</b></div>`;
  const periodo=_rhmSoloDia?'Inician libres el '+_rhmFechaCorta(_rhmDesde):'Del '+_rhmFechaCorta(_rhmDesde)+' al '+_rhmFechaCorta(_rhmHasta);
  const tablas=Object.keys(grupos).sort().map(g=>{
    const G=grupos[g];
    return`<h3>GUARDIA ${E(g)} <span>· ${G.length} persona${G.length===1?'':'s'}</span></h3>
    <table class="l">
      <colgroup><col style="width:5%"><col style="width:27%"><col style="width:10%"><col style="width:17%"><col style="width:9%"><col style="width:9%"><col style="width:5%"><col style="width:9%"><col style="width:9%"></colgroup>
      <thead><tr><th>N°</th><th>APELLIDOS Y NOMBRES</th><th>D.N.I.</th><th>CARGO</th><th>SALE</th><th>ÚLTIMO DÍA</th><th>DÍAS</th><th>RETORNA</th><th>FIRMA</th></tr></thead>
      <tbody>${G.map((it,i)=>`<tr><td class="c">${i+1}</td><td>${E(it.p.ape)}, ${E(it.p.nom)}</td><td class="c">${E(it.p.dni||'')}</td><td>${E(String(it.p.cargo||'').toUpperCase())}</td><td class="c">${_rhmFechaCorta(it.desde)}</td><td class="c">${_rhmFechaCorta(it.hasta)}</td><td class="c">${_rhmDias(it)}</td><td class="c b">${_rhmFechaCorta(it.retorno)}</td><td></td></tr>`).join('')}</tbody>
    </table>`;
  }).join('');
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Relación de personal que baja de días libres · ${periodo}</title><style>
  @page{size:A4 portrait;margin:10mm 9mm}
  *{box-sizing:border-box}
  body{margin:0;font-family:Calibri,Arial,sans-serif;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .cab{width:100%;border-collapse:collapse;border:1.2px solid #000;table-layout:fixed}
  .cab td{border:1px solid #000;padding:3px 6px;font-size:11px;vertical-align:middle}
  .cab .lg{width:24%;height:56px;text-align:center}.logo{max-height:46px;max-width:100%;object-fit:contain}
  .cab .tit{text-align:center;font-size:15px;font-weight:700}
  .cab .per{width:24%;text-align:center;font-weight:700}
  .dat{display:flex;gap:18px;flex-wrap:wrap;font-size:10.5px;margin:6px 0 2px}
  .dat b{font-weight:700}
  h3{font-size:12px;margin:12px 0 4px;padding:3px 6px;background:#e2efda;border:1px solid #000;break-after:avoid;page-break-after:avoid}
  h3 span{font-weight:400}
  .l{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px}
  .l th{background:#d9d9d9;border:1px solid #000;padding:3px 3px;font-size:9px}
  .l td{border:1px solid #000;padding:1px 4px;height:24px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .l tr{break-inside:avoid;page-break-inside:avoid}
  .l .c{text-align:center}.l .b{font-weight:700}
  .pie{display:flex;justify-content:space-around;gap:2%;margin-top:26px;break-inside:avoid;page-break-inside:avoid}
  .fi{flex:1 1 0;max-width:30%;text-align:center;font-size:9.5px}
  .fimg{height:58px;display:flex;align-items:flex-end;justify-content:center}
  .fimg img{max-height:58px;max-width:100%;object-fit:contain}
  .fl{border-top:1px solid #000;margin:1px 6% 2px}
  .fn{min-height:12px;margin-bottom:1px;line-height:1.15}
  .gen{font-size:8.5px;color:#555;text-align:right;margin-top:10px}
  .vp{font-family:Arial,sans-serif;font-size:12px;background:#fff7d6;border:1px solid #e0b100;color:#5c4400;padding:8px 12px;border-radius:6px;margin-bottom:12px}
  @media print{.vp{display:none}}
  @media screen{body{padding:18px;background:#e5e7eb}.doc{width:192mm;margin:0 auto;padding:8mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)}}
  </style></head><body><div class="doc">
  ${vista?'<div class="vp">Vista previa. Para imprimir, cierre esta ventana y use «Imprimir» en GDAR.</div>':''}
  <table class="cab"><tr><td class="lg">${logo}</td><td class="tit">RELACIÓN DE PERSONAL QUE BAJA DE DÍAS LIBRES</td><td class="per">${periodo}</td></tr></table>
  <div class="dat"><span><b>Unidad:</b> ${E(c.unidad)}</span><span><b>Área:</b> ${E(c.area)}</span><span><b>Sistema:</b> ${_ROSTER_CICLO_T}X${_ROSTER_CICLO_D}</span><span><b>Régimen:</b> ${E(c.regimen)}</span><span><b>Total:</b> ${items.length} persona${items.length===1?'':'s'}</span></div>
  ${tablas}
  <div class="pie">${_rhmPie().map(firma).join('')}</div>
  <div class="gen">Generado en GDAR · ${_rhmFechaCorta(_rhmHoy())}</div>
  </div>${vista?'':'<script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script>'}</body></html>`;
}

// ── Abrir la ventana: imprimir, vista previa o una sola hoja ────────────
//  Solo «Imprimir» en formato hoja asigna N° nuevos. La vista previa y la
//  lista consolidada no escriben nada en la base.
async function _rhmAbrir(items,fmt,vista){
  if(_rhmOcupado)return;
  if(!items.length){if(typeof toast==='function')toast('Marque al menos una persona',true);return;}
  // La ventana se abre antes de esperar a Supabase: si no, el navegador la bloquea
  const w=window.open('','_blank','width=1150,height=800');
  if(!w){if(typeof toast==='function')toast('El navegador bloqueó la ventana de impresión',true);return;}
  w.document.write('<p style="font-family:sans-serif;padding:2rem">Preparando…</p>');
  _rhmOcupado=true;
  try{
    const numera=fmt!=='lista'&&!vista;
    if(numera){const ok=await _rhmNumerar(items);if(!ok){w.close();return;}await _rhmGuardarObs(items);}
    w.document.open();
    w.document.write(fmt==='lista'?_rhmListaDoc(items,vista):fmt==='moderna'?_rhmDocModerno(items,vista):_rhmDocumento(items,vista));
    w.document.close();
    if(numera)rRosterMovimiento();
  }finally{_rhmOcupado=false;}
}
function _rhmImprimir(){return _rhmAbrir(_rhmElegidos(),_rhmFmt(),false);}
function _rhmVistaPrevia(){return _rhmAbrir(_rhmElegidos(),_rhmFmt(),true);}
function _rhmImprimirUno(clave){
  const it=_rhmLista().find(x=>_rhmClave(x.p.id,x.desde)===clave);
  if(it)return _rhmAbrir([it],_rhmFmt()==='moderna'?'moderna':'hoja',false);
}

// ── Exportar Excel (lo marcado que está a la vista) ─────────────────────
function _rhmExcel(){
  const items=_rhmElegidos();
  if(!items.length){if(typeof toast==='function')toast('Marque al menos una persona',true);return;}
  if(typeof XLSX==='undefined'){if(typeof toast==='function')toast('No se pudo cargar la librería de Excel',true);return;}
  const cab=['N° hoja','Apellidos y nombres','DNI','Cargo','Categoría','Guardia','Sale de libres','Último día libre','Días','Retorna a laborar','Observación'];
  const filas=items.map(it=>{const n=_rhmNumDe(it.p.id,it.desde);
    return[n!=null?n:'',(it.p.ape||'')+', '+(it.p.nom||''),it.p.dni||'',it.p.cargo||'',it.p.tipo||'',it.p.guardia||'',
      _rhmFechaCorta(it.desde),_rhmFechaCorta(it.hasta),_rhmDias(it),_rhmFechaCorta(it.retorno),_rhmObsDe(it)];});
  const titulo=_rhmSoloDia?'Hoja de movimiento de personal · Inician libres el '+_rhmFechaCorta(_rhmDesde)
    :'Hoja de movimiento de personal · Bajan de libres del '+_rhmFechaCorta(_rhmDesde)+' al '+_rhmFechaCorta(_rhmHasta);
  const ws=XLSX.utils.aoa_to_sheet([[titulo],[],cab,...filas]);
  ws['!cols']=[{wch:9},{wch:38},{wch:11},{wch:26},{wch:11},{wch:9},{wch:14},{wch:15},{wch:6},{wch:17},{wch:50}];
  if(ws.A1)ws.A1.s={font:{bold:true,sz:13}};
  cab.forEach((_,c)=>{const r=XLSX.utils.encode_cell({r:2,c});
    if(ws[r])ws[r].s={font:{bold:true,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'1F3A5F'}},alignment:{horizontal:'center'}};});
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Hoja de movimiento');
  XLSX.writeFile(wb,'Hoja_movimiento_'+_rhmDesde+(_rhmSoloDia?'':'_'+_rhmHasta)+'.xlsx');
}
