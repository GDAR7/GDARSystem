// ══════════════════════════════════════════════════════════════════════════
//  💬 CHAT DE GDAR · botón de la cabecera, junto a la campana
//
//  Solo para usuarios de GDAR (Supabase Auth). Lo arma sql/chat.sql:
//   · Canales: #General, #Avisos GDAR (lo escribe el sistema) y los que cree
//     el administrador, cada uno visible para unas áreas.
//   · Privados uno a uno, con "✓✓ Enviado / Leído".
//   · Responder citando, @menciones, imágenes y PDF (máx. 10 MB) y registros
//     de GDAR como tarjeta (parte de equipo, requerimiento, equipo) que se
//     muestra con los datos actuales.
//   · Estado de cada persona tomado del Roster (en guardia, de libres…).
//   · Mala señal: cada mensaje va a una cola que reintenta sola al volver la
//     conexión, sin duplicar (cada envío lleva su propio id); las imágenes
//     se comprimen antes de subir.
//   · Nada se borra: "Quitar" deja "Mensaje eliminado" y la base guarda el
//     original (solo el administrador lo ve). Trazabilidad para el SGC.
//
//  Silenciar y fijar se recuerdan en este navegador. Si el SQL aún no se
//  ejecutó, o se entra sin Supabase Auth, el botón no aparece.  Prefijo _ch.
// ══════════════════════════════════════════════════════════════════════════

const _CH_TABLA='chat_mensajes',_CH_LECT='chat_lecturas',_CH_CAN='chat_canales',_CH_BUCKET='chat_adjuntos';
const _CH_MAX_BYTES=10485760,_CH_MAX_TXT=4000,_CH_INICIAL=500,_CH_PAGINA=100;
const _CH_TIPOS=['image/png','image/jpeg','image/webp','image/gif','application/pdf'];
const _CH_ADMIN='EIBEL25',_CH_GENERAL='general',_CH_AVISOS='avisos';
const _CH_DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const _CH_MULTI={label:'Acceso general',color:'#f59e0b'};
const _CH_IMG_LADO=1600,_CH_IMG_MIN=400*1024;     // imágenes: lado máximo y desde qué peso se comprimen

let _chUid=null,_chUsers=[],_chCanales=[],_chMsgs=new Map(),_chSala=_CH_GENERAL,_chAbierto=false;
let _chCanal=null,_chListo=false,_chQ='',_chTab='todos',_chArchivo=null,_chRegistro=null,_chResp=null;
let _chBuscarConv='',_chFicha=null,_chTodo=false,_chLectDB=true,_chCola=[],_chColaT=null,_chColaCorriendo=false;
let _chLeido={},_chLeyeron={},_chMenc=null;
const _chFin=new Set(),_chUrl=new Map(),_chMarcaT={};

const _chEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const _chSoyAdmin=()=>typeof CU!=='undefined'&&!!CU&&String(CU.codigo||'').toUpperCase()===_CH_ADMIN;

// ── Conversaciones ─────────────────────────────────────────────────────────
// La sala de un mensaje: el id del canal, o el id del otro en un privado
function _chCanalDe(id){return _chCanales.find(c=>c.id===id)||null;}
const _chEsCanal=s=>!!_chCanalDe(s)||s===_CH_GENERAL;
function _chSalaDe(m){
  if(m.canal)return m.canal;
  if(m.para==null)return _CH_GENERAL;          // versión anterior: sala general
  return m.autor===_chUid?m.para:m.autor;
}
// Segunda barrera (la primera es la base): lo que me corresponde ver
function _chMio(m){
  if(!m)return false;
  if(m.canal||m.para==null){
    const c=m.canal||_CH_GENERAL;
    if(!_chCanalDe(c)&&c!==_CH_GENERAL)return false;
    // #Avisos: cada quien ve los de sus módulos (igual que la campana)
    if(c===_CH_AVISOS&&m.registro&&m.registro.modulo&&typeof _avPuedeVer==='function'&&!_avPuedeVer(m.registro.modulo))return false;
    return true;
  }
  return m.autor===_chUid||m.para===_chUid;
}
function _chDeSala(sala){return[..._chMsgs.values()].filter(m=>_chSalaDe(m)===sala).sort((a,b)=>a.id-b.id);}
function _chUser(id){return _chUsers.find(u=>u.id===id)||null;}
function _chNombre(id){const u=_chUser(id);return u?(u.nombre||u.codigo||'Usuario'):'Usuario';}
const _chPrimerNombre=id=>_chNombre(id).split(/[\s,]+/)[0];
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
  const u=_chUser(id),c=_chArea(u).color,e=_chEstadoRoster(u);
  return`<span class="ch-av${grande?' ch-av-g':''}" style="color:${c};border-color:${c}66;background:${c}22" aria-hidden="true">${_chEsc(_chIniciales(u?u.nombre||u.codigo:'?'))}${e?`<i class="ch-pt ${e.k}"></i>`:''}</span>`;
}
function _chAvCanal(c,grande){return`<span class="ch-av ch-av-canal${grande?' ch-av-g':''}" aria-hidden="true">${c===_CH_AVISOS?'🔔':'#'}</span>`;}
function _chTituloSala(s){if(_chEsCanal(s)){const c=_chCanalDe(s);return c?c.nombre:'General';}return _chNombre(s);}
// ¿Quién ve este canal? (para las @menciones)
function _chVeCanal(u,c){
  const can=_chCanalDe(c);
  if(!can||!Array.isArray(can.areas)||!can.areas.length)return true;
  return String(u.codigo||'').toUpperCase()===_CH_ADMIN||(u.areas||[]).some(a=>can.areas.includes(a));
}

// ── Estado desde el Roster ─────────────────────────────────────────────────
// Igual que la Hoja de movimiento: el cambio a mano manda; si no, el ciclo.
function _chTipoDia(p,f){
  if(typeof _rosterOvrDe!=='function'||typeof _rosterGetCfg!=='function'||typeof _rosterTipoPersona!=='function')return null;
  const o=_rosterOvrDe(p.id,f);if(o)return o.tipo;
  const cfg=_rosterGetCfg(p.guardia);
  return cfg?_rosterTipoPersona(f,cfg,p.id):null;
}
function _chHoyISO(){const d=new Date();return d.getFullYear()+'-'+_chP2(d.getMonth()+1)+'-'+_chP2(d.getDate());}
function _chMasDias(f,n){const d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+_chP2(d.getMonth()+1)+'-'+_chP2(d.getDate());}
const _chDM=f=>f.slice(8)+'/'+f.slice(5,7);
const _chLibre=t=>t==='D'||t==='DL';
// {t:texto, k:clase del punto} o null si no se sabe
function _chEstadoRoster(u){
  if(!u||!u.personal_id||typeof DB==='undefined'||!Array.isArray(DB.personal))return null;
  const p=DB.personal.find(x=>+x.id===+u.personal_id);if(!p)return null;
  if(p.est==='Inactivo')return{t:'Ya no labora',k:'off'};
  const hoy=_chHoyISO(),t=_chTipoDia(p,hoy);if(!t)return null;
  const g=p.guardia?'Guardia '+p.guardia+' · ':'';
  if(t==='TD')return{t:g+'turno día',k:'obra'};
  if(t==='TN')return{t:g+'turno noche',k:'obra'};
  // Hasta cuándo sigue igual (libres, vacaciones, descanso médico…)
  let f=hoy;for(let i=0;i<45;i++){const s=_chMasDias(f,1),ts=_chTipoDia(p,s);if(_chLibre(t)?!_chLibre(ts):ts!==t)break;f=s;}
  if(_chLibre(t))return{t:'De días libres hasta '+_chDM(f),k:'libre'};
  const lbl=(typeof _TARE_T!=='undefined'&&_TARE_T[t]&&_TARE_T[t].l)||t;
  return{t:lbl+' hasta '+_chDM(f),k:'otro'};
}

// ── Preferencias de este navegador: silenciar y fijar ─────────────────────
const _chClavePref=()=>'gdar_chat_pref_'+_chUid;
function _chPref(){try{return JSON.parse(localStorage.getItem(_chClavePref()))||{mute:[],pin:[]};}catch(e){return{mute:[],pin:[]};}}
function _chSetPref(p){try{localStorage.setItem(_chClavePref(),JSON.stringify(p));}catch(e){}}
const _chSilenciada=s=>(_chPref().mute||[]).includes(s);
const _chFijada=s=>(_chPref().pin||[]).includes(s);
function _chAlternar(tipo,sala){
  const p=_chPref(),L=p[tipo]||(p[tipo]=[]),i=L.indexOf(sala);
  if(i>=0)L.splice(i,1);else L.push(sala);
  _chSetPref(p);_chPintarBoton();_chPintarSalas();_chPintarFicha();
}

