// ══ CONFIGURACIÓN · REVISIÓN DEL SISTEMA ═══════════════════════════════════
// Busca errores y duplicados con reglas fijas (no es IA: el mismo dato da
// siempre el mismo resultado). Solo LEE: no borra ni corrige nada. Desde cada
// caso se va al registro, y si el dato es correcto se marca «Está bien» para
// que no vuelva a salir (tabla revision_ok, sql/revision_sistema.sql).
//
// Lee de la base y no de DB: la copia del navegador puede estar vieja o traer
// solo una parte (la asistencia, por ejemplo, es solo la del día abierto).
//
// La clave de «Está bien» lleva los valores revisados, no solo el id: si el
// registro cambia después, el caso vuelve a revisarse. Prefijo _rvs.
// ══════════════════════════════════════════════════════════════════════════
const _RVS_ADMIN='EIBEL25', _RVS_TABLA='revision_ok';
const _RVS_H_TURNO=14;       // horas máximas de un parte
const _RVS_H_MENORES=24;     // generadores y luminarias trabajan el día entero
// Diferencia tolerada entre la lectura final de un parte y la inicial del
// siguiente. Hacia arriba es POR DÍA transcurrido: pudo trabajar sin parte.
const _RVS_SALTO_HR=20, _RVS_SALTO_KM=300;
const _RVS_PREVIOS=60;       // días anteriores que se leen para tener la lectura previa
const _RVS_NO_OBRA=['DL','F','S','DM','LP','LM','LF','V','R'];   // con esto no debería marcar entrada

const _RVS_REGLAS=[
  {k:'tarDup',  ic:'👥',l:'Tareo duplicado',c:'#ef4444',usa:['tareaje'],
    d:'La misma persona con dos marcas el mismo día. Se resuelve en Tareaje, con el botón 🧹.'},
  {k:'asiDup',  ic:'🕐',l:'Asistencia duplicada',c:'#f97316',usa:['asistencia'],
    d:'La misma persona con dos registros de entrada el mismo día.'},
  {k:'sinTareo',ic:'❓',l:'Marcó entrada y no tiene tareo',c:'#f59e0b',usa:['asistencia','tareaje'],
    d:'Tiene hora de entrada, pero ese día quedó en blanco en el Tareaje.'},
  {k:'noObra',  ic:'⚠️',l:'Marcó entrada y figura ausente',c:'#eab308',usa:['asistencia','tareaje'],
    d:'Tiene hora de entrada y su tareo dice falta, día libre, vacaciones u otra ausencia.'},
  {k:'parDup',  ic:'📋',l:'Parte repetido',c:'#ec4899',usa:['partes'],
    d:'Dos partes del mismo equipo, fecha y turno con las mismas lecturas o lecturas que se cruzan. Un relevo normal (uno empieza donde termina el otro) no sale aquí.'},
  {k:'salto',   ic:'📈',l:'Salto de horómetro o kilometraje',c:'#8b5cf6',usa:['partes'],
    d:`La lectura inicial no sigue a la final del parte anterior: baja, o sube más de lo posible (${_RVS_SALTO_HR} h o ${_RVS_SALTO_KM} km por día). Un solo error suele salir dos veces: cuando se va y cuando regresa.`},
  {k:'horas',   ic:'⏱️',l:'Horas imposibles',c:'#06b6d4',usa:['partes'],
    d:`La lectura final es menor que la inicial, o el parte pasa de ${_RVS_H_TURNO} h (${_RVS_H_MENORES} h en equipos menores).`},
  {k:'dni',     ic:'🪪',l:'DNI repetido',c:'#3b82f6',usa:['personal'],
    d:'Dos personas con el mismo DNI en Personal. No depende de las fechas.'},
  {k:'reemb',   ic:'🧾',l:'Reembolsable B.S. repetido',c:'#10b981',usa:['reemb'],
    d:'Misma fecha de factura, proveedor, comprobante, descripción e importe.'}
];
const _RVS_FUENTE={tareaje:'Tareaje',asistencia:'Asistencia',partes:'Partes diarios',personal:'Personal',equipos:'Equipos',reemb:'Reembolsables B.S.'};

