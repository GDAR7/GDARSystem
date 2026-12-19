// ══ PERSONAL / RR.HH. · DOCUMENTOS DEL TRABAJADOR ════════════════════════════
// Licencias internas (una o varias), EMO e ISEM con sus fechas. Tabla
// personal_docs (sql/personal_docs.sql), aparte de la ficha de personal.
//  · Pestaña "③ Documentos" de la ficha (js/personal.js la abre y la guarda)
//  · Columna y filtro Documentos de la lista
//  · Plantilla e importación desde Excel, por DNI
// Las caducidades las escribe el usuario: aquí no se calculan.

const _PD_AVISO=30;   // días antes de caducar en que pasa a "Por vencer"
const _PD_TIPOS={LIC:{l:'Licencia interna',c:'#3b82f6'},EMO:{l:'EMO',c:'#10b981'},ISEM:{l:'ISEM',c:'#f59e0b'}};
// Categorías de la licencia de conducir (MTC). Para agregar una, escríbala aquí.
const _PD_CATS=['A-I','A-IIa','A-IIb','A-IIIa','A-IIIb','A-IIIc','B-I','B-IIa','B-IIb','B-IIc'];
const _PD_EST={
  ven:{l:'Vencido',c:'#ef4444',i:'🔴'}, por:{l:'Por vencer',c:'#f59e0b',i:'🟡'}, ok:{l:'Vigente',c:'#10b981',i:'🟢'},
  sf:{l:'Sin fecha de caducidad',c:'#a78bfa',i:'🟣'}, no:{l:'Sin dato',c:'#64748b',i:'⚪'}};

let _pdDatos=null;      // filas de personal_docs; null = todavía sin leer
let _pdFalta=false;     // falta ejecutar el SQL
let _pdError=false;     // no se pudo leer (sin conexión)
let _pdLeyendo=null;
let _pdForm=null;       // {pid, lic:[…], EMO:{…}, ISEM:{…}, borrar:[ids]}
let _pdImp=null;        // vista previa de la importación

const _pdH=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _pdDMY=f=>f?String(f).slice(0,10).split('-').reverse().join('/'):'—';
const _pdNorm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const _pdRO=()=>typeof isModuleReadOnly==='function'&&isModuleReadOnly('personal');
const _pdSql='Falta ejecutar sql/personal_docs.sql en Supabase y volver a cargar la página';

// ── Equipos para elegir: los subtipos del módulo Equipos, por línea ───────────
function _pdEquipos(){
  const G={};
  ((typeof DB!=='undefined'&&DB.equipos)||[]).forEach(e=>{const s=String(e.sub||'').trim();
    if(!s||/^(desmovilizado|terceros|otros?|eq ec)/i.test(s))return;   // no son un equipo
    (G[e.tipo||'Otros']=G[e.tipo||'Otros']||new Set()).add(s);});
  const O=['Línea Amarilla','Línea Blanca','Vehículo Menor','Equipos Menores'], pos=t=>{const i=O.indexOf(t);return i<0?9:i;};
  return Object.keys(G).sort((a,b)=>pos(a)-pos(b)).map(t=>({t,L:[...G[t]].sort((a,b)=>a.localeCompare(b))}));
}
// Nombre del Excel → equipo de la lista: igual, o el único que aparece en el texto
// ("OP. VOLQUETE" → Volquete). null = ninguno o más de uno.
function _pdEquipo(v){
  const T=[...new Set(_pdEquipos().flatMap(g=>g.L))], n=_pdNorm(v);if(!n||!T.length)return v;
  const igual=T.find(x=>_pdNorm(x)===n);if(igual)return igual;
  const C=T.filter(x=>n.includes(_pdNorm(x)));return C.length===1?C[0]:null;
}
const _pdCatK=s=>_pdNorm(s).replace(/[^a-z0-9]/g,'').replace(/[123]/g,d=>'i'.repeat(+d));   // "A3c" = A-IIIc
const _pdCategoria=v=>_PD_CATS.find(x=>_pdCatK(x)===_pdCatK(v))||null;
// Opciones de una lista; un valor guardado que ya no esté en ella se conserva
function _pdOpc(v,grupos,vacio){
  const o=x=>`<option value="${_pdH(x)}"${x===v?' selected':''}>${_pdH(x)}</option>`, hay=grupos.some(g=>g.L.includes(v));
  return`<option value="">${vacio}</option>`+(v&&!hay?o(v):'')+grupos.map(g=>g.t?`<optgroup label="${_pdH(g.t)}">${g.L.map(o).join('')}</optgroup>`:g.L.map(o).join('')).join('');
}

