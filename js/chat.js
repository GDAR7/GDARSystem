// ══════════════════════════════════════════════════════════════════════════
//  💬 CHAT DE GDAR · botón de la cabecera, junto a la campana
//
//  Solo para usuarios de GDAR (Supabase Auth). Lo arma sql/chat.sql:
//   · Canal General: lo ven todos los usuarios.
//   · Privados uno a uno: los ven solo los dos.
//   · Texto, imágenes y PDF (máx. 10 MB), en una carpeta privada de Storage.
//   · En vivo (Supabase Realtime), sin recargar.
//   · "✓✓ Enviado / Leído" en los privados; los no leídos se guardan en la
//     base (tabla chat_lecturas), así valen en cualquier computadora.
//   · Cada quien borra los suyos; el administrador (EIBEL25) también puede
//     borrar los del canal General. Nadie edita mensajes.
//
//  Ventana en 3 columnas: conversaciones (Todos · No leídos · Canales) ·
//  conversación (buscar, adjuntar arrastrando, tarjetas de archivo) · ficha
//  (archivos compartidos, silenciar, fijar arriba, exportar).
//  Silenciar y fijar se recuerdan en este navegador.
//
//  Si el SQL aún no se ejecutó, o se entra sin Supabase Auth, el botón no
//  aparece y nada más cambia.  Prefijo _ch.
// ══════════════════════════════════════════════════════════════════════════

const _CH_TABLA='chat_mensajes',_CH_LECT='chat_lecturas',_CH_BUCKET='chat_adjuntos';
const _CH_MAX_BYTES=10485760,_CH_MAX_TXT=4000,_CH_INICIAL=500,_CH_PAGINA=100;
const _CH_TIPOS=['image/png','image/jpeg','image/webp','image/gif','application/pdf'];
const _CH_ADMIN='EIBEL25';
const _CH_DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const _CH_MULTI={label:'Acceso general',color:'#f59e0b'};

let _chUid=null,_chUsers=[],_chMsgs=new Map(),_chSala='general',_chAbierto=false;
let _chCanal=null,_chListo=false,_chQ='',_chTab='todos',_chArchivo=null,_chEnviando=false;
let _chBuscarConv='',_chFicha=null,_chTodo=false,_chLectDB=true;
let _chLeido={},_chLeyeron={};     // mis lecturas por sala · hasta dónde leyó cada quien mi privado
const _chFin=new Set();            // salas cuyo historial ya está completo
const _chUrl=new Map();            // ruta del adjunto (+descarga) → {url, vence}
const _chMarcaT={};                // envíos pendientes de "leído" a la base

const _chEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

// ── Salas y usuarios ───────────────────────────────────────────────────────
// Segunda barrera (la primera es la base): solo General o lo que me involucra
const _chMio=m=>!!m&&(m.para==null||m.autor===_chUid||m.para===_chUid);
function _chSalaDe(m){return m.para==null?'general':(m.autor===_chUid?m.para:m.autor);}
function _chDeSala(sala){return[..._chMsgs.values()].filter(m=>_chSalaDe(m)===sala).sort((a,b)=>a.id-b.id);}
function _chUser(id){return _chUsers.find(u=>u.id===id)||null;}
function _chNombre(id){const u=_chUser(id);return u?(u.nombre||u.codigo||'Usuario'):'Usuario';}
function _chIniciales(n){
  const p=String(n||'?').replace(/[^\p{L}\s]/gu,' ').trim().split(/\s+/).filter(Boolean);
  return((p[0]||'?').charAt(0)+(p[1]||'').charAt(0)).toUpperCase();
}
// Área del usuario: la de sus permisos en GDAR (varias = acceso general)
function _chArea(u){
  const L=(u&&Array.isArray(u.areas)?u.areas:[]).filter(Boolean);
  if(L.length>1)return _CH_MULTI;
  const a=L.length&&typeof AREAS!=='undefined'?AREAS[L[0]]:null;
  return a?{label:a.label,color:a.color}:{label:'Sin área',color:'#64748b'};
}
function _chAvatar(id,grande){
  const u=_chUser(id),c=_chArea(u).color;
  return`<span class="ch-av${grande?' ch-av-g':''}" style="color:${c};border-color:${c}66;background:${c}22" aria-hidden="true">${_chEsc(_chIniciales(u?u.nombre||u.codigo:'?'))}</span>`;
}
const _chSoyAdmin=()=>typeof CU!=='undefined'&&!!CU&&String(CU.codigo||'').toUpperCase()===_CH_ADMIN;
function _chPuedeBorrar(m){return m.autor===_chUid||(m.para==null&&_chSoyAdmin());}

// ── Preferencias de este navegador: silenciar y fijar ─────────────────────
const _chClavePref=()=>'gdar_chat_pref_'+_chUid;
function _chPref(){try{return JSON.parse(localStorage.getItem(_chClavePref()))||{mute:[],pin:[]};}catch(e){return{mute:[],pin:[]};}}
function _chSetPref(p){try{localStorage.setItem(_chClavePref(),JSON.stringify(p));}catch(e){}}
const _chSilenciada=s=>_chPref().mute.includes(s);
const _chFijada=s=>_chPref().pin.includes(s);
function _chAlternar(tipo,sala){
  const p=_chPref(),L=p[tipo]||(p[tipo]=[]),i=L.indexOf(sala);
  if(i>=0)L.splice(i,1);else L.push(sala);
  _chSetPref(p);_chPintarBoton();_chPintarSalas();_chPintarFicha();
}

// ── Leído ──────────────────────────────────────────────────────────────────
// Mis lecturas van a la base (chat_lecturas); si esa tabla aún no existe,
// se recuerdan en este navegador como antes.
const _chClaveLS=()=>'gdar_chat_visto_'+_chUid;
function _chVisto(){
  if(_chLectDB)return _chLeido;
  try{return JSON.parse(localStorage.getItem(_chClaveLS()))||{};}catch(e){return{};}
}
function _chMarcar(sala){
  const L=_chDeSala(sala);if(!L.length)return;
  const v=_chVisto(),ult=L[L.length-1].id;
  if((v[sala]||0)>=ult)return;
  v[sala]=ult;
  if(!_chLectDB){try{localStorage.setItem(_chClaveLS(),JSON.stringify(v));}catch(e){}return;}
  // Se agrupan: abrir y leer varios seguidos manda un solo aviso a la base
  clearTimeout(_chMarcaT[sala]);
  _chMarcaT[sala]=setTimeout(()=>{
    try{supa.rpc('chat_marcar',{p_sala:sala,p_ultimo:_chLeido[sala]||ult}).then(r=>{if(r&&r.error)console.info('[chat] leído:',r.error.message);});}catch(e){}
  },400);
}
function _chNoLeidos(sala){const v=_chVisto()[sala]||0;return _chDeSala(sala).filter(m=>m.id>v&&m.autor!==_chUid).length;}
function _chTotalNoLeidos(){
  const v=_chVisto(),mute=new Set(_chPref().mute);let n=0;
  _chMsgs.forEach(m=>{const s=_chSalaDe(m);if(m.autor!==_chUid&&!mute.has(s)&&m.id>(v[s]||0))n++;});
  return n;
}
// Mi mensaje privado: ¿ya lo leyó la otra persona?
function _chEstado(m){
  if(m.autor!==_chUid)return'';
  if(m.para!=null&&_chLectDB&&(_chLeyeron[m.para]||0)>=m.id)return'leido';
  return'enviado';
}
function _chLecturaLlega(r){
  if(!r||!r.sala)return;
  if(r.usuario===_chUid){                       // lo leí en otra computadora
    if((+r.ultimo||0)>(_chLeido[r.sala]||0)){_chLeido[r.sala]=+r.ultimo;_chPintarBoton();if(_chAbierto)_chPintarSalas();}
  }else if(r.sala===_chUid){                    // el otro leyó nuestro privado
    if((+r.ultimo||0)>(_chLeyeron[r.usuario]||0)){_chLeyeron[r.usuario]=+r.ultimo;if(_chAbierto&&_chSala===r.usuario)_chPintarMsgs(false);}
  }
}

