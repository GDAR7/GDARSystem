// ══════════════════════════════════════════════════════════════════════════
//  💬 CHAT DE GDAR · botón de la cabecera, junto a la campana
//
//  Solo para usuarios de GDAR (Supabase Auth). Lo arma sql/chat.sql:
//   · Sala General: la ven todos los usuarios.
//   · Privados uno a uno: los ven solo los dos.
//   · Texto, imágenes y PDF (máx. 10 MB), en una carpeta privada de Storage.
//   · Los mensajes llegan en vivo (Supabase Realtime), sin recargar.
//   · Cada quien borra los suyos; el administrador (EIBEL25) también puede
//     borrar los de la sala General. Nadie edita mensajes.
//
//  · El número rojo cuenta los no leídos (se recuerda en este navegador).
//  · Si el SQL aún no se ejecutó, o se entra sin Supabase Auth, el botón no
//    aparece y nada más cambia.
//
//  Prefijo _ch.
// ══════════════════════════════════════════════════════════════════════════

const _CH_TABLA='chat_mensajes',_CH_BUCKET='chat_adjuntos';
const _CH_MAX_BYTES=10485760,_CH_MAX_TXT=4000,_CH_INICIAL=500,_CH_PAGINA=100;
const _CH_TIPOS=['image/png','image/jpeg','image/webp','image/gif','application/pdf'];
const _CH_ADMIN='EIBEL25';

let _chUid=null,_chUsers=[],_chMsgs=new Map(),_chSala='general',_chAbierto=false;
let _chCanal=null,_chListo=false,_chQ='',_chArchivo=null,_chEnviando=false;
let _chTodo=false;                 // ¿la carga inicial trajo todo el historial?
const _chFin=new Set();            // salas cuyo historial ya está completo
const _chUrl=new Map();            // ruta del adjunto → {url, vence}

const _chEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

// ── Salas ──────────────────────────────────────────────────────────────────
// 'general' o el id del otro usuario del privado
// Segunda barrera (la primera es la base): solo la General o lo que me involucra
const _chMio=m=>!!m&&(m.para==null||m.autor===_chUid||m.para===_chUid);
function _chSalaDe(m){return m.para==null?'general':(m.autor===_chUid?m.para:m.autor);}
function _chDeSala(sala){return[..._chMsgs.values()].filter(m=>_chSalaDe(m)===sala).sort((a,b)=>a.id-b.id);}
function _chUser(id){return _chUsers.find(u=>u.id===id)||null;}
function _chNombre(id){const u=_chUser(id);return u?(u.nombre||u.codigo||'Usuario'):'Usuario';}
const _chSoyAdmin=()=>typeof CU!=='undefined'&&!!CU&&String(CU.codigo||'').toUpperCase()===_CH_ADMIN;
function _chPuedeBorrar(m){return m.autor===_chUid||(m.para==null&&_chSoyAdmin());}

// ── No leídos (por navegador y usuario) ────────────────────────────────────
const _chClaveLS=()=>'gdar_chat_visto_'+_chUid;
function _chVisto(){try{return JSON.parse(localStorage.getItem(_chClaveLS()))||{};}catch(e){return{};}}
function _chMarcar(sala){
  const L=_chDeSala(sala);if(!L.length)return;
  const v=_chVisto(),ult=L[L.length-1].id;
  if((v[sala]||0)>=ult)return;
  v[sala]=ult;try{localStorage.setItem(_chClaveLS(),JSON.stringify(v));}catch(e){}
}
function _chNoLeidos(sala){const v=_chVisto()[sala]||0;return _chDeSala(sala).filter(m=>m.id>v&&m.autor!==_chUid).length;}
function _chTotalNoLeidos(){
  const v=_chVisto();let n=0;
  _chMsgs.forEach(m=>{if(m.autor!==_chUid&&m.id>(v[_chSalaDe(m)]||0))n++;});
  return n;
}

