// 💬 Chat de GDAR v3 (js/chat.js · sql/chat.sql)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');
const espera=ms=>new Promise(r=>setTimeout(r,ms));

// ── Página simulada: cada id que aparece en un innerHTML pasa a existir ──
const els={};
const mk=id=>{const e={id,style:{},hidden:false,value:'',textContent:'',disabled:false,_ih:'',classes:new Set(),attrs:{},placeholder:'',
  scrollTop:0,scrollHeight:100,clientHeight:50,
  classList:{add:c=>e.classes.add(c),remove:c=>e.classes.delete(c),toggle:(c,on)=>on?e.classes.add(c):e.classes.delete(c),contains:c=>e.classes.has(c)},
  setAttribute:(k,v)=>{e.attrs[k]=v;},getAttribute:k=>e.attrs[k],remove:()=>{delete els[e.id];},focus(){},click(){descargado=e.href;},appendChild(){},
  get innerHTML(){return e._ih;},set innerHTML(h){e._ih=h;(h.match(/id="([^"]+)"/g)||[]).forEach(x=>{const i=x.slice(4,-1);if(!els[i])els[i]=mk(i);});
    (h.match(/<[^>]*\bid="[^"]+"[^>]*\bhidden\b[^>]*>/g)||[]).forEach(t=>{const i=/id="([^"]+)"/.exec(t)[1];if(els[i])els[i].hidden=true;});}};
  return e;};
['btnChat','chBadge'].forEach(i=>els[i]=mk(i));
let descargado='';
const document={getElementById:i=>els[i]||null,
  createElement:()=>{const e=mk('');return new Proxy(e,{set(t,k,v){if(k==='id'){t.id=v;els[v]=t;}else t[k]=v;return true;}});},
  body:{appendChild(){}},head:{appendChild(){}},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[]};

// ── Base simulada ──
const YO='u-yo',ANA='u-ana',LUIS='u-luis',RITA='u-rita';
let usuariosErr=null,lectErr=null,filas=[],lect=[],sigId=100,subidos=[],borradosSt=[],errInsert=null,errSubida=null,perderRespuesta=false,canalCb={},quitado=false,marcas=[],eliminados=[];
let canales=[{id:'general',nombre:'General',descripcion:'Todos los usuarios de GDAR',areas:null,solo_lectura:false,activo:true,orden:0},
             {id:'avisos',nombre:'Avisos GDAR',descripcion:'Avisos automáticos del sistema',areas:null,solo_lectura:true,activo:true,orden:1},
             {id:'combustible',nombre:'Combustible',descripcion:'Despachos',areas:['operaciones'],solo_lectura:false,activo:true,orden:5}];
const users=[{id:YO,codigo:'EIBEL25',nombre:'Eibel R.',cargo:'Admin',areas:['administracion','operaciones'],personal_id:null},
             {id:ANA,codigo:'ANA1',nombre:'Ana Ríos Paz',cargo:'Supervisora',areas:['operaciones'],personal_id:8},
             {id:LUIS,codigo:'LU2',nombre:'Luis Soto',cargo:'Almacén',areas:['almacenLogistica'],personal_id:7},
             {id:RITA,codigo:'RI3',nombre:'Rita Vega',cargo:'Asistente',areas:['administracion'],personal_id:9}];
const tablas={chat_canales:()=>canales,chat_lecturas:()=>lect,chat_eliminados:()=>eliminados,chat_mensajes:()=>filas};
function q(tabla){
  const st={f:[],lim:999,desc:false};
  const o={select:()=>o,order:(c,x)=>{st.desc=!(x&&x.ascending);st.col=c;return o;},limit:n=>{st.lim=n;return o;},
    gt:(c,v)=>{st.f.push(r=>r[c]>v);return o;},lt:(c,v)=>{st.f.push(r=>r[c]<v);return o;},or:()=>o,
    eq:(c,v)=>{st.f.push(r=>r[c]===v);return o;},insert:fila=>{st.ins=fila;return o;},update:fila=>{st.upd=fila;return o;},single:()=>{st.uno=true;return o;},
    then:(res,rej)=>{
      const P=x=>Promise.resolve(x).then(res,rej);
      if(tabla==='chat_lecturas'&&lectErr)return P({data:null,error:lectErr});
      if(tabla==='chat_canales'){
        if(st.ins){const r={...st.ins,activo:true};canales.push(r);return P({data:r,error:null});}
        if(st.upd){const r=canales.find(c=>st.f.every(f=>f(c)));Object.assign(r,st.upd);return P({data:r,error:null});}
      }
      if(tabla==='chat_mensajes'&&st.ins){
        if(errInsert)return P({data:null,error:errInsert});
        if(st.ins.cliente_id&&filas.some(r=>r.cliente_id===st.ins.cliente_id))return P({data:null,error:{code:'23505',message:'duplicate key'}});
        const r={...st.ins,id:++sigId,autor:YO,autor_nombre:'Eibel R.',creado:new Date().toISOString()};filas.push(r);
        if(perderRespuesta){perderRespuesta=false;return P({data:null,error:{message:'TypeError: Failed to fetch'}});}
        return P({data:r,error:null});}
      const L=(tablas[tabla]||(()=>[]))().filter(r=>st.f.every(f=>f(r))).sort((a,b)=>st.col==='id'?(st.desc?b.id-a.id:a.id-b.id):(a.orden||0)-(b.orden||0)).slice(0,st.lim);
      return P({data:L,error:null});}};
  return o;}
const supa={auth:{getSession:async()=>({data:{session:{user:{id:YO}}}})},
  rpc:async(fn,a)=>{
    if(fn==='chat_marcar'){marcas.push(a);return{error:null};}
    if(fn==='chat_eliminar'){const m=filas.find(r=>r.id===a.p_id);eliminados.push({id:eliminados.length+1,mensaje_id:m.id,mensaje:{...m},por_codigo:'EIBEL25',en:new Date().toISOString()});
      Object.assign(m,{texto:null,adj_path:null,registro:null,menciones:null,eliminado:new Date().toISOString()});return{error:null};}
    return usuariosErr?{data:null,error:usuariosErr}:{data:users,error:null};},
  from:t=>q(t),
  channel:()=>{const c={on:(t,f,cb)=>{canalCb[f.table+':'+f.event]=cb;return c;},subscribe:()=>c};return c;},removeChannel:()=>{quitado=true;},
  storage:{from:()=>({upload:async p=>{if(errSubida)return{error:errSubida};subidos.push(p);return{error:null};},remove:async p=>{borradosSt.push(...p);return{};},
    createSignedUrl:async(p,s,o)=>({data:{signedUrl:'https://x/'+p+(o&&o.download?'?download':'')},error:null})})}};
const hace=min=>new Date(Date.now()-min*6e4).toISOString();
filas=[{id:1,canal:'general',autor:ANA,texto:'Hola a todos',creado:hace(30),autor_nombre:'Ana Ríos Paz'},
       {id:2,autor:LUIS,para:YO,texto:'¿Llegó la factura?',creado:hace(20)},
       {id:3,autor:YO,para:LUIS,texto:'Sí, ya llegó',creado:hace(10)},
       {id:4,autor:ANA,para:LUIS,texto:'privado ajeno',creado:hace(5)},                 // la base no lo daría; segunda barrera
       {id:5,canal:'avisos',autor:null,autor_nombre:'GDAR',texto:'GEN ECOP-001 sin parte',creado:hace(4),registro:{tipo:'aviso',nivel:'vencido',modulo:'reporteEquipos',titulo:'GEN ECOP-001 sin parte',detalle:'3 días sin registrar'}},
       {id:6,canal:'avisos',autor:null,autor_nombre:'GDAR',texto:'Planilla',creado:hace(4),registro:{tipo:'aviso',nivel:'falta',modulo:'remuneraciones',titulo:'Planilla'}},
       {id:7,canal:'mantenimiento',autor:ANA,texto:'canal que no veo',creado:hace(3)},
       {id:8,autor:ANA,para:null,texto:'mensaje de la versión anterior',creado:hace(2)}];
lect=[{usuario:LUIS,sala:YO,ultimo:3}];                                     // Luis ya leyó mi mensaje 3
let aviso='',store={},libro=null,pagina='',alerta='';
const AREAS={administracion:{label:'Administración',color:'#3b82f6'},almacenLogistica:{label:'Almacén y Logística',color:'#f97316'},operaciones:{label:'Operaciones',color:'#f59e0b'}};
// Roster: Luis de libres 3 días más; Ana en guardia B de día; Rita de vacaciones 2 días; 10 cesado
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dia=n=>{const d=new Date();d.setHours(12);d.setDate(d.getDate()+n);return iso(d);};
const DB={personal:[{id:7,guardia:'A',est:'Activo'},{id:8,guardia:'B',est:'Activo'},{id:9,guardia:'C',est:'Activo'},{id:10,guardia:'A',est:'Inactivo'}],
  partes:[{id:31,fecha:dia(-1),eqId:5,turno:'Día',ef:7.5,hrIni:100,hrFin:107.5,condicion:'Operativo',areaT:'R3',act:'Carguío'}],
  equipos:[{id:5,codigo:'EXC ECOP-002',nombre:'Excavadora',tipo:'Línea amarilla',status:'Operativo',hr:1200}],
  requerimientos:[{id:40,num:'0140',fecha:dia(-2),solicitante:'Ana',area:'Mantenimiento',prioridad:'Alta',est:'Pendiente'}]};
const ctx=vm.createContext({console,document,supa,AREAS,DB,CU:{codigo:'EIBEL25',nombre:'Eibel R.'},_authModo:()=>'supabase',
  toast:(m,e)=>{aviso=(e?'✗ ':'')+m;},confirm:()=>true,alert:m=>{alerta=m;},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},
  window:{innerWidth:1400,open:()=>({close(){},location:{}}),location:{},addEventListener(){},removeEventListener(){}},setTimeout,clearTimeout,
  navigator:{onLine:true},crypto:{randomUUID:()=>'cid-'+(++sigId)},
  _AV_NIVEL:{vencido:{c:'#ef4444',t:'Vencido'},falta:{c:'#f59e0b',t:'Falta'}},_avPuedeVer:m=>m!=='remuneraciones',setPage:k=>{pagina=k;},
  _TARE_T:{VAC:{l:'Vacaciones'}},_rosterGetCfg:g=>({g}),_rosterOvrDe:()=>null,
  _rosterTipoPersona:(f,cfg,id)=>id===7?(f<=dia(3)?'DL':'TD'):id===9?(f<=dia(2)?'VAC':'TD'):'TD',
  XLSX:{utils:{aoa_to_sheet:A=>({A}),book_new:()=>({}),book_append_sheet:(w,s)=>{libro=s.A;}},writeFile(w,n){libro.nombre=n;}}});