// ── Leído ──────────────────────────────────────────────────────────────────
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
  clearTimeout(_chMarcaT[sala]);          // abrir y leer varios seguidos = un solo aviso a la base
  _chMarcaT[sala]=setTimeout(()=>{
    try{supa.rpc('chat_marcar',{p_sala:sala,p_ultimo:_chLeido[sala]||ult}).then(r=>{if(r&&r.error)console.info('[chat] leído:',r.error.message);});}catch(e){}
  },400);
}
const _chMeMenciona=m=>Array.isArray(m.menciones)&&m.menciones.includes(_chUid);
function _chNoLeidos(sala){const v=_chVisto()[sala]||0;return _chDeSala(sala).filter(m=>m.id>v&&m.autor!==_chUid&&!m.eliminado).length;}
function _chMencionesSin(sala){const v=_chVisto()[sala]||0;return _chDeSala(sala).filter(m=>m.id>v&&m.autor!==_chUid&&_chMeMenciona(m)).length;}
// El número rojo: lo no leído de lo no silenciado, y siempre las menciones
function _chTotalNoLeidos(){
  const v=_chVisto(),mute=new Set(_chPref().mute||[]);let n=0;
  _chMsgs.forEach(m=>{const s=_chSalaDe(m);if(m.autor!==_chUid&&!m.eliminado&&m.id>(v[s]||0)&&(!mute.has(s)||_chMeMenciona(m)))n++;});
  return n;
}
function _chEstado(m){
  if(m.autor!==_chUid||m.eliminado)return'';
  if(m.para!=null&&!m.canal&&_chLectDB&&(_chLeyeron[m.para]||0)>=m.id)return'leido';
  return'enviado';
}
function _chLecturaLlega(r){
  if(!r||!r.sala)return;
  if(r.usuario===_chUid){
    if((+r.ultimo||0)>(_chLeido[r.sala]||0)){_chLeido[r.sala]=+r.ultimo;_chPintarBoton();if(_chAbierto)_chPintarSalas();}
  }else if(r.sala===_chUid){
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
  const{data:us,error}=await supa.rpc('chat_usuarios');
  if(error){console.info('[chat] no disponible:',error.message);return;}
  _chUsers=Array.isArray(us)?us:[];
  // Canales (si la tabla aún no existe, queda solo #General como antes)
  try{
    const{data:cs,error:ec}=await supa.from(_CH_CAN).select('*').order('orden',{ascending:true});
    _chCanales=ec?[{id:_CH_GENERAL,nombre:'General',descripcion:'Todos los usuarios de GDAR',activo:true}]:(cs||[]);
  }catch(e){_chCanales=[{id:_CH_GENERAL,nombre:'General',activo:true}];}
  const{data:ms,error:e2}=await supa.from(_CH_TABLA).select('*').order('id',{ascending:false}).limit(_CH_INICIAL);
  if(e2){console.info('[chat] no disponible:',e2.message);return;}
  (ms||[]).filter(_chMio).forEach(m=>_chMsgs.set(+m.id,{...m,id:+m.id}));
  _chTodo=(ms||[]).length<_CH_INICIAL;
  try{
    const{data:lec,error:e3}=await supa.from(_CH_LECT).select('usuario,sala,ultimo');
    if(e3)throw e3;
    _chLectDB=true;_chLeido={};_chLeyeron={};
    (lec||[]).forEach(r=>{if(r.usuario===_chUid)_chLeido[r.sala]=+r.ultimo||0;else if(r.sala===_chUid)_chLeyeron[r.usuario]=+r.ultimo||0;});
  }catch(e){_chLectDB=false;console.info('[chat] leído solo en este navegador:',e.message||e);}
  _chColaCargar();
  _chListo=true;
  _chEstilos();
  const b=document.getElementById('btnChat');if(b)b.style.display='';
  _chPintarBoton();
  _chConectar();
  if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('online',_chAlVolver);
  if(_chCola.length)_chProcesarCola();
}
function _chConectar(){
  try{
    let c=supa.channel('gdar-chat')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:_CH_TABLA},p=>_chLlega(p.new,true))
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:_CH_TABLA},p=>_chCambia(p.new))
      .on('postgres_changes',{event:'*',schema:'public',table:_CH_CAN},()=>_chRecargarCanales());
    if(_chLectDB)c=c.on('postgres_changes',{event:'*',schema:'public',table:_CH_LECT},p=>_chLecturaLlega(p.new));
    _chCanal=c.subscribe();
  }catch(e){console.info('[chat] sin conexión en vivo:',e.message);}
}
async function _chRecargarCanales(){
  try{
    const{data,error}=await supa.from(_CH_CAN).select('*').order('orden',{ascending:true});
    if(error)return;
    _chCanales=data||[];
    if(_chAbierto){_chPintarSalas();_chPintarFicha();_chPintarCabecera();}
  }catch(e){}
}
function _chCerrarSesion(){
  try{if(_chCanal)supa.removeChannel(_chCanal);}catch(e){}
  try{if(typeof window!=='undefined'&&window.removeEventListener)window.removeEventListener('online',_chAlVolver);}catch(e){}
  Object.keys(_chMarcaT).forEach(k=>{clearTimeout(_chMarcaT[k]);delete _chMarcaT[k];});
  clearTimeout(_chColaT);_chColaT=null;
  _chCanal=null;_chListo=false;_chUid=null;_chUsers=[];_chCanales=[];_chMsgs=new Map();_chSala=_CH_GENERAL;
  _chAbierto=false;_chArchivo=null;_chRegistro=null;_chResp=null;_chMenc=null;_chQ='';_chTab='todos';_chBuscarConv='';_chFicha=null;_chTodo=false;
  _chLeido={};_chLeyeron={};_chCola=[];_chFin.clear();_chUrl.clear();
  const p=document.getElementById('chPanel');if(p)p.remove();
  _chCerrarVisor();
  const b=document.getElementById('btnChat');if(b)b.style.display='none';
  const g=document.getElementById('chBadge');if(g)g.style.display='none';
}

// ── Llegan / cambian mensajes ──────────────────────────────────────────────
function _chLlega(m,enVivo){
  if(!m||m.id==null||!_chMio(m))return;
  const id=+m.id;if(_chMsgs.has(id))return;
  _chMsgs.set(id,{...m,id});
  // Si era un envío de la cola cuya respuesta se perdió, ya llegó: se quita
  if(m.cliente_id&&_chCola.some(x=>x.cid===m.cliente_id)){_chCola=_chCola.filter(x=>x.cid!==m.cliente_id);_chColaGuardar();}
  const sala=_chSalaDe(m),viendo=_chAbierto&&sala===_chSala;
  if(viendo)_chMarcar(sala);
  _chPintarBoton();
  if(_chAbierto){_chPintarSalas();if(viendo){_chPintarMsgs(m.autor===_chUid);_chPintarFicha();}}
  if(!enVivo||m.autor===_chUid||viendo||typeof toast!=='function')return;
  // Aviso breve: siempre si me mencionan; si no, en privados no silenciados
  if(_chMeMenciona(m))toast('@ '+(m.autor_nombre||_chNombre(m.autor))+' te mencionó en #'+_chTituloSala(sala));
  else if(!_chAbierto&&!m.canal&&m.para!=null&&!_chSilenciada(sala))
    toast('💬 '+_chNombre(m.autor)+': '+(m.texto?String(m.texto).slice(0,60):m.registro?'🗂 Registro de GDAR':'📎 '+(m.adj_nombre||'archivo')));
}
// Un mensaje quitado llega como cambio: se reemplaza por "Mensaje eliminado"
function _chCambia(m){
  if(!m||m.id==null)return;
  const id=+m.id,ant=_chMsgs.get(id);if(!ant)return;
  _chMsgs.set(id,{...ant,...m,id});
  _chPintarBoton();
  if(_chAbierto){_chPintarSalas();if(_chSalaDe(ant)===_chSala){_chPintarMsgs(false);_chPintarFicha();}}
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
  if(_chFicha===null)_chFicha=typeof window==='undefined'||!window.innerWidth||window.innerWidth>=1100;
  p.innerHTML=_chVentanaHtml();
  p.classList.toggle('ch-con-ficha',!!_chFicha);
  _chPintarLeyenda();_chAbrirSala(_chSala);
  document.addEventListener('keydown',_chTeclaGlobal);
  _chPonerseAlDia();
}
function _chCerrar(){
  _chAbierto=false;_chBuscarConv='';_chMenc=null;
  const p=document.getElementById('chPanel');if(p)p.remove();
  document.removeEventListener('keydown',_chTeclaGlobal);
}
function _chTeclaGlobal(e){
  if(e.key!=='Escape')return;
  if(document.getElementById('chVisor')){_chCerrarVisor();return;}
  if(document.getElementById('chModal')){_chCerrarModal();return;}
  if(_chMenc){_chMenc=null;_chPintarMenc();return;}
  _chCerrar();
}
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
    <label class="ch-bus"><span aria-hidden="true">⌕</span><input id="chBus" type="search" placeholder="Buscar persona, cargo o canal" value="${_chEsc(_chQ)}" oninput="_chQ=this.value;_chPintarSalas()" aria-label="Buscar persona, cargo o canal"></label>
    <div class="ch-tabs" role="tablist" aria-label="Filtrar conversaciones">${tab('todos','Todos')}${tab('noleidos','No leídos')}${tab('canales','Canales')}</div>
    <div id="chSalas" class="ch-salas"></div>
    <div id="chLeyenda" class="ch-ley"></div>
  </aside>
  <section class="ch-conv" ondragover="_chArrastre(event,true)" ondragleave="_chArrastre(event,false)" ondrop="_chSoltar(event)">
    <header class="ch-tit">
      <button type="button" class="ch-ico ch-atras" onclick="_chVolver()" aria-label="Volver a las conversaciones">‹</button>
      <div id="chTit" class="ch-titq"></div>
      <div class="ch-acc">
        <button type="button" class="ch-ico" onclick="_chAlternarBuscar()" title="Buscar en la conversación" aria-label="Buscar en la conversación">⌕</button>
        <button type="button" class="ch-ico" id="chBtnFicha" onclick="_chAlternarFicha()" title="Archivos y opciones" aria-label="Archivos y opciones" aria-pressed="${!!_chFicha}">▤</button>
        <button type="button" class="ch-ico" onclick="_chCerrar()" title="Cerrar (Esc)" aria-label="Cerrar chat">✕</button>
      </div>
    </header>
    <div id="chBuscarBox" class="ch-buscarbox" hidden><input id="chBuscarConv" type="search" placeholder="Buscar en esta conversación…" oninput="_chBuscarConv=this.value;_chPintarMsgs(false)" aria-label="Buscar en esta conversación"><span id="chBuscarN"></span></div>
    <div id="chRed" class="ch-red" hidden></div>
    <div id="chMsgs" class="ch-msgs" aria-live="polite"></div>
    <div class="ch-pie" id="chPie">
      <div id="chResp" class="ch-respsel" hidden></div>
      <div id="chAdjSel" class="ch-adjsel" hidden></div>
      <div id="chMenc" class="ch-menc-lista" role="listbox" hidden></div>
      <form class="ch-env" onsubmit="event.preventDefault();_chEnviar()">
        <label class="ch-ico ch-clip" title="Adjuntar imagen o PDF (máx. 10 MB)">📎<input type="file" id="chFile" accept="${_CH_TIPOS.join(',')}" hidden onchange="_chElegir(this.files&&this.files[0]);this.value=''" aria-label="Adjuntar imagen o PDF"></label>
        <button type="button" class="ch-ico ch-clip" onclick="_chAbrirRegistros()" title="Adjuntar un registro de GDAR" aria-label="Adjuntar un registro de GDAR">🗂</button>
        <textarea id="chTxt" rows="1" maxlength="${_CH_MAX_TXT}" placeholder="Escribe un mensaje" onkeydown="_chTecla(event)" oninput="_chEscribe(this)" aria-label="Mensaje"></textarea>
        <button type="submit" id="chBtnEnv" class="ch-enviar">Enviar <span aria-hidden="true">➤</span></button>
      </form>
      <p class="ch-ayuda">Enter envía · Shift + Enter nueva línea · @ para mencionar · Arrastra un archivo aquí para adjuntarlo</p>
    </div>
    <div id="chSoloLect" class="ch-sololect" hidden>Canal de solo lectura: aquí publica el sistema.</div>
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
  if(m.eliminado)return'Mensaje eliminado';
  if(m.registro&&m.registro.tipo==='aviso')return m.registro.titulo||m.texto||'Aviso';
  const quien=m.autor===_chUid?'Tú: ':(_chEsCanal(sala)&&m.autor?_chPrimerNombre(m.autor)+': ':'');
  return quien+(m.texto?String(m.texto).replace(/\s+/g,' '):m.registro?'🗂 '+(m.registro.titulo||'Registro de GDAR'):(m.adj_nombre||'archivo'));
}
function _chItem(sala){
  const n=_chNoLeidos(sala),men=_chMencionesSin(sala),act=sala===_chSala,canal=_chEsCanal(sala),ult=_chUltimo(sala);
  const u=canal?null:_chUser(sala),c=canal?_chCanalDe(sala):null,est=canal?null:_chEstadoRoster(u);
  const tit=canal?(c?c.nombre:'General'):(u?u.nombre||u.codigo:'Usuario');
  const sub=_chResumen(sala)||(canal?(c&&c.descripcion)||'':(est&&est.t)||(u&&u.cargo)||'');
  const marcas=(_chFijada(sala)?'<span title="Fijada arriba" aria-label="Fijada">📌</span>':'')+(_chSilenciada(sala)?'<span title="Silenciada" aria-label="Silenciada">🔕</span>':'');
  return`<button type="button" class="ch-sala${act?' act':''}${n?' nuevo':''}" onclick="_chAbrirSala('${_chEsc(sala)}')"${act?' aria-current="true"':''}>
    ${canal?_chAvCanal(sala):_chAvatar(sala)}<span class="ch-si"><span class="ch-sl"><b>${_chEsc(tit)}</b><time>${ult?_chCuando(ult.creado):''}</time></span>
    <span class="ch-sl"><small>${_chEsc(sub)}</small>${marcas}${men?'<span class="ch-n ch-n-at" aria-label="Te mencionaron">@</span>':''}${n?`<span class="ch-n" aria-label="${n} sin leer">${n>99?'99+':n}</span>`:''}</span></span></button>`;
}
function _chSalasHtml(){
  const q=_chQ.trim().toLowerCase(),pin=_chPref().pin||[];
  const pasa=u=>!q||[u.nombre,u.codigo,u.cargo,_chArea(u).label].some(x=>String(x||'').toLowerCase().includes(q));
  const ult=new Map();
  _chMsgs.forEach(m=>{const s=_chSalaDe(m);if(!ult.has(s)||m.id>ult.get(s))ult.set(s,m.id);});
  const orden=(a,b)=>(pin.includes(b)-pin.includes(a))||(ult.get(b)||0)-(ult.get(a)||0);
  const nomU=id=>String(_chNombre(id));
  const canales=_chCanales.filter(c=>c.activo!==false&&(!q||[c.nombre,c.descripcion,c.id].some(x=>String(x||'').toLowerCase().includes(q)))).map(c=>c.id)
    .sort((a,b)=>(pin.includes(b)-pin.includes(a))||((_chCanalDe(a)||{}).orden||0)-((_chCanalDe(b)||{}).orden||0));
  const U=_chUsers.filter(u=>u.id!==_chUid&&pasa(u)).map(u=>u.id);
  if(_chTab==='noleidos'){
    const L=[...canales.filter(s=>_chNoLeidos(s)),...U.filter(s=>_chNoLeidos(s)).sort(orden)];
    return L.length?`<div class="ch-grupo">No leídos</div>`+L.map(_chItem).join(''):'<div class="ch-vacio">Estás al día: no hay mensajes sin leer.</div>';
  }
  const admin=_chSoyAdmin()?`<button type="button" class="ch-nuevocanal" onclick="_chFormCanal()">＋ Nuevo canal</button>`:'';
  let h=canales.length||admin?`<div class="ch-grupo">Canales</div>`+canales.map(_chItem).join('')+(_chTab==='canales'?admin:''):'';
  if(_chTab==='canales')return h||'<div class="ch-vacio">Sin resultados.</div>';
  const rec=U.filter(s=>ult.has(s)||pin.includes(s)).sort(orden),otros=U.filter(s=>!ult.has(s)&&!pin.includes(s)).sort((a,b)=>nomU(a).localeCompare(nomU(b),'es'));
  if(rec.length)h+=`<div class="ch-grupo">Privados · recientes</div>`+rec.map(_chItem).join('');
  if(otros.length)h+=`<div class="ch-grupo">${rec.length?'Más personas':'Personas'}</div>`+otros.map(_chItem).join('');
  return h||'<div class="ch-vacio">Sin resultados.</div>';
}
function _chPintarSalas(){const c=document.getElementById('chSalas');if(c)c.innerHTML=_chSalasHtml();}
function _chPintarLeyenda(){
  const c=document.getElementById('chLeyenda');if(!c)return;
  const vistas=new Map();_chUsers.forEach(u=>{const a=_chArea(u);vistas.set(a.label,a.color);});
  c.innerHTML=[...vistas].sort((a,b)=>a[0].localeCompare(b[0],'es')).map(([l,col])=>`<span><i style="background:${col}"></i>${_chEsc(l)}</span>`).join('')
    +'<span class="ch-ley-r"><i class="ch-pt obra"></i>En obra <i class="ch-pt libre"></i>Libres</span>';
}
function _chPintarCabecera(){
  const t=document.getElementById('chTit');if(!t)return;
  const s=_chSala;
  if(_chEsCanal(s)){
    const c=_chCanalDe(s);
    t.innerHTML=`${_chAvCanal(s)}<div><h3>${_chEsc(c?c.nombre:'General')}</h3><small>${_chEsc(['Canal',(c&&c.descripcion)||''].filter(Boolean).join(' · '))}</small></div>`;
  }else{
    const u=_chUser(s),e=_chEstadoRoster(u);
    t.innerHTML=`${_chAvatar(s)}<div><h3>${_chEsc(u?u.nombre||u.codigo:'Usuario')}</h3><small>${_chEsc([u&&u.cargo,e?e.t:'Conversación privada'].filter(Boolean).join(' · '))}</small></div>`;
  }
  // #Avisos y canales de solo lectura: sin caja para escribir
  const ro=_chSoloLectura(s),pie=document.getElementById('chPie'),sl=document.getElementById('chSoloLect');
  if(pie)pie.hidden=ro;if(sl)sl.hidden=!ro;
}
const _chSoloLectura=s=>{const c=_chCanalDe(s);return!!(c&&c.solo_lectura);};
function _chAbrirSala(sala){
  if(sala!==_chSala){_chBuscarConv='';_chResp=null;_chMenc=null;const box=document.getElementById('chBuscarBox');if(box)box.hidden=true;}
  _chSala=sala;
  const p=document.getElementById('chPanel');if(p)p.classList.add('ch-ver-conv');
  _chPintarCabecera();
  const tx=document.getElementById('chTxt');
  if(tx){tx.placeholder=_chEsCanal(sala)?'Escribe un mensaje en #'+_chTituloSala(sala):'Escribe un mensaje a '+_chPrimerNombre(sala);if(tx.focus&&!_chSoloLectura(sala))tx.focus();}
  _chPintarResp();_chMarcar(sala);_chPintarBoton();_chPintarSalas();_chPintarMsgs(true);_chPintarFicha();_chPintarRed();
}