// ── Fechas ─────────────────────────────────────────────────────────────────
const _chP2=n=>String(n).padStart(2,'0');
function _chDiaClave(iso){const d=new Date(iso);return d.getFullYear()+'-'+_chP2(d.getMonth()+1)+'-'+_chP2(d.getDate());}
function _chDiaEtq(iso,ahora){
  const d=new Date(iso),n=ahora||new Date(),k=_chDiaClave(iso);
  const ay=new Date(n);ay.setDate(ay.getDate()-1);
  const dm=_chP2(d.getDate())+'/'+_chP2(d.getMonth()+1);
  if(k===_chDiaClave(n.toISOString()))return'Hoy · '+_CH_DIAS[d.getDay()]+' '+dm;
  if(k===_chDiaClave(ay.toISOString()))return'Ayer · '+_CH_DIAS[d.getDay()]+' '+dm;
  return _CH_DIAS[d.getDay()]+' '+dm+'/'+d.getFullYear();
}
function _chHora(iso){const d=new Date(iso);return _chP2(d.getHours())+':'+_chP2(d.getMinutes());}
// En la lista: la hora si es de hoy, si no la fecha corta
function _chCuando(iso){
  const d=new Date(iso);
  return _chDiaClave(iso)===_chDiaClave(new Date().toISOString())?_chHora(iso):_chP2(d.getDate())+'/'+_chP2(d.getMonth()+1);
}
function _chTam(b){return b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';}

// ── Arranque ───────────────────────────────────────────────────────────────
async function _chIniciar(){
  if(_chListo||typeof supa==='undefined'||!supa)return;
  if(typeof _authModo==='function'&&_authModo()==='local')return;
  try{const{data}=await supa.auth.getSession();_chUid=data&&data.session&&data.session.user?data.session.user.id:null;}catch(e){_chUid=null;}
  if(!_chUid)return;
  // Si falta correr sql/chat.sql, la función no existe: el chat no aparece
  const{data:us,error}=await supa.rpc('chat_usuarios');
  if(error){console.info('[chat] no disponible:',error.message);return;}
  _chUsers=Array.isArray(us)?us:[];
  const{data:ms,error:e2}=await supa.from(_CH_TABLA).select('*').order('id',{ascending:false}).limit(_CH_INICIAL);
  if(e2){console.info('[chat] no disponible:',e2.message);return;}
  (ms||[]).filter(_chMio).forEach(m=>_chMsgs.set(+m.id,{...m,id:+m.id}));
  _chTodo=(ms||[]).length<_CH_INICIAL;
  // Lecturas: las mías y hasta dónde leyeron los demás mis privados
  try{
    const{data:lec,error:e3}=await supa.from(_CH_LECT).select('usuario,sala,ultimo');
    if(e3)throw e3;
    _chLectDB=true;_chLeido={};_chLeyeron={};
    (lec||[]).forEach(r=>{if(r.usuario===_chUid)_chLeido[r.sala]=+r.ultimo||0;else if(r.sala===_chUid)_chLeyeron[r.usuario]=+r.ultimo||0;});
  }catch(e){_chLectDB=false;console.info('[chat] leído solo en este navegador:',e.message||e);}
  _chListo=true;
  _chEstilos();
  const b=document.getElementById('btnChat');if(b)b.style.display='';
  _chPintarBoton();
  _chConectar();
}
function _chConectar(){
  try{
    let c=supa.channel('gdar-chat')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:_CH_TABLA},p=>_chLlega(p.new,true))
      .on('postgres_changes',{event:'DELETE',schema:'public',table:_CH_TABLA},p=>_chQuitar(p.old&&p.old.id));
    if(_chLectDB)c=c.on('postgres_changes',{event:'*',schema:'public',table:_CH_LECT},p=>_chLecturaLlega(p.new));
    _chCanal=c.subscribe();
  }catch(e){console.info('[chat] sin conexión en vivo:',e.message);}
}
// Al salir: se corta la conexión y no queda nada del usuario anterior
function _chCerrarSesion(){
  try{if(_chCanal)supa.removeChannel(_chCanal);}catch(e){}
  Object.keys(_chMarcaT).forEach(k=>{clearTimeout(_chMarcaT[k]);delete _chMarcaT[k];});
  _chCanal=null;_chListo=false;_chUid=null;_chUsers=[];_chMsgs=new Map();_chSala='general';
  _chAbierto=false;_chArchivo=null;_chQ='';_chTab='todos';_chBuscarConv='';_chFicha=null;_chTodo=false;
  _chLeido={};_chLeyeron={};_chFin.clear();_chUrl.clear();
  const p=document.getElementById('chPanel');if(p)p.remove();
  _chCerrarVisor();
  const b=document.getElementById('btnChat');if(b)b.style.display='none';
  const g=document.getElementById('chBadge');if(g)g.style.display='none';
}

// ── Llegan / se van mensajes ───────────────────────────────────────────────
function _chLlega(m,enVivo){
  if(!m||m.id==null||!_chMio(m))return;
  const id=+m.id;if(_chMsgs.has(id))return;
  _chMsgs.set(id,{...m,id});
  const sala=_chSalaDe(m),viendo=_chAbierto&&sala===_chSala;
  if(viendo)_chMarcar(sala);
  _chPintarBoton();
  if(_chAbierto){_chPintarSalas();if(viendo){_chPintarMsgs(m.autor===_chUid);_chPintarFicha();}}
  // Aviso breve solo para privados que llegan con el chat cerrado y sin silenciar
  else if(enVivo&&m.autor!==_chUid&&m.para!=null&&!_chSilenciada(sala)&&typeof toast==='function')
    toast('💬 '+_chNombre(m.autor)+': '+(m.texto?String(m.texto).slice(0,60):'📎 '+(m.adj_nombre||'archivo')));
}
function _chQuitar(id){
  id=+id;if(!_chMsgs.has(id))return;
  _chMsgs.delete(id);_chPintarBoton();
  if(_chAbierto){_chPintarSalas();_chPintarMsgs(false);_chPintarFicha();}
}

// ── Botón de la cabecera ───────────────────────────────────────────────────
function _chPintarBoton(){
  const g=document.getElementById('chBadge');if(!g)return;
  const n=_chTotalNoLeidos();
  g.textContent=n>99?'99+':String(n);g.style.display=n?'':'none';
  const b=document.getElementById('btnChat');
  if(b){b.title=n?`Chat · ${n} sin leer`:'Chat de GDAR';b.setAttribute('aria-label',b.title);}
}

