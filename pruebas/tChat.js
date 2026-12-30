// 💬 Chat de GDAR (js/chat.js · sql/chat.sql)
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
  setAttribute:(k,v)=>{e.attrs[k]=v;},getAttribute:k=>e.attrs[k],remove:()=>{delete els[e.id];},focus(){},click(){descargado=e.href;},
  get innerHTML(){return e._ih;},set innerHTML(h){e._ih=h;(h.match(/id="([^"]+)"/g)||[]).forEach(x=>{const i=x.slice(4,-1);if(!els[i])els[i]=mk(i);});
    if(/id="chBuscarBox"[^>]*hidden/.test(h)&&els.chBuscarBox)els.chBuscarBox.hidden=true;}};
  return e;};
['btnChat','chBadge'].forEach(i=>els[i]=mk(i));
let descargado='';
const document={getElementById:i=>els[i]||null,
  createElement:()=>{const e=mk('');return new Proxy(e,{set(t,k,v){if(k==='id'){t.id=v;els[v]=t;}else t[k]=v;return true;}});},
  body:{appendChild(){}},head:{appendChild(){}},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[]};

// ── Base simulada ──
const YO='u-yo',ANA='u-ana',LUIS='u-luis';
let usuariosErr=null,lectErr=null,filas=[],lect=[],sigId=100,subidos=[],borradosSt=[],errInsert=null,canalCb={},quitado=false,marcas=[];
const users=[{id:YO,codigo:'EIBEL25',nombre:'Eibel R.',cargo:'Admin',areas:['administracion','operaciones']},
             {id:ANA,codigo:'ANA1',nombre:'Ana <b>Ríos</b>',cargo:'RR.HH.',areas:['administracion']},
             {id:LUIS,codigo:'LU2',nombre:'Luis Soto',cargo:'Almacén',areas:['almacenLogistica']}];
function q(tabla){
  const st={f:[],lim:999,desc:false};
  const o={select:()=>o,order:(c,x)=>{st.desc=!(x&&x.ascending);return o;},limit:n=>{st.lim=n;return o;},gt:(c,v)=>{st.f.push(r=>r.id>v);return o;},lt:(c,v)=>{st.f.push(r=>r.id<v);return o;},
    is:()=>{st.f.push(r=>r.para==null);return o;},or:()=>o,eq:(c,v)=>{st.id=v;return o;},
    insert:fila=>{st.ins=fila;return o;},delete:()=>{st.del=true;return o;},single:()=>o,
    then:(res,rej)=>{
      if(tabla==='chat_lecturas')return Promise.resolve(lectErr?{data:null,error:lectErr}:{data:lect,error:null}).then(res,rej);
      if(st.ins){if(errInsert)return Promise.resolve({data:null,error:errInsert}).then(res,rej);
        const r={...st.ins,id:++sigId,autor:YO,autor_nombre:'Eibel R.',creado:new Date().toISOString()};filas.push(r);return Promise.resolve({data:r,error:null}).then(res,rej);}
      if(st.del){const n=filas.length;filas=filas.filter(r=>r.id!==st.id);return Promise.resolve({data:n>filas.length?[{id:st.id}]:[],error:null}).then(res,rej);}
      const L=filas.filter(r=>st.f.every(f=>f(r))).sort((a,b)=>st.desc?b.id-a.id:a.id-b.id).slice(0,st.lim);
      return Promise.resolve({data:L,error:null}).then(res,rej);}};
  return o;}
const supa={auth:{getSession:async()=>({data:{session:{user:{id:YO}}}})},
  rpc:async(fn,a)=>{if(fn==='chat_marcar'){marcas.push(a);return{error:null};}return usuariosErr?{data:null,error:usuariosErr}:{data:users,error:null};},
  from:t=>q(t),
  channel:()=>{const c={on:(t,f,cb)=>{canalCb[f.table+':'+f.event]=cb;return c;},subscribe:()=>c};return c;},removeChannel:()=>{quitado=true;},
  storage:{from:()=>({upload:async p=>{subidos.push(p);return{error:null};},remove:async p=>{borradosSt.push(...p);return{};},
    createSignedUrl:async(p,s,o)=>({data:{signedUrl:'https://x/'+p+(o&&o.download?'?download':'')},error:null})})}};
