// Personal / RR.HH. · Documentos: licencias internas, EMO e ISEM
// y la pestaña Seguimiento (js/personalDocs.js, js/personalSeg.js, sql/personal_docs.sql)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+g+(b?'':'  (esperado '+e+')'));};
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
const nodos={};const nodo=id=>nodos[id]=nodos[id]||{id,value:'',style:{},options:[],innerHTML:'',textContent:'',classList:{toggle(){},add(){},remove(){}},remove(){delete nodos[id];}};
let TAB=[],err=null,ro=false,aviso='',fila=100,escrituras=0,hoja=null,listas=null;
const q=()=>{const r={data:TAB.map(x=>({...x})),error:err?{message:err}:null};return{order:()=>({range:async(a,b)=>({data:r.data.slice(a,b+1),error:r.error})})};};
const supa={from:()=>({select:q,
  insert:async f=>{escrituras++;if(err)return{error:{message:err}};f.forEach(x=>TAB.push({...x,id:++fila}));return{error:null};},
  upsert:async f=>{escrituras++;f.forEach(x=>Object.assign(TAB.find(y=>y.id===x.id),x));return{error:null};},
  delete:()=>({in:async(k,I)=>{escrituras++;TAB=TAB.filter(x=>!I.includes(x.id));return{error:null};}})})};
const ctx=vm.createContext({console,supa,TextDecoder,CU:{nombre:'Prueba'},today:()=>'2026-12-19',isModuleReadOnly:()=>ro,toast:m=>{aviso=m;},
  localStorage:{getItem:()=>null,setItem(){}},openM(){},closeM(){},bge:x=>x,nid:()=>3,syncSheet(){},
  EMPRESA:{logo:'l.png'},document:{addEventListener(){},querySelectorAll:()=>[],getElementById:id=>id==='pdModal'&&!nodos[id]?null:/^perFProy$/.test(id)?null:nodo(id),querySelector:()=>({textContent:''}),createElement:()=>({style:{},innerHTML:'',remove(){delete nodos.pdModal;}}),body:{appendChild:n=>{nodos[n.id]=n;}}},
  XLSX:{utils:{aoa_to_sheet:A=>{if(A[0][0]==='EQUIPO'){listas=A;return{};}hoja=A;const ws={'!ref':'x'};A.forEach((r,i)=>r.forEach((v,j)=>{ws[i+'_'+j]={v:v&&v.v!==undefined?v.v:v};}));return ws;},decode_range:()=>({e:{r:hoja.length-1,c:hoja[0].length-1}}),encode_cell:({r,c})=>r+'_'+c,book_new:()=>({}),book_append_sheet(){}},writeFile(){}},
  DB:{equipos:[['Línea Blanca','Volquete'],['Línea Blanca','Volquete'],['Línea Amarilla','Excavadora'],['Línea Amarilla','Rodillo'],['Línea Amarilla','Desmovilizado'],['Línea Blanca','Terceros'],['Vehículo Menor','Camioneta'],['Línea Blanca','Cisterna de agua'],['Vehículo Menor','Cisterna D2L']].map(([tipo,sub],id)=>({id,tipo,sub})),tareaje:[],proyectos:[],personal:[{id:1,dni:'40123456',ape:'PEREZ',nom:'JUAN',cargo:'OPERADOR',cat:'Operador LA',est:'Activo',ing:'2026-01-01'},{id:2,dni:'01234567',ape:'RIOS',nom:'ANA',cargo:'CONDUCTOR',cat:'Conductor VM',est:'Activo',ing:'2026-01-01'},{id:9,dni:'45678901',ape:'ZETA',nom:'LUIS',cargo:'PISO',est:'Inactivo',ing:'2026-01-01'}]}});