// ── Ventana ────────────────────────────────────────────────────────────────
function _chToggle(ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  if(!_chListo)return;
  if(_chAbierto){_chCerrar();return;}
  _chAbierto=true;
  let p=document.getElementById('chPanel');
  if(!p){p=document.createElement('div');p.id='chPanel';document.body.appendChild(p);}
  p.setAttribute('role','dialog');p.setAttribute('aria-label','Chat de GDAR');
  // La ficha se ve de entrada solo si hay espacio
  if(_chFicha===null)_chFicha=typeof window==='undefined'||!window.innerWidth||window.innerWidth>=1100;
  p.innerHTML=_chVentanaHtml();
  p.classList.toggle('ch-con-ficha',!!_chFicha);
  _chPintarLeyenda();_chAbrirSala(_chSala);
  document.addEventListener('keydown',_chTeclaGlobal);
  _chPonerseAlDia();
}
function _chCerrar(){
  _chAbierto=false;_chBuscarConv='';
  const p=document.getElementById('chPanel');if(p)p.remove();
  document.removeEventListener('keydown',_chTeclaGlobal);
}
function _chTeclaGlobal(e){
  if(e.key!=='Escape')return;
  if(document.getElementById('chVisor')){_chCerrarVisor();return;}
  _chCerrar();
}
// Por si la conexión en vivo se cortó un rato: trae lo que falte
async function _chPonerseAlDia(){
  const max=Math.max(0,...[..._chMsgs.keys()]);
  try{
    const{data}=await supa.from(_CH_TABLA).select('*').gt('id',max).order('id',{ascending:true}).limit(_CH_INICIAL);
    (data||[]).forEach(m=>_chLlega(m,false));
  }catch(e){}
}
function _chVentanaHtml(){
  const tab=(k,l)=>`<button type="button" role="tab" class="ch-tab" data-tab="${k}" aria-selected="${_chTab===k}" onclick="_chSetTab('${k}')">${l}</button>`;
  return`<aside class="ch-lista">
    <div class="ch-cab"><h2>Mensajes</h2><button type="button" class="ch-ico" onclick="_chNuevo()" title="Nueva conversación" aria-label="Nueva conversación">＋</button></div>
    <label class="ch-bus"><span aria-hidden="true">⌕</span><input id="chBus" type="search" placeholder="Buscar persona o cargo" value="${_chEsc(_chQ)}" oninput="_chQ=this.value;_chPintarSalas()" aria-label="Buscar persona o cargo"></label>
    <div class="ch-tabs" role="tablist" aria-label="Filtrar conversaciones">${tab('todos','Todos')}${tab('noleidos','No leídos')}${tab('canales','Canales')}</div>
    <div id="chSalas" class="ch-salas"></div>
    <div id="chLeyenda" class="ch-ley"></div>
  </aside>
  <section class="ch-conv" ondragover="_chArrastre(event,true)" ondragleave="_chArrastre(event,false)" ondrop="_chSoltar(event)">
    <header class="ch-tit">
      <button type="button" class="ch-ico ch-atras" onclick="_chVolver()" aria-label="Volver a las conversaciones">‹</button>
      <div id="chTit" class="ch-titq"></div>
      <div class="ch-acc">
        <button type="button" class="ch-ico" id="chBtnBuscar" onclick="_chAlternarBuscar()" title="Buscar en la conversación" aria-label="Buscar en la conversación">⌕</button>
        <button type="button" class="ch-ico" id="chBtnFicha" onclick="_chAlternarFicha()" title="Archivos y opciones" aria-label="Archivos y opciones" aria-pressed="${!!_chFicha}">▤</button>
        <button type="button" class="ch-ico" onclick="_chCerrar()" title="Cerrar (Esc)" aria-label="Cerrar chat">✕</button>
      </div>
    </header>
    <div id="chBuscarBox" class="ch-buscarbox" hidden><input id="chBuscarConv" type="search" placeholder="Buscar en esta conversación…" oninput="_chBuscarConv=this.value;_chPintarMsgs(false)" aria-label="Buscar en esta conversación"><span id="chBuscarN"></span></div>
    <div id="chMsgs" class="ch-msgs" aria-live="polite"></div>
    <div class="ch-pie">
      <div id="chAdjSel" class="ch-adjsel" hidden></div>
      <form class="ch-env" onsubmit="event.preventDefault();_chEnviar()">
        <label class="ch-ico ch-clip" title="Adjuntar imagen o PDF (máx. 10 MB)">📎<input type="file" id="chFile" accept="${_CH_TIPOS.join(',')}" hidden onchange="_chElegir(this.files&&this.files[0]);this.value=''" aria-label="Adjuntar imagen o PDF"></label>
        <textarea id="chTxt" rows="1" maxlength="${_CH_MAX_TXT}" placeholder="Escribe un mensaje" onkeydown="_chTecla(event)" aria-label="Mensaje"></textarea>
        <button type="submit" id="chBtnEnv" class="ch-enviar">Enviar <span aria-hidden="true">➤</span></button>
      </form>
      <p class="ch-ayuda">Enter envía · Shift + Enter nueva línea · Arrastra un archivo aquí para adjuntarlo</p>
    </div>
    <div class="ch-soltar" aria-hidden="true">Suelta el archivo para adjuntarlo</div>
  </section>
  <aside id="chFicha" class="ch-ficha" aria-label="Detalle de la conversación"></aside>`;
}
function _chVolver(){const p=document.getElementById('chPanel');if(p)p.classList.remove('ch-ver-conv');}
function _chSetTab(t){
  _chTab=t;
  document.querySelectorAll('#chPanel .ch-tab').forEach(b=>b.setAttribute('aria-selected',String(b.getAttribute('data-tab')===t)));
  _chPintarSalas();
}
// ＋ : todos los usuarios, para escribirle a cualquiera
function _chNuevo(){
  _chQ='';_chSetTab('todos');
  const p=document.getElementById('chPanel');if(p)p.classList.remove('ch-ver-conv');
  const b=document.getElementById('chBus');if(b){b.value='';b.placeholder='¿A quién le escribes? Nombre o cargo';if(b.focus)b.focus();}
}
function _chAlternarFicha(){
  _chFicha=!_chFicha;
  const p=document.getElementById('chPanel');if(p)p.classList.toggle('ch-con-ficha',_chFicha);
  const b=document.getElementById('chBtnFicha');if(b)b.setAttribute('aria-pressed',String(_chFicha));
  _chPintarFicha();
}
function _chAlternarBuscar(){
  const box=document.getElementById('chBuscarBox');if(!box)return;
  box.hidden=!box.hidden;
  if(box.hidden){_chBuscarConv='';_chPintarMsgs(false);}
  else{const i=document.getElementById('chBuscarConv');if(i){i.value=_chBuscarConv;if(i.focus)i.focus();}}
}