// ── Fechas ─────────────────────────────────────────────────────────────────
const _chP2=n=>String(n).padStart(2,'0');
function _chDiaClave(iso){const d=new Date(iso);return d.getFullYear()+'-'+_chP2(d.getMonth()+1)+'-'+_chP2(d.getDate());}
function _chDiaEtq(iso,ahora){
  const n=ahora||new Date(),k=_chDiaClave(iso),hoy=_chDiaClave(n.toISOString());
  const ay=new Date(n);ay.setDate(ay.getDate()-1);
  if(k===hoy)return'Hoy';if(k===_chDiaClave(ay.toISOString()))return'Ayer';
  return k.slice(8)+'/'+k.slice(5,7)+'/'+k.slice(0,4);
}
function _chHora(iso){const d=new Date(iso);return _chP2(d.getHours())+':'+_chP2(d.getMinutes());}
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
  _chListo=true;
  _chEstilos();
  const b=document.getElementById('btnChat');if(b)b.style.display='';
  _chPintarBoton();
  _chConectar();
}
function _chConectar(){
  try{
    _chCanal=supa.channel('gdar-chat')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:_CH_TABLA},p=>_chLlega(p.new,true))
      .on('postgres_changes',{event:'DELETE',schema:'public',table:_CH_TABLA},p=>_chQuitar(p.old&&p.old.id))
      .subscribe();
  }catch(e){console.info('[chat] sin conexión en vivo:',e.message);}
}
// Al salir: se corta la conexión y no queda nada del usuario anterior
function _chCerrarSesion(){
  try{if(_chCanal)supa.removeChannel(_chCanal);}catch(e){}
  _chCanal=null;_chListo=false;_chUid=null;_chUsers=[];_chMsgs=new Map();_chSala='general';
  _chAbierto=false;_chArchivo=null;_chQ='';_chTodo=false;_chFin.clear();_chUrl.clear();
  const p=document.getElementById('chPanel');if(p)p.remove();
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
  if(_chAbierto){_chPintarSalas();if(viendo)_chPintarMsgs(true);}
  // Aviso breve solo para privados que llegan con el chat cerrado
  else if(enVivo&&m.autor!==_chUid&&m.para!=null&&typeof toast==='function')
    toast('💬 '+_chNombre(m.autor)+': '+(m.texto?String(m.texto).slice(0,60):'📎 '+(m.adj_nombre||'archivo')));
}
function _chQuitar(id){
  id=+id;if(!_chMsgs.has(id))return;
  _chMsgs.delete(id);_chPintarBoton();
  if(_chAbierto){_chPintarSalas();_chPintarMsgs(false);}
}

// ── Botón ──────────────────────────────────────────────────────────────────
function _chPintarBoton(){
  const g=document.getElementById('chBadge');if(!g)return;
  const n=_chTotalNoLeidos();
  g.textContent=n>99?'99+':String(n);g.style.display=n?'':'none';
  const b=document.getElementById('btnChat');
  if(b){b.title=n?`Chat · ${n} sin leer`:'Chat de GDAR';b.setAttribute('aria-label',b.title);}
}

// ── Panel ──────────────────────────────────────────────────────────────────
function _chToggle(ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  if(!_chListo)return;
  if(_chAbierto){_chCerrar();return;}
  _chAbierto=true;
  let p=document.getElementById('chPanel');
  if(!p){p=document.createElement('div');p.id='chPanel';document.body.appendChild(p);}
  p.setAttribute('role','dialog');p.setAttribute('aria-label','Chat de GDAR');
  p.innerHTML=_chPanelHtml();
  p.classList.toggle('ch-ver-conv',_chSala!=='general');
  _chPintarSalas();_chAbrirSala(_chSala);
  document.addEventListener('keydown',_chEsc_);
  _chPonerseAlDia();
}
function _chCerrar(){
  _chAbierto=false;
  const p=document.getElementById('chPanel');if(p)p.remove();
  document.removeEventListener('keydown',_chEsc_);
}
function _chEsc_(e){if(e.key==='Escape')_chCerrar();}
// Por si la conexión en vivo se cortó un rato: trae lo que falte
async function _chPonerseAlDia(){
  const max=Math.max(0,...[..._chMsgs.keys()]);
  try{
    const{data}=await supa.from(_CH_TABLA).select('*').gt('id',max).order('id',{ascending:true}).limit(_CH_INICIAL);
    (data||[]).forEach(m=>_chLlega(m,false));
  }catch(e){}
}
function _chPanelHtml(){
  return`<aside class="ch-lista">
    <div class="ch-cab"><b>💬 Chat</b><button type="button" class="ch-x" onclick="_chCerrar()" aria-label="Cerrar chat" title="Cerrar (Esc)">✕</button></div>
    <input id="chBus" class="ch-bus" type="search" placeholder="Buscar usuario…" value="${_chEsc(_chQ)}" oninput="_chQ=this.value;_chPintarSalas()" aria-label="Buscar usuario">
    <div id="chSalas" class="ch-salas" role="list"></div>
  </aside>
  <section class="ch-conv">
    <div class="ch-tit"><button type="button" class="ch-atras" onclick="_chVolver()" aria-label="Volver a la lista">‹</button><div id="chTit"></div></div>
    <div id="chMsgs" class="ch-msgs" aria-live="polite"></div>
    <div id="chAdjSel" class="ch-adjsel" hidden></div>
    <form class="ch-env" onsubmit="event.preventDefault();_chEnviar()">
      <label class="ch-clip" title="Adjuntar imagen o PDF (máx. 10 MB)" aria-label="Adjuntar imagen o PDF">📎<input type="file" id="chFile" accept="${_CH_TIPOS.join(',')}" hidden onchange="_chElegir(this)"></label>
      <textarea id="chTxt" rows="1" maxlength="${_CH_MAX_TXT}" placeholder="Escribe un mensaje… (Enter envía, Shift+Enter salta de línea)" onkeydown="_chTecla(event)" aria-label="Mensaje"></textarea>
      <button type="submit" id="chBtnEnv" class="ch-enviar">Enviar</button>
    </form>
  </section>`;
}
function _chVolver(){const p=document.getElementById('chPanel');if(p)p.classList.remove('ch-ver-conv');}