// ── Mensajes ───────────────────────────────────────────────────────────────
function _chTexto(m,q){
  let h=_chEsc(m.texto).replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  // @menciones resaltadas (solo las que el autor eligió)
  (m.menciones||[]).forEach(id=>{
    const n=_chEsc('@'+_chNombreMencion(id));
    h=h.split(n).join(`<span class="ch-at${id===_chUid?' yo':''}">${n}</span>`);
  });
  if(q){const re=new RegExp('('+_chEsc(q).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');h=h.split(/(<[^>]+>)/).map(x=>x.startsWith('<')?x:x.replace(re,'<mark>$1</mark>')).join('');}
  return h.replace(/\n/g,'<br>');
}
// "Respondiendo a…": autor y comienzo del mensaje citado
function _chCitaHtml(m){
  if(!m.responde)return'';
  const o=_chMsgs.get(+m.responde);
  if(!o)return`<button type="button" class="ch-cita" disabled><b>Mensaje anterior</b><span>No está cargado en pantalla</span></button>`;
  const txt=o.eliminado?'Mensaje eliminado':(o.texto?String(o.texto).replace(/\s+/g,' ').slice(0,110):o.registro?'🗂 '+(o.registro.titulo||'Registro'):'📎 '+(o.adj_nombre||'archivo'));
  return`<button type="button" class="ch-cita" onclick="_chIrMensaje(${o.id})"><b>${_chEsc(o.autor===_chUid?'Tú':(o.autor_nombre||_chNombre(o.autor)))}</b><span>${_chEsc(txt)}</span></button>`;
}
function _chIrMensaje(id){
  const c=document.getElementById('chMsgs');if(!c||!c.querySelector)return;
  const el=c.querySelector(`[data-id="${+id}"]`);if(!el)return;
  if(el.scrollIntoView)el.scrollIntoView({block:'center',behavior:'smooth'});
  el.classList.add('ch-brilla');setTimeout(()=>el.classList.remove('ch-brilla'),1600);
}
function _chAdjHtml(m){
  if(!m.adj_path)return'';
  const nom=_chEsc(m.adj_nombre||'archivo'),tam=m.adj_tam?_chTam(m.adj_tam):'';
  const pie=`<div class="ch-cpie"><span class="ch-cnom" title="${nom}">${String(m.adj_tipo||'')==='application/pdf'?'📄':'🖼'} ${nom}</span>${tam?`<small>${tam}</small>`:''}<button type="button" class="ch-desc" onclick="_chDescargar(${m.id})">Descargar</button></div>`;
  if(String(m.adj_tipo||'').startsWith('image/'))
    return`<div class="ch-card"><button type="button" class="ch-prev" onclick="_chVer(${m.id})" aria-label="Ampliar ${nom}"><img data-chadj="${m.id}" alt="${nom}"><span class="ch-amp">Clic para ampliar</span></button>${pie}</div>`;
  return`<div class="ch-card ch-card-pdf"><button type="button" class="ch-prev ch-prev-pdf" onclick="_chAbrirAdj(${m.id})" aria-label="Abrir ${nom}"><span class="ch-pdfico">PDF</span><span class="ch-amp">Clic para abrir</span></button>${pie}</div>`;
}
function _chBloqueMsg(m,q,i,L,sala){
  if(m.pend)return _chBloquePend(m);
  const yo=m.autor===_chUid,ant=L[i-1],sig=L[i+1],sistema=!m.autor;
  const cerca=(a,b)=>a&&b&&!a.pend&&!b.pend&&a.autor===b.autor&&_chDiaClave(a.creado)===_chDiaClave(b.creado)&&Math.abs(new Date(b.creado)-new Date(a.creado))<3e5;
  const primero=!cerca(ant,m),ultimo=!cerca(m,sig);
  const nom=!yo&&!sistema&&_chEsCanal(sala)&&primero?`<div class="ch-de">${_chEsc(m.autor_nombre||_chNombre(m.autor))}</div>`:'';
  if(m.eliminado){
    const ver=_chSoyAdmin()?` <button type="button" class="ch-vero" onclick="_chVerOriginal(${m.id})">Ver original</button>`:'';
    return`<div class="ch-m${yo?' yo':''}" data-id="${m.id}">${nom}<div class="ch-b ch-elim">🚫 Mensaje eliminado${ver}</div>${ultimo?`<div class="ch-meta"><time>${_chHora(m.creado)}</time></div>`:''}</div>`;
  }
  if(sistema&&m.registro&&m.registro.tipo==='aviso')return`<div class="ch-m ch-m-sis" data-id="${m.id}">${_chAvisoHtml(m)}<div class="ch-meta"><time>${_chHora(m.creado)}</time>${_chAccionesHtml(m)}</div></div>`;
  const est=_chEstado(m);
  const meta=ultimo?`<div class="ch-meta">${_chAccionesHtml(m)}<time>${_chHora(m.creado)}</time>${est?`<span class="ch-est ${est}">${est==='leido'?'✓✓ Leído':'✓✓ Enviado'}</span>`:''}</div>`:`<div class="ch-meta ch-meta-h">${_chAccionesHtml(m)}</div>`;
  const cuerpo=(m.texto||m.responde)?`<div class="ch-b${_chMeMenciona(m)?' ch-b-at':''}">${_chCitaHtml(m)}${m.texto?_chTexto(m,q):''}</div>`:'';
  return`<div class="ch-m${yo?' yo':''}${primero?'':' junto'}" data-id="${m.id}">${nom}${cuerpo}${m.registro?_chRegHtml(m.registro):''}${_chAdjHtml(m)}${meta}</div>`;
}
function _chAccionesHtml(m){
  if(m.eliminado||m.pend)return'';
  const r=_chSoloLectura(_chSalaDe(m))?'':`<button type="button" class="ch-acc-m" onclick="_chResponder(${m.id})" title="Responder citando" aria-label="Responder citando">↩</button>`;
  const d=_chPuedeQuitar(m)?`<button type="button" class="ch-acc-m" onclick="_chQuitarMsg(${m.id})" title="Quitar mensaje" aria-label="Quitar mensaje">🗑</button>`:'';
  return r+d;
}
function _chMsgsHtml(sala){
  const q=_chBuscarConv.trim().toLowerCase();
  let L=_chDeSala(sala);
  if(q)L=L.filter(m=>!m.eliminado&&[m.texto,m.adj_nombre,m.registro&&m.registro.titulo].some(x=>String(x||'').toLowerCase().includes(q)));
  const nb=document.getElementById('chBuscarN');if(nb)nb.textContent=q?`${L.length} resultado${L.length!==1?'s':''}`:'';
  if(!q)L=L.concat(_chCola.filter(x=>x.sala===sala).map(x=>({...x.vista,pend:true,cid:x.cid,estado:x.estado,error:x.error})));
  if(!L.length)return`<div class="ch-vacio">${q?'Ningún mensaje coincide con la búsqueda.':sala===_CH_AVISOS?'Aún no hay avisos del sistema.':_chEsCanal(sala)?'Aún no hay mensajes en este canal. Escribe el primero.':'Aún no hay mensajes. Escribe para empezar la conversación.'}</div>`;
  const mas=!q&&!_chTodo&&!_chFin.has(sala);
  let h=mas?`<button type="button" class="ch-mas" onclick="_chAnteriores()">Ver mensajes anteriores</button>`:'',dia='';
  L.forEach((m,i)=>{
    const d=_chDiaClave(m.creado);
    if(d!==dia){dia=d;h+=`<div class="ch-dia"><span>${_chDiaEtq(m.creado)}</span></div>`;}
    h+=_chBloqueMsg(m,q,i,L,sala);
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
  q=_chEsCanal(sala)?q.eq('canal',sala):q.or(`and(autor.eq.${_chUid},para.eq.${sala}),and(autor.eq.${sala},para.eq.${_chUid})`);
  const{data,error}=await q;
  if(error){toast('No se pudieron traer los anteriores: '+error.message,true);return;}
  (data||[]).filter(_chMio).forEach(m=>_chMsgs.set(+m.id,{...m,id:+m.id}));
  if((data||[]).length<_CH_PAGINA)_chFin.add(sala);
  const c=document.getElementById('chMsgs'),alto=c?c.scrollHeight:0;
  _chPintarMsgs(false);
  if(c)c.scrollTop=c.scrollHeight-alto;
  _chPintarFicha();
}

// ── #Avisos GDAR ───────────────────────────────────────────────────────────
function _chAvisoHtml(m){
  const r=m.registro||{},N=(typeof _AV_NIVEL!=='undefined'&&_AV_NIVEL[r.nivel])||{c:'#94a3b8',t:r.nivel||'Aviso'};
  const ir=r.modulo&&(typeof _avPuedeVer!=='function'||_avPuedeVer(r.modulo))?`<button type="button" class="ch-reg-ir" onclick="_chIrModulo('${_chEsc(r.modulo)}')">Abrir en GDAR ›</button>`:'';
  return`<div class="ch-aviso" style="border-color:${N.c}"><span class="ch-aviso-n" style="color:${N.c}">${_chEsc(N.t)}</span><b>${_chEsc(r.titulo||m.texto||'')}</b>${r.detalle?`<small>${_chEsc(r.detalle)}</small>`:''}${ir}</div>`;
}
function _chIrModulo(mod){_chCerrar();if(mod&&typeof setPage==='function')setPage(mod);}

// ── Registros de GDAR como tarjeta ─────────────────────────────────────────
// Se guarda una foto de los datos al enviar; al mostrarla, si el registro
// está cargado en GDAR, se ven los datos ACTUALES.
const _CH_REG={
  parte:{l:'Parte de equipo',ico:'🚜',modulo:'reporteEquipos',tabla:()=>DB.partes||[],
    buscar:r=>[_chEqCod(r.eqId),r.fecha,r.turno,r.areaT,r.act].join(' '),
    orden:(a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))||b.id-a.id,
    foto:r=>{const h=+r.ef>0?+r.ef:Math.max(0,(+r.hrFin||0)-(+r.hrIni||0));
      return{titulo:`${_chEqCod(r.eqId)} · ${_chFechaCorta(r.fecha)} · ${r.turno||''}`.trim(),
        datos:[['Horas',h?h.toFixed(1)+' h':'—'],['Horómetro',r.hrIni!=null&&r.hrFin!=null?`${r.hrIni} → ${r.hrFin}`:'—'],['Condición',r.condicion||'—'],['Área',r.areaT||'—'],['Actividad',r.act||'—'],['Obs.',r.observaciones||'—']]};}},
  requerimiento:{l:'Requerimiento',ico:'📋',modulo:'requerimientos',tabla:()=>DB.requerimientos||[],
    buscar:r=>[r.num,r.solicitante,r.area,r.est,r.proyecto].join(' '),
    orden:(a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))||b.id-a.id,
    foto:r=>({titulo:`RQ ${r.num||r.id} · ${r.area||''}`.trim(),
      datos:[['Fecha',_chFechaCorta(r.fecha)],['Solicitante',r.solicitante||'—'],['Prioridad',r.prioridad||'—'],['Estado',r.est||'—'],['Entrega',_chFechaCorta(r.fechaEnt)||'—'],['Obs.',r.obs||'—']]})},
  equipo:{l:'Equipo',ico:'🛠',modulo:'masterEquipos',tabla:()=>DB.equipos||[],
    buscar:r=>[r.codigo,r.nombre,r.tipo,r.sub,r.placa,r.marca].join(' '),
    orden:(a,b)=>String(a.codigo||'').localeCompare(String(b.codigo||''),'es'),
    foto:r=>({titulo:`${r.codigo||''} · ${r.nombre||r.sub||r.tipo||''}`.trim(),
      datos:[['Tipo',[r.tipo,r.sub].filter(Boolean).join(' · ')||'—'],['Estado',r.status||r.est||'—'],['Horómetro',r.hr!=null&&r.hr!==''?r.hr:'—'],['Ubicación',r.ubicacion||'—'],['Placa',r.placa||'—']]})}
};
function _chEqCod(id){const e=typeof DB!=='undefined'&&(DB.equipos||[]).find(x=>+x.id===+id);return e?e.codigo:'Equipo '+(id||'');}
function _chFechaCorta(f){const s=String(f||'').slice(0,10);return/^\d{4}-\d\d-\d\d$/.test(s)?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';}
function _chRegVivo(reg){
  const T=_CH_REG[reg&&reg.tipo];if(!T||typeof DB==='undefined')return null;
  const r=T.tabla().find(x=>+x.id===+reg.id);
  return r?T.foto(r):null;
}
function _chRegHtml(reg){
  if(!reg||reg.tipo==='aviso')return'';
  const T=_CH_REG[reg.tipo]||{l:'Registro',ico:'🗂'},vivo=_chRegVivo(reg),d=vivo||reg;
  const puede=T.modulo&&(typeof _avPuedeVer!=='function'||_avPuedeVer(T.modulo));
  const filas=(d.datos||[]).filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${_chEsc(k)}</dt><dd>${_chEsc(String(v).slice(0,140))}</dd>`).join('');
  return`<div class="ch-reg"><div class="ch-reg-cab"><span>${T.ico} ${_chEsc(T.l)}</span><small class="${vivo?'vivo':''}">${vivo?'● Datos actuales':'Datos al enviar'}</small></div>
    <b class="ch-reg-tit">${_chEsc(d.titulo||'')}</b>${filas?`<dl>${filas}</dl>`:''}
    ${puede?`<button type="button" class="ch-reg-ir" onclick="_chIrRegistro('${_chEsc(reg.tipo)}',${+reg.id})">Abrir en GDAR ›</button>`:''}</div>`;
}
// Abre el módulo; un parte abre Reporte de Equipos filtrado por su equipo
function _chIrRegistro(tipo,id){
  const T=_CH_REG[tipo];if(!T)return;
  _chCerrar();
  if(tipo==='parte'&&typeof DB!=='undefined'&&typeof _reqEqId!=='undefined'){
    const r=(DB.partes||[]).find(x=>+x.id===+id);
    if(r){_reqTipo=null;_reqSub=null;_reqEqId=+r.eqId;}
  }
  if(typeof setPage==='function')setPage(T.modulo);
}
// Elegir el registro
let _chRegTipo='parte',_chRegQ='';
function _chAbrirRegistros(){
  _chCerrarModal();
  const m=document.createElement('div');m.id='chModal';m.className='ch-modal';
  m.setAttribute('role','dialog');m.setAttribute('aria-label','Adjuntar un registro de GDAR');
  m.innerHTML=`<div class="ch-modal-c"><div class="ch-modal-h"><b>🗂 Adjuntar un registro de GDAR</b><button type="button" class="ch-ico" onclick="_chCerrarModal()" aria-label="Cerrar">✕</button></div>
    <div class="ch-tabs ch-tabs-reg" role="tablist">${Object.entries(_CH_REG).map(([k,v])=>`<button type="button" role="tab" class="ch-tab" data-rt="${k}" aria-selected="${_chRegTipo===k}" onclick="_chRegTipo='${k}';_chPintarRegLista()">${v.ico} ${v.l}</button>`).join('')}</div>
    <input id="chRegQ" class="ch-reg-q" type="search" placeholder="Buscar…" value="${_chEsc(_chRegQ)}" oninput="_chRegQ=this.value;_chPintarRegLista()" aria-label="Buscar registro">
    <div id="chRegLista" class="ch-reg-lista"></div></div>`;
  m.onclick=e=>{if(e.target===m)_chCerrarModal();};
  const p=document.getElementById('chPanel');(p&&p.appendChild?p:document.body).appendChild(m);
  _chPintarRegLista();
  const i=document.getElementById('chRegQ');if(i&&i.focus)i.focus();
}
function _chRegCandidatos(){
  const T=_CH_REG[_chRegTipo],q=_chRegQ.trim().toLowerCase();
  return T.tabla().filter(r=>!q||T.buscar(r).toLowerCase().includes(q)).sort(T.orden).slice(0,40);
}
function _chPintarRegLista(){
  document.querySelectorAll('#chModal [data-rt]').forEach(b=>b.setAttribute('aria-selected',String(b.getAttribute('data-rt')===_chRegTipo)));
  const c=document.getElementById('chRegLista');if(!c)return;
  const T=_CH_REG[_chRegTipo],L=_chRegCandidatos();
  c.innerHTML=L.length?L.map(r=>{const f=T.foto(r);return`<button type="button" class="ch-reg-op" onclick="_chElegirRegistro(${+r.id})"><b>${_chEsc(f.titulo)}</b><small>${_chEsc(f.datos.slice(0,3).map(([k,v])=>k+': '+v).join(' · '))}</small></button>`;}).join('')
    :`<div class="ch-vacio">${T.tabla().length?'Ningún registro coincide.':'No hay registros cargados de este tipo.'}</div>`;
}
function _chElegirRegistro(id){
  const T=_CH_REG[_chRegTipo],r=T.tabla().find(x=>+x.id===+id);if(!r)return;
  const f=T.foto(r);
  _chRegistro={tipo:_chRegTipo,id:+r.id,titulo:f.titulo,datos:f.datos,modulo:T.modulo};
  _chCerrarModal();_chPintarAdjSel();
  const t=document.getElementById('chTxt');if(t&&t.focus)t.focus();
}
function _chCerrarModal(){const m=document.getElementById('chModal');if(m)m.remove();}

// ── Ficha (columna derecha) ────────────────────────────────────────────────
function _chPintarFicha(){
  const c=document.getElementById('chFicha');if(!c||!_chFicha)return;
  const sala=_chSala,canal=_chEsCanal(sala),u=canal?null:_chUser(sala),a=u?_chArea(u):null,e=u?_chEstadoRoster(u):null,can=canal?_chCanalDe(sala):null;
  let cab;
  if(canal){
    const ar=can&&Array.isArray(can.areas)&&can.areas.length?can.areas.map(k=>(typeof AREAS!=='undefined'&&AREAS[k]?AREAS[k].label:k)).join(', '):'Todos los usuarios';
    cab=`${_chAvCanal(sala,true)}<h3>${_chEsc(can?can.nombre:'General')}</h3><small>${_chEsc((can&&can.descripcion)||'')}</small><span class="ch-area">${_chEsc(ar)}</span>${can&&can.solo_lectura?'<span class="ch-area">Solo lectura</span>':''}`;
  }else{
    cab=`${_chAvatar(sala,true)}<h3>${_chEsc(u?u.nombre||u.codigo:'Usuario')}</h3><small>${_chEsc((u&&u.cargo)||'')}</small>${a?`<span class="ch-area" style="color:${a.color};border-color:${a.color}66">${_chEsc(a.label)}</span>`:''}${e?`<span class="ch-roster ${e.k}"><i class="ch-pt ${e.k}"></i>${_chEsc(e.t)}</span>`:''}`;
  }
  const L=_chDeSala(sala),adj=L.filter(m=>m.adj_path&&!m.eliminado).reverse(),regs=L.filter(m=>m.registro&&m.registro.tipo!=='aviso'&&!m.eliminado).reverse();
  const arch=adj.length?adj.slice(0,30).map(m=>`<button type="button" class="ch-arch" onclick="${String(m.adj_tipo||'').startsWith('image/')?'_chVer':'_chAbrirAdj'}(${m.id})"><span class="ch-archico">${String(m.adj_tipo||'')==='application/pdf'?'PDF':'IMG'}</span><span><b>${_chEsc(m.adj_nombre||'archivo')}</b><small>${_chEsc(_chDiaEtq(m.creado).split(' · ')[0])}, ${_chHora(m.creado)}${m.adj_tam?' · '+_chTam(m.adj_tam):''}</small></span></button>`).join('')
    :'<p class="ch-nada">Aún no se compartieron archivos.</p>';
  const rg=regs.length?`<h4>Registros compartidos · ${regs.length}</h4><div class="ch-archs">${regs.slice(0,20).map(m=>`<button type="button" class="ch-arch" onclick="_chIrMensaje(${m.id})"><span class="ch-archico">${(_CH_REG[m.registro.tipo]||{ico:'🗂'}).ico}</span><span><b>${_chEsc(m.registro.titulo||'')}</b><small>${_chEsc((_CH_REG[m.registro.tipo]||{l:'Registro'}).l)}</small></span></button>`).join('')}</div>`:'';
  const sil=_chSilenciada(sala),fij=_chFijada(sala);
  const adm=canal&&_chSoyAdmin()&&can&&![_CH_GENERAL,_CH_AVISOS].includes(can.id)
    ?`<button type="button" class="ch-opc" onclick="_chFormCanal('${_chEsc(can.id)}')">✎ Editar canal</button><button type="button" class="ch-opc" onclick="_chArchivarCanal('${_chEsc(can.id)}')">🗄 Archivar canal</button>`:'';
  c.innerHTML=`<div class="ch-fcab">${cab}</div>
    <h4>Archivos compartidos${adj.length?` · ${adj.length}`:''}</h4><div class="ch-archs">${arch}</div>${rg}
    <h4>Acciones</h4>
    <button type="button" class="ch-opc" aria-pressed="${sil}" onclick="_chAlternar('mute','${_chEsc(sala)}')">${sil?'🔔 Quitar silencio':'🔕 Silenciar conversación'}</button>
    <button type="button" class="ch-opc" aria-pressed="${fij}" onclick="_chAlternar('pin','${_chEsc(sala)}')">${fij?'📌 Quitar de arriba':'📌 Fijar arriba'}</button>
    <button type="button" class="ch-opc" onclick="_chExportar()">⬇ Exportar conversación</button>${adm}
    <p class="ch-traza">Los mensajes no se borran: al quitarlos queda la marca "Mensaje eliminado" y el original se guarda como evidencia.</p>`;
}
function _chExportar(){
  const sala=_chSala,L=_chDeSala(sala);
  if(!L.length){toast('No hay mensajes para exportar',true);return;}
  if(typeof XLSX==='undefined'){toast('No se pudo cargar el generador de Excel',true);return;}
  const tit=_chEsCanal(sala)?'Canal #'+_chTituloSala(sala):'Conversación con '+_chNombre(sala);
  const A=[[tit+' · exportado '+new Date().toLocaleString('es-PE')],[],['N°','FECHA','HORA','DE','MENSAJE','RESPONDE A','ARCHIVO / REGISTRO','ESTADO']];
  L.forEach(m=>{const d=new Date(m.creado);A.push([m.id,_chP2(d.getDate())+'/'+_chP2(d.getMonth()+1)+'/'+d.getFullYear(),_chHora(m.creado),
    m.autor===_chUid?'Yo':(m.autor_nombre||(m.autor?_chNombre(m.autor):'GDAR')),m.texto||(m.registro&&m.registro.tipo==='aviso'?m.registro.titulo||'':''),m.responde?'N° '+m.responde:'',
    m.adj_nombre||(m.registro&&m.registro.tipo!=='aviso'?((_CH_REG[m.registro.tipo]||{l:'Registro'}).l+': '+(m.registro.titulo||'')):''),m.eliminado?'Eliminado '+_chFechaCorta(m.eliminado):''])});
  const ws=XLSX.utils.aoa_to_sheet(A);ws['!cols']=[{wch:7},{wch:12},{wch:7},{wch:28},{wch:70},{wch:11},{wch:40},{wch:20}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Chat');
  XLSX.writeFile(wb,'Chat_'+_chTituloSala(sala).replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_+|_+$/g,'')+'_'+_chDiaClave(new Date().toISOString())+'.xlsx');
  toast('✓ Conversación exportada');
}

// ── Canales: crear, editar, archivar (administrador) ──────────────────────
function _chSlug(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);}
function _chFormCanal(id){
  if(!_chSoyAdmin())return;
  const c=id?_chCanalDe(id):null;
  _chCerrarModal();
  const m=document.createElement('div');m.id='chModal';m.className='ch-modal';
  m.setAttribute('role','dialog');m.setAttribute('aria-label',c?'Editar canal':'Nuevo canal');
  const areas=typeof AREAS!=='undefined'?Object.entries(AREAS):[];
  m.innerHTML=`<div class="ch-modal-c"><div class="ch-modal-h"><b>${c?'✎ Editar canal':'＋ Nuevo canal'}</b><button type="button" class="ch-ico" onclick="_chCerrarModal()" aria-label="Cerrar">✕</button></div>
    <label class="ch-campo">Nombre<input id="chCanNom" maxlength="40" value="${_chEsc(c?c.nombre:'')}" placeholder="Ej.: R3-Contrafuerte"></label>
    <label class="ch-campo">Descripción<input id="chCanDes" maxlength="120" value="${_chEsc(c?c.descripcion||'':'')}" placeholder="Para qué es el canal"></label>
    <fieldset class="ch-campo"><legend>Lo ven estas áreas <small>(ninguna marcada = todos)</small></legend><div class="ch-areas">${areas.map(([k,a])=>`<label><input type="checkbox" class="chCanArea" value="${_chEsc(k)}"${c&&(c.areas||[]).includes(k)?' checked':''}> <i style="background:${a.color}"></i>${_chEsc(a.label)}</label>`).join('')}</div></fieldset>
    <label class="ch-check"><input type="checkbox" id="chCanRO"${c&&c.solo_lectura?' checked':''}> Solo lectura (solo el sistema publica)</label>
    <div class="ch-modal-b"><button type="button" class="ch-opc" onclick="_chCerrarModal()">Cancelar</button><button type="button" class="ch-enviar" onclick="_chGuardarCanal(${c?`'${_chEsc(c.id)}'`:'null'})">${c?'Guardar cambios':'Crear canal'}</button></div></div>`;
  m.onclick=e=>{if(e.target===m)_chCerrarModal();};
  const p=document.getElementById('chPanel');(p&&p.appendChild?p:document.body).appendChild(m);
}
async function _chGuardarCanal(id){
  const v=k=>{const e=document.getElementById(k);return e?String(e.value||'').trim():'';};
  const nombre=v('chCanNom');
  if(nombre.length<2){toast('Escribe un nombre de al menos 2 letras',true);return;}
  const areas=[...document.querySelectorAll('.chCanArea')].filter(x=>x.checked).map(x=>x.value);
  const ro=!!(document.getElementById('chCanRO')||{}).checked;
  const fila={nombre,descripcion:v('chCanDes')||null,areas:areas.length?areas:null,solo_lectura:ro};
  let r;
  if(id)r=await supa.from(_CH_CAN).update(fila).eq('id',id).select().single();
  else{
    const slug=_chSlug(nombre);
    if(slug.length<2){toast('El nombre necesita letras o números',true);return;}
    if(_chCanalDe(slug)){toast('Ya existe un canal con ese nombre',true);return;}
    r=await supa.from(_CH_CAN).insert({...fila,id:slug,orden:100}).select().single();
  }
  if(r.error){toast('No se guardó el canal: '+r.error.message,true);return;}
  const i=_chCanales.findIndex(c=>c.id===r.data.id);
  if(i>=0)_chCanales[i]=r.data;else _chCanales.push(r.data);
  _chCerrarModal();toast(id?'✓ Canal actualizado':'✓ Canal #'+r.data.nombre+' creado');
  _chAbrirSala(r.data.id);
}
async function _chArchivarCanal(id){
  const c=_chCanalDe(id);if(!c||!_chSoyAdmin())return;
  if(!confirm(`¿Archivar el canal #${c.nombre}?\n\nDeja de verse en la lista; sus mensajes se conservan.`))return;
  const{error}=await supa.from(_CH_CAN).update({activo:false}).eq('id',id);
  if(error){toast('No se pudo archivar: '+error.message,true);return;}
  c.activo=false;toast('Canal archivado');_chAbrirSala(_CH_GENERAL);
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
  const w=window.open('','_blank');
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

// Comprime fotos y capturas grandes antes de subirlas (señal débil en obra)
async function _chComprimir(f){
  try{
    if(!/^image\/(png|jpeg|webp)$/.test(f.type)||typeof createImageBitmap!=='function')return f;
    const bmp=await createImageBitmap(f),lado=Math.max(bmp.width,bmp.height);
    if(f.size<_CH_IMG_MIN&&lado<=_CH_IMG_LADO){if(bmp.close)bmp.close();return f;}
    const k=Math.min(1,_CH_IMG_LADO/lado),cv=document.createElement('canvas');
    cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(bmp,0,0,cv.width,cv.height);
    if(bmp.close)bmp.close();
    const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.82));
    if(!blob||blob.size>=f.size)return f;
    return new File([blob],String(f.name).replace(/\.[a-z0-9]+$/i,'')+'.jpg',{type:'image/jpeg'});
  }catch(e){return f;}
}
async function _chElegir(f){
  if(!f)return;
  if(!_CH_TIPOS.includes(f.type)){toast('Solo se pueden enviar imágenes (PNG, JPG, WEBP, GIF) o PDF',true);return;}
  const c=await _chComprimir(f);
  if(c.size>_CH_MAX_BYTES){toast(`El archivo pesa ${_chTam(c.size)}: el máximo es 10 MB`,true);return;}
  _chArchivo=c;_chArchivo._orig=f.size;_chPintarAdjSel();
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
  if(f)return _chElegir(f);
}
function _chPintarAdjSel(){
  const c=document.getElementById('chAdjSel');if(!c)return;
  let h='';
  if(_chArchivo){
    const red=_chArchivo._orig&&_chArchivo._orig>_chArchivo.size?` <em>(comprimida de ${_chTam(_chArchivo._orig)})</em>`:'';
    h+=`<div class="ch-adjfila"><span class="ch-archico">${_chArchivo.type==='application/pdf'?'PDF':'IMG'}</span><span class="ch-cnom">${_chEsc(_chArchivo.name)}</span><small>${_chTam(_chArchivo.size)}${red}</small><button type="button" onclick="_chArchivo=null;_chPintarAdjSel()" aria-label="Quitar archivo" title="Quitar">✕</button></div>`;
  }
  if(_chRegistro)h+=`<div class="ch-adjfila"><span class="ch-archico">${(_CH_REG[_chRegistro.tipo]||{ico:'🗂'}).ico}</span><span class="ch-cnom">${_chEsc(_chRegistro.titulo)}</span><small>${_chEsc((_CH_REG[_chRegistro.tipo]||{l:''}).l)}</small><button type="button" onclick="_chRegistro=null;_chPintarAdjSel()" aria-label="Quitar registro" title="Quitar">✕</button></div>`;
  c.hidden=!h;c.innerHTML=h;
}

// ── Responder citando ──────────────────────────────────────────────────────
function _chResponder(id){
  const m=_chMsgs.get(+id);if(!m||m.eliminado)return;
  _chResp=+id;_chPintarResp();
  const t=document.getElementById('chTxt');if(t&&t.focus)t.focus();
}
function _chPintarResp(){
  const c=document.getElementById('chResp');if(!c)return;
  const m=_chResp!=null?_chMsgs.get(_chResp):null;
  if(!m){_chResp=null;c.hidden=true;c.innerHTML='';return;}
  c.hidden=false;
  c.innerHTML=`<span>↩ Respondiendo a <b>${_chEsc(m.autor===_chUid?'ti':(m.autor_nombre||_chNombre(m.autor)))}</b>: ${_chEsc(String(m.texto||m.adj_nombre||(m.registro&&m.registro.titulo)||'').replace(/\s+/g,' ').slice(0,90))}</span><button type="button" onclick="_chResp=null;_chPintarResp()" aria-label="No responder" title="Quitar">✕</button>`;
}

// ── @menciones ─────────────────────────────────────────────────────────────
// Se escribe "@" y se elige de la lista; el nombre queda como "@Nombre Apellido"
function _chNombreMencion(id){
  const p=String(_chNombre(id)).replace(/[<>]/g,'').trim().split(/\s+/);
  return p.slice(0,2).join(' ');
}
function _chCandidatosMencion(q){
  const s=_chSala,canal=_chEsCanal(s);
  q=String(q||'').toLowerCase();
  return _chUsers.filter(u=>u.id!==_chUid&&(canal?_chVeCanal(u,s):u.id===s))
    .filter(u=>!q||_chNombreMencion(u.id).toLowerCase().split(/\s+/).some(w=>w.startsWith(q))||String(u.nombre||'').toLowerCase().includes(q))
    .slice(0,7);
}
function _chEscribe(ta){
  const pos=ta.selectionStart==null?ta.value.length:ta.selectionStart;
  const m=/(^|\s)@([\p{L}]{0,20})$/u.exec(ta.value.slice(0,pos));
  if(!m){if(_chMenc){_chMenc=null;_chPintarMenc();}return;}
  const L=_chCandidatosMencion(m[2]);
  _chMenc=L.length?{desde:pos-m[2].length-1,hasta:pos,L,i:0}:null;
  _chPintarMenc();
}
function _chPintarMenc(){
  const c=document.getElementById('chMenc');if(!c)return;
  if(!_chMenc){c.hidden=true;c.innerHTML='';return;}
  c.hidden=false;
  c.innerHTML=_chMenc.L.map((u,i)=>`<button type="button" role="option" aria-selected="${i===_chMenc.i}" class="ch-menc-op${i===_chMenc.i?' act':''}" onmousedown="event.preventDefault();_chPonerMencion(${i})">${_chAvatar(u.id)}<span><b>${_chEsc(_chNombreMencion(u.id))}</b><small>${_chEsc(u.cargo||'')}</small></span></button>`).join('');
}
function _chPonerMencion(i){
  const ta=document.getElementById('chTxt');if(!ta||!_chMenc)return;
  const u=_chMenc.L[i];if(!u)return;
  const ins='@'+_chNombreMencion(u.id)+' ';
  ta.value=ta.value.slice(0,_chMenc.desde)+ins+ta.value.slice(_chMenc.hasta);
  const p=_chMenc.desde+ins.length;
  if(ta.setSelectionRange)ta.setSelectionRange(p,p);
  _chMenc=null;_chPintarMenc();if(ta.focus)ta.focus();
}
// Al enviar: quiénes quedaron mencionados en el texto
function _chMencionados(texto){
  return _chUsers.filter(u=>u.id!==_chUid&&String(texto).includes('@'+_chNombreMencion(u.id))).map(u=>u.id);
}

// ── Enviar: cola que aguanta la mala señal ─────────────────────────────────
function _chTecla(e){
  if(_chMenc){
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=_chMenc.L.length;_chMenc.i=(_chMenc.i+(e.key==='ArrowDown'?1:n-1))%n;_chPintarMenc();return;}
    if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();_chPonerMencion(_chMenc.i);return;}
  }
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();_chEnviar();}
}
function _chNombreArchivo(n){return String(n||'archivo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-80);}
function _chNuevoId(){
  if(typeof crypto!=='undefined'&&crypto.randomUUID)return crypto.randomUUID();
  return'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);});
}
const _chClaveCola=()=>'gdar_chat_cola_'+_chUid;
// Solo se guardan en el navegador los envíos sin archivo (un archivo no cabe);
// los que llevan archivo esperan en memoria mientras la página siga abierta.
function _chColaGuardar(){try{localStorage.setItem(_chClaveCola(),JSON.stringify(_chCola.filter(x=>!x.archivo).map(({archivo,...x})=>x)));}catch(e){}}
function _chColaCargar(){try{_chCola=(JSON.parse(localStorage.getItem(_chClaveCola()))||[]).map(x=>({...x,estado:x.estado==='error'?'error':'pend'}));}catch(e){_chCola=[];}}
const _chSinRed=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
// ¿Falla de conexión (se reintenta) o rechazo de la base (no tiene sentido reintentar)?
function _chEsDeRed(e){
  if(!e)return false;
  if(_chSinRed())return true;
  const s=String(e.message||e.details||e)+' '+(e.code||'')+' '+(e.status||'');
  if(/23505|42501|23514|PGRST/.test(s))return false;
  return/fetch|network|timeout|timed out|load failed|conexi|ECONN|abort|\b5\d\d\b/i.test(s);
}
async function _chEnviar(){
  if(!_chListo||_chSoloLectura(_chSala))return;
  const ta=document.getElementById('chTxt'),texto=(ta&&ta.value||'').trim(),f=_chArchivo,reg=_chRegistro;
  if(!texto&&!f&&!reg)return;
  if(texto.length>_CH_MAX_TXT){toast(`El mensaje es muy largo: máximo ${_CH_MAX_TXT} caracteres`,true);return;}
  const cid=_chNuevoId(),canal=_chEsCanal(_chSala),menc=texto?_chMencionados(texto):[];
  const fila={cliente_id:cid,canal:canal?_chSala:null,para:canal?null:_chSala,texto:texto||null,
    responde:_chResp||null,menciones:menc.length?menc:null,registro:reg||null};
  const vista={...fila,id:Number.MAX_SAFE_INTEGER-_chCola.length,autor:_chUid,creado:new Date().toISOString(),
    adj_nombre:f?f.name:null,adj_tipo:f?f.type:null,adj_tam:f?f.size:null};
  _chCola.push({cid,sala:_chSala,fila,archivo:f||null,vista,estado:'pend',intentos:0});
  _chColaGuardar();
  if(ta){ta.value='';if(ta.focus)ta.focus();}
  _chArchivo=null;_chRegistro=null;_chResp=null;_chMenc=null;
  _chPintarAdjSel();_chPintarResp();_chPintarMenc();_chPintarMsgs(true);
  await _chProcesarCola();
}
function _chAlVolver(){_chPintarRed();if(_chCola.length)_chProcesarCola();}
function _chProgramarCola(ms){clearTimeout(_chColaT);_chColaT=setTimeout(()=>_chProcesarCola(),ms);}
async function _chProcesarCola(){
  if(_chColaCorriendo||!_chListo)return;
  _chColaCorriendo=true;
  let espera=0;
  try{
    for(const it of _chCola.slice()){
      if(it.estado==='error'||!_chCola.includes(it))continue;
      if(_chSinRed()){espera=15000;break;}
      it.intentos++;it.estado='enviando';_chRefrescarPend();
      const r=await _chEnviarUno(it);
      if(r==='ok'){_chCola=_chCola.filter(x=>x!==it);_chColaGuardar();}
      else if(r==='red'){it.estado='pend';espera=Math.min(60000,Math.max(15000,5000*it.intentos));break;}
      else{it.estado='error';it.error=r;_chColaGuardar();}
    }
  }finally{_chColaCorriendo=false;}
  _chRefrescarPend();
  if(espera&&_chCola.some(x=>x.estado!=='error'))_chProgramarCola(espera);
}
// 'ok' · 'red' (reintentar) · texto del error (no se reintenta solo)
async function _chEnviarUno(it){
  const fila={...it.fila};
  try{
    if(it.archivo){
      const f=it.archivo,path=_chUid+'/'+it.cid+'_'+_chNombreArchivo(f.name);
      const{error}=await supa.storage.from(_CH_BUCKET).upload(path,f,{contentType:f.type,upsert:false});
      // "ya existe" = se subió en un intento anterior: sirve igual
      if(error&&!/exist|duplicate|409/i.test(String(error.message||'')+' '+(error.statusCode||'')))return _chEsDeRed(error)?'red':'No se pudo subir el archivo: '+error.message;
      Object.assign(fila,{adj_path:path,adj_nombre:f.name,adj_tipo:f.type,adj_tam:f.size});
    }
    const{data,error}=await supa.from(_CH_TABLA).insert(fila).select().single();
    if(!error){_chCola=_chCola.filter(x=>x!==it);_chLlega(data,false);_chMarcar(it.sala);return'ok';}
    // Ya estaba guardado (la respuesta anterior se perdió con la señal)
    if(String(error.code)==='23505'){
      const{data:ya}=await supa.from(_CH_TABLA).select('*').eq('cliente_id',it.cid).limit(1);
      _chCola=_chCola.filter(x=>x!==it);
      if(ya&&ya[0])_chLlega(ya[0],false);
      return'ok';
    }
    if(_chEsDeRed(error))return'red';
    if(fila.adj_path)try{await supa.storage.from(_CH_BUCKET).remove([fila.adj_path]);}catch(e){}
    return error.message||'error';
  }catch(e){return _chEsDeRed(e)||!e||!e.code?'red':(e.message||'error');}
}
function _chRefrescarPend(){if(_chAbierto)_chPintarMsgs(false);_chPintarRed();}
function _chBloquePend(m){
  const est=m.estado==='error'?`<span class="ch-est err">✕ No se envió: ${_chEsc(m.error||'')}</span> <button type="button" class="ch-vero" onclick="_chReintentar('${_chEsc(m.cid)}')">Reintentar</button> <button type="button" class="ch-vero" onclick="_chDescartar('${_chEsc(m.cid)}')">Descartar</button>`
    :_chSinRed()?'<span class="ch-est pend">⚠ Sin señal · se enviará al volver la conexión</span>'
    :'<span class="ch-est pend">⏳ Enviando…</span>';
  const adj=m.adj_nombre?`<div class="ch-card"><div class="ch-cpie"><span class="ch-cnom">${m.adj_tipo==='application/pdf'?'📄':'🖼'} ${_chEsc(m.adj_nombre)}</span><small>${m.adj_tam?_chTam(m.adj_tam):''}</small></div></div>`:'';
  return`<div class="ch-m yo ch-pend" data-cid="${_chEsc(m.cid)}">${m.texto||m.responde?`<div class="ch-b">${_chCitaHtml(m)}${m.texto?_chTexto(m,''):''}</div>`:''}${m.registro?_chRegHtml(m.registro):''}${adj}<div class="ch-meta">${est}</div></div>`;
}
function _chReintentar(cid){const it=_chCola.find(x=>x.cid===cid);if(!it)return;it.estado='pend';it.error=null;it.intentos=0;_chProcesarCola();}
function _chDescartar(cid){_chCola=_chCola.filter(x=>x.cid!==cid);_chColaGuardar();_chRefrescarPend();}
function _chPintarRed(){
  const c=document.getElementById('chRed');if(!c)return;
  const n=_chCola.filter(x=>x.estado!=='error').length;
  if(!_chSinRed()&&!n){c.hidden=true;c.textContent='';return;}
  c.hidden=false;
  c.textContent=_chSinRed()?`Sin conexión${n?` · ${n} mensaje${n>1?'s':''} en espera: se enviarán solos al volver la señal`:''}`:`Enviando ${n} mensaje${n>1?'s':''} en espera…`;
}

// ── Quitar (sin borrar) ────────────────────────────────────────────────────
function _chPuedeQuitar(m){return!m.eliminado&&!!m.id&&!m.pend&&!!m.autor&&(m.autor===_chUid||(!!(m.canal||m.para==null)&&_chSoyAdmin()));}
async function _chQuitarMsg(id){
  const m=_chMsgs.get(+id);if(!m||!_chPuedeQuitar(m))return;
  const ajeno=m.autor!==_chUid;
  if(!confirm((ajeno?`¿Quitar el mensaje de ${m.autor_nombre||_chNombre(m.autor)}?`:'¿Quitar este mensaje?')+'\n\nEn la conversación quedará "Mensaje eliminado". El original se guarda como evidencia y solo el administrador puede verlo.'))return;
  const{error}=await supa.rpc('chat_eliminar',{p_id:+id});
  if(error){toast('No se pudo quitar: '+error.message,true);return;}
  _chCambia({id:+id,texto:null,adj_path:null,adj_nombre:null,adj_tipo:null,adj_tam:null,registro:null,menciones:null,eliminado:new Date().toISOString(),eliminado_por:_chUid});
}
async function _chVerOriginal(id){
  if(!_chSoyAdmin())return;
  const{data,error}=await supa.from('chat_eliminados').select('*').eq('mensaje_id',+id).limit(1);
  if(error||!data||!data[0]){toast('No se encontró el original'+(error?': '+error.message:''),true);return;}
  const e=data[0],o=e.mensaje||{};
  alert(`Mensaje original (N° ${id})\n\nDe: ${o.autor_nombre||'—'} · ${o.creado?new Date(o.creado).toLocaleString('es-PE'):''}\nQuitado por: ${e.por_codigo||'—'} · ${new Date(e.en).toLocaleString('es-PE')}\n\n${o.texto||''}${o.adj_nombre?'\n📎 '+o.adj_nombre:''}${o.registro&&o.registro.titulo?'\n🗂 '+o.registro.titulo:''}`);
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
  .ch-nuevocanal{margin:.3rem .2rem;background:transparent;border:1px dashed var(--border);border-radius:9px;color:var(--muted2);font-size:.74rem;padding:.45rem;cursor:pointer}
  .ch-nuevocanal:hover{border-color:var(--ca);color:var(--text)}
  .ch-av{position:relative;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;border:1px solid;font-weight:800;font-size:.7rem;letter-spacing:.02em}
  .ch-av-g{width:64px;height:64px;font-size:1.25rem}
  .ch-av-canal{color:var(--muted2);border-color:var(--border);background:var(--panel);border-radius:9px;font-size:1rem}
  .ch-av-g.ch-av-canal{border-radius:16px;font-size:1.6rem}
  .ch-pt{display:inline-block;width:9px;height:9px;border-radius:50%;border:2px solid var(--panel2);background:#64748b}
  .ch-av .ch-pt{position:absolute;right:-2px;bottom:-2px}
  .ch-av-g .ch-pt{width:14px;height:14px;right:2px;bottom:2px}
  .ch-pt.obra{background:#10b981}.ch-pt.libre{background:#64748b}.ch-pt.otro{background:#f59e0b}.ch-pt.off{background:#ef4444}
  .ch-si{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
  .ch-sl{display:flex;align-items:center;gap:.35rem;min-width:0}
  .ch-sl b{flex:1;font-size:.8rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-sl time{flex:none;font-size:.64rem;color:var(--muted2);font-variant-numeric:tabular-nums}
  .ch-sl small{flex:1;font-size:.7rem;color:var(--muted2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-sl>span[title]{font-size:.62rem;flex:none}
  .ch-sala.nuevo .ch-sl small{color:var(--text);font-weight:600}
  .ch-n{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--ca);color:#fff;font-size:.6rem;font-weight:800;line-height:18px;text-align:center}
  .ch-n-at{background:#f59e0b;color:#111}
  .ch-ley{display:flex;flex-wrap:wrap;gap:.25rem .7rem;padding:.55rem .9rem;border-top:1px solid var(--border);font-size:.62rem;color:var(--muted2)}
  .ch-ley span{display:inline-flex;align-items:center;gap:.3rem}.ch-ley>span>i:not(.ch-pt){width:7px;height:7px;border-radius:50%;display:inline-block}
  .ch-ley .ch-pt{border:0;width:7px;height:7px}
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
  .ch-red{padding:.4rem 1rem;font-size:.72rem;font-weight:600;color:#fbbf24;background:rgba(245,158,11,.1);border-bottom:1px solid rgba(245,158,11,.35)}
  .ch-msgs{flex:1;overflow-y:auto;padding:.8rem 1.1rem 1rem;display:flex;flex-direction:column;gap:.35rem}
  .ch-dia{display:flex;align-items:center;gap:.8rem;margin:.6rem 0 .3rem;color:var(--muted2);font-size:.62rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
  .ch-dia::before,.ch-dia::after{content:"";flex:1;border-top:1px solid var(--border)}
  .ch-m{display:flex;flex-direction:column;align-items:flex-start;max-width:72%;border-radius:12px;transition:background .3s}
  .ch-m.yo{align-self:flex-end;align-items:flex-end}
  .ch-m.junto{margin-top:-.15rem}
  .ch-m.ch-brilla{background:rgba(245,158,11,.18)}
  .ch-m-sis{max-width:86%}
  .ch-de{font-size:.7rem;font-weight:800;color:var(--ca);margin:0 0 .15rem .2rem}
  .ch-b{background:var(--panel2);border:1px solid var(--border);border-radius:12px;padding:.5rem .75rem;font-size:.82rem;line-height:1.45;overflow-wrap:anywhere}
  .ch-m.yo .ch-b{background:var(--cs);border-color:rgba(59,130,246,.5)}
  .ch-b-at{border-color:#f59e0b!important}
  .ch-elim{font-style:italic;color:var(--muted2)}
  .ch-b a{color:#93c5fd}.ch-b mark{background:#f59e0b;color:#111;border-radius:2px}
  .ch-at{color:#93c5fd;font-weight:700}.ch-at.yo{color:#111;background:#f59e0b;border-radius:4px;padding:0 .2rem}
  .ch-cita{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;margin:0 0 .35rem;padding:.3rem .55rem;border:0;border-left:3px solid var(--ca);border-radius:6px;background:rgba(255,255,255,.05);color:var(--text);text-align:left;cursor:pointer;font-size:.72rem}
  .ch-cita b{font-size:.68rem;color:var(--ca)}.ch-cita span{color:var(--muted2);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  .ch-cita:disabled{cursor:default}
  .ch-meta{display:flex;align-items:center;gap:.4rem;margin:.2rem .2rem 0;font-size:.64rem;color:var(--muted2);font-variant-numeric:tabular-nums;flex-wrap:wrap}
  .ch-meta-h{margin:0;min-height:0}
  .ch-est.enviado{color:var(--muted2)}.ch-est.leido{color:#60a5fa;font-weight:700}
  .ch-est.pend{color:#fbbf24}.ch-est.err{color:#f87171;font-weight:600}
  .ch-m.ch-pend{opacity:.85}
  .ch-acc-m{background:transparent;border:0;cursor:pointer;font-size:.72rem;opacity:0;padding:0 .1rem;color:var(--text)}
  .ch-m:hover .ch-acc-m,.ch-acc-m:focus-visible{opacity:.8}
  @media(hover:none){.ch-acc-m{opacity:.6}}
  .ch-vero{background:transparent;border:0;color:#93c5fd;font-size:.68rem;cursor:pointer;text-decoration:underline;padding:0}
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
  .ch-reg{width:min(340px,100%);margin-top:.15rem;border:1px solid var(--ca);border-radius:12px;background:var(--panel2);padding:.55rem .7rem;display:flex;flex-direction:column;gap:.3rem}
  .ch-reg-cab{display:flex;justify-content:space-between;gap:.5rem;font-size:.64rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted2)}
  .ch-reg-cab small{font-weight:600;text-transform:none;letter-spacing:0}.ch-reg-cab small.vivo{color:#34d399}
  .ch-reg-tit{font-size:.84rem}
  .ch-reg dl{display:grid;grid-template-columns:auto 1fr;gap:.12rem .6rem;margin:0;font-size:.72rem}
  .ch-reg dt{color:var(--muted2)}.ch-reg dd{margin:0;overflow-wrap:anywhere}
  .ch-reg-ir{align-self:flex-start;background:transparent;border:1px solid var(--ca);border-radius:7px;color:#93c5fd;font-size:.7rem;font-weight:700;padding:.25rem .6rem;cursor:pointer;margin-top:.15rem}
  .ch-reg-ir:hover{background:var(--cs)}
  .ch-aviso{display:flex;flex-direction:column;gap:.2rem;border:1px solid;border-radius:12px;background:var(--panel2);padding:.55rem .75rem;font-size:.8rem}
  .ch-aviso-n{font-size:.6rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
  .ch-aviso small{color:var(--muted2);font-size:.72rem}
  .ch-mas{align-self:center;background:transparent;border:1px solid var(--border);border-radius:999px;color:var(--muted2);font-size:.68rem;padding:.25rem .8rem;cursor:pointer;margin-bottom:.3rem}
  .ch-mas:hover{border-color:var(--ca);color:var(--text)}
  .ch-vacio{margin:auto;text-align:center;font-size:.8rem;color:var(--muted2);padding:1.2rem}
  .ch-pie{position:relative;border-top:1px solid var(--border);padding:.65rem 1rem .5rem}
  .ch-sololect{border-top:1px solid var(--border);padding:.9rem 1rem;text-align:center;font-size:.76rem;color:var(--muted2)}
  .ch-respsel,.ch-adjsel{display:flex;flex-direction:column;gap:.35rem;margin-bottom:.5rem}
  .ch-respsel{flex-direction:row;align-items:center;gap:.5rem;padding:.4rem .6rem;border:1px solid var(--ca);border-radius:8px;background:var(--panel2);font-size:.74rem}
  .ch-respsel span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted2)}.ch-respsel b{color:var(--text)}
  .ch-respsel button,.ch-adjfila button{background:transparent;border:0;color:var(--text);cursor:pointer}
  .ch-adjfila{display:flex;align-items:center;gap:.5rem;padding:.4rem .6rem;border:1px dashed var(--ca);border-radius:8px;font-size:.74rem}
  .ch-adjfila small{color:var(--muted2)}.ch-adjfila em{color:#34d399;font-style:normal}
  .ch-archico{flex:none;font-size:.55rem;font-weight:900;letter-spacing:.05em;color:var(--ca);border:1px solid var(--ca);border-radius:4px;padding:.15rem .3rem}
  .ch-menc-lista{position:absolute;left:1rem;right:1rem;bottom:calc(100% - .3rem);max-height:240px;overflow-y:auto;background:var(--panel);border:1px solid var(--ca);border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.55);padding:.3rem;display:flex;flex-direction:column;gap:2px;z-index:2}
  .ch-menc-op{display:flex;align-items:center;gap:.55rem;width:100%;text-align:left;background:transparent;border:0;border-radius:7px;padding:.35rem .45rem;color:var(--text);cursor:pointer}
  .ch-menc-op.act,.ch-menc-op:hover{background:var(--cs)}
  .ch-menc-op span{display:flex;flex-direction:column}.ch-menc-op b{font-size:.78rem}.ch-menc-op small{font-size:.66rem;color:var(--muted2)}
  .ch-env{display:flex;align-items:flex-end;gap:.45rem}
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
  .ch-area{font-size:.62rem;font-weight:700;border:1px solid var(--border);border-radius:999px;padding:.1rem .55rem;margin-top:.15rem;color:var(--muted2)}
  .ch-roster{display:inline-flex;align-items:center;gap:.35rem;font-size:.7rem;font-weight:600;margin-top:.25rem;padding:.2rem .6rem;border-radius:999px;background:var(--panel);border:1px solid var(--border)}
  .ch-roster .ch-pt{border:0}
  .ch-ficha h4{font-size:.6rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);margin-top:.5rem}
  .ch-archs{display:flex;flex-direction:column;gap:.35rem}
  .ch-arch{display:flex;align-items:center;gap:.55rem;width:100%;text-align:left;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:.5rem .6rem;color:var(--text);cursor:pointer}
  .ch-arch:hover{border-color:var(--ca)}
  .ch-arch>span:last-child{display:flex;flex-direction:column;min-width:0}
  .ch-arch b{font-size:.72rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-arch small{font-size:.62rem;color:var(--muted2)}
  .ch-nada{font-size:.72rem;color:var(--muted2);margin:0}
  .ch-traza{font-size:.62rem;color:var(--muted2);margin:.6rem 0 0;line-height:1.4}
  .ch-opc{width:100%;text-align:left;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:.55rem .7rem;color:var(--text);font-size:.76rem;cursor:pointer}
  .ch-opc:hover{border-color:var(--ca)}.ch-opc[aria-pressed="true"]{border-color:var(--ca);background:var(--cs)}
  .ch-modal{position:absolute;inset:0;z-index:5;background:rgba(2,6,23,.7);display:grid;place-items:center;padding:1rem}
  .ch-modal-c{width:min(520px,100%);max-height:100%;overflow:auto;background:var(--panel);border:1px solid var(--ca);border-radius:12px;padding:1rem;display:flex;flex-direction:column;gap:.7rem}
  .ch-modal-h{display:flex;justify-content:space-between;align-items:center}
  .ch-modal-b{display:flex;justify-content:flex-end;gap:.5rem}.ch-modal-b .ch-opc{width:auto}
  .ch-tabs-reg{margin:0}
  .ch-reg-q{border:1px solid var(--border);border-radius:8px;background:var(--panel2);color:var(--text);font:inherit;font-size:.8rem;padding:.5rem .65rem}
  .ch-reg-lista{display:flex;flex-direction:column;gap:.3rem;max-height:340px;overflow-y:auto}
  .ch-reg-op{display:flex;flex-direction:column;gap:.1rem;text-align:left;background:var(--panel2);border:1px solid var(--border);border-radius:9px;padding:.5rem .65rem;color:var(--text);cursor:pointer}
  .ch-reg-op:hover{border-color:var(--ca)}.ch-reg-op b{font-size:.78rem}.ch-reg-op small{font-size:.66rem;color:var(--muted2)}
  .ch-campo{display:flex;flex-direction:column;gap:.3rem;font-size:.72rem;color:var(--muted2);border:0;padding:0;margin:0}
  .ch-campo input:not([type=checkbox]){border:1px solid var(--border);border-radius:8px;background:var(--panel2);color:var(--text);font:inherit;font-size:.82rem;padding:.5rem .65rem}
  .ch-campo legend{margin-bottom:.3rem}
  .ch-areas{display:grid;grid-template-columns:1fr 1fr;gap:.25rem .8rem;color:var(--text);font-size:.74rem}
  .ch-areas label{display:flex;align-items:center;gap:.35rem}.ch-areas i{width:8px;height:8px;border-radius:50%;display:inline-block}
  .ch-check{display:flex;align-items:center;gap:.45rem;font-size:.76rem}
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
    .ch-atras{display:inline-grid}.ch-m{max-width:88%}.ch-ayuda{display:none}.ch-acc{gap:.25rem}.ch-areas{grid-template-columns:1fr}
  }
  @media(prefers-reduced-motion:no-preference){.ch-m{animation:chEntra .14s ease-out}@keyframes chEntra{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}}`;
  document.head.appendChild(s);
}