// ── Lista de conversaciones ────────────────────────────────────────────────
function _chUltimo(sala){const L=_chDeSala(sala);return L[L.length-1]||null;}
function _chResumen(sala){
  const m=_chUltimo(sala);if(!m)return'';
  const quien=m.autor===_chUid?'Tú: ':(sala==='general'?_chNombre(m.autor).split(/[\s,]+/)[0]+': ':'');
  return quien+(m.texto?String(m.texto).replace(/\s+/g,' '):(m.adj_nombre||'archivo'));
}
function _chItem(sala){
  const n=_chNoLeidos(sala),act=sala===_chSala,u=sala==='general'?null:_chUser(sala),ult=_chUltimo(sala);
  const tit=sala==='general'?'General':(u?u.nombre||u.codigo:'Usuario');
  const sub=_chResumen(sala)||(sala==='general'?'Todos los usuarios de GDAR':(u&&u.cargo)||'');
  const av=sala==='general'?'<span class="ch-av ch-av-canal" aria-hidden="true">#</span>':_chAvatar(sala);
  const marcas=(_chFijada(sala)?'<span title="Fijada arriba" aria-label="Fijada">📌</span>':'')+(_chSilenciada(sala)?'<span title="Silenciada" aria-label="Silenciada">🔕</span>':'');
  return`<button type="button" class="ch-sala${act?' act':''}${n?' nuevo':''}" onclick="_chAbrirSala('${_chEsc(sala)}')"${act?' aria-current="true"':''}>
    ${av}<span class="ch-si"><span class="ch-sl"><b>${_chEsc(tit)}</b><time>${ult?_chCuando(ult.creado):''}</time></span>
    <span class="ch-sl"><small>${_chEsc(sub)}</small>${marcas}${n?`<span class="ch-n" aria-label="${n} sin leer">${n>99?'99+':n}</span>`:''}</span></span></button>`;
}
function _chSalasHtml(){
  const q=_chQ.trim().toLowerCase(),pin=_chPref().pin;
  const pasa=u=>!q||[u.nombre,u.codigo,u.cargo,_chArea(u).label].some(x=>String(x||'').toLowerCase().includes(q));
  const ult=new Map();
  _chMsgs.forEach(m=>{const s=_chSalaDe(m);if(s!=='general'&&(!ult.has(s)||m.id>ult.get(s)))ult.set(s,m.id);});
  const orden=(a,b)=>(pin.includes(b.id)-pin.includes(a.id))||(ult.get(b.id)||0)-(ult.get(a.id)||0)||String(a.nombre||'').localeCompare(String(b.nombre||''),'es');
  let U=_chUsers.filter(u=>u.id!==_chUid&&pasa(u));
  const general=(!q||'general canal todos'.includes(q));
  if(_chTab==='noleidos'){
    const L=[...(general&&_chNoLeidos('general')?['general']:[]),...U.filter(u=>_chNoLeidos(u.id)).sort(orden).map(u=>u.id)];
    return L.length?`<div class="ch-grupo">No leídos</div>`+L.map(_chItem).join(''):'<div class="ch-vacio">Estás al día: no hay mensajes sin leer.</div>';
  }
  let h=general?`<div class="ch-grupo">Canales</div>`+_chItem('general'):'';
  if(_chTab==='canales')return h||'<div class="ch-vacio">Sin resultados.</div>';
  const rec=U.filter(u=>ult.has(u.id)||pin.includes(u.id)).sort(orden),otros=U.filter(u=>!ult.has(u.id)&&!pin.includes(u.id)).sort(orden);
  if(rec.length)h+=`<div class="ch-grupo">Privados · recientes</div>`+rec.map(u=>_chItem(u.id)).join('');
  if(otros.length)h+=`<div class="ch-grupo">${rec.length?'Más personas':'Personas'}</div>`+otros.map(u=>_chItem(u.id)).join('');
  return h||'<div class="ch-vacio">Sin resultados.</div>';
}
function _chPintarSalas(){const c=document.getElementById('chSalas');if(c)c.innerHTML=_chSalasHtml();}
function _chPintarLeyenda(){
  const c=document.getElementById('chLeyenda');if(!c)return;
  const vistas=new Map();_chUsers.forEach(u=>{const a=_chArea(u);vistas.set(a.label,a.color);});
  c.innerHTML=[...vistas].sort((a,b)=>a[0].localeCompare(b[0],'es')).map(([l,col])=>`<span><i style="background:${col}"></i>${_chEsc(l)}</span>`).join('');
}
function _chAbrirSala(sala){
  if(sala!==_chSala){_chBuscarConv='';const box=document.getElementById('chBuscarBox');if(box)box.hidden=true;}
  _chSala=sala;
  const p=document.getElementById('chPanel');if(p)p.classList.add('ch-ver-conv');
  const t=document.getElementById('chTit');
  if(t){
    if(sala==='general')t.innerHTML=`<span class="ch-av ch-av-canal" aria-hidden="true">#</span><div><h3>General</h3><small>Canal · ${_chUsers.length} usuarios de GDAR</small></div>`;
    else{const u=_chUser(sala);t.innerHTML=`${_chAvatar(sala)}<div><h3>${_chEsc(u?u.nombre||u.codigo:'Usuario')}</h3><small>${_chEsc([u&&u.cargo,'Conversación privada'].filter(Boolean).join(' · '))}</small></div>`;}
  }
  const tx=document.getElementById('chTxt');
  if(tx){tx.placeholder=sala==='general'?'Escribe un mensaje al canal General':'Escribe un mensaje a '+_chNombre(sala).split(/[\s,]+/)[0];if(tx.focus)tx.focus();}
  _chMarcar(sala);_chPintarBoton();_chPintarSalas();_chPintarMsgs(true);_chPintarFicha();
}