// Lista: General arriba; luego quienes tienen conversación (la más reciente
// primero) y después el resto por nombre.
function _chSalasOrden(){
  const ult=new Map();
  _chMsgs.forEach(m=>{const s=_chSalaDe(m);if(s!=='general'&&(!ult.has(s)||m.id>ult.get(s)))ult.set(s,m.id);});
  const q=_chQ.trim().toLowerCase();
  const U=_chUsers.filter(u=>u.id!==_chUid&&(!q||[u.nombre,u.codigo,u.cargo].some(x=>String(x||'').toLowerCase().includes(q))));
  return U.sort((a,b)=>(ult.get(b.id)||0)-(ult.get(a.id)||0)||String(a.nombre||'').localeCompare(String(b.nombre||''),'es'));
}
function _chResumen(sala){
  const L=_chDeSala(sala),m=L[L.length-1];if(!m)return'';
  const quien=m.autor===_chUid?'Tú: ':(sala==='general'?_chNombre(m.autor).split(/[\s,]+/)[0]+': ':'');
  return quien+(m.texto?String(m.texto).replace(/\s+/g,' '):'📎 '+(m.adj_nombre||'archivo'));
}
function _chItemSala(sala,tit,sub){
  const n=_chNoLeidos(sala),act=sala===_chSala;
  return`<button type="button" role="listitem" class="ch-sala${act?' act':''}${n?' nuevo':''}" onclick="_chAbrirSala('${_chEsc(sala)}')"${act?' aria-current="true"':''}>
    <span class="ch-av">${sala==='general'?'#':_chEsc(String(tit).trim().charAt(0).toUpperCase()||'?')}</span>
    <span class="ch-si"><b>${_chEsc(tit)}</b><small>${_chEsc(sub)}</small></span>
    ${n?`<span class="ch-n" aria-label="${n} sin leer">${n>99?'99+':n}</span>`:''}</button>`;
}
function _chPintarSalas(){
  const c=document.getElementById('chSalas');if(!c)return;
  const q=_chQ.trim().toLowerCase();
  let h='';
  if(!q||'general'.includes(q))h+=_chItemSala('general','General',_chResumen('general')||'Todos los usuarios de GDAR');
  const U=_chSalasOrden();
  if(U.length)h+=`<div class="ch-grupo">Privados</div>`+U.map(u=>_chItemSala(u.id,u.nombre||u.codigo,_chResumen(u.id)||u.cargo||u.codigo||'')).join('');
  c.innerHTML=h||'<div class="ch-vacio">Sin resultados.</div>';
}
function _chAbrirSala(sala){
  _chSala=sala;
  const p=document.getElementById('chPanel');if(p)p.classList.add('ch-ver-conv');
  const t=document.getElementById('chTit');
  if(t){
    if(sala==='general')t.innerHTML=`<b># General</b><small>Todos los usuarios de GDAR</small>`;
    else{const u=_chUser(sala);t.innerHTML=`<b>${_chEsc(u?u.nombre||u.codigo:'Usuario')}</b><small>Privado${u&&u.cargo?' · '+_chEsc(u.cargo):''}</small>`;}
  }
  _chMarcar(sala);_chPintarBoton();_chPintarSalas();_chPintarMsgs(true);
  const x=document.getElementById('chTxt');if(x&&x.focus)x.focus();
}