const hace=min=>new Date(Date.now()-min*6e4).toISOString();
filas=[{id:1,autor:ANA,para:null,texto:'Hola a todos',creado:hace(30),autor_nombre:'Ana Ríos'},
       {id:2,autor:LUIS,para:YO,texto:'¿Llegó la factura?',creado:hace(20)},
       {id:3,autor:YO,para:LUIS,texto:'Sí, ya llegó',creado:hace(10)},
       {id:4,autor:ANA,para:LUIS,texto:'privado ajeno',creado:hace(5)}];   // la base no lo daría; sirve para ver la segunda barrera
lect=[{usuario:LUIS,sala:YO,ultimo:3}];                                     // Luis ya leyó mi mensaje 3
let aviso='',store={},libro=null;
const AREAS={administracion:{label:'Administración',color:'#3b82f6'},almacenLogistica:{label:'Almacén y Logística',color:'#f97316'},operaciones:{label:'Operaciones',color:'#f59e0b'}};
const ctx=vm.createContext({console,document,supa,AREAS,CU:{codigo:'EIBEL25',nombre:'Eibel R.'},AUTH_MODO:'supabase',_authModo:()=>'supabase',
  toast:(m,e)=>{aviso=(e?'✗ ':'')+m;},confirm:()=>true,localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},
  window:{innerWidth:1400,open:()=>({close(){},location:{}}),location:{}},setTimeout,clearTimeout,
  XLSX:{utils:{aoa_to_sheet:A=>({A}),book_new:()=>({}),book_append_sheet:(w,s)=>{libro=s.A;}},writeFile(w,n){libro.nombre=n;}}});
vm.runInContext(lee('js/chat.js'),ctx);
const ev=x=>vm.runInContext(x,ctx);