// ── Mensajes ───────────────────────────────────────────────────────────────
function _chTexto(t,q){
  let h=_chEsc(t).replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  // Resalta lo buscado, sin tocar las etiquetas del enlace
  if(q){const re=new RegExp('('+_chEsc(q).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');h=h.split(/(<[^>]+>)/).map(x=>x.startsWith('<')?x:x.replace(re,'<mark>$1</mark>')).join('');}
  return h.replace(/\n/g,'<br>');
}
function _chAdjHtml(m){
  if(!m.adj_path)return'';
  const nom=_chEsc(m.adj_nombre||'archivo'),tam=m.adj_tam?_chTam(m.adj_tam):'';
  const pie=`<div class="ch-cpie"><span class="ch-cnom" title="${nom}">${String(m.adj_tipo||'')==='application/pdf'?'📄':'🖼'} ${nom}</span>${tam?`<small>${tam}</small>`:''}<button type="button" class="ch-desc" onclick="_chDescargar(${m.id})">Descargar</button></div>`;
  if(String(m.adj_tipo||'').startsWith('image/'))
    return`<div class="ch-card"><button type="button" class="ch-prev" onclick="_chVer(${m.id})" aria-label="Ampliar ${nom}"><img data-chadj="${m.id}" alt="${nom}"><span class="ch-amp">Clic para ampliar</span></button>${pie}</div>`;
  return`<div class="ch-card ch-card-pdf"><button type="button" class="ch-prev ch-prev-pdf" onclick="_chAbrirAdj(${m.id})" aria-label="Abrir ${nom}"><span class="ch-pdfico">PDF</span><span class="ch-amp">Clic para abrir</span></button>${pie}</div>`;
}
function _chMsgsHtml(sala){
  const q=_chBuscarConv.trim().toLowerCase();
  let L=_chDeSala(sala);
  if(q)L=L.filter(m=>[m.texto,m.adj_nombre].some(x=>String(x||'').toLowerCase().includes(q)));
  const nb=document.getElementById('chBuscarN');if(nb)nb.textContent=q?`${L.length} resultado${L.length!==1?'s':''}`:'';
  if(!L.length)return`<div class="ch-vacio">${q?'Ningún mensaje coincide con la búsqueda.':sala==='general'?'Aún no hay mensajes en el canal General. Escribe el primero.':'Aún no hay mensajes. Escribe para empezar la conversación.'}</div>`;
  const mas=!q&&!_chTodo&&!_chFin.has(sala);
  let h=mas?`<button type="button" class="ch-mas" onclick="_chAnteriores()">Ver mensajes anteriores</button>`:'',dia='';
  L.forEach((m,i)=>{
    const d=_chDiaClave(m.creado);
    if(d!==dia){dia=d;h+=`<div class="ch-dia"><span>${_chDiaEtq(m.creado)}</span></div>`;}
    const yo=m.autor===_chUid,ant=L[i-1],sig=L[i+1];
    // Mensajes seguidos de la misma persona (menos de 5 min) van en grupo:
    // el nombre arriba del primero; hora y estado debajo del último.
    const cerca=(a,b)=>a&&b&&a.autor===b.autor&&_chDiaClave(a.creado)===_chDiaClave(b.creado)&&Math.abs(new Date(b.creado)-new Date(a.creado))<3e5;
    const primero=!cerca(ant,m),ultimo=!cerca(m,sig);
    const nom=!yo&&sala==='general'&&primero?`<div class="ch-de">${_chEsc(m.autor_nombre||_chNombre(m.autor))}</div>`:'';
    const del=_chPuedeBorrar(m)?`<button type="button" class="ch-del" onclick="_chBorrar(${m.id})" title="Borrar mensaje" aria-label="Borrar mensaje">🗑</button>`:'';
    const est=_chEstado(m);
    const meta=ultimo?`<div class="ch-meta">${del}<time>${_chHora(m.creado)}</time>${est?`<span class="ch-est ${est}">${est==='leido'?'✓✓ Leído':'✓✓ Enviado'}</span>`:''}</div>`:(del?`<div class="ch-meta ch-meta-h">${del}</div>`:'');
    h+=`<div class="ch-m${yo?' yo':''}${primero?'':' junto'}" data-id="${m.id}">${nom}${m.texto?`<div class="ch-b">${_chTexto(m.texto,q)}</div>`:''}${_chAdjHtml(m)}${meta}</div>`;
  });
  return h;
}
function _chPintarMsgs(alFinal){
  const c=document.getElementById('chMsgs');if(!c)return;
  const abajo=alFinal||c.scrollHeight-c.scrollTop-c.clientHeight<80;
  c.innerHTML=_chMsgsHtml(_chSala);
  if(abajo)c.scrollTop=c.scrollHeight;
  _chCargarImgs();
}
async function _chAnteriores(){
  const sala=_chSala,L=_chDeSala(sala);if(!L.length)return;
  let q=supa.from(_CH_TABLA).select('*').lt('id',L[0].id).order('id',{ascending:false}).limit(_CH_PAGINA);
  q=sala==='general'?q.is('para',null):q.or(`and(autor.eq.${_chUid},para.eq.${sala}),and(autor.eq.${sala},para.eq.${_chUid})`);
  const{data,error}=await q;
  if(error){toast('No se pudieron traer los anteriores: '+error.message,true);return;}
  (data||[]).filter(_chMio).forEach(m=>_chMsgs.set(+m.id,{...m,id:+m.id}));
  if((data||[]).length<_CH_PAGINA)_chFin.add(sala);
  const c=document.getElementById('chMsgs'),alto=c?c.scrollHeight:0;
  _chPintarMsgs(false);
  if(c)c.scrollTop=c.scrollHeight-alto;       // queda donde estaba leyendo
  _chPintarFicha();
}

// ── Ficha (columna derecha) ────────────────────────────────────────────────
function _chPintarFicha(){
  const c=document.getElementById('chFicha');if(!c||!_chFicha)return;
  const sala=_chSala,u=sala==='general'?null:_chUser(sala),a=u?_chArea(u):null;
  const cab=sala==='general'
    ?`<span class="ch-av ch-av-g ch-av-canal" aria-hidden="true">#</span><h3>General</h3><small>Canal · ${_chUsers.length} usuarios</small>`
    :`${_chAvatar(sala,true)}<h3>${_chEsc(u?u.nombre||u.codigo:'Usuario')}</h3><small>${_chEsc((u&&u.cargo)||'')}</small>${a?`<span class="ch-area" style="color:${a.color};border-color:${a.color}66">${_chEsc(a.label)}</span>`:''}`;
  const adj=_chDeSala(sala).filter(m=>m.adj_path).reverse();
  const arch=adj.length?adj.slice(0,30).map(m=>`<button type="button" class="ch-arch" onclick="${String(m.adj_tipo||'').startsWith('image/')?'_chVer':'_chAbrirAdj'}(${m.id})"><span class="ch-archico">${String(m.adj_tipo||'')==='application/pdf'?'PDF':'IMG'}</span><span><b>${_chEsc(m.adj_nombre||'archivo')}</b><small>${_chEsc(_chDiaEtq(m.creado).split(' · ')[0])}, ${_chHora(m.creado)}${m.adj_tam?' · '+_chTam(m.adj_tam):''}</small></span></button>`).join('')
    :'<p class="ch-nada">Aún no se compartieron archivos.</p>';
  const sil=_chSilenciada(sala),fij=_chFijada(sala);
  c.innerHTML=`<div class="ch-fcab">${cab}</div>
    <h4>Archivos compartidos${adj.length?` · ${adj.length}`:''}</h4><div class="ch-archs">${arch}</div>
    <h4>Acciones</h4>
    <button type="button" class="ch-opc" aria-pressed="${sil}" onclick="_chAlternar('mute','${_chEsc(sala)}')">${sil?'🔔 Quitar silencio':'🔕 Silenciar conversación'}</button>
    <button type="button" class="ch-opc" aria-pressed="${fij}" onclick="_chAlternar('pin','${_chEsc(sala)}')">${fij?'📌 Quitar de arriba':'📌 Fijar arriba'}</button>
    <button type="button" class="ch-opc" onclick="_chExportar()">⬇ Exportar conversación</button>`;
}
// Excel con lo cargado de la conversación (fecha, hora, quién, mensaje, archivo)
function _chExportar(){
  const sala=_chSala,L=_chDeSala(sala);
  if(!L.length){toast('No hay mensajes para exportar',true);return;}
  if(typeof XLSX==='undefined'){toast('No se pudo cargar el generador de Excel',true);return;}
  const tit=sala==='general'?'Canal General':'Conversación con '+_chNombre(sala);
  const A=[[tit+' · exportado '+new Date().toLocaleString('es-PE')],[],['FECHA','HORA','DE','MENSAJE','ARCHIVO']];
  L.forEach(m=>{const d=new Date(m.creado);A.push([_chP2(d.getDate())+'/'+_chP2(d.getMonth()+1)+'/'+d.getFullYear(),_chHora(m.creado),m.autor===_chUid?'Yo':(m.autor_nombre||_chNombre(m.autor)),m.texto||'',m.adj_nombre||'']);});
  const ws=XLSX.utils.aoa_to_sheet(A);ws['!cols']=[{wch:12},{wch:7},{wch:28},{wch:70},{wch:34}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Chat');
  XLSX.writeFile(wb,'Chat_'+(sala==='general'?'General':_chNombre(sala).replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_+|_+$/g,''))+'_'+_chDiaClave(new Date().toISOString())+'.xlsx');
  toast('✓ Conversación exportada');
}

// ── Adjuntos (carpeta privada: enlaces firmados por 1 hora) ────────────────
async function _chUrlDe(m,descarga){
  const k=m.adj_path+(descarga?'#d':''),c=_chUrl.get(k);
  if(c&&c.vence>Date.now())return c.url;
  const{data,error}=await supa.storage.from(_CH_BUCKET).createSignedUrl(m.adj_path,3600,descarga?{download:m.adj_nombre||true}:undefined);
  if(error||!data)return null;
  _chUrl.set(k,{url:data.signedUrl,vence:Date.now()+3300e3});
  return data.signedUrl;
}
function _chCargarImgs(){
  document.querySelectorAll('#chMsgs img[data-chadj]').forEach(async img=>{
    const m=_chMsgs.get(+img.getAttribute('data-chadj'));if(!m)return;
    const u=await _chUrlDe(m);if(u)img.src=u;else img.alt='No se pudo cargar la imagen';
  });
}
async function _chAbrirAdj(id){
  const m=_chMsgs.get(+id);if(!m)return;
  const w=window.open('','_blank');               // se abre ya: el navegador no la bloquea
  const u=await _chUrlDe(m);
  if(!u){if(w)w.close();toast('No se pudo abrir el archivo',true);return;}
  if(w)w.location.href=u;else window.location.href=u;
}
async function _chDescargar(id){
  const m=_chMsgs.get(+id);if(!m)return;
  const u=await _chUrlDe(m,true);
  if(!u){toast('No se pudo descargar el archivo',true);return;}
  const a=document.createElement('a');a.href=u;a.download=m.adj_nombre||'';a.rel='noopener';
  document.body.appendChild(a);if(a.click)a.click();if(a.remove)a.remove();
}
// Visor de imagen a pantalla completa
async function _chVer(id){
  const m=_chMsgs.get(+id);if(!m)return;
  const u=await _chUrlDe(m);if(!u){toast('No se pudo abrir la imagen',true);return;}
  _chCerrarVisor();
  const v=document.createElement('div');v.id='chVisor';
  v.setAttribute('role','dialog');v.setAttribute('aria-label',m.adj_nombre||'Imagen');
  v.innerHTML=`<img src="${_chEsc(u)}" alt="${_chEsc(m.adj_nombre||'Imagen')}"><div class="ch-vbar"><span>${_chEsc(m.adj_nombre||'')}</span><button type="button" onclick="_chDescargar(${m.id})">Descargar</button><button type="button" onclick="_chCerrarVisor()" aria-label="Cerrar">✕</button></div>`;
  v.onclick=e=>{if(e.target===v)_chCerrarVisor();};
  document.body.appendChild(v);
}
function _chCerrarVisor(){const v=document.getElementById('chVisor');if(v)v.remove();}

function _chElegir(f){
  if(!f)return;
  if(!_CH_TIPOS.includes(f.type)){toast('Solo se pueden enviar imágenes (PNG, JPG, WEBP, GIF) o PDF',true);return;}
  if(f.size>_CH_MAX_BYTES){toast(`El archivo pesa ${_chTam(f.size)}: el máximo es 10 MB`,true);return;}
  _chArchivo=f;_chPintarAdjSel();
  const t=document.getElementById('chTxt');if(t&&t.focus)t.focus();
}
function _chArrastre(e,on){
  if(!e.dataTransfer||![...(e.dataTransfer.types||[])].includes('Files'))return;
  e.preventDefault();
  const p=document.getElementById('chPanel');if(p)p.classList.toggle('ch-arrastrando',on);
}
function _chSoltar(e){
  e.preventDefault();
  const p=document.getElementById('chPanel');if(p)p.classList.remove('ch-arrastrando');
  const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
  if(f)_chElegir(f);
}
function _chPintarAdjSel(){
  const c=document.getElementById('chAdjSel');if(!c)return;
  if(!_chArchivo){c.hidden=true;c.innerHTML='';return;}
  c.hidden=false;
  c.innerHTML=`<span class="ch-archico">${_chArchivo.type==='application/pdf'?'PDF':'IMG'}</span><span class="ch-cnom">${_chEsc(_chArchivo.name)}</span><small>${_chTam(_chArchivo.size)}</small><button type="button" onclick="_chArchivo=null;_chPintarAdjSel()" aria-label="Quitar archivo" title="Quitar">✕</button>`;
}

// ── Enviar y borrar ────────────────────────────────────────────────────────
function _chTecla(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();_chEnviar();}}
function _chNombreArchivo(n){return String(n||'archivo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-80);}
async function _chEnviar(){
  if(_chEnviando||!_chListo)return;
  const ta=document.getElementById('chTxt'),texto=(ta&&ta.value||'').trim(),f=_chArchivo;
  if(!texto&&!f)return;
  if(texto.length>_CH_MAX_TXT){toast(`El mensaje es muy largo: máximo ${_CH_MAX_TXT} caracteres`,true);return;}
  _chEnviando=true;
  const btn=document.getElementById('chBtnEnv');if(btn){btn.disabled=true;btn.textContent=f?'Subiendo…':'Enviando…';}
  let path=null;
  try{
    const fila={para:_chSala==='general'?null:_chSala,texto:texto||null};
    if(f){
      path=_chUid+'/'+Date.now()+'_'+_chNombreArchivo(f.name);
      const{error}=await supa.storage.from(_CH_BUCKET).upload(path,f,{contentType:f.type,upsert:false});
      if(error){path=null;toast('No se pudo subir el archivo: '+error.message,true);return;}
      Object.assign(fila,{adj_path:path,adj_nombre:f.name,adj_tipo:f.type,adj_tam:f.size});
    }
    const{data,error}=await supa.from(_CH_TABLA).insert(fila).select().single();
    if(error){
      if(path)try{await supa.storage.from(_CH_BUCKET).remove([path]);}catch(e){}
      toast('No se envió: '+error.message,true);return;
    }
    if(ta){ta.value='';if(ta.focus)ta.focus();}
    _chArchivo=null;_chPintarAdjSel();
    _chLlega(data,false);_chMarcar(_chSala);_chPintarBoton();
  }catch(e){toast('No se envió: '+(e.message||e),true);}
  finally{_chEnviando=false;if(btn){btn.disabled=false;btn.innerHTML='Enviar <span aria-hidden="true">➤</span>';}}
}
async function _chBorrar(id){
  const m=_chMsgs.get(+id);if(!m||!_chPuedeBorrar(m))return;
  const ajeno=m.autor!==_chUid;
  if(!confirm((ajeno?`¿Borrar el mensaje de ${_chNombre(m.autor)} en el canal General?`:'¿Borrar este mensaje?')+'\n\nNo se puede deshacer.'))return;
  const{data,error}=await supa.from(_CH_TABLA).delete().eq('id',+id).select('id');
  if(error||!data||!data.length){toast('No se pudo borrar'+(error?': '+error.message:''),true);return;}
  if(m.adj_path&&!ajeno)try{await supa.storage.from(_CH_BUCKET).remove([m.adj_path]);}catch(e){}
  _chQuitar(id);
}

// ── Estilos (colores de GDAR; acento azul de Administración) ──────────────
function _chEstilos(){
  if(document.getElementById('chEstilos'))return;
  const s=document.createElement('style');s.id='chEstilos';
  s.textContent=`
  #btnChat{position:relative;background:transparent;border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:.95rem;padding:.3rem .55rem;line-height:1}
  #btnChat:hover,#btnChat:focus-visible{border-color:#3b82f6;outline:none}
  #chBadge{position:absolute;top:-6px;right:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#ef4444;color:#fff;font-size:.62rem;font-weight:800;line-height:17px;text-align:center}
  #chPanel{--ca:#3b82f6;--cs:rgba(59,130,246,.14);position:fixed;top:58px;right:12px;z-index:9999;width:min(860px,calc(100vw - 24px));height:min(82vh,720px);display:grid;grid-template-columns:280px minmax(0,1fr);background:var(--panel);border:1px solid var(--ca);border-radius:12px;box-shadow:0 16px 44px rgba(0,0,0,.6);overflow:hidden;color:var(--text);font-size:14px}
  #chPanel.ch-con-ficha{width:min(1120px,calc(100vw - 24px));grid-template-columns:280px minmax(0,1fr) 250px}
  #chPanel:not(.ch-con-ficha) .ch-ficha{display:none}
  #chPanel button{font-family:inherit}
  #chPanel :focus-visible{outline:2px solid var(--ca);outline-offset:1px}
  #chPanel [hidden]{display:none!important}
  #chPanel h2,#chPanel h3,#chPanel h4{margin:0}
  .ch-ico{display:inline-grid;place-items:center;width:32px;height:32px;flex:none;background:transparent;border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:.95rem;line-height:1}
  .ch-ico:hover,.ch-ico[aria-pressed="true"]{border-color:var(--ca);background:var(--cs)}
  .ch-lista{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--border);background:var(--panel2)}
  .ch-cab{display:flex;justify-content:space-between;align-items:center;padding:.85rem .9rem .6rem}
  .ch-cab h2{font-size:1.05rem;font-weight:800;letter-spacing:.01em}
  .ch-bus{display:flex;align-items:center;gap:.4rem;margin:0 .9rem .6rem;padding:0 .6rem;border:1px solid var(--border);border-radius:8px;background:var(--panel);color:var(--muted2)}
  .ch-bus:focus-within{border-color:var(--ca)}
  .ch-bus input{flex:1;min-width:0;border:0;background:transparent;color:var(--text);font:inherit;font-size:.8rem;padding:.5rem 0;outline:none}
  .ch-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin:0 .9rem .5rem;padding:3px;border:1px solid var(--border);border-radius:9px;background:var(--panel)}
  .ch-tab{border:0;background:transparent;color:var(--muted2);font-size:.74rem;font-weight:600;padding:.4rem 0;border-radius:7px;cursor:pointer}
  .ch-tab[aria-selected="true"]{background:var(--ca);color:#fff}
  .ch-tab:not([aria-selected="true"]):hover{color:var(--text)}
  .ch-salas{flex:1;overflow-y:auto;padding:0 .55rem .5rem;display:flex;flex-direction:column;gap:2px}
  .ch-grupo{font-size:.6rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);padding:.7rem .4rem .3rem}
  .ch-sala{display:flex;align-items:center;gap:.6rem;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:9px;padding:.45rem .5rem;cursor:pointer;color:var(--text)}
  .ch-sala:hover{background:rgba(255,255,255,.04)}
  .ch-sala.act{background:var(--cs);border-color:var(--ca)}
  .ch-av{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;border:1px solid;font-weight:800;font-size:.7rem;letter-spacing:.02em}
  .ch-av-g{width:64px;height:64px;font-size:1.25rem}
  .ch-av-canal{color:var(--muted2);border-color:var(--border);background:var(--panel);border-radius:9px;font-size:1rem}
  .ch-av-g.ch-av-canal{border-radius:16px;font-size:1.6rem}
  .ch-si{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
  .ch-sl{display:flex;align-items:center;gap:.35rem;min-width:0}
  .ch-sl b{flex:1;font-size:.8rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-sl time{flex:none;font-size:.64rem;color:var(--muted2);font-variant-numeric:tabular-nums}
  .ch-sl small{flex:1;font-size:.7rem;color:var(--muted2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-sl>span[title]{font-size:.62rem;flex:none}
  .ch-sala.nuevo .ch-sl small{color:var(--text);font-weight:600}
  .ch-n{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--ca);color:#fff;font-size:.6rem;font-weight:800;line-height:18px;text-align:center}
  .ch-ley{display:flex;flex-wrap:wrap;gap:.25rem .7rem;padding:.55rem .9rem;border-top:1px solid var(--border);font-size:.62rem;color:var(--muted2)}
  .ch-ley span{display:inline-flex;align-items:center;gap:.3rem}.ch-ley i{width:7px;height:7px;border-radius:50%;display:inline-block}
  .ch-conv{position:relative;display:flex;flex-direction:column;min-height:0;min-width:0}
  .ch-tit{display:flex;align-items:center;gap:.7rem;padding:.7rem 1rem;border-bottom:1px solid var(--border)}
  .ch-titq{display:flex;align-items:center;gap:.65rem;flex:1;min-width:0}
  .ch-titq>div{display:flex;flex-direction:column;min-width:0}
  .ch-titq h3{font-size:.95rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-titq small{font-size:.7rem;color:var(--muted2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-acc{display:flex;gap:.4rem}
  .ch-atras{display:none}
  .ch-buscarbox{display:flex;align-items:center;gap:.6rem;padding:.5rem 1rem;border-bottom:1px solid var(--border);background:var(--panel2)}
  .ch-buscarbox input{flex:1;border:1px solid var(--border);border-radius:7px;background:var(--panel);color:var(--text);font:inherit;font-size:.8rem;padding:.4rem .6rem}
  .ch-buscarbox span{font-size:.68rem;color:var(--muted2);white-space:nowrap}
  .ch-msgs{flex:1;overflow-y:auto;padding:.8rem 1.1rem 1rem;display:flex;flex-direction:column;gap:.35rem}
  .ch-dia{display:flex;align-items:center;gap:.8rem;margin:.6rem 0 .3rem;color:var(--muted2);font-size:.62rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
  .ch-dia::before,.ch-dia::after{content:"";flex:1;border-top:1px solid var(--border)}
  .ch-m{display:flex;flex-direction:column;align-items:flex-start;max-width:72%}
  .ch-m.yo{align-self:flex-end;align-items:flex-end}
  .ch-m.junto{margin-top:-.15rem}
  .ch-de{font-size:.7rem;font-weight:800;color:var(--ca);margin:0 0 .15rem .2rem}
  .ch-b{background:var(--panel2);border:1px solid var(--border);border-radius:12px;padding:.5rem .75rem;font-size:.82rem;line-height:1.45;overflow-wrap:anywhere}
  .ch-m.yo .ch-b{background:var(--cs);border-color:rgba(59,130,246,.5)}
  .ch-b a{color:#93c5fd}.ch-b mark{background:#f59e0b;color:#111;border-radius:2px}
  .ch-meta{display:flex;align-items:center;gap:.4rem;margin:.2rem .2rem 0;font-size:.64rem;color:var(--muted2);font-variant-numeric:tabular-nums}
  .ch-meta-h{margin:0}
  .ch-est.enviado{color:var(--muted2)}.ch-est.leido{color:#60a5fa;font-weight:700}
  .ch-del{background:transparent;border:0;cursor:pointer;font-size:.7rem;opacity:0;padding:0}
  .ch-m:hover .ch-del,.ch-del:focus-visible{opacity:.75}
  .ch-card{width:min(320px,100%);margin-top:.15rem;border:1px solid var(--border);border-radius:12px;background:var(--panel2);overflow:hidden}
  .ch-m.yo .ch-card{border-color:rgba(59,130,246,.5);background:var(--cs)}
  .ch-prev{position:relative;display:block;width:100%;padding:0;border:0;background:rgba(0,0,0,.25);cursor:zoom-in}
  .ch-prev img{display:block;width:100%;max-height:220px;min-height:90px;object-fit:cover}
  .ch-prev-pdf{display:grid;place-items:center;height:96px;cursor:pointer}
  .ch-pdfico{font-weight:900;font-size:1.1rem;letter-spacing:.06em;color:#f87171;border:2px solid #f87171;border-radius:6px;padding:.3rem .55rem}
  .ch-amp{position:absolute;right:8px;bottom:8px;font-size:.62rem;font-weight:600;color:#e2e8f0;background:rgba(15,23,42,.8);border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:.15rem .45rem}
  .ch-cpie{display:flex;align-items:center;gap:.5rem;padding:.45rem .65rem;font-size:.72rem}
  .ch-cnom{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-cpie small{color:var(--muted2);flex:none}
  .ch-desc{flex:none;background:transparent;border:0;color:#93c5fd;font-size:.72rem;cursor:pointer;text-decoration:underline;padding:0}
  .ch-mas{align-self:center;background:transparent;border:1px solid var(--border);border-radius:999px;color:var(--muted2);font-size:.68rem;padding:.25rem .8rem;cursor:pointer;margin-bottom:.3rem}
  .ch-mas:hover{border-color:var(--ca);color:var(--text)}
  .ch-vacio{margin:auto;text-align:center;font-size:.8rem;color:var(--muted2);padding:1.2rem}
  .ch-pie{border-top:1px solid var(--border);padding:.65rem 1rem .5rem}
  .ch-adjsel{display:flex;align-items:center;gap:.5rem;margin-bottom:.5rem;padding:.4rem .6rem;border:1px dashed var(--ca);border-radius:8px;font-size:.74rem}
  .ch-adjsel small{color:var(--muted2)}
  .ch-adjsel button{background:transparent;border:0;color:var(--text);cursor:pointer}
  .ch-archico{flex:none;font-size:.55rem;font-weight:900;letter-spacing:.05em;color:var(--ca);border:1px solid var(--ca);border-radius:4px;padding:.15rem .3rem}
  .ch-env{display:flex;align-items:flex-end;gap:.55rem}
  .ch-clip{width:40px;height:40px;cursor:pointer}
  .ch-env textarea{flex:1;resize:none;min-height:40px;max-height:140px;padding:.6rem .8rem;border-radius:10px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:inherit;font-size:.82rem;field-sizing:content}
  #chPanel .ch-env textarea:focus,#chPanel .ch-env textarea:focus-visible{border-color:var(--ca);outline:none}
  .ch-enviar{flex:none;height:40px;background:var(--ca);border:0;border-radius:10px;color:#fff;font-weight:700;font-size:.82rem;padding:0 1.1rem;cursor:pointer}
  .ch-enviar:hover{background:#2563eb}.ch-enviar:disabled{opacity:.6;cursor:wait}
  .ch-ayuda{margin:.35rem 0 0;text-align:center;font-size:.62rem;color:var(--muted2)}
  .ch-soltar{display:none;position:absolute;inset:8px;border:2px dashed var(--ca);border-radius:12px;background:rgba(10,19,48,.88);place-items:center;font-weight:700;color:#93c5fd;pointer-events:none}
  #chPanel.ch-arrastrando .ch-soltar{display:grid}
  .ch-ficha{display:flex;flex-direction:column;gap:.5rem;min-height:0;overflow-y:auto;padding:1.1rem .9rem;border-left:1px solid var(--border);background:var(--panel2)}
  .ch-fcab{display:flex;flex-direction:column;align-items:center;gap:.3rem;text-align:center;padding-bottom:.8rem;border-bottom:1px solid var(--border);margin-bottom:.3rem}
  .ch-fcab h3{font-size:.92rem;font-weight:800;margin-top:.3rem}.ch-fcab small{font-size:.7rem;color:var(--muted2)}
  .ch-area{font-size:.62rem;font-weight:700;border:1px solid;border-radius:999px;padding:.1rem .55rem;margin-top:.15rem}
  .ch-ficha h4{font-size:.6rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);margin-top:.5rem}
  .ch-archs{display:flex;flex-direction:column;gap:.35rem}
  .ch-arch{display:flex;align-items:center;gap:.55rem;width:100%;text-align:left;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:.5rem .6rem;color:var(--text);cursor:pointer}
  .ch-arch:hover{border-color:var(--ca)}
  .ch-arch>span:last-child{display:flex;flex-direction:column;min-width:0}
  .ch-arch b{font-size:.72rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-arch small{font-size:.62rem;color:var(--muted2)}
  .ch-nada{font-size:.72rem;color:var(--muted2);margin:0}
  .ch-opc{width:100%;text-align:left;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:.55rem .7rem;color:var(--text);font-size:.76rem;cursor:pointer}
  .ch-opc:hover{border-color:var(--ca)}.ch-opc[aria-pressed="true"]{border-color:var(--ca);background:var(--cs)}
  #chVisor{position:fixed;inset:0;z-index:10000;background:rgba(2,6,23,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.8rem;padding:2rem}
  #chVisor img{max-width:100%;max-height:calc(100vh - 7rem);border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  .ch-vbar{display:flex;align-items:center;gap:.6rem;color:#e2e8f0;font-size:.8rem}
  .ch-vbar button{background:#1e293b;border:1px solid #334155;border-radius:7px;color:#e2e8f0;padding:.35rem .7rem;cursor:pointer;font:inherit}
  .ch-vbar button:hover{border-color:#3b82f6}
  @media(max-width:1100px){#chPanel.ch-con-ficha{grid-template-columns:260px minmax(0,1fr) 230px}}
  @media(max-width:860px){
    #chPanel,#chPanel.ch-con-ficha{grid-template-columns:minmax(0,1fr);top:54px;right:6px;width:calc(100vw - 12px);height:calc(100vh - 66px)}
    #chPanel .ch-conv,#chPanel .ch-ficha{display:none}
    #chPanel.ch-ver-conv .ch-conv{display:flex}#chPanel.ch-ver-conv .ch-lista{display:none}
    #chPanel.ch-ver-conv.ch-con-ficha .ch-conv{display:none}#chPanel.ch-ver-conv.ch-con-ficha .ch-ficha{display:flex}
    .ch-atras{display:inline-grid}.ch-m{max-width:88%}.ch-ayuda{display:none}.ch-acc{gap:.25rem}
  }
  @media(prefers-reduced-motion:no-preference){.ch-m{animation:chEntra .14s ease-out}@keyframes chEntra{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}}`;
  document.head.appendChild(s);
}