// ── Lectura ──────────────────────────────────────────────────────────────────
function _pdCargar(otraVez){
  if(_pdLeyendo)return _pdLeyendo;
  if(_pdDatos&&!otraVez)return Promise.resolve();
  return _pdLeyendo=(async()=>{
    try{
      let todo=[];
      for(let d=0;;d+=1000){   // Supabase entrega de mil en mil
        const{data,error}=await supa.from('personal_docs').select('*').order('id').range(d,d+999);
        if(error)throw error;
        todo=todo.concat(data||[]);
        if((data||[]).length<1000)break;
      }
      _pdDatos=todo;_pdFalta=_pdError=false;
    }catch(e){_pdFalta=/personal_docs|does not exist|schema cache/i.test(e&&e.message||'');_pdError=!_pdFalta;}
    _pdLeyendo=null;
  })();
}
const _pdDe=(pid,tipo)=>(_pdDatos||[]).filter(x=>+x.personal_id===+pid&&(!tipo||x.tipo===tipo));

// ── Vigencia ─────────────────────────────────────────────────────────────────
const _pdDias=f=>Math.round((new Date(f+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5);
function _pdEstado(x){
  if(!x)return'no';
  if(!x.caducidad)return'sf';
  const d=_pdDias(x.caducidad);return d<0?'ven':d<=_PD_AVISO?'por':'ok';
}
// El peor estado de un grupo: basta una licencia vencida para avisar
function _pdPeor(L){const S=L.map(_pdEstado);return['ven','por','sf','ok'].find(k=>S.includes(k))||'no';}
function _pdTxt(x){
  const d=x.caducidad?_pdDias(x.caducidad):null;
  return(x.tipo==='LIC'?(x.licencia||'Licencia')+(x.categoria?' '+x.categoria:'')+' · ':'')+'emisión '+_pdDMY(x.emision)+' · caduca '+_pdDMY(x.caducidad)
    +(d==null?'':d<0?' (vencido hace '+-d+' día'+(d===-1?'':'s')+')':d<=_PD_AVISO?' (vence '+(d?'en '+d+' día'+(d===1?'':'s'):'hoy')+')':'')
    +(x.restricciones?' · Restricciones: '+x.restricciones:'');
}

// ── Lista de trabajadores ────────────────────────────────────────────────────
function _pdCelda(p){
  if(!_pdDatos)return'<span style="color:var(--muted)">…</span>';
  return'<div style="display:flex;gap:.2rem">'+['LIC','EMO','ISEM'].map(t=>{
    const L=_pdDe(p.id,t), e=_PD_EST[_pdPeor(L)];
    return`<span title="${_pdH(_PD_TIPOS[t].l+': '+(L.length?e.l+'\n'+L.map(_pdTxt).join('\n'):'sin dato'))}" style="font-size:.6rem;font-weight:800;padding:.08rem .35rem;border-radius:4px;border:1px solid ${e.c};color:${e.c};background:${e.c}1f;${L.length?'':'opacity:.55;'}white-space:nowrap">${t}${t==='LIC'&&L.length>1?' '+L.length:''}</span>`;
  }).join('')+'</div>';
}
// Filtro de la lista. Los inactivos solo entran si se pidieron en Estado.
function _pdPasa(p,f,est){
  if(!f)return true;
  if(p.est==='Inactivo'&&est!=='Inactivo')return false;
  const L=_pdDe(p.id);
  if(f==='ven'||f==='por')return L.some(x=>_pdEstado(x)===f);
  return!L.some(x=>x.tipo===f);   // 'LIC' | 'EMO' | 'ISEM' = sin ese documento
}
function _pdBarra(){
  const b=document.getElementById('perDocBarra');if(!b)return;
  if(_pdFalta||_pdError||!_pdDatos){b.innerHTML=`<span style="font-size:.68rem;color:${_pdFalta||_pdError?'#f87171':'var(--muted2)'}">${_pdFalta?'⚠ '+_pdSql:_pdError?'⚠ No se pudieron leer los documentos. <a href="#" onclick="_pdRefrescar();return false" style="color:#60a5fa">Reintentar</a>':'Leyendo documentos…'}</span>`;return;}
  b.innerHTML='';
}
async function _pdRefrescar(){await _pdCargar(true);_pdBarra();_perFiltrar();}

// ── Pestaña ③ de la ficha ────────────────────────────────────────────────────
const _pdCopia=x=>({id:x.id,licencia:x.licencia||'',categoria:x.categoria||'',emision:x.emision||'',caducidad:x.caducidad||'',restricciones:x.restricciones||''});
const _pdVacio=()=>({licencia:'',categoria:'',emision:'',caducidad:'',restricciones:''});
async function _pdAbrir(pid){
  _pdForm=null;const quien=_pdAbrir.turno=(_pdAbrir.turno||0)+1;
  _pdPintar();
  await _pdCargar();
  if(quien!==_pdAbrir.turno)return;   // ya se abrió otra ficha
  if(_pdDatos)_pdForm={pid,borrar:[],lic:pid?_pdDe(pid,'LIC').map(_pdCopia):[],
    EMO:_pdCopia(pid&&_pdDe(pid,'EMO')[0]||{}),ISEM:_pdCopia(pid&&_pdDe(pid,'ISEM')[0]||{})};
  _pdPintar();
}
const _pdPill=x=>{const e=_PD_EST[_pdEstado(x)];return x.emision||x.caducidad||x.licencia?`<span style="font-size:.6rem;font-weight:700;color:${e.c};border:1px solid ${e.c};border-radius:4px;padding:.05rem .35rem">${e.l}</span>`:'';};
function _pdPintar(){
  const c=document.getElementById('perP2');if(!c)return;
  if(!_pdForm){c.innerHTML=`<div style="grid-column:1/-1;padding:1.2rem;text-align:center;font-size:.78rem;color:${_pdFalta||_pdError?'#f87171':'var(--muted2)'}">${_pdFalta?'⚠ '+_pdSql+'. Lo demás de la ficha se guarda normal.':_pdError?'⚠ No se pudieron leer los documentos. Cierre la ficha y vuelva a abrirla.':'Leyendo documentos…'}</div>`;return;}
  const F=_pdForm, caja=(t,extra,cuerpo)=>`<div style="grid-column:1/-1;border:1.5px solid ${_PD_TIPOS[t].c};border-radius:9px;padding:.6rem .75rem">
      <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.45rem"><b style="color:${_PD_TIPOS[t].c};font-size:.76rem">${t==='LIC'?'🪪 Licencia interna':t==='EMO'?'🩺 EMO · examen médico ocupacional':'⛑️ ISEM'}</b>${extra}</div>${cuerpo}</div>`;
  const pill=(x,ruta)=>`<span id="pdPill_${ruta}">${_pdPill(x)}</span>`;
  const campo=(l,ruta,k,v,tipo,ph)=>`<div class="fg"><label>${l}</label><input ${tipo?`type="${tipo}"`:'maxlength="200"'} value="${_pdH(v)}" placeholder="${ph||''}" onchange="_pdCambia('${ruta}','${k}',this.value)"></div>`;
  const par=(ruta,x,ini)=>campo(ini,ruta,'emision',x.emision,'date')+campo('Fecha de caducidad',ruta,'caducidad',x.caducidad,'date');
  const G='display:grid;grid-template-columns:1fr 1fr;gap:.55rem';
  const elige=(l,ruta,k,v,grupos,vacio)=>`<div class="fg"><label>${l}</label><select onchange="_pdCambia('${ruta}','${k}',this.value)">${_pdOpc(v,grupos,vacio)}</select></div>`, EQ=_pdEquipos();
  c.innerHTML=caja('LIC',`<button type="button" onclick="_pdAgregar()" style="margin-left:auto;font-size:.68rem;padding:.2rem .6rem;border-radius:6px;border:1px solid #3b82f6;background:rgba(59,130,246,.15);color:#60a5fa;cursor:pointer;font-weight:700">＋ Agregar licencia</button>`,
      (F.lic.length?F.lic.map((x,i)=>`<div style="${G};${i?'border-top:1px dashed var(--border);padding-top:.55rem;margin-top:.55rem':''}">
        <div style="grid-column:1/-1;display:flex;align-items:center;gap:.4rem;font-size:.66rem;color:var(--muted2)"><b>Licencia ${i+1}</b> ${pill(x,'lic.'+i)}<button type="button" onclick="_pdQuitar(${i})" title="Quitar esta licencia" style="margin-left:auto;background:transparent;border:1px solid #ef444466;border-radius:5px;color:#f87171;cursor:pointer;font-size:.7rem;padding:.1rem .4rem">🗑</button></div>
        ${elige('Equipo','lic.'+i,'licencia',x.licencia,EQ,EQ.length?'— Elegir equipo —':'— No hay equipos registrados —')}${elige('Categoría','lic.'+i,'categoria',x.categoria,[{L:_PD_CATS}],'— Sin categoría —')}
        ${par('lic.'+i,x,'Fecha de emisión')}
        <div style="grid-column:1/-1">${campo('Restricciones','lic.'+i,'restricciones',x.restricciones,'','Ej: Uso de lentes · solo turno día')}</div></div>`).join('')
      :'<div style="font-size:.7rem;color:var(--muted2)">Sin licencia interna. Déjelo así si no conduce ni opera equipos.</div>'))
    +caja('EMO',pill(F.EMO,'EMO'),`<div style="${G}">${par('EMO',F.EMO,'Fecha del EMO')}</div>`)
    +caja('ISEM',pill(F.ISEM,'ISEM'),`<div style="${G}">${par('ISEM',F.ISEM,'Fecha del ISEM')}</div>`);
}
const _pdRuta=r=>r.startsWith('lic.')?_pdForm.lic[+r.slice(4)]:_pdForm[r];
// Solo se actualiza la etiqueta: redibujar todo quitaría el cursor al escribir la fecha
function _pdCambia(ruta,k,v){const x=_pdRuta(ruta);if(!x)return;x[k]=String(v||'').trim();const n=document.getElementById('pdPill_'+ruta);if(n)n.innerHTML=_pdPill(x);}
function _pdAgregar(){_pdForm.lic.push(_pdVacio());_pdPintar();}
function _pdQuitar(i){const x=_pdForm.lic.splice(i,1)[0];if(x&&x.id)_pdForm.borrar.push(x.id);_pdPintar();}

const _pdTiene=x=>!!(x.licencia||x.categoria||x.emision||x.caducidad||x.restricciones);
// Qué falta corregir en un documento (null = está bien)
function _pdMal(t,x){
  if(t==='LIC'&&!x.licencia)return'elija el equipo';
  if([x.emision,x.caducidad].some(f=>f&&!/^20\d\d-/.test(f)))return'revise el año de las fechas';
  if(x.emision&&x.caducidad&&x.caducidad<x.emision)return'la caducidad no puede ser antes de la emisión';
  return null;
}
// Lo llama gPersonal antes de guardar la ficha: devuelve el error o null
function _pdRevisar(){
  if(!_pdForm)return null;
  for(const [i,x] of _pdForm.lic.entries())if(_pdTiene(x)){const m=_pdMal('LIC',x);if(m)return'Licencia '+(i+1)+': '+m;}
  for(const t of['EMO','ISEM'])if(_pdTiene(_pdForm[t])){const m=_pdMal(t,_pdForm[t]);if(m)return t+': '+m;}
  return null;
}
// La categoría vacía solo se envía si la columna existe (SQL de la primera versión)
const _pdFila=(pid,t,x)=>({...(t==='LIC'&&(x.categoria||(_pdDatos||[]).some(y=>'categoria' in y))?{categoria:x.categoria||null}:{}),personal_id:+pid,tipo:t,licencia:t==='LIC'?x.licencia||null:null,emision:x.emision||null,caducidad:x.caducidad||null,
  restricciones:t==='LIC'?x.restricciones||null:null,por:(typeof CU!=='undefined'&&CU&&(CU.nombre||CU.codigo))||null,en:new Date().toISOString()});
const _pdIgual=(a,b)=>['licencia','categoria','emision','caducidad','restricciones'].every(k=>(a[k]||null)===(b[k]||null));
// Lo llama gPersonal después de guardar la ficha. Solo escribe lo que cambió.
async function _pdGuardar(pid){
  const F=_pdForm;_pdForm=null;if(!F)return;
  const nuevas=[],cambian=[],borrar=F.borrar.slice();
  [...F.lic.map(x=>['LIC',x]),['EMO',F.EMO],['ISEM',F.ISEM]].forEach(([t,x])=>{
    if(!_pdTiene(x)){if(x.id)borrar.push(x.id);return;}
    const f=_pdFila(pid,t,x), a=x.id&&_pdDatos.find(y=>y.id===x.id);
    if(!a)nuevas.push(f);else if(!_pdIgual(a,f))cambian.push({id:x.id,...f});
  });
  if(!nuevas.length&&!cambian.length&&!borrar.length)return;
  const e=await _pdEscribir(nuevas,cambian,borrar);
  if(e)toast('La ficha se guardó, pero los documentos no: '+e,true);
  await _pdRefrescar();
}
async function _pdEscribir(nuevas,cambian,borrar){
  try{
    const T=()=>supa.from('personal_docs');
    if(borrar.length){const{error}=await T().delete().in('id',borrar);if(error)throw error;}
    for(let i=0;i<cambian.length;i+=500){const{error}=await T().upsert(cambian.slice(i,i+500));if(error)throw error;}
    for(let i=0;i<nuevas.length;i+=500){const{error}=await T().insert(nuevas.slice(i,i+500));if(error)throw error;}
    return null;
  }catch(e){return /schema cache|does not exist/i.test(e&&e.message||'')?_pdSql:(e&&e.message)||'sin conexión';}
}

// ── Excel ────────────────────────────────────────────────────────────────────
const _PD_CAB=['DNI','APELLIDOS Y NOMBRES','CARGO','LICENCIA INTERNA (EQUIPO)','CATEGORÍA DE LICENCIA','LICENCIA EMISIÓN','LICENCIA CADUCIDAD','RESTRICCIONES','EMO FECHA','EMO CADUCIDAD','ISEM FECHA','ISEM CADUCIDAD'];
// Descarga a los trabajadores de la lista con lo que ya tienen: se completa y se
// vuelve a subir. Una fila por licencia; quien no tiene sale con una sola fila.
function _pdPlantilla(){
  if(!_pdDatos){toast(_pdFalta?_pdSql:'Todavía se están leyendo los documentos',true);return;}
  const P=_perFiltered.length?_perFiltered:DB.personal, A=[_PD_CAB];
  P.forEach(p=>{const e=_pdDe(p.id,'EMO')[0]||{}, s=_pdDe(p.id,'ISEM')[0]||{}, L=_pdDe(p.id,'LIC'), f=x=>x?_pdDMY(x):'';
    (L.length?L:[{}]).forEach((l,i)=>A.push([p.dni||'',(p.ape||'')+', '+(p.nom||''),p.cargo||'',l.licencia||'',l.categoria||'',f(l.emision),f(l.caducidad),l.restricciones||'',
      ...(i?['','','','']:[f(e.emision),f(e.caducidad),f(s.emision),f(s.caducidad)])]));});
  const ws=XLSX.utils.aoa_to_sheet(A), R=XLSX.utils.decode_range(ws['!ref']);
  ws['!cols']=[10,34,24,27,24,17,19,28,13,15,13,15].map(w=>({wch:w}));
  for(let c=0;c<=R.e.c;c++){const x=ws[XLSX.utils.encode_cell({r:0,c})];if(x)x.s={font:{bold:true,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'1E3A5F'}},alignment:{horizontal:'center'}};}
  // DNI y fechas como texto: no se pierde el cero inicial ni se cambia día por mes
  for(let r=1;r<=R.e.r;r++)for(const c of[0,5,6,8,9,10,11]){const k=XLSX.utils.encode_cell({r,c});ws[k]={t:'s',v:ws[k]?String(ws[k].v):'',z:'@'};}
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Documentos');
  // Segunda hoja: los nombres que se pueden usar
  const E=_pdEquipos().flatMap(g=>g.L.map(x=>[x,g.t])), LI=[['EQUIPO','LÍNEA','','CATEGORÍA']];
  for(let i=0;i<Math.max(E.length,_PD_CATS.length);i++)LI.push([...(E[i]||['','']),'',_PD_CATS[i]||'']);
  const wl=XLSX.utils.aoa_to_sheet(LI);wl['!cols']=[28,18,4,14].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,wl,'Listas');
  XLSX.writeFile(wb,'Documentos_personal_'+today().replace(/-/g,'')+'.xlsx');
  toast('Plantilla con '+P.length+' trabajadores: complétela y súbala con Importar');
}
// dd/mm/aaaa, aaaa-mm-dd o fecha de Excel → aaaa-mm-dd; '' vacía; null ilegible
function _pdFecha(v){
  const z=n=>String(n).padStart(2,'0');
  if(v==null||/^\s*(-+|—|n\/?a|no aplica)?\s*$/i.test(String(v)))return'';
  if(typeof v==='number'){if(v<30000||v>80000)return null;const d=new Date(Math.floor(v-25569)*864e5);return d.getUTCFullYear()+'-'+z(d.getUTCMonth()+1)+'-'+z(d.getUTCDate());}
  const t=String(v).trim();let a,m,d,x=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})$/);
  if(x){d=+x[1];m=+x[2];a=+x[3]+(x[3].length===2?2000:0);}
  else if(x=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)){a=+x[1];m=+x[2];d=+x[3];}
  else return null;
  const f=new Date(Date.UTC(a,m-1,d));
  return f.getUTCMonth()===m-1&&f.getUTCDate()===d?a+'-'+z(m)+'-'+z(d):null;
}
// Columnas por su encabezado. "Fecha de emisión" y "Fecha de caducidad", sin más, son de la licencia
function _pdCabecera(R){
  const cad=/caduc|venc/;
  for(let i=0;i<Math.min(R.length,25);i++){
    const n=(R[i]||[]).map(_pdNorm), dni=n.findIndex(x=>/^(n[°º.]* ?(de )?)?(dni|d\.n\.i\.?|documento|doc\.? identidad)/.test(x));if(dni<0)continue;
    const c={dni}, pon=(k,j)=>{if(c[k]==null)c[k]=j;};
    n.forEach((x,j)=>{if(!x||j===dni)return;
      if(/\bemo\b|examen medico/.test(x))pon(cad.test(x)?'emoF':'emoI',j);
      else if(/\bisem\b/.test(x))pon(cad.test(x)?'isemF':'isemI',j);
      else if(/categ/.test(x)){if(c.cat==null||/licenc/.test(x)){c.cat=j;c.catLic=/licenc/.test(x);}}
      else if(/restric/.test(x))pon('restr',j);
      else if(cad.test(x))pon('licF',j);
      else if(/emision|emitid/.test(x))pon('licI',j);
      else if(/licencia|^equipo/.test(x))pon('lic',j);});
    if(['lic','emoI','emoF','isemI','isemF'].some(k=>c[k]!=null))return{fila:i,c};
  }
  return null;
}
// Compara el archivo con lo guardado. Una celda vacía nunca borra lo que ya está.
function _pdInterpretar(R){
  const H=_pdCabecera(R);
  if(!H)throw new Error('No encuentro la columna DNI junto a Licencia, EMO o ISEM. Use la plantilla.');
  const c=H.c, porDni={}, nuevas=[],cambian=[],malas=[],vistos={};let iguales=0;
  const dniDe=v=>{const t=String(v==null?'':v).replace(/\D/g,'');return t?t.padStart(8,'0'):'';};
  DB.personal.forEach(p=>{porDni[dniDe(p.dni)]=p;});
  R.slice(H.fila+1).forEach((r,k)=>{
    const dni=dniDe(r[c.dni]);if(!dni)return;
    const t=j=>j==null?'':String(r[j]==null?'':r[j]).replace(/\s+/g,' ').trim(), n=H.fila+2+k;
    const sin=v=>/^(-+|—|no aplica|n\/a)$/i.test(v)?'':v, cat=sin(t(c.cat)), catOk=cat?_pdCategoria(cat):'';
    const D=[['LIC',{licencia:sin(t(c.lic)),categoria:catOk||'',emision:c.licI==null?'':_pdFecha(r[c.licI]),caducidad:c.licF==null?'':_pdFecha(r[c.licF]),restricciones:t(c.restr)}],
      ['EMO',{emision:c.emoI==null?'':_pdFecha(r[c.emoI]),caducidad:c.emoF==null?'':_pdFecha(r[c.emoF])}],
      ['ISEM',{emision:c.isemI==null?'':_pdFecha(r[c.isemI]),caducidad:c.isemF==null?'':_pdFecha(r[c.isemF])}]].filter(([,x])=>x.emision===null||x.caducidad===null||_pdTiene(x));
    if(!D.length)return;
    const p=porDni[dni];
    if(!p){malas.push({n,dni,quien:'',m:'el DNI no está en Personal'});return;}
    D.forEach(([tipo,x])=>{
      const quien=p.ape+', '+p.nom, mal=m=>malas.push({n,dni,quien,m:_PD_TIPOS[tipo].l+': '+m});
      if(x.emision===null||x.caducidad===null)return mal('fecha que no se entiende');
      if(tipo==='LIC'){
        if(cat&&!catOk&&c.catLic)return mal('la categoría «'+cat+'» no está en la lista');
        const e=_pdEquipo(x.licencia);if(e===null)return mal('«'+x.licencia+'» no corresponde a un solo equipo de la lista de GDAR');
        x.licencia=e;
      }
      const clave=p.id+'|'+tipo+'|'+(tipo==='LIC'?_pdNorm(x.licencia):'');
      // Misma licencia (por su nombre), o el único EMO / ISEM de la persona
      const a=_pdDe(p.id,tipo).find(y=>tipo!=='LIC'||_pdNorm(y.licencia)===_pdNorm(x.licencia));
      const y={licencia:x.licencia||a&&a.licencia||'',categoria:x.categoria||a&&a.categoria||'',emision:x.emision||a&&a.emision||'',caducidad:x.caducidad||a&&a.caducidad||'',restricciones:x.restricciones||a&&a.restricciones||''};
      const m=_pdMal(tipo,y);if(m)return mal(m);
      const f=_pdFila(p.id,tipo,y);
      if(vistos[clave]){if(!_pdIgual(vistos[clave],f))mal('repetido en el archivo con otros datos: se usa la primera fila');return;}
      vistos[clave]=f;
      if(!a)nuevas.push({f,quien,dni});else if(_pdIgual(a,f))iguales++;else cambian.push({f:{id:a.id,...f},antes:a,quien,dni});
    });
  });
  return{nuevas,cambian,malas,iguales};
}
function _pdImportar(){
  if(_pdRO()){toast('No tiene permiso para editar personal',true);return;}
  const i=document.createElement('input');i.type='file';i.accept='.xlsx,.xls,.xlsm,.csv';
  i.onchange=()=>{if(i.files&&i.files[0])_pdArchivo(i.files[0]);};i.click();
}
async function _pdArchivo(file){
  try{
    await _pdCargar(true);if(!_pdDatos||_pdFalta||_pdError)throw new Error(_pdFalta?_pdSql:'No se pudieron leer los documentos guardados. Intente de nuevo.');
    const buf=await file.arrayBuffer();let wb,R=null;
    if(/\.csv$/i.test(file.name)){let t=new TextDecoder('utf-8').decode(buf);if(t.includes('\uFFFD'))t=new TextDecoder('windows-1252').decode(buf);wb=XLSX.read(t.replace(/^\uFEFF/,''),{type:'string',raw:true});}
    else wb=XLSX.read(buf,{type:'array'});
    for(const n of wb.SheetNames){const h=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});if(_pdCabecera(h)){R=h;break;}if(!R)R=h;}
    _pdImp={..._pdInterpretar(R||[]),archivo:file.name};_pdImpPintar();
  }catch(e){toast(e.message||'No se pudo leer el archivo',true);}
}
function _pdImpHtml(){
  const D=_pdImp, n=D.nuevas.length+D.cambian.length;
  const kpi=(l,v,c,s)=>`<div style="flex:1;min-width:120px;border:2px solid ${c};border-radius:9px;padding:.4rem .65rem;background:var(--panel2)"><div style="font-size:.6rem;color:var(--muted2);font-weight:700;text-transform:uppercase">${l}</div><div style="font-size:1.1rem;font-weight:900;color:${c};font-family:monospace">${v}</div><div style="font-size:.6rem;color:var(--muted2)">${s}</div></div>`;
  const tit=t=>`<div style="font-size:.72rem;font-weight:800;color:var(--text);margin:.8rem 0 .3rem">${t}</div>`, fila=(q,d,x)=>`<div style="font-size:.7rem;color:var(--muted2);padding:.2rem 0;border-bottom:1px solid var(--border)"><b style="color:var(--text)">${_pdH(q)}</b> <span style="font-family:monospace">${d}</span><br>${x}</div>`;
  const doc=f=>`<b style="color:${_PD_TIPOS[f.tipo].c}">${f.tipo}</b> ${_pdH(_pdTxt(f))}`;
  return`<div role="dialog" aria-label="Importar documentos" style="background:var(--panel);border:1px solid var(--border);border-radius:12px;max-width:820px;width:100%;max-height:90vh;display:flex;flex-direction:column">
    <div style="display:flex;align-items:center;padding:.7rem .9rem;border-bottom:1px solid var(--border)"><div><b style="color:var(--adm)">📥 Importar documentos del personal</b><div style="font-size:.65rem;color:var(--muted2)">${_pdH(D.archivo)}</div></div><button onclick="_pdImpCerrar()" aria-label="Cerrar" style="margin-left:auto;background:transparent;border:none;color:var(--muted2);font-size:1.1rem;cursor:pointer">✕</button></div>
    <div style="overflow:auto;padding:.8rem .9rem">
      <div style="display:flex;gap:.5rem;flex-wrap:wrap">${kpi('Nuevos',D.nuevas.length,'#10b981','documentos por agregar')}${kpi('Cambian',D.cambian.length,'#3b82f6','se actualizan')}${kpi('Iguales',D.iguales,'#94a3b8','no se tocan')}${kpi('Con problema',D.malas.length,'#ef4444','no se importan')}</div>
      <div style="font-size:.66rem;color:var(--muted2);margin-top:.5rem">Las celdas vacías del Excel no borran lo que ya está guardado.</div>
      ${D.malas.length?tit('No se importan')+D.malas.map(x=>fila(x.quien||'Fila '+x.n,x.dni,(x.quien?'Fila '+x.n+' · ':'')+'<span style="color:#f87171">'+_pdH(x.m)+'</span>')).join(''):''}
      ${D.cambian.length?tit('Cambian')+D.cambian.map(x=>fila(x.quien,x.dni,'Antes: '+_pdH(_pdTxt(x.antes))+'<br>Ahora: '+doc(x.f))).join(''):''}
      ${D.nuevas.length?tit('Nuevos')+D.nuevas.map(x=>fila(x.quien,x.dni,doc(x.f))).join(''):''}
    </div>
    <div style="display:flex;gap:.5rem;justify-content:flex-end;padding:.6rem .9rem;border-top:1px solid var(--border)"><button onclick="_pdImpCerrar()" class="btn btn-out">Cancelar</button><button id="pdImpOk" onclick="_pdImpGuardar()" ${n?'':'disabled'} class="btn btn-a" style="--ba:#10b981;opacity:${n?1:.45}">💾 Guardar ${n} documento${n===1?'':'s'}</button></div></div>`;
}
function _pdImpPintar(){
  let m=document.getElementById('pdModal');
  if(!m){m=document.createElement('div');m.id='pdModal';m.style.cssText='position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:1rem';document.body.appendChild(m);}
  m.innerHTML=_pdImpHtml();
}
function _pdImpCerrar(){_pdImp=null;const m=document.getElementById('pdModal');if(m)m.remove();}
async function _pdImpGuardar(){
  const D=_pdImp;if(!D||D.guardando||_pdRO())return;
  D.guardando=true;const b=document.getElementById('pdImpOk');if(b){b.disabled=true;b.textContent='Guardando…';}
  const e=await _pdEscribir(D.nuevas.map(x=>x.f),D.cambian.map(x=>x.f),[]);
  // Si falló a medias, se vuelve a leer para que un segundo intento no duplique
  if(e){_pdImpCerrar();toast('No se pudo guardar todo: '+e+'. Vuelva a subir el archivo',true);}
  else{_pdImpCerrar();toast((D.nuevas.length+D.cambian.length)+' documentos guardados');}
  await _pdRefrescar();
}
