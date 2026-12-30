// 💬 Chat de GDAR (js/chat.js · sql/chat.sql)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const lee=f=>fs.readFileSync(path.join(R,f),'utf8').replace(/^\uFEFF/,'');

// ── Página simulada: cada id que aparece en un innerHTML pasa a existir ──
const els={};
const mk=id=>{const e={id,style:{},hidden:false,value:'',textContent:'',disabled:false,_ih:'',classes:new Set(),attrs:{},
  scrollTop:0,scrollHeight:100,clientHeight:50,
  classList:{add:c=>e.classes.add(c),remove:c=>e.classes.delete(c),toggle:(c,on)=>on?e.classes.add(c):e.classes.delete(c),contains:c=>e.classes.has(c)},
  setAttribute:(k,v)=>{e.attrs[k]=v;if(k==='id'){els[v]=e;}},getAttribute:k=>e.attrs[k],remove:()=>{delete els[e.id];},focus(){},
  get innerHTML(){return e._ih;},set innerHTML(h){e._ih=h;(h.match(/id="([^"]+)"/g)||[]).forEach(x=>{const i=x.slice(4,-1);if(!els[i])els[i]=mk(i);});}};
  return e;};
['btnChat','chBadge'].forEach(i=>els[i]=mk(i));
const document={getElementById:i=>els[i]||null,createElement:()=>{const e=mk('');return new Proxy(e,{set(t,k,v){if(k==='id'){t.id=v;els[v]=t;}else t[k]=v;return true;}});},
  body:{appendChild(){}},head:{appendChild(){}},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[]};

// ── Base simulada ──
const YO='u-yo',ANA='u-ana',LUIS='u-luis';
let usuariosErr=null,filas=[],sigId=100,subidos=[],borradosSt=[],errInsert=null,canalCb={},quitado=false;
const users=[{id:YO,codigo:'EIBEL25',nombre:'Eibel R.',cargo:'Admin'},{id:ANA,codigo:'ANA1',nombre:'Ana <b>Ríos</b>',cargo:'RR.HH.'},{id:LUIS,codigo:'LU2',nombre:'Luis Soto',cargo:'Almacén'}];
function q(){
  const st={f:[],lim:999,desc:false};
  const o={select:()=>o,order:(c,x)=>{st.desc=!(x&&x.ascending);return o;},limit:n=>{st.lim=n;return o;},gt:(c,v)=>{st.f.push(r=>r.id>v);return o;},lt:(c,v)=>{st.f.push(r=>r.id<v);return o;},
    is:()=>{st.f.push(r=>r.para==null);return o;},or:()=>o,eq:(c,v)=>{st.id=v;return o;},
    insert:fila=>{st.ins=fila;return o;},delete:()=>{st.del=true;return o;},single:()=>o,
    then:(res,rej)=>{
      if(st.ins){if(errInsert)return Promise.resolve({data:null,error:errInsert}).then(res,rej);
        const r={...st.ins,id:++sigId,autor:YO,autor_nombre:'Eibel R.',creado:new Date().toISOString()};filas.push(r);return Promise.resolve({data:r,error:null}).then(res,rej);}
      if(st.del){const n=filas.length;filas=filas.filter(r=>r.id!==st.id);return Promise.resolve({data:n>filas.length?[{id:st.id}]:[],error:null}).then(res,rej);}
      let L=filas.filter(r=>st.f.every(f=>f(r))).sort((a,b)=>st.desc?b.id-a.id:a.id-b.id).slice(0,st.lim);
      return Promise.resolve({data:L,error:null}).then(res,rej);}};
  return o;}
const supa={auth:{getSession:async()=>({data:{session:{user:{id:YO}}}})},
  rpc:async()=>usuariosErr?{data:null,error:usuariosErr}:{data:users,error:null},from:()=>q(),
  channel:()=>{const c={on:(t,f,cb)=>{canalCb[f.event]=cb;return c;},subscribe:()=>c};return c;},removeChannel:()=>{quitado=true;},
  storage:{from:()=>({upload:async(p)=>{subidos.push(p);return{error:null};},remove:async(p)=>{borradosSt.push(...p);return{};},createSignedUrl:async()=>({data:{signedUrl:'https://x/firmado'},error:null})})}};
const hace=min=>new Date(Date.now()-min*6e4).toISOString();
filas=[{id:1,autor:ANA,para:null,texto:'Hola a todos',creado:hace(30),autor_nombre:'Ana Ríos'},
       {id:2,autor:LUIS,para:YO,texto:'¿Llegó la factura?',creado:hace(20)},
       {id:3,autor:YO,para:LUIS,texto:'Sí, ya llegó',creado:hace(10)},
       {id:4,autor:ANA,para:LUIS,texto:'privado ajeno',creado:hace(5)}];   // RLS no lo dejaría pasar; aquí sirve para ver que no se muestra en mis salas
let aviso='',store={},conf=true;
const ctx=vm.createContext({console,document,supa,CU:{codigo:'EIBEL25',nombre:'Eibel R.'},AUTH_MODO:'supabase',_authModo:()=>'supabase',
  toast:(m,e)=>{aviso=(e?'✗ ':'')+m;},confirm:()=>conf,localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},
  window:{open:()=>({close(){},location:{}}),location:{}},Date,Promise,Set,Map,JSON,Math,String,Number,Array,Object,setTimeout});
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
  es('salas: general, privado con Luis',ev("[1,2,3].map(i=>_chSalaDe(_chMsgs.get(i))).join()"),'general,u-luis,u-luis');
  es('no leídos: los de otros (el mío no cuenta)',ev('_chTotalNoLeidos()')+' · badge '+els.chBadge.textContent,'2 · badge 2');
  es('  un privado entre otros dos se ignora',ev('_chMsgs.has(4)'),false);

  console.log('\n== Abrir ==');
  ev('_chToggle()');
  es('abre en General y la marca leída',ev('_chSala')+' '+ev("_chNoLeidos('general')"),'general 0');
  const salas=els.chSalas.innerHTML;
  es('lista: General y los otros usuarios, no yo',/General/.test(salas)&&/Luis Soto/.test(salas)&&!/Eibel R\./.test(salas),true);
  es('  los nombres no meten HTML',/<b>Ríos<\/b>/.test(salas),false);
  es('  Luis primero (tiene conversación)',salas.indexOf('Luis Soto')<salas.indexOf('Ana &lt;b&gt;'),true);
  ev("_chAbrirSala('u-luis')");const h=els.chMsgs.innerHTML;
  es('privado con Luis: sus 2 mensajes, no el ajeno',/Llegó la factura/.test(h)&&/ya llegó/.test(h)&&!/privado ajeno/.test(h),true);
  es('  el mío a la derecha y con 🗑; el de Luis sin 🗑',(h.match(/class="ch-m yo/g)||[]).length+' '+(h.match(/_chBorrar\(/g)||[]).length,'1 1');
  es('  badge en 0 tras leer todo',els.chBadge.style.display,'none');

  console.log('\n== En vivo ==');
  canalCb.INSERT({new:{id:50,autor:ANA,para:YO,texto:'Te escribo <script>',creado:new Date().toISOString()}});
  es('llega un privado de Ana: cuenta 1 sin leer',ev('_chTotalNoLeidos()'),1);
  ev('_chCerrar()');
  canalCb.INSERT({new:{id:51,autor:ANA,para:YO,texto:'¿Estás?',creado:new Date().toISOString()}});
  es('  con el chat cerrado avisa',aviso,'💬 Ana <b>Ríos</b>: ¿Estás?');
  canalCb.INSERT({new:{id:51,autor:ANA,para:YO,texto:'¿Estás?',creado:new Date().toISOString()}});
  es('  el mismo mensaje dos veces no duplica',ev('_chTotalNoLeidos()'),2);
  ev('_chToggle()');ev("_chAbrirSala('u-ana')");
  es('  el texto va escapado',/&lt;script&gt;/.test(els.chMsgs.innerHTML)&&!/<script>/.test(els.chMsgs.innerHTML),true);
  canalCb.DELETE({old:{id:51}});
  es('  borrado en otro lado: desaparece',/¿Estás\?/.test(els.chMsgs.innerHTML),false);

  console.log('\n== Enviar ==');
  els.chTxt.value='  Hola Ana  ';await ev('_chEnviar()');
  es('privado a Ana, sin espacios de más',JSON.stringify(filas.slice(-1).map(r=>[r.para,r.texto])),'[["u-ana","Hola Ana"]]');
  es('  se ve y se limpia la caja',/Hola Ana/.test(els.chMsgs.innerHTML)&&els.chTxt.value==='',true);
  const n0=filas.length;els.chTxt.value='   ';await ev('_chEnviar()');es('vacío: no envía',filas.length-n0,0);
  ev("_chElegir({files:[{name:'virus.exe',type:'application/x-msdownload',size:10}]})");es('archivo no permitido',/Solo se pueden enviar/.test(aviso)&&!ev('_chArchivo'),true);
  ev("_chElegir({files:[{name:'plano.pdf',type:'application/pdf',size:11*1048576}]})");es('más de 10 MB',/máximo es 10 MB/.test(aviso),true);
  ev("_chElegir({files:[{name:'Factura N° 5.pdf',type:'application/pdf',size:204800}]})");els.chTxt.value='';
  await ev('_chEnviar()');
  es('PDF: se sube a mi carpeta y se envía sin texto',subidos[0].startsWith('u-yo/')&&/_Factura_N_5\.pdf$/.test(subidos[0])&&filas[filas.length-1].adj_tipo==='application/pdf',true);
  es('  se muestra como botón con su tamaño',/📄 <span>Factura N° 5\.pdf<\/span><small>200 KB/.test(els.chMsgs.innerHTML),true);
  errInsert={message:'permiso denegado'};ev("_chElegir({files:[{name:'a.png',type:'image/png',size:100}]})");await ev('_chEnviar()');
  es('si la base rechaza: avisa y borra el archivo subido',/No se envió: permiso denegado/.test(aviso)&&borradosSt.includes(subidos[1]),true);
  errInsert=null;

  console.log('\n== Borrar ==');
  ev("_chAbrirSala('general')");
  es('admin: puede borrar en General lo de otros',ev('_chPuedeBorrar(_chMsgs.get(1))'),true);
  es('  pero no un privado ajeno',ev('_chPuedeBorrar({autor:"u-ana",para:"u-luis"})'),false);
  ev("CU.codigo='OTRO'");es('otro usuario: no borra lo ajeno en General',ev('_chPuedeBorrar(_chMsgs.get(1))'),false);ev("CU.codigo='EIBEL25'");
  await ev('_chBorrar(1)');es('borra y desaparece',ev('_chMsgs.has(1)')+' '+filas.some(r=>r.id===1),'false false');

  console.log('\n== Salir ==');
  ev('_chCerrarSesion()');
  es('corta la conexión y no deja mensajes ni botón',quitado+' '+ev('_chMsgs.size')+' '+els.btnChat.style.display+' '+!!els.chPanel,'true 0 none false');

  console.log('\n== Conexión con la página ==');
  const H=lee('index.html'),U=lee('js/utils.js'),S=lee('sql/chat.sql');
  es('botón, archivo, arranque y salida',[/id="btnChat"[^>]*onclick="_chToggle\(event\)"/.test(H),/js\/chat\.js\?v=\d/.test(H),/_chIniciar\(\)/.test(U),/_chCerrarSesion\(\)/.test(U)].join(),'true,true,true,true');
  es('SQL: RLS, privados solo de los dos, carpeta privada',[/enable row level security/.test(S),/para is null or autor = auth\.uid\(\) or para = auth\.uid\(\)/.test(S),/'chat_adjuntos', false/.test(S),/revoke all on public\.chat_mensajes from anon/.test(S)].join(),'true,true,true,true');

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exitCode=mal?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