const _rvs={desde:'',hasta:'',sel:'',verOk:false,ocupado:false,casos:null,fallas:{},rev:null,ok:{},okErr:'',ver:[],guardando:false};

const _rvsEsAdmin=()=>typeof CU!=='undefined'&&!!CU&&String(CU.codigo||'').trim().toUpperCase()===_RVS_ADMIN;
const _rvsEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const _rvsF=iso=>iso?String(iso).slice(0,10).split('-').reverse().join('/'):'—';
const _rvsN=n=>String(+(+n||0).toFixed(2));
function _rvsIso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function _rvsMasDias(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return _rvsIso(d);}

// ── Reglas ─────────────────────────────────────────────────────────────────
// X: filas tal como vienen de la base. Devuelve {regla:[{clave,fecha,quien,det,ir}]}
function _rvsAnalizar(X,desde,hasta){
  const out={};_RVS_REGLAS.forEach(r=>{out[r.k]=[];});
  const en=f=>{const x=String(f||'').slice(0,10);return x>=desde&&x<=hasta;};
  const f10=r=>String(r.fecha||'').slice(0,10);
  const agrupar=(filas,k)=>{const m=new Map();(filas||[]).forEach(r=>{const x=k(r);if(x==null)return;if(!m.has(x))m.set(x,[]);m.get(x).push(r);});return m;};
  const ids=g=>g.map(r=>+r.id).sort((a,b)=>a-b).join(',');
  const pers=new Map((X.personal||[]).map(p=>[+p.id,p]));
  const nom=id=>{const p=pers.get(+id);return p?((p.ape||'')+', '+(p.nom||'')).trim():'Personal #'+id;};
  const kPF=r=>r.personal_id&&en(r.fecha)?(+r.personal_id)+'|'+f10(r):null;

  // Tareaje y asistencia
  const tar=agrupar(X.tareaje,kPF), asi=agrupar(X.asistencia,kPF);
  tar.forEach(g=>{
    if(g.length<2)return;
    const tipos=g.map(r=>r.tipo||'—'), dist=new Set(tipos).size>1, r=g[0];
    out.tarDup.push({clave:'tarDup|'+ids(g)+'|'+[...tipos].sort().join(','),fecha:f10(r),quien:nom(r.personal_id),
      det:tipos.join(' y ')+(dist?' · tipos distintos: hay que elegir cuál vale':' · repetido igual: sobra '+(g.length-1)),
      grave:dist,ir:{t:'tarDup',fecha:f10(r),pid:+r.personal_id}});
  });
  asi.forEach((g,k)=>{
    const r=g[0], pid=+r.personal_id;
    if(g.length>1)out.asiDup.push({clave:'asiDup|'+ids(g),fecha:f10(r),quien:nom(pid),
      det:'Entradas: '+g.map(x=>x.hora_entrada||'sin hora').join(' y '),ir:{t:'asistencia',fecha:f10(r),pid}});
    const conHora=g.find(x=>x.hora_entrada);if(!conHora)return;
    const t=tar.get(k);
    if(!t){
      out.sinTareo.push({clave:'sinTareo|'+k,fecha:f10(r),quien:nom(pid),det:'Entrada '+conHora.hora_entrada+' · tareo en blanco',ir:{t:'tareaje',fecha:f10(r),pid}});
    }else if(t.every(x=>_RVS_NO_OBRA.includes(x.tipo))){
      out.noObra.push({clave:'noObra|'+k+'|'+t.map(x=>x.tipo).sort().join(','),fecha:f10(r),quien:nom(pid),
        det:'Entrada '+conHora.hora_entrada+' · tareo '+t.map(x=>x.tipo).join(' y '),ir:{t:'tareaje',fecha:f10(r),pid}});
    }
  });

  // Partes diarios
  const eqs=new Map((X.equipos||[]).map(e=>[+e.id,e]));
  const cod=id=>{const e=eqs.get(+id);return e?e.codigo:'Equipo #'+id;};
  const turno=p=>/noche/i.test(p.turno||'')?'NOCHE':'DIA';
  const lect=p=>{
    const a=[];
    if(+p.hr_ini||+p.hr_fin)a.push(_rvsN(p.hr_ini)+' → '+_rvsN(p.hr_fin)+' h');
    if(+p.km_ini||+p.km_fin)a.push(_rvsN(p.km_ini)+' → '+_rvsN(p.km_fin)+' km');
    return a.join(' · ')||'sin lecturas';
  };
  const firma=p=>[p.hr_ini,p.hr_fin,p.km_ini,p.km_fin].map(v=>+v||0).join('/');
  const cruza=(a1,a2,b1,b2)=>a2>a1&&b2>b1&&Math.min(a2,b2)-Math.max(a1,b1)>0.01;
  agrupar(X.partes,p=>p.eq_id&&en(p.fecha)?(+p.eq_id)+'|'+f10(p)+'|'+turno(p):null).forEach(g=>{
    if(g.length<2)return;
    const malos=new Set();
    for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){
      const a=g[i],b=g[j];
      if(firma(a)===firma(b)||cruza(+a.hr_ini||0,+a.hr_fin||0,+b.hr_ini||0,+b.hr_fin||0)
        ||cruza(+a.km_ini||0,+a.km_fin||0,+b.km_ini||0,+b.km_fin||0)){malos.add(a);malos.add(b);}
    }
    if(!malos.size)return;
    const m=[...malos].sort((a,b)=>a.id-b.id), p=m[0];
    out.parDup.push({clave:'parDup|'+m.map(x=>x.id+':'+firma(x)).join(','),fecha:f10(p),quien:cod(p.eq_id),
      det:turno(p)+' · '+m.map(x=>'#'+x.id+' '+(x.op||'sin operador')+' ('+lect(x)+')').join(' — '),
      ir:{t:'parte',ids:m.map(x=>+x.id)}});
  });
  agrupar(X.partes,p=>p.eq_id?+p.eq_id:null).forEach((g,eqId)=>{
    const e=eqs.get(+eqId);
    const tope=e&&e.tipo==='Equipos Menores'?_RVS_H_MENORES:_RVS_H_TURNO;
    const saltos=new Map();     // un parte con horómetro y km errados es un solo caso
    const ord=p=>f10(p)+(turno(p)==='NOCHE'?'1':'0');
    // Los vehículos menores se miden en km: su horómetro no se usa y trae cualquier cosa
    const med=[['hr',_RVS_SALTO_HR,'h'],['km',_RVS_SALTO_KM,'km']].filter(m=>m[0]==='km'||!(e&&e.tipo==='Vehículo Menor'));
    med.forEach(([c,max,u])=>{
      const l=g.filter(p=>+p[c+'_ini']>0||+p[c+'_fin']>0)
        .sort((a,b)=>ord(a).localeCompare(ord(b))||(+a[c+'_ini']||0)-(+b[c+'_ini']||0)||a.id-b.id);
      let ant=null;
      l.forEach(p=>{
        const ini=+p[c+'_ini']||0, fin=+p[c+'_fin']||0;
        if(ant&&ini>0&&en(p.fecha)){
          const d=ini-ant.v, dias=Math.max(1,Math.round((new Date(f10(p)+'T12:00:00')-new Date(f10(ant.p)+'T12:00:00'))/864e5));
          if(d<-max||d>max*dias){
            let s=saltos.get(p.id);
            if(!s){s={clave:'salto|'+p.id,fecha:f10(p),quien:cod(eqId),det:turno(p)+' · #'+p.id,ir:{t:'parte',ids:[+p.id]}};saltos.set(p.id,s);out.salto.push(s);}
            s.clave+='|'+c+':'+ini+':'+ant.p.id+':'+ant.v;
            s.det+=' · empieza en '+_rvsN(ini)+' '+u+' y el anterior ('+_rvsF(ant.p.fecha)+') quedó en '+_rvsN(ant.v)+' '+u+': '+(d>0?'sube ':'baja ')+_rvsN(Math.abs(d));
            if(!s.ir.ids.includes(+ant.p.id))s.ir.ids.push(+ant.p.id);
          }
        }
        ant={p,v:fin||ini};
        // Final menor que la inicial (un final en 0 es un parte sin cerrar, no un error de orden)
        if(en(p.fecha)&&ini>0&&fin>0){
          const h=fin-ini;
          if(h<-0.01||(c==='hr'&&h>tope+0.01))out.horas.push({clave:'horas|'+c+'|'+p.id+'|'+ini+'|'+fin,fecha:f10(p),quien:cod(eqId),
            det:turno(p)+' · #'+p.id+' · '+_rvsN(ini)+' → '+_rvsN(fin)+' '+u+' · '+(h<0?'la final es menor que la inicial':_rvsN(h)+' h en un solo parte'),
            ir:{t:'parte',ids:[+p.id]}});
        }
      });
    });
  });

  // Personal y reembolsables
  agrupar(X.personal,p=>String(p.dni||'').trim()||null).forEach((g,dni)=>{
    if(g.length>1)out.dni.push({clave:'dni|'+dni+'|'+ids(g),fecha:'',quien:'DNI '+dni,
      det:g.map(p=>(p.ape||'')+', '+(p.nom||'')+' ('+(p.est||'—')+')').join(' — '),ir:{t:'personal'}});
  });
  const tx=s=>String(s==null?'':s).trim().toUpperCase();
  agrupar(X.reemb,r=>en(r.fecha)?[f10(r),tx(r.ruc)||tx(r.proveedor),tx(r.serie),tx(r.correlativo),tx(r.descripcion),+r.importe||0].join('|'):null).forEach(g=>{
    const r=g[0];
    if(g.length>1)out.reemb.push({clave:'reemb|'+ids(g),fecha:f10(r),quien:r.proveedor||'Sin proveedor',
      det:(r.descripcion||'—')+' · S/ '+(+r.importe||0).toFixed(2)+' · ID '+g.map(x=>x.id).join(', '),ir:{t:'viaticos'}});
  });

  Object.values(out).forEach(l=>l.sort((a,b)=>(b.grave?1:0)-(a.grave?1:0)||b.fecha.localeCompare(a.fecha)||a.quien.localeCompare(b.quien)));
  return out;
}