vm.runInContext(lee('js/chat.js')+'\nvar _reqEqId=null,_reqTipo="x",_reqSub="y";',ctx);
const ev=x=>vm.runInContext(x,ctx);
const dm=f=>f.slice(8)+'/'+f.slice(5,7);

(async()=>{
  console.log('\n== Sin el SQL ejecutado ==');
  usuariosErr={message:'function chat_usuarios does not exist'};
  await ev('_chIniciar()');
  es('el botón no aparece',els.btnChat.style.display!==''&&!ev('_chListo'),true);
  usuariosErr=null;

  console.log('\n== Al entrar ==');
  await ev('_chIniciar()');
  es('aparece el botón',els.btnChat.style.display,'');
  es('se ignora: privado ajeno, canal no visible, aviso de otro módulo',[4,7,6].map(i=>ev(`_chMsgs.has(${i})`)).join(),'false,false,false');
  es('mensaje antiguo sin canal va a General',ev('_chSalaDe(_chMsgs.get(8))'),'general');
  es('no leídos: General 2 + Avisos 1 + Luis 1',ev('_chTotalNoLeidos()')+' · badge '+els.chBadge.textContent,'4 · badge 4');
  es('área: una sola → su color; varias → acceso general',ev("_chArea(_chUser('u-luis')).label+'|'+_chArea(_chUser('u-yo')).label"),'Almacén y Logística|Acceso general');

  console.log('\n== Estado desde el Roster ==');
  es('Luis: de libres hasta el último día libre',ev("_chEstadoRoster(_chUser('u-luis')).t"),'De días libres hasta '+dm(dia(3)));
  es('Ana: guardia y turno',ev("_chEstadoRoster(_chUser('u-ana')).t"),'Guardia B · turno día');
  es('Rita: vacaciones hasta',ev("_chEstadoRoster(_chUser('u-rita')).t"),'Vacaciones hasta '+dm(dia(2)));
  es('cesado / sin ficha',ev("_chEstadoRoster({personal_id:10}).t")+' | '+ev("_chEstadoRoster(_chUser('u-yo'))"),'Ya no labora | null');
  ev('_rosterOvrDe=(id,f)=>id===8&&f===_chHoyISO()?{tipo:"TN"}:null');
  es('el cambio a mano del Roster manda',ev("_chEstadoRoster(_chUser('u-ana')).t"),'Guardia B · turno noche');
  ev('_rosterOvrDe=()=>null');

  console.log('\n== Ventana ==');
  ev('_chToggle()');
  let salas=els.chSalas.innerHTML;
  es('3 columnas con la ficha (pantalla ancha)',els.chPanel.classes.has('ch-con-ficha')&&!!els.chFicha,true);
  es('lista: canales, privados recientes y más personas',/Canales[\s\S]*General[\s\S]*Avisos GDAR[\s\S]*Combustible[\s\S]*Privados · recientes[\s\S]*Luis Soto[\s\S]*Más personas[\s\S]*Ana Ríos/.test(salas),true);
  es('  sin mí; Luis muestra su punto de libres',!/Eibel R\./.test(salas)&&/ch-pt libre/.test(salas),true);
  es('abre en General y la marca leída',ev('_chSala')+' '+ev("_chNoLeidos('general')"),'general 0');
  await espera(450);
  es('  y lo guarda en la base',JSON.stringify(marcas.pop()),'{"p_sala":"general","p_ultimo":8}');
  ev("_chSetTab('noleidos')");es('pestaña No leídos: Avisos y Luis',/Avisos GDAR/.test(els.chSalas.innerHTML)&&/Luis Soto/.test(els.chSalas.innerHTML)&&!/>General</.test(els.chSalas.innerHTML),true);
  ev("_chSetTab('canales')");es('pestaña Canales: 3 canales y "Nuevo canal" (admin)',(els.chSalas.innerHTML.match(/class="ch-sala/g)||[]).length+' '+/Nuevo canal/.test(els.chSalas.innerHTML),'3 true');
  ev("_chSetTab('todos')");ev("_chQ='almacén';_chPintarSalas()");
  es('buscar por cargo',/Luis Soto/.test(els.chSalas.innerHTML)&&!/Ana/.test(els.chSalas.innerHTML),true);ev("_chQ='';_chPintarSalas()");

  console.log('\n== #Avisos GDAR ==');
  ev("_chAbrirSala('avisos')");let h=els.chMsgs.innerHTML;
  es('tarjeta del sistema: nivel, título, detalle, abrir',/ch-aviso[\s\S]*Vencido[\s\S]*GEN ECOP-001 sin parte[\s\S]*3 días sin registrar[\s\S]*Abrir en GDAR/.test(h)&&!/Planilla/.test(h),true);
  es('  solo lectura: sin caja para escribir',els.chPie.hidden+' '+els.chSoloLect.hidden,'true false');
  es('  no se puede quitar ni responder un aviso',/_chQuitarMsg|_chResponder/.test(h),false);
  ev("_chIrModulo('reporteEquipos')");es('  "Abrir en GDAR" lleva al módulo',pagina+' '+ev('_chAbierto'),'reporteEquipos false');

  console.log('\n== Privado con Luis ==');
  ev('_chToggle()');ev("_chAbrirSala('u-luis')");h=els.chMsgs.innerHTML;
  es('sus mensajes, no el ajeno',/Llegó la factura/.test(h)&&/ya llegó/.test(h)&&!/privado ajeno/.test(h),true);
  es('  mi mensaje ya leído por Luis: ✓✓ Leído',/ch-est leido">✓✓ Leído/.test(h),true);
  es('  cabecera: cargo y estado del Roster',/Luis Soto[\s\S]*Almacén · De días libres hasta/.test(els.chTit.innerHTML),true);
  es('  la ficha muestra el estado',/ch-roster libre[\s\S]*De días libres/.test(els.chFicha.innerHTML),true);
  es('  caja visible otra vez',els.chPie.hidden+' '+els.chTxt.placeholder,'false Escribe un mensaje a Luis');

  console.log('\n== Responder citando y @menciones ==');
  ev("_chAbrirSala('general')");ev('_chResponder(1)');
  es('franja "Respondiendo a Ana"',!els.chResp.hidden&&/Respondiendo a <b>Ana Ríos Paz<\/b>: Hola a todos/.test(els.chResp.innerHTML),true);
  els.chTxt.value='Mira esto @an';ev('_chEscribe(document.getElementById("chTxt"))');
  es('@ abre la lista con quien coincide',!els.chMenc.hidden&&/Ana Ríos/.test(els.chMenc.innerHTML)&&!/Luis/.test(els.chMenc.innerHTML),true);
  ev("_chTecla({key:'Enter',preventDefault(){}})");
  es('Enter elige la mención (no envía)',els.chTxt.value+'|'+els.chMenc.hidden,'Mira esto @Ana Ríos |true');
  els.chTxt.value+='revisa el turno';await ev('_chEnviar()');
  let f=filas[filas.length-1];
  es('guarda canal, cita, menciones e id de envío',[f.canal,f.para,f.responde,JSON.stringify(f.menciones),!!f.cliente_id].join(),'general,,1,["u-ana"],true');
  h=els.chMsgs.innerHTML;
  es('  burbuja con la cita y la mención resaltada',/ch-cita[\s\S]*Ana Ríos Paz[\s\S]*Hola a todos[\s\S]*ch-at">@Ana Ríos<\/span> revisa el turno/.test(h),true);
  es('  la franja se limpia',els.chResp.hidden,true);
  ev("_chAbrirSala('combustible')");els.chTxt.value='@';ev('_chEscribe(document.getElementById("chTxt"))');
  es('#Combustible (Operaciones): solo menciona a quien lo ve',/Ana Ríos/.test(els.chMenc.innerHTML)&&!/Luis|Rita/.test(els.chMenc.innerHTML),true);
  ev("_chTeclaGlobal({key:'Escape'})");es('  Esc cierra la lista, no el chat',els.chMenc.hidden+' '+ev('_chAbierto'),'true true');
  els.chTxt.value='';
  ev('_chCerrar()');ev("_chAlternar('mute','combustible')");aviso='';
  canalCb['chat_mensajes:INSERT']({new:{id:60,canal:'combustible',autor:ANA,autor_nombre:'Ana Ríos Paz',texto:'@Eibel R. falta el vale',menciones:[YO],creado:new Date().toISOString()}});
  es('me mencionan en canal silenciado: avisa igual',aviso,'@ Ana Ríos Paz te mencionó en #Combustible');
  es('  y suma al número rojo (Avisos y Luis ya se leyeron)',ev('_chTotalNoLeidos()')+' '+ev("_chMencionesSin('combustible')"),'1 1');
  ev("_chSala='general'");ev('_chToggle()');es('  la lista marca "@"',/Combustible[\s\S]{0,700}ch-n-at/.test(els.chSalas.innerHTML),true);

  console.log('\n== Mala señal ==');
  ev("_chAbrirSala('u-luis')");ctx.navigator.onLine=false;const antes=filas.length;
  els.chTxt.value='Sin señal en el tajo';await ev('_chEnviar()');
  es('sin conexión: no envía, queda en espera',filas.length===antes&&/⚠ Sin señal/.test(els.chMsgs.innerHTML),true);
  es('  aviso arriba y guardado en el navegador',/Sin conexión · 1 mensaje en espera/.test(els.chRed.textContent)&&/Sin señal en el tajo/.test(store['gdar_chat_cola_u-yo']),true);
  ctx.navigator.onLine=true;errInsert={message:'TypeError: Failed to fetch'};await ev('_chProcesarCola()');
  es('vuelve la señal pero falla la red: sigue en espera',ev('_chCola.length')+' '+ev('_chCola[0].estado'),'1 pend');
  errInsert=null;perderRespuesta=true;await ev('_chProcesarCola()');
  es('se guardó pero se perdió la respuesta: sigue en espera',ev('_chCola.length'),1);
  await ev('_chProcesarCola()');
  es('el reintento no duplica (mismo id de envío)',filas.filter(r=>r.texto==='Sin señal en el tajo').length+' '+ev('_chCola.length'),'1 0');
  es('  y aparece como enviado',/Sin señal en el tajo[\s\S]*✓✓ Enviado/.test(els.chMsgs.innerHTML)&&!/⏳|⚠/.test(els.chMsgs.innerHTML)&&els.chRed.hidden,true);
  ctx.navigator.onLine=false;els.chTxt.value='otro';await ev('_chEnviar()');
  const cid=ev('_chCola[0].cid');ctx.navigator.onLine=true;
  canalCb['chat_mensajes:INSERT']({new:{id:70,autor:YO,para:LUIS,texto:'otro',cliente_id:cid,creado:new Date().toISOString()}});
  es('si llega en vivo, sale de la espera',ev('_chCola.length'),0);
  errInsert={message:'new row violates row-level security policy',code:'42501'};els.chTxt.value='rechazado';await ev('_chEnviar()');
  es('rechazo de la base: no reintenta, ofrece Reintentar/Descartar',ev('_chCola[0].estado')+' '+/No se envió: new row[\s\S]*Reintentar[\s\S]*Descartar/.test(els.chMsgs.innerHTML),'error true');
  errInsert=null;ev(`_chDescartar('${ev('_chCola[0].cid')}')`);es('  Descartar lo quita',ev('_chCola.length')+' '+/rechazado/.test(els.chMsgs.innerHTML),'0 false');
  ctx.navigator.onLine=false;els.chTxt.value='queda para luego';await ev('_chEnviar()');
  ev('_chCerrarSesion()');ctx.navigator.onLine=true;await ev('_chIniciar()');await espera(20);
  es('la espera sobrevive a recargar la página',filas.filter(r=>r.texto==='queda para luego').length+' '+ev('_chCola.length'),'1 0');

  console.log('\n== Adjuntos ==');
  ev('_chToggle()');ev("_chAbrirSala('u-luis')");
  await ev("_chElegir({name:'virus.exe',type:'application/x-msdownload',size:10})");es('archivo no permitido',/Solo se pueden enviar/.test(aviso)&&!ev('_chArchivo'),true);
  await ev("_chElegir({name:'plano.pdf',type:'application/pdf',size:11*1048576})");es('más de 10 MB',/máximo es 10 MB/.test(aviso),true);
  await ev("_chSoltar({preventDefault(){},dataTransfer:{files:[{name:'Factura N° 5.pdf',type:'application/pdf',size:204800}]}})");
  es('arrastrar y soltar adjunta',/Factura N° 5\.pdf/.test(els.chAdjSel.innerHTML)&&!els.chAdjSel.hidden,true);
  els.chTxt.value='';await ev('_chEnviar()');
  es('PDF: a mi carpeta con su id de envío, tarjeta con Descargar',/^u-yo\/cid-\d+_Factura_N_5\.pdf$/.test(subidos[0])&&/ch-card-pdf[\s\S]*Factura N° 5\.pdf[\s\S]*200 KB[\s\S]*Descargar/.test(els.chMsgs.innerHTML),true);
  es('  aparece en Archivos compartidos',/Archivos compartidos · 1[\s\S]*Factura N° 5\.pdf/.test(els.chFicha.innerHTML),true);
  await ev(`_chDescargar(${filas[filas.length-1].id})`);es('  Descargar pide el enlace de descarga',/\?download$/.test(descargado),true);
  errSubida={message:'The resource already exists',statusCode:'409'};await ev("_chElegir({name:'foto.png',type:'image/png',size:1000})");await ev('_chEnviar()');
  es('subida repetida ("ya existe") cuenta como subida',filas[filas.length-1].adj_nombre+' '+ev('_chCola.length'),'foto.png 0');
  errSubida=null;errInsert={message:'permiso denegado',code:'42501'};await ev("_chElegir({name:'a.png',type:'image/png',size:100})");await ev('_chEnviar()');
  es('si la base rechaza: borra el archivo subido',/No se envió: permiso denegado/.test(els.chMsgs.innerHTML)&&borradosSt.includes(subidos[subidos.length-1]),true);
  errInsert=null;ev('_chCola=[]');

  console.log('\n== Compartir registro de GDAR ==');
  ev('_chAbrirRegistros()');
  es('elige parte de equipo (con su código de equipo)',/EXC ECOP-002 · \d\d\/\d\d\/\d{4} · Día/.test(els.chRegLista.innerHTML),true);
  ev("_chRegTipo='requerimiento';_chPintarRegLista()");es('  pestaña Requerimiento',/RQ 0140 · Mantenimiento/.test(els.chRegLista.innerHTML),true);
  ev("_chRegQ='zzz';_chPintarRegLista()");es('  buscar sin resultados',/Ningún registro coincide/.test(els.chRegLista.innerHTML),true);
  ev("_chRegQ='';_chRegTipo='parte';_chElegirRegistro(31)");
  es('queda listo para enviar',!els.chModal&&/EXC ECOP-002/.test(els.chAdjSel.innerHTML),true);
  els.chTxt.value='Revisa este parte';await ev('_chEnviar()');
  f=filas[filas.length-1];
  es('guarda la foto del registro',f.registro.tipo+' '+f.registro.id+' '+f.registro.modulo,'parte 31 reporteEquipos');
  es('  tarjeta con datos actuales',/ch-reg[\s\S]*Parte de equipo[\s\S]*Datos actuales[\s\S]*7\.5 h[\s\S]*Carguío[\s\S]*Abrir en GDAR/.test(els.chMsgs.innerHTML),true);
  DB.partes[0].ef=9;ev('_chPintarMsgs(false)');es('  cambia el parte en GDAR: la tarjeta se actualiza',/9\.0 h/.test(els.chMsgs.innerHTML),true);
  const parte=DB.partes.pop();ev('_chPintarMsgs(false)');es('  sin el registro cargado: datos al enviar',/Datos al enviar[\s\S]*7\.5 h/.test(els.chMsgs.innerHTML),true);
  DB.partes.push(parte);
  es('  en la ficha: Registros compartidos',/Registros compartidos · 1/.test(els.chFicha.innerHTML),true);
  ev("_chIrRegistro('parte',31)");es('"Abrir en GDAR" filtra Reporte de Equipos por el equipo',pagina+' '+ev('_reqEqId')+' '+ev('_reqTipo'),'reporteEquipos 5 null');

  console.log('\n== Canales (administrador) ==');
  ev('_chToggle()');ev('_chFormCanal()');els.chCanNom.value='R3 - Contrafuerte';els.chCanDes.value='Frente R3';
  await ev('_chGuardarCanal(null)');
  es('crea el canal y lo abre',canales.some(c=>c.id==='r3-contrafuerte'&&c.nombre==='R3 - Contrafuerte')+' '+ev('_chSala'),'true r3-contrafuerte');
  es('  la ficha ofrece editar y archivar',/Editar canal[\s\S]*Archivar canal/.test(els.chFicha.innerHTML),true);
  ev('_chFormCanal()');els.chCanNom.value='R3 Contrafuerte';await ev('_chGuardarCanal(null)');
  es('  nombre repetido: no crea otro',aviso+' '+canales.length,'✗ Ya existe un canal con ese nombre 4');
  ev('_chCerrarModal()');await ev("_chArchivarCanal('r3-contrafuerte')");
  es('archivar lo oculta (no lo borra)',canales.find(c=>c.id==='r3-contrafuerte').activo+' '+/R3 - Contrafuerte/.test(els.chSalas.innerHTML),'false false');
  ev("CU.codigo='OTRO';_chSetTab('canales')");es('otro usuario: sin "Nuevo canal"',/Nuevo canal/.test(els.chSalas.innerHTML),false);ev("CU.codigo='EIBEL25';_chSetTab('todos')");

  console.log('\n== Quitar sin borrar ==');
  ev("_chAbrirSala('general')");
  es('admin: quita en canal lo de otros, no privados ajenos ni avisos',[ev('_chPuedeQuitar(_chMsgs.get(1))'),ev('_chPuedeQuitar({id:9,autor:"u-ana",para:"u-luis"})'),ev('_chPuedeQuitar(_chMsgs.get(5))')].join(),'true,false,false');
  ev("CU.codigo='OTRO'");es('otro usuario: solo lo suyo',ev('_chPuedeQuitar(_chMsgs.get(1))')+' '+ev('_chPuedeQuitar({id:9,autor:"u-yo",para:"u-luis"})'),'false true');ev("CU.codigo='EIBEL25'");
  await ev('_chQuitarMsg(1)');
  es('queda "Mensaje eliminado" y la fila sigue en la base',/🚫 Mensaje eliminado[\s\S]*Ver original/.test(els.chMsgs.innerHTML)&&!/Hola a todos<\/div>/.test(els.chMsgs.innerHTML)+' '+filas.some(r=>r.id===1),'true true');
  es('  la cita que lo nombra también lo dice',/ch-cita[\s\S]*Mensaje eliminado/.test(els.chMsgs.innerHTML),true);
  await ev('_chVerOriginal(1)');es('  el administrador ve el original',/Mensaje original \(N° 1\)[\s\S]*Ana Ríos Paz[\s\S]*Hola a todos/.test(alerta),true);
  canalCb['chat_mensajes:UPDATE']({new:{id:3,autor:YO,para:LUIS,texto:null,eliminado:new Date().toISOString()}});
  ev("_chAbrirSala('u-luis')");es('quitado en otro lado llega en vivo',/Sí, ya llegó/.test(els.chMsgs.innerHTML)+' '+/Mensaje eliminado/.test(els.chMsgs.innerHTML),'false true');

  console.log('\n== Exportar ==');
  ev("_chAbrirSala('general')");ev('_chExportar()');
  es('Excel con cita, archivo/registro y estado',libro[2].join(),'N°,FECHA,HORA,DE,MENSAJE,RESPONDE A,ARCHIVO / REGISTRO,ESTADO');
  es('  el quitado queda marcado; la respuesta dice a cuál',libro.slice(3).some(r=>r[0]===1&&/^Eliminado/.test(r[7]))+' '+libro.slice(3).some(r=>r[5]==='N° 1'),'true true');
  es('  nombre del archivo',/^Chat_General_\d{4}-\d\d-\d\d\.xlsx$/.test(libro.nombre),true);

  console.log('\n== Sin la tabla de lecturas (SQL anterior) ==');
  ev('_chCerrarSesion()');lectErr={message:'relation chat_lecturas does not exist'};store={};
  await ev('_chIniciar()');
  es('funciona igual, leído en este navegador',ev('_chListo')+' '+ev('_chLectDB'),'true false');
  ev('_chToggle()');ev("_chAbrirSala('u-luis')");es('  sin "Leído" (no se puede saber)',/✓✓ Leído/.test(els.chMsgs.innerHTML),false);
  lectErr=null;

  console.log('\n== Salir ==');
  ev('_chCerrarSesion()');
  es('corta la conexión y no deja mensajes, cola ni botón',quitado+' '+ev('_chMsgs.size')+' '+ev('_chCola.length')+' '+els.btnChat.style.display+' '+!!els.chPanel,'true 0 0 none false');

  console.log('\n== Conexión con la página ==');
  const H=lee('index.html'),U=lee('js/utils.js'),S=lee('sql/chat.sql');
  es('botón, archivo, arranque y salida',[/id="btnChat"[^>]*onclick="_chToggle\(event\)"/.test(H),/js\/chat\.js\?v=\d/.test(H),/_chIniciar\(\)/.test(U),/_chCerrarSesion\(\)/.test(U)].join(),'true,true,true,true');
  es('SQL: ve canales por área y solo sus privados; sin anon',[/using \(\(canal is not null and public\.chat_ve_canal\(canal\)\) or autor = auth\.uid\(\) or para = auth\.uid\(\)\)/.test(S),/'chat_adjuntos', false/.test(S),/revoke all on public\.chat_mensajes from anon/.test(S)].join(),'true,true,true');
  es('SQL: nadie edita ni borra; se quita con chat_eliminar',[/revoke update, delete on public\.chat_mensajes from authenticated/.test(S),/function public\.chat_eliminar\(p_id bigint\)/.test(S),/chat_elim_admin[\s\S]*'EIBEL25'/.test(S)].join(),'true,true,true');
  es('SQL: sin duplicados por id de envío; avisos al canal',[/unique index if not exists chat_mensajes_cliente/.test(S),/create trigger chat_aviso after insert on public\.avisos/.test(S)].join(),'true,true');
  es('SQL: lecturas propias y "leído" nunca retrocede',[/usuario = auth\.uid\(\) or sala = auth\.uid\(\)::text/.test(S),/greatest\(public\.chat_lecturas\.ultimo/.test(S),/drop function if exists public\.chat_usuarios\(\)/.test(S)].join(),'true,true,true');

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exitCode=mal?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