// ── Mensajes ───────────────────────────────────────────────────────────────
function _chTexto(t){
  return _chEsc(t).replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`).replace(/\n/g,'<br>');
}
function _chAdjHtml(m){
  if(!m.adj_path)return'';
  const nom=_chEsc(m.adj_nombre||'archivo');
  if(String(m.adj_tipo||'').startsWith('image/'))
    return`<button type="button" class="ch-imgb" onclick="_chAbrirAdj(${m.id})" title="Abrir ${nom}"><img data-chadj="${m.id}" alt="${nom}" class="ch-img"></button>`;
  return`<button type="button" class="ch-pdf" onclick="_chAbrirAdj(${m.id})">📄 <span>${nom}</span><small>${m.adj_tam?_chTam(m.adj_tam):''}</small></button>`;
}
function _chMsgsHtml(sala){
  const L=_chDeSala(sala);
  const mas=!_chTodo&&!_chFin.has(sala)&&L.length>0;
  if(!L.length)return`<div class="ch-vacio">${sala==='general'?'Aún no hay mensajes en la sala General. Escribe el primero.':'Aún no hay mensajes. Escribe para empezar la conversación.'}</div>`;
  let h=mas?`<button type="button" class="ch-mas" onclick="_chAnteriores()">Ver mensajes anteriores</button>`:'',dia='',prev=null;
  L.forEach(m=>{
    const d=_chDiaClave(m.creado);
    if(d!==dia){dia=d;prev=null;h+=`<div class="ch-dia"><span>${_chDiaEtq(m.creado)}</span></div>`;}
    const yo=m.autor===_chUid;
    // Mensajes seguidos de la misma persona (menos de 5 min) no repiten el nombre
    const junto=prev&&prev.autor===m.autor&&(new Date(m.creado)-new Date(prev.creado))<3e5;
    const nom=!yo&&sala==='general'&&!junto?`<div class="ch-de">${_chEsc(m.autor_nombre||_chNombre(m.autor))}</div>`:'';
    const del=_chPuedeBorrar(m)?`<button type="button" class="ch-del" onclick="_chBorrar(${m.id})" title="Borrar mensaje" aria-label="Borrar mensaje">🗑</button>`:'';
    h+=`<div class="ch-m${yo?' yo':''}${junto?' junto':''}" data-id="${m.id}"><div class="ch-b">${nom}${m.texto?`<div class="ch-t">${_chTexto(m.texto)}</div>`:''}${_chAdjHtml(m)}<div class="ch-h">${_chHora(m.creado)}${del}</div></div></div>`;
    prev=m;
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
}

// ── Adjuntos (carpeta privada: enlaces firmados por 1 hora) ────────────────
async function _chUrlDe(m){
  const c=_chUrl.get(m.adj_path);
  if(c&&c.vence>Date.now())return c.url;
  const{data,error}=await supa.storage.from(_CH_BUCKET).createSignedUrl(m.adj_path,3600);
  if(error||!data)return null;
  _chUrl.set(m.adj_path,{url:data.signedUrl,vence:Date.now()+3300e3});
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
function _chElegir(inp){
  const f=inp.files&&inp.files[0];inp.value='';
  if(!f)return;
  if(!_CH_TIPOS.includes(f.type)){toast('Solo se pueden enviar imágenes (PNG, JPG, WEBP, GIF) o PDF',true);return;}
  if(f.size>_CH_MAX_BYTES){toast(`El archivo pesa ${_chTam(f.size)}: el máximo es 10 MB`,true);return;}
  _chArchivo=f;_chPintarAdjSel();
}
function _chPintarAdjSel(){
  const c=document.getElementById('chAdjSel');if(!c)return;
  if(!_chArchivo){c.hidden=true;c.innerHTML='';return;}
  c.hidden=false;
  c.innerHTML=`${_chArchivo.type==='application/pdf'?'📄':'🖼'} <span>${_chEsc(_chArchivo.name)}</span><small>${_chTam(_chArchivo.size)}</small><button type="button" onclick="_chArchivo=null;_chPintarAdjSel()" aria-label="Quitar archivo" title="Quitar">✕</button>`;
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
    if(ta){ta.value='';ta.focus&&ta.focus();}
    _chArchivo=null;_chPintarAdjSel();
    _chLlega(data,false);_chMarcar(_chSala);_chPintarBoton();
  }catch(e){toast('No se envió: '+(e.message||e),true);}
  finally{_chEnviando=false;if(btn){btn.disabled=false;btn.textContent='Enviar';}}
}
async function _chBorrar(id){
  const m=_chMsgs.get(+id);if(!m||!_chPuedeBorrar(m))return;
  const ajeno=m.autor!==_chUid;
  if(!confirm((ajeno?`¿Borrar el mensaje de ${_chNombre(m.autor)} en la sala General?`:'¿Borrar este mensaje?')+'\n\nNo se puede deshacer.'))return;
  const{data,error}=await supa.from(_CH_TABLA).delete().eq('id',+id).select('id');
  if(error||!data||!data.length){toast('No se pudo borrar'+(error?': '+error.message:''),true);return;}
  if(m.adj_path&&!ajeno)try{await supa.storage.from(_CH_BUCKET).remove([m.adj_path]);}catch(e){}
  _chQuitar(id);
}

// ── Estilos ────────────────────────────────────────────────────────────────
function _chEstilos(){
  if(document.getElementById('chEstilos'))return;
  const s=document.createElement('style');s.id='chEstilos';
  s.textContent=`
  #btnChat{position:relative;background:transparent;border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:.95rem;padding:.3rem .55rem;line-height:1}
  #btnChat:hover,#btnChat:focus-visible{border-color:#22d3ee;outline:none}
  #chBadge{position:absolute;top:-6px;right:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#ef4444;color:#fff;font-size:.62rem;font-weight:800;line-height:17px;text-align:center}
  #chPanel{position:fixed;top:58px;right:12px;z-index:9999;width:min(780px,calc(100vw - 24px));height:min(74vh,640px);display:grid;grid-template-columns:250px 1fr;background:var(--panel);border:1px solid #22d3ee;border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.6);overflow:hidden;color:var(--text)}
  #chPanel button{font-family:inherit}
  #chPanel :focus-visible{outline:2px solid #22d3ee;outline-offset:1px}
  .ch-lista{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--border);background:var(--panel2)}
  .ch-cab{display:flex;justify-content:space-between;align-items:center;padding:.65rem .8rem;border-bottom:1px solid var(--border)}
  .ch-cab b{font-size:.9rem}
  .ch-x,.ch-atras{background:transparent;border:1px solid var(--border);border-radius:6px;color:var(--text);cursor:pointer;padding:.15rem .45rem;font-size:.8rem}
  .ch-x:hover,.ch-atras:hover{border-color:#22d3ee}
  .ch-atras{display:none;font-size:1rem;line-height:1}
  .ch-bus{margin:.55rem .6rem;padding:.4rem .55rem;border-radius:7px;border:1px solid var(--border);background:var(--panel);color:var(--text);font-size:.75rem}
  .ch-salas{overflow-y:auto;padding:0 .4rem .5rem;display:flex;flex-direction:column;gap:2px}
  .ch-grupo{font-size:.58rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted2);padding:.6rem .4rem .2rem}
  .ch-sala{display:flex;align-items:center;gap:.5rem;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:8px;padding:.4rem .45rem;cursor:pointer;color:var(--text)}
  .ch-sala:hover{background:rgba(34,211,238,.07)}
  .ch-sala.act{background:rgba(34,211,238,.13);border-color:#22d3ee}
  .ch-av{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(34,211,238,.18);color:#22d3ee;font-weight:800;font-size:.78rem}
  .ch-si{display:flex;flex-direction:column;min-width:0;flex:1}
  .ch-si b{font-size:.74rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-si small{font-size:.64rem;color:var(--muted2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ch-sala.nuevo .ch-si small{color:var(--text)}
  .ch-n{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:.6rem;font-weight:800;line-height:18px;text-align:center}
  .ch-conv{display:flex;flex-direction:column;min-height:0;min-width:0}
  .ch-tit{display:flex;align-items:center;gap:.6rem;padding:.6rem .9rem;border-bottom:1px solid var(--border)}
  .ch-tit>div{display:flex;flex-direction:column;min-width:0}
  .ch-tit b{font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ch-tit small{font-size:.66rem;color:var(--muted2)}
  .ch-msgs{flex:1;overflow-y:auto;padding:.7rem .9rem;display:flex;flex-direction:column;gap:.3rem}
  .ch-dia{display:flex;justify-content:center;margin:.5rem 0 .2rem}
  .ch-dia span{font-size:.6rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted2);background:var(--panel2);border:1px solid var(--border);border-radius:999px;padding:.12rem .6rem}
  .ch-m{display:flex}.ch-m.yo{justify-content:flex-end}.ch-m.junto{margin-top:-.15rem}
  .ch-b{max-width:78%;background:var(--panel2);border:1px solid var(--border);border-radius:10px;padding:.4rem .6rem .3rem;font-size:.78rem;line-height:1.4;overflow-wrap:anywhere}
  .ch-m.yo .ch-b{background:rgba(34,211,238,.12);border-color:rgba(34,211,238,.45)}
  .ch-de{font-size:.66rem;font-weight:800;color:#22d3ee;margin-bottom:.1rem}
  .ch-t a{color:#67e8f9}
  .ch-h{display:flex;justify-content:flex-end;align-items:center;gap:.35rem;font-size:.58rem;color:var(--muted2);margin-top:.15rem;font-variant-numeric:tabular-nums}
  .ch-del{background:transparent;border:0;cursor:pointer;font-size:.68rem;opacity:0;padding:0 .1rem}
  .ch-m:hover .ch-del,.ch-del:focus-visible{opacity:.8}
  .ch-imgb{display:block;background:transparent;border:0;padding:0;margin:.2rem 0;cursor:zoom-in}
  .ch-img{display:block;max-width:260px;max-height:200px;border-radius:7px;background:rgba(255,255,255,.05);min-width:60px;min-height:40px}
  .ch-pdf{display:flex;align-items:center;gap:.4rem;margin:.2rem 0;background:var(--panel);border:1px solid var(--border);border-radius:7px;padding:.35rem .55rem;color:var(--text);cursor:pointer;font-size:.74rem;max-width:100%}
  .ch-pdf:hover{border-color:#22d3ee}.ch-pdf span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ch-pdf small{color:var(--muted2);flex:none}
  .ch-mas{align-self:center;background:transparent;border:1px solid var(--border);border-radius:999px;color:var(--muted2);font-size:.66rem;padding:.2rem .7rem;cursor:pointer;margin-bottom:.3rem}
  .ch-mas:hover{border-color:#22d3ee;color:var(--text)}
  .ch-vacio{margin:auto;text-align:center;font-size:.78rem;color:var(--muted2);padding:1rem}
  .ch-adjsel{display:flex;align-items:center;gap:.45rem;margin:0 .8rem;padding:.35rem .55rem;border:1px dashed #22d3ee;border-radius:7px;font-size:.72rem}
  .ch-adjsel span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ch-adjsel small{color:var(--muted2)}
  .ch-adjsel button{background:transparent;border:0;color:var(--text);cursor:pointer}
  .ch-env{display:flex;align-items:flex-end;gap:.45rem;padding:.6rem .8rem;border-top:1px solid var(--border)}
  .ch-clip{flex:none;cursor:pointer;border:1px solid var(--border);border-radius:8px;padding:.38rem .5rem;font-size:.9rem;line-height:1}
  .ch-clip:hover{border-color:#22d3ee}
  .ch-env textarea{flex:1;resize:none;min-height:34px;max-height:120px;padding:.45rem .6rem;border-radius:8px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:inherit;font-size:.78rem;field-sizing:content}
  .ch-enviar{flex:none;background:#0891b2;border:1px solid #22d3ee;border-radius:8px;color:#fff;font-weight:700;font-size:.76rem;padding:.48rem .9rem;cursor:pointer}
  .ch-enviar:hover{background:#0e7490}.ch-enviar:disabled{opacity:.6;cursor:wait}
  @media(max-width:640px){
    #chPanel{grid-template-columns:1fr;top:54px;right:6px;width:calc(100vw - 12px);height:calc(100vh - 66px)}
    #chPanel .ch-conv{display:none}#chPanel.ch-ver-conv .ch-conv{display:flex}#chPanel.ch-ver-conv .ch-lista{display:none}
    .ch-atras{display:inline-block}.ch-b{max-width:88%}
  }
  @media(prefers-reduced-motion:no-preference){.ch-m{animation:chEntra .14s ease-out}@keyframes chEntra{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}}`;
  document.head.appendChild(s);
}