(async()=>{
  console.log('\n== Sin el SQL ejecutado ==');
  usuariosErr={message:'function chat_usuarios does not exist'};
  await ev('_chIniciar()');
  es('el botón no aparece',els.btnChat.style.display!==''&&!ev('_chListo'),true);
  usuariosErr=null;

  console.log('\n== Al entrar ==');
  await ev('_chIniciar()');
  es('aparece el botón',els.btnChat.style.display,'');
  es('un privado entre otros dos se ignora',ev('_chMsgs.has(4)'),false);
  es('no leídos: General 1 + Luis 1',ev('_chTotalNoLeidos()')+' · badge '+els.chBadge.textContent,'2 · badge 2');
  es('área: una sola → su color; varias → acceso general',ev("_chArea(_chUser('u-luis')).label+'|'+_chArea(_chUser('u-yo')).label"),'Almacén y Logística|Acceso general');
  es('iniciales sin símbolos',ev("_chIniciales('Ana <b>Ríos</b>')+' '+_chIniciales('Luis Soto')"),'AB LS');

  console.log('\n== Ventana ==');
  ev('_chToggle()');
  const salas=els.chSalas.innerHTML;
  es('3 columnas con la ficha (pantalla ancha)',els.chPanel.classes.has('ch-con-ficha')&&!!els.chFicha,true);
  es('lista: Canales, Privados · recientes y Más personas',/Canales[\s\S]*General[\s\S]*Privados · recientes[\s\S]*Luis Soto[\s\S]*Más personas[\s\S]*Ana/.test(salas),true);
  es('  sin mí y sin HTML en los nombres',!/Eibel R\./.test(salas)&&!/<b>Ríos<\/b>/.test(salas),true);
  es('leyenda de áreas',/Acceso general[\s\S]*Administración[\s\S]*Almacén y Logística/.test(els.chLeyenda.innerHTML),true);
  es('abre en General y la marca leída',ev('_chSala')+' '+ev("_chNoLeidos('general')"),'general 0');
  await espera(450);
  es('  y lo guarda en la base',JSON.stringify(marcas.pop()),'{"p_sala":"general","p_ultimo":1}');
  ev("_chSetTab('noleidos')");es('pestaña No leídos: solo Luis',/Luis Soto/.test(els.chSalas.innerHTML)&&!/General/.test(els.chSalas.innerHTML),true);
  ev("_chSetTab('canales')");es('pestaña Canales: solo General',/General/.test(els.chSalas.innerHTML)&&!/Luis/.test(els.chSalas.innerHTML),true);
  ev("_chSetTab('todos')");ev("_chQ='almacén';_chPintarSalas()");
  es('buscar por cargo',/Luis Soto/.test(els.chSalas.innerHTML)&&!/Ana/.test(els.chSalas.innerHTML),true);ev("_chQ='';_chPintarSalas()");

  console.log('\n== Privado con Luis ==');
  ev("_chAbrirSala('u-luis')");let h=els.chMsgs.innerHTML;
  es('sus mensajes, no el ajeno',/Llegó la factura/.test(h)&&/ya llegó/.test(h)&&!/privado ajeno/.test(h),true);
  es('  mi mensaje ya leído por Luis: ✓✓ Leído',/ch-est leido">✓✓ Leído/.test(h),true);
  es('  cabecera: nombre, cargo · privado',/Luis Soto[\s\S]*Almacén · Conversación privada/.test(els.chTit.innerHTML),true);
  es('  la caja dice a quién',els.chTxt.placeholder,'Escribe un mensaje a Luis');
  es('  ficha: área y sin archivos aún',/Almacén y Logística/.test(els.chFicha.innerHTML)&&/Aún no se compartieron/.test(els.chFicha.innerHTML),true);
  es('  badge en 0 tras leer todo',els.chBadge.style.display,'none');

  console.log('\n== Enviar ==');
  els.chTxt.value='  Te mando el PDF  ';await ev('_chEnviar()');
  h=els.chMsgs.innerHTML;
  es('enviado y aún no leído: ✓✓ Enviado',/Te mando el PDF/.test(h)&&/ch-est enviado">✓✓ Enviado/.test(h),true);
  es('  cada grupo lleva su pie de hora (10 min aparte = 2 grupos míos)',(h.match(/class="ch-meta"/g)||[]).length,3);
  canalCb['chat_lecturas:*']({new:{usuario:LUIS,sala:YO,ultimo:sigId}});
  es('Luis lo lee en vivo: pasa a Leído',(els.chMsgs.innerHTML.match(/✓✓ Leído/g)||[]).length>=1&&!/✓✓ Enviado/.test(els.chMsgs.innerHTML),true);
  ev("_chElegir({name:'virus.exe',type:'application/x-msdownload',size:10})");es('archivo no permitido',/Solo se pueden enviar/.test(aviso)&&!ev('_chArchivo'),true);
  ev("_chElegir({name:'plano.pdf',type:'application/pdf',size:11*1048576})");es('más de 10 MB',/máximo es 10 MB/.test(aviso),true);
  ev("_chSoltar({preventDefault(){},dataTransfer:{files:[{name:'Factura N° 5.pdf',type:'application/pdf',size:204800}]}})");
  es('arrastrar y soltar adjunta',/Factura N° 5\.pdf/.test(els.chAdjSel.innerHTML)&&!els.chAdjSel.hidden,true);
  els.chTxt.value='';await ev('_chEnviar()');
  es('PDF: a mi carpeta, como tarjeta con Descargar',subidos[0].startsWith('u-yo/')&&/ch-card-pdf[\s\S]*Factura N° 5\.pdf[\s\S]*200 KB[\s\S]*Descargar/.test(els.chMsgs.innerHTML),true);
  es('  aparece en Archivos compartidos',/Archivos compartidos · 1[\s\S]*Factura N° 5\.pdf/.test(els.chFicha.innerHTML),true);
  await ev(`_chDescargar(${sigId})`);es('  Descargar pide el enlace de descarga',/\?download$/.test(descargado),true);
  errInsert={message:'permiso denegado'};ev("_chElegir({name:'a.png',type:'image/png',size:100})");await ev('_chEnviar()');
  es('si la base rechaza: avisa y borra el archivo subido',/No se envió: permiso denegado/.test(aviso)&&borradosSt.includes(subidos[1]),true);
  errInsert=null;ev('_chArchivo=null');

  console.log('\n== Buscar en la conversación ==');
  ev('_chAlternarBuscar()');ev("_chBuscarConv='factura';_chPintarMsgs(false)");
  h=els.chMsgs.innerHTML;
  es('filtra y resalta',/<mark>factura<\/mark>/i.test(h)&&!/ya llegó/.test(h)&&els.chBuscarN.textContent==='2 resultados',true);
  ev("_chBuscarConv='https';_chPintarMsgs(false)");
  ev("_chBuscarConv='';_chAlternarBuscar()");

  console.log('\n== En vivo, silenciar y fijar ==');
  ev('_chCerrar()');
  canalCb['chat_mensajes:INSERT']({new:{id:50,autor:ANA,para:YO,texto:'¿Estás? <script>',creado:new Date().toISOString()}});
  es('privado con el chat cerrado: avisa y cuenta',/💬 Ana <b>Ríos<\/b>: ¿Estás\?/.test(aviso)+' '+ev('_chTotalNoLeidos()'),'true 1');
  canalCb['chat_mensajes:INSERT']({new:{id:50,autor:ANA,para:YO,texto:'¿Estás? <script>',creado:new Date().toISOString()}});
  es('  el mismo dos veces no duplica',ev('_chTotalNoLeidos()'),1);
  ev("_chAlternar('mute','u-ana')");aviso='';
  canalCb['chat_mensajes:INSERT']({new:{id:51,autor:ANA,para:YO,texto:'otro',creado:new Date().toISOString()}});
  es('silenciada: no avisa ni suma al número rojo',aviso+'|'+ev('_chTotalNoLeidos()'),'|0');
  ev("_chAlternar('pin','u-ana')");ev('_chToggle()');
  const s2=els.chSalas.innerHTML;
  es('fijada arriba con 📌 y 🔕',s2.indexOf('Ana &lt;b&gt;')<s2.indexOf('Luis Soto')&&/📌[\s\S]*🔕/.test(s2),true);
  ev("_chAbrirSala('u-ana')");
  es('  el texto va escapado',/&lt;script&gt;/.test(els.chMsgs.innerHTML)&&!/<script>/.test(els.chMsgs.innerHTML),true);
  es('  la ficha ofrece quitarlas',/Quitar silencio[\s\S]*Quitar de arriba/.test(els.chFicha.innerHTML),true);
  canalCb['chat_mensajes:DELETE']({old:{id:51}});
  es('borrado en otro lado: desaparece',/>otro</.test(els.chMsgs.innerHTML),false);

  console.log('\n== Exportar y borrar ==');
  ev('_chExportar()');
  es('Excel con fecha, hora, quién y mensaje',libro[2].join()+' · '+libro.length+' · '+/^Chat_Ana_b_Ríos_b_\d{4}-\d\d-\d\d\.xlsx$/.test(libro.nombre),'FECHA,HORA,DE,MENSAJE,ARCHIVO · 4 · true');
  ev("_chAbrirSala('general')");
  es('admin: borra en General lo de otros, no privados ajenos',ev('_chPuedeBorrar(_chMsgs.get(1))')+' '+ev('_chPuedeBorrar({autor:"u-ana",para:"u-luis"})'),'true false');
  ev("CU.codigo='OTRO'");es('otro usuario: no borra lo ajeno',ev('_chPuedeBorrar(_chMsgs.get(1))'),false);ev("CU.codigo='EIBEL25'");
  await ev('_chBorrar(1)');es('borra y desaparece',ev('_chMsgs.has(1)')+' '+filas.some(r=>r.id===1),'false false');

  console.log('\n== Sin la tabla de lecturas (SQL anterior) ==');
  ev('_chCerrarSesion()');lectErr={message:'relation chat_lecturas does not exist'};store={};
  await ev('_chIniciar()');
  es('funciona igual, leído en este navegador',ev('_chListo')+' '+ev('_chLectDB')+' '+ev('_chTotalNoLeidos()'),'true false 1');
  ev('_chToggle()');es('  sin "Leído" (no se puede saber)',/✓✓ Leído/.test(els.chMsgs.innerHTML),false);
  lectErr=null;

  console.log('\n== Salir ==');
  ev('_chCerrarSesion()');
  es('corta la conexión y no deja mensajes ni botón',quitado+' '+ev('_chMsgs.size')+' '+els.btnChat.style.display+' '+!!els.chPanel,'true 0 none false');

  console.log('\n== Conexión con la página ==');
  const H=lee('index.html'),U=lee('js/utils.js'),S=lee('sql/chat.sql');
  es('botón, archivo, arranque y salida',[/id="btnChat"[^>]*onclick="_chToggle\(event\)"/.test(H),/js\/chat\.js\?v=\d/.test(H),/_chIniciar\(\)/.test(U),/_chCerrarSesion\(\)/.test(U)].join(),'true,true,true,true');
  es('SQL: privados solo de los dos, carpeta privada, sin anon',[/para is null or autor = auth\.uid\(\) or para = auth\.uid\(\)/.test(S),/'chat_adjuntos', false/.test(S),/revoke all on public\.chat_mensajes from anon/.test(S)].join(),'true,true,true');
  es('SQL: lecturas propias y "leído" nunca retrocede',[/usuario = auth\.uid\(\) or sala = auth\.uid\(\)::text/.test(S),/greatest\(public\.chat_lecturas\.ultimo/.test(S),/drop function if exists public\.chat_usuarios\(\)/.test(S)].join(),'true,true,true');

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exitCode=mal?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