// ── Lectura de la base ─────────────────────────────────────────────────────
// Paginada: Supabase corta en 1000 filas sin avisar
async function _rvsTraer(tabla,cols,desde,hasta){
  const out=[];
  for(let from=0;;from+=1000){
    let q=supa.from(tabla).select(cols);
    if(desde)q=q.gte('fecha',desde);
    if(hasta)q=q.lte('fecha',hasta);
    const{data,error}=await q.order('id').range(from,from+999);
    if(error)throw error;
    out.push(...(data||[]));
    if(!data||data.length<1000)return out;
  }
}
async function _rvsLeerOk(){
  try{
    const m={};
    for(let from=0;;from+=1000){
      const{data,error}=await supa.from(_RVS_TABLA).select('clave,por,en').order('clave').range(from,from+999);
      if(error)throw error;
      (data||[]).forEach(r=>{m[r.clave]=r;});
      if(!data||data.length<1000)break;
    }
    _rvs.ok=m;_rvs.okErr='';
  }catch(e){
    console.warn('[Revisión] marcas',e);
    _rvs.okErr=(e&&(e.code==='PGRST205'||e.code==='42P01'))?'falta':String((e&&e.message)||e);
  }
}
async function _rvsRevisar(){
  if(_rvs.ocupado||!_rvsEsAdmin())return;
  const desde=_rvs.desde,hasta=_rvs.hasta;
  if(!desde||!hasta||desde>hasta){toast('Revise el rango de fechas',true);return;}
  _rvs.ocupado=true;rRevisionSistema();
  const X={},fallas={};
  const lee=async(k,...a)=>{try{X[k]=await _rvsTraer(...a);}catch(e){console.warn('[Revisión]',k,e);fallas[k]=String((e&&e.message)||e);}};
  try{
    await Promise.all([
      lee('tareaje','tareaje','id,personal_id,fecha,tipo',desde,hasta),
      lee('asistencia','asistencia','id,personal_id,fecha,hora_entrada',desde,hasta),
      lee('partes','partes','id,eq_id,fecha,turno,op,hr_ini,hr_fin,km_ini,km_fin',_rvsMasDias(desde,-_RVS_PREVIOS),hasta),
      lee('personal','personal','id,dni,ape,nom,est'),
      lee('equipos','equipos','id,codigo,tipo'),
      lee('reemb','reembolsables_bbss','id,fecha,ruc,proveedor,serie,correlativo,descripcion,importe',desde,hasta),
      _rvsLeerOk()
    ]);
    // Sin equipos no se sabe cuál es «menor» (24 h): los partes no se pueden juzgar
    if(fallas.equipos&&!fallas.partes)fallas.partes=fallas.equipos;
    _rvs.casos=_rvsAnalizar(X,desde,hasta);_rvs.fallas=fallas;
    _rvs.rev={desde,hasta,en:new Date()};
  }catch(e){
    console.error('[Revisión]',e);toast('No se pudo completar la revisión: '+((e&&e.message)||e),true);
  }
  _rvs.ocupado=false;rRevisionSistema();
}