vm.runInContext('let _editPersonalId=null;\n'+['personal','personalDocs','personalSeg'].map(f=>fs.readFileSync(path.join(R,'js',f+'.js'),'utf8').replace(/^\uFEFF/,'')).join('\n')+'\n_refrescarTareajeSiActivo=function(){};_poblarProyPersonal=function(){};',ctx);
const ev=x=>vm.runInContext(x,ctx), espera=()=>new Promise(r=>setTimeout(r,15)), J=x=>JSON.stringify(x);
const limpio=h=>h.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
(async()=>{
console.log('\n== Página ==');
es('tres pestañas en la ficha',(html.match(/id="perTab\d"/g)||[]).length,3);
es('contenedor, filtro y columna',['id="perP2"','id="perFDoc"','id="perDocBarra"','<th>Documentos</th>'].every(x=>html.includes(x)),true);
es('encabezados = celdas de la lista',(html.match(/<tr><th>DNI<\/th><th>Apellidos y Nombres<\/th><th>Cargo<\/th><th>Categoría.*?<\/tr>/)[0].match(/<th/g)||[]).length,14);

es('menús Exportar y Opciones en las dos vistas',(html.match(/class="per-menu" role="menu" hidden/g)||[]).length,4);
es('equipos: subtipos de GDAR, sin repetir ni Terceros',J(ev('_pdEquipos().map(g=>g.L)')),'[["Excavadora","Rodillo"],["Cisterna de agua","Volquete"],["Camioneta","Cisterna D2L"]]');

console.log('\n== Vigencia (hoy 19/12/2026) ==');
const est=f=>ev(`_pdEstado({caducidad:${J(f)}})`);
es('ayer, hoy, +30, +31, sin fecha',['2026-12-18','2026-12-19','2027-01-18','2027-01-19',null].map(est).join(),'ven,por,por,ok,sf');
es('sin documento',ev('_pdEstado(null)'),'no');

console.log('\n== Fechas del Excel ==');
const F=v=>ev(`String(_pdFecha(${J(v)}))`);
es('texto, guiones, año corto, ISO',[F('5/03/2026'),F('05-03-2026'),F('5/3/26'),F('2026-03-05')].join(),'2026-03-05,2026-03-05,2026-03-05,2026-03-05');
es('número de Excel',F(46086),'2026-03-05');
es('vacía, guion y "No aplica"',[F(''),F('-'),F('No aplica')].join('|'),'||');
es('31/02 y texto: no se entienden',[F('31/02/2026'),F('pendiente')].join(),'null,null');

console.log('\n== Ficha ==');
ev('rPersonal()');await espera();
es('la lista abre y muestra LIC, EMO, ISEM',limpio(nodos.tbPersonal.innerHTML).includes('LIC EMO ISEM'),true);
ev('openPersonalEdit(1)');await espera();
es('sin licencia: lo dice, sin obligar',nodos.perP2.innerHTML.includes('Sin licencia interna'),true);
ev("_pdAgregar();_pdCambia('lic.0','licencia','Volquete');_pdCambia('lic.0','categoria','A-IIIb');_pdCambia('lic.0','emision','2026-01-10');_pdCambia('lic.0','caducidad','2027-01-10');_pdCambia('lic.0','restricciones','Uso de lentes');_pdAgregar();_pdCambia('lic.1','licencia','Excavadora');_pdCambia('lic.1','caducidad','2026-12-01');_pdCambia('EMO','emision','2026-06-01');_pdCambia('EMO','caducidad','2027-06-01')");
es('la etiqueta cambia sin redibujar el formulario',limpio(nodos['pdPill_lic.1'].innerHTML).trim(),'Vencido');
ev('gPersonal()');await espera();
es('guarda dos licencias y el EMO',TAB.map(x=>x.tipo+' '+(x.licencia||'')).join(),'LIC Volquete,LIC Excavadora,EMO ');
es('  con su categoría; sin ella no se envía la columna',TAB[0].categoria+' '+('categoria' in TAB[2]),'A-IIIb false');
es('  con fechas y restricciones',J([TAB[0].emision,TAB[0].caducidad,TAB[0].restricciones]),'["2026-01-10","2027-01-10","Uso de lentes"]');
es('  la lista avisa vencido (una de dos)',nodos.tbPersonal.innerHTML.includes('LIC 2')&&nodos.tbPersonal.innerHTML.includes('vencido hace 18 días'),true);
escrituras=0;ev('openPersonalEdit(1)');await espera();
es('se elige de listas: equipo y categoría marcados',['<option value="Volquete" selected>','<option value="A-IIIb" selected>','optgroup label="Línea Amarilla"'].every(x=>nodos.perP2.innerHTML.includes(x)),true);
es('un equipo guardado fuera de la lista no se pierde',ev("_pdOpc('Grúa',_pdEquipos(),'-')").includes('<option value="Grúa" selected>'),true);
ev('gPersonal()');await espera();
es('guardar sin cambios no escribe',escrituras,0);
ev('openPersonalEdit(1)');await espera();ev("_pdQuitar(1);_pdCambia('lic.0','caducidad','2027-03-01');_pdCambia('EMO','emision','');_pdCambia('EMO','caducidad','');gPersonal()");await espera();
es('quitar, cambiar y vaciar',J(TAB.map(x=>[x.licencia,x.caducidad])),'[["Volquete","2027-03-01"]]');
ev('openPersonalEdit(1)');await espera();ev("_pdCambia('lic.0','caducidad','2025-01-01')");escrituras=0;ev('gPersonal()');await espera();
es('caducidad antes de emisión: no guarda',aviso+' '+escrituras+' '+ev('_perTab'),'Licencia 1: la caducidad no puede ser antes de la emisión 0 2');
ev("_pdCambia('lic.0','caducidad','2027-03-01');_pdAgregar();_pdCambia('lic.1','emision','2026-01-01');gPersonal()");await espera();
es('licencia sin nombre: avisa',aviso,'Licencia 2: elija el equipo');
ev('openPersonalEdit(1);gPersonal()');await espera();
es('guardar antes de que carguen no borra nada',TAB.length,1);
ev("openPersonalNew()");await espera();
['wDni','wApe','wNom'].forEach((k,i)=>nodo(k).value=['47777777','NUEVO','PEPE'][i]);
ev("_pdCambia('ISEM','emision','2026-12-01');_pdCambia('ISEM','caducidad','2027-12-01');gPersonal()");await espera();
es('trabajador nuevo: con su ISEM',J(TAB.filter(x=>x.tipo==='ISEM').map(x=>[x.personal_id,x.caducidad])),'[[3,"2027-12-01"]]');

console.log('\n== Filtro ==');
const filtro=k=>{nodo('perFDoc').value=k;ev('_perFiltrar()');return ev('_perFiltered.map(p=>p.id).join()');};
TAB.push({id:500,personal_id:9,tipo:'EMO',caducidad:'2026-01-01'});await ev('_pdRefrescar()');
es('sin ISEM: no incluye inactivos',filtro('ISEM'),'1,2');
es('vencidos: el inactivo no cuenta',filtro('ven'),'');
nodo('perFEst').value='Inactivo';es('  salvo que se pidan en Estado',filtro('ven'),'9');nodo('perFEst').value='';filtro('');

console.log('\n== Excel ==');
ev('_pdPlantilla()');
es('plantilla: una fila por trabajador, con DNI completo',hoja.length+' '+hoja[2][0],'5 01234567');
es('  segunda hoja con equipos y categorías',listas[1].join('|'),'Excavadora|Línea Amarilla||A-I');
ctx.H=[['CONTROL DE DOCUMENTOS'],hoja[0],
  ['40123456','PEREZ','','OP. VOLQUETE','','','01/04/2027','','01/06/2026','01/06/2027','',''],
  [1234567,'RIOS','','Camioneta','a3c','10/01/2026','10/01/2027','Solo día','','','31/02/2026',''],
  [1234567,'RIOS','','cisterna  de AGUA','','10/01/2026','10/01/2027','','','','',''],
  ['99999999','NADIE','','Grúa','','','','','','','',''],['45678901','ZETA','','','','','','','','','','']];
const D=ev('_pdImp=_pdInterpretar(H)');
es('3 nuevos, 1 cambia, 2 con problema',[D.nuevas.length,D.cambian.length,D.malas.length].join(),'3,1,2');
es('  DNI sin el cero inicial: lo encuentra',D.nuevas.filter(x=>x.dni==='01234567').length,2);
es('  la categoría se reconoce',D.nuevas.find(x=>x.f.tipo==='LIC').f.categoria+' '+D.cambian[0].f.categoria,'A-IIIc A-IIIb');
es('  celda vacía conserva emisión y restricciones',J([D.cambian[0].f.emision,D.cambian[0].f.caducidad,D.cambian[0].f.restricciones]),'["2026-01-10","2027-04-01","Uso de lentes"]');
es('  problemas con su motivo',D.malas.map(x=>x.m).join(' | '),'ISEM: fecha que no se entiende | el DNI no está en Personal');
es('  vista previa sin NaN ni undefined',/NaN|undefined/.test(ev("_pdImp.archivo='x.xlsx';_pdImpHtml()")),false);
const n0=TAB.length;await ev('_pdImpGuardar()');
es('  guarda',TAB.length-n0+' '+TAB.find(x=>x.licencia==='Volquete').caducidad,'3 2027-04-01');
const D2=ev('_pdInterpretar(H)');es('volver a subirlo no duplica',[D2.nuevas.length,D2.cambian.length,D2.iguales].join(),'0,0,4');
ctx.H2=[['N°','DNI','Licencia','Fecha de emisión','Fecha de caducidad','Restricciones','Fecha EMO','Vencimiento EMO'],[1,'40123456','Rodillo','1/01/2026','1/01/2027','','','']];
es('encabezados como los escribió el usuario',J(ev('_pdCabecera(H2).c')),'{"dni":1,"lic":2,"licI":3,"licF":4,"restr":5,"emoI":6,"emoF":7}');
let m='';try{ev("_pdInterpretar([['a','b']])");}catch(e){m=e.message;}es('archivo equivocado: lo explica',m.startsWith('No encuentro la columna DNI'),true);
ev('exportPersonalXLSX()');
const fi=hoja.map(r=>r.map(c=>c.v));es('Exportar Excel: 16 columnas con documentos',fi[4].length+' '+fi[4].slice(12).join(),'16 LICENCIAS INTERNAS,RESTRICCIONES,EMO CADUCA,ISEM CADUCA');
es('  todas las filas del mismo ancho',new Set(fi.map(r=>r.length)).size,1);

const malo=(e,c)=>{ctx.H3=[['DNI','Equipo','Categoría de licencia'],['40123456',e,c]];return ev('_pdInterpretar(H3).malas.map(x=>x.m).join()');};
es('Excel: equipo dudoso, fuera de lista o categoría mala',[malo('Cisterna',''),malo('Grúa',''),malo('Rodillo','Z9')].map(x=>x.includes('un solo equipo')?'equipo':x.includes('no está en la lista')?'categoría':x).join(),'equipo,equipo,categoría');
ctx.H4=[['DNI','Categoría','Licencia'],['40123456','Operador LA','Rodillo']];es('  la categoría del trabajador no se confunde',J(ev('(d=>[d.nuevas.length,d.malas.length])(_pdInterpretar(H4))')),'[1,0]');

console.log('\n== Seguimiento ==');
ctx.D5=[[1,'LIC','2026-12-01','Volquete'],[1,'LIC','2027-12-01','Rodillo'],[1,'EMO','2027-01-02'],[2,'ISEM',null],[9,'EMO','2020-01-01']].map(([personal_id,tipo,caducidad,licencia],id)=>({id,personal_id,tipo,caducidad,licencia}));
ev("_pdDatos=D5;DB.personal=DB.personal.filter(p=>p.id!==3).concat({id:4,dni:'44444444',ape:'PISO',nom:'X',cat:'Personal Piso',est:'Activo'});_perVer('seg')");
const cta=k=>ev("_psBase().filter(r=>r.k==='"+k+"').length");
es('vencido, por vencer, vigente, falta',['ven','por','ok','no'].map(cta).join(),'1,1,1,6');
es('  Personal Piso no necesita licencia',ev("_psFilas().some(r=>r.p.id===4&&r.t==='LIC')"),false);
es('abre con vencidos y por vencer, el más urgente primero',ev('_psVer(_psBase()).map(_psPlazo).join()'),'Vencido hace 18 días,Vence en 14 días');
es('  sin inactivos y con aviso en la pestaña',nodos.psCuerpo.innerHTML.includes('ZETA')+' '+nodos.perVNum.textContent,'false 2');
ev("_psPon('k','no')");es('tarjeta: filtra',ev('_psVer(_psBase()).length')+' '+ev('_psF.k'),'6 no');
ev("_psPon('k','no')");es('  y al repetir, quita',ev('_psF.k'),'');
ev("_psPon('tipo','EMO')");es('por tipo de documento',ev('_psVer(_psBase()).length'),1);ev("_psPon('tipo','')");
ev("_psPon('busq','volquete')");es('búsqueda por equipo',ev('_psVer(_psBase()).length'),1);ev("_psPon('busq','')");
ev('_psExcel()');es('Excel: lo que se ve',hoja.length+' '+hoja[3][5].v+' '+hoja[3][8].v,'5 Licencia · Volquete Vencido hace 18 días');
es('PDF: mismas filas',(ev("_psPdfHtml(_psDatos(),'l.png')").match(/<tr>/g)||[]).length,3);
ev("_psEditar(1)");await espera();es('el lápiz abre la pestaña Documentos',ev('_perTab'),2);

console.log('\n== Solo lectura y sin el SQL ==');
ro=true;ev('_pdImportar()');es('solo lectura: no importa',aviso.startsWith('No tiene permiso'),true);ro=false;
err="Could not find the table 'public.personal_docs' in the schema cache";ev('_pdDatos=null;rPersonal()');await espera();
es('sin tabla: la lista funciona y avisa',nodos.perDocBarra.innerHTML.includes('sql/personal_docs.sql')&&nodos.psCuerpo.innerHTML.includes('sql/personal_docs.sql')&&nodos.tbPersonal.innerHTML.includes('PEREZ'),true);
ev('openPersonalEdit(1)');await espera();escrituras=0;ev('gPersonal()');await espera();
es('  la ficha se guarda igual',aviso.startsWith('Trabajador actualizado')+' '+escrituras,'true 0');
console.log('\n'+(mal?'FALLAN '+mal:'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));process.exit(mal?1:0);
})();