// ── Acciones ───────────────────────────────────────────────────────────────
function _rvsSet(k,v){_rvs[k]=v;rRevisionSistema();}
function _rvsRango(dias){_rvs.hasta=_rvsIso(new Date());_rvs.desde=_rvsMasDias(_rvs.hasta,-(dias-1));rRevisionSistema();}
async function _rvsMarcar(i,bien){
  const c=_rvs.ver[i];if(!c||_rvs.guardando||!_rvsEsAdmin())return;
  if(_rvs.okErr){toast(_rvs.okErr==='falta'?'Primero corra sql/revision_sistema.sql en Supabase':'No se pudieron leer las marcas. Revise de nuevo.',true);return;}
  _rvs.guardando=true;
  try{
    const t=supa.from(_RVS_TABLA);
    const{data,error}=bien
      ?await t.upsert({clave:c.clave,por:String(CU.nombre||CU.codigo||''),en:new Date().toISOString()}).select()
      :await t.delete().eq('clave',c.clave).select();
    if(error)throw error;
    if(!data||!data.length)throw new Error('la base no aceptó el cambio');
    if(bien)_rvs.ok[c.clave]=data[0];else delete _rvs.ok[c.clave];
    toast(bien?'Marcado como «Está bien»':'Vuelve a la lista de pendientes');
  }catch(e){toast('No se pudo guardar: '+((e&&e.message)||e),true);}
  _rvs.guardando=false;rRevisionSistema();
}
function _rvsIr(i,n){
  const c=_rvs.ver[i];if(!c)return;
  const ir=c.ir, el=id=>document.getElementById(id);
  const p=(DB.personal||[]).find(x=>+x.id===ir.pid);
  if(ir.t==='parte'){
    const id=ir.ids[n||0];
    if(!(DB.partes||[]).some(x=>x.id===id)){toast('Ese parte aún no está en su pantalla. Presione «Actualizar» y vuelva a intentar.',true);return;}
    editParte(id);return;
  }
  if(ir.t==='asistencia'){
    if(el('asiDate'))el('asiDate').value=ir.fecha;
    if(el('asiGuardia'))el('asiGuardia').value='';
    if(el('asiTareo'))el('asiTareo').value='';
    if(el('asiNomFiltro'))el('asiNomFiltro').value=p?p.ape||'':'';
    setPage('asistencia');return;
  }
  if(ir.t==='tareaje'||ir.t==='tarDup'){
    _tarModo='mes';
    if(el('tareMes'))el('tareMes').value=ir.fecha.slice(0,7);
    if(el('tareProy'))el('tareProy').value='';
    if(el('tareBuscar'))el('tareBuscar').value=p?p.ape||'':'';
    setPage('tareaje');
    if(typeof fltTareaje==='function')fltTareaje();
    if(ir.t==='tarDup')_rvsAbrirDup(ir.fecha);
    return;
  }
  setPage(ir.t);
}
// La ventana 🧹 trabaja con la copia del navegador: se trae antes ese día de
// la base, para que muestre las mismas dos marcas que encontró la revisión.
async function _rvsAbrirDup(fecha){
  try{
    const filas=await _rvsTraer('tareaje','*',fecha,fecha);
    DB.tareaje=(DB.tareaje||[]).filter(r=>String(r.fecha||'').slice(0,10)!==fecha).concat(filas.map(toCamel));
    _tdupSoloMes=true;tarDuplicados();
  }catch(e){toast('No se pudo leer ese día: '+((e&&e.message)||e),true);}
}

// ── Pantalla ───────────────────────────────────────────────────────────────
const _rvsFalla=r=>r.usa.filter(k=>_rvs.fallas[k]);
function rRevisionSistema(){
  const pg=document.getElementById('page-revisionSistema');if(!pg)return;
  const cab='<div class="ph"><div class="ph-title" style="color:#6366f1">🩺 Revisión del sistema</div><div class="ph-sub">Busca errores y duplicados en los registros · No borra ni corrige nada · Solo administrador</div></div>';
  const aviso=(c,t)=>`<div style="border:2px solid ${c};border-radius:8px;color:${c};font-size:.8rem;line-height:1.6;padding:.7rem 1rem;margin-bottom:1rem">${t}</div>`;
  if(!_rvsEsAdmin()){pg.innerHTML=cab+aviso('#f59e0b','🔒 Este módulo es solo para el administrador.');return;}
  if(!_rvs.desde){_rvs.hasta=_rvsIso(new Date());_rvs.desde=_rvsMasDias(_rvs.hasta,-29);}
  const oc=_rvs.ocupado, dis=oc?'disabled':'';
  const inp='background:var(--panel2);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:.35rem .6rem;font-size:.8rem;width:auto';
  const barra=`<div class="card" style="margin-bottom:1rem"><div class="card-body" style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap">
    <label style="font-size:.75rem;color:var(--muted2)">Desde <input type="date" value="${_rvs.desde}" ${dis} onchange="_rvsSet('desde',this.value)" style="${inp}"></label>
    <label style="font-size:.75rem;color:var(--muted2)">Hasta <input type="date" value="${_rvs.hasta}" ${dis} onchange="_rvsSet('hasta',this.value)" style="${inp}"></label>
    ${[[7,'7 días'],[30,'30 días'],[90,'90 días']].map(([n,l])=>`<button class="btn btn-out btn-sm" ${dis} onclick="_rvsRango(${n})">${l}</button>`).join('')}
    <button class="btn btn-a" style="--ba:#6366f1" ${dis} onclick="_rvsRevisar()">${oc?'⏳ Revisando…':'🔍 Revisar'}</button>
    ${_rvs.rev?`<span style="font-size:.72rem;color:var(--muted2)">Última revisión: ${_rvsF(_rvs.rev.desde)} al ${_rvsF(_rvs.rev.hasta)}, a las ${_rvs.rev.en.toTimeString().slice(0,5)}</span>`:''}
  </div></div>`;
  if(!_rvs.casos){
    pg.innerHTML=cab+barra+`<div class="card"><div class="card-body" style="text-align:center;padding:2.5rem;color:var(--muted2);font-size:.85rem">${oc?'Leyendo los registros…':'Elija las fechas y presione <b>🔍 Revisar</b>.'}</div></div>`;
    return;
  }
  const pend=k=>_rvs.casos[k].filter(c=>!_rvs.ok[c.clave]);
  let av='';
  if(Object.keys(_rvs.fallas).length)av+=aviso('#ef4444','⚠ No se pudo leer: <b>'+Object.keys(_rvs.fallas).map(k=>_RVS_FUENTE[k]).join(', ')+'</b>. Las tarjetas con «?» quedaron sin revisar. Presione Revisar otra vez.');
  if(_rvs.okErr)av+=aviso('#f59e0b',_rvs.okErr==='falta'
    ?'Para usar el botón «Está bien» falta correr <b>sql/revision_sistema.sql</b> en Supabase. La revisión funciona igual.'
    :'No se pudieron leer los casos marcados como «Está bien»: pueden salir otra vez en la lista.');
  if(_rvs.rev&&(_rvs.rev.desde!==_rvs.desde||_rvs.rev.hasta!==_rvs.hasta))av+=aviso('#f59e0b','Cambió las fechas: presione <b>🔍 Revisar</b> para actualizar los resultados.');
  const tarjetas='<div class="kpi-row">'+_RVS_REGLAS.map(r=>{
    const f=_rvsFalla(r).length,n=pend(r.k).length,c=f?'#64748b':n?r.c:'#10b981',on=_rvs.sel===r.k;
    return`<button type="button" class="kpi" aria-pressed="${on}" onclick="_rvsSet('sel','${on?'':r.k}')" style="--kc:${c};border-left-width:2px;cursor:pointer;text-align:left;font-family:inherit;color:inherit;${on?'background:var(--panel2);box-shadow:0 0 0 2px '+c:''}">
      <div class="kpi-lbl">${r.ic} ${r.l}</div><div class="kpi-val" style="color:${c}">${f?'?':n||'✓ 0'}</div></button>`;
  }).join('')+'</div>';
  pg.innerHTML=cab+barra+av+tarjetas+_rvsListaHtml(pend);
}
function _rvsListaHtml(pend){
  const r=_RVS_REGLAS.find(x=>x.k===_rvs.sel);
  _rvs.ver=[];
  if(!r)return'<div style="text-align:center;color:var(--muted2);font-size:.8rem;padding:1rem">Presione una tarjeta para ver sus casos.</div>';
  const todos=_rvs.casos[r.k],p=pend(r.k),nOk=todos.length-p.length;
  _rvs.ver=_rvs.verOk?todos:p;
  const td='padding:.5rem .7rem;border-top:1px solid var(--border);font-size:.78rem;vertical-align:top';
  const btn=(l,f,c)=>`<button class="btn btn-out btn-sm" onclick="${f}" style="color:${c};border-color:${c}60;white-space:nowrap">${l}</button>`;
  const filas=_rvs.ver.map((c,i)=>{
    const ok=_rvs.ok[c.clave];
    const ir=c.ir.t==='parte'?c.ir.ids.map((id,n)=>btn('✏ #'+id,`_rvsIr(${i},${n})`,'#3b82f6')).join(' ')
      :btn(c.ir.t==='tarDup'?'🧹 Resolver':'↗ Ir',`_rvsIr(${i})`,'#3b82f6');
    return`<tr style="${ok?'opacity:.55':''}"><td style="${td};white-space:nowrap;font-family:monospace">${c.fecha?_rvsF(c.fecha):'—'}</td>
      <td style="${td};font-weight:700">${_rvsEsc(c.quien)}</td>
      <td style="${td};${c.grave?'color:#ef4444':''}">${_rvsEsc(c.det)}${ok?`<div style="font-size:.68rem;color:#10b981">✓ Está bien · ${_rvsEsc(ok.por||'')}</div>`:''}</td>
      <td style="${td}"><div style="display:flex;gap:.35rem;flex-wrap:wrap;justify-content:flex-end">${ir} ${ok?btn('↩ Quitar marca',`_rvsMarcar(${i},false)`,'#64748b'):btn('✓ Está bien',`_rvsMarcar(${i},true)`,'#10b981')}</div></td></tr>`;
  }).join('');
  const sinRev=_rvsFalla(r).length;
  return`<div class="card" style="border:2px solid ${r.c}"><div class="card-head" style="flex-wrap:wrap;gap:.5rem"><span class="card-title">${r.ic} ${r.l} · ${sinRev?'sin revisar':p.length}</span>
    ${nOk?`<label style="font-size:.74rem;color:var(--muted2);cursor:pointer"><input type="checkbox" style="width:auto" ${_rvs.verOk?'checked':''} onchange="_rvsSet('verOk',this.checked)"> Ver también los ${nOk} marcados «Está bien»</label>`:''}</div>
    <div class="card-body"><div style="font-size:.76rem;color:var(--muted2);margin-bottom:.6rem">${r.d}</div>
    ${sinRev?'<div style="text-align:center;padding:1.5rem;color:#ef4444">No se pudo revisar: faltó leer datos.</div>'
      :filas?`<div style="overflow-x:auto;max-height:60vh"><table style="width:100%;border-collapse:collapse">${filas}</table></div>`
      :'<div style="text-align:center;padding:1.5rem;color:#10b981;font-weight:700">✓ Sin casos pendientes</div>'}</div></div>`;
}
