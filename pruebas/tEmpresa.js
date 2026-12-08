const fs=require('fs');
const R='c:/Users/LENOVO/OneDrive/Documents/GitHub/GDARSystem/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+g+(b?'':'  (esperado '+e+')'));};

// ── El orden de carga es lo que puede romperlo todo ───────────────────────
const html=fs.readFileSync(R+'index.html','utf8');
const orden=[...html.matchAll(/<script src="js\/([^"?]+)/g)].map(m=>m[1]);
console.log('\n== empresa.js carga antes que config.js ==');
const iEmp=orden.indexOf('empresa.js'),iCfg=orden.indexOf('config.js');
es('empresa.js está en index.html',iEmp>=0,true);
es('  y va antes que config.js',iEmp<iCfg&&iEmp>=0,true);
es('la plantilla NO se carga',orden.includes('empresa.ejemplo.js'),false);

// ── Simular el navegador: mismo orden, mismo ámbito global ────────────────
const nodos={logoEmpresa:{id:'logoEmpresa',src:'09.-ERP/Imagenes/ECOSERMO-LOGO.png',alt:'Logo'}};
global.document={getElementById:id=>nodos[id]||null,querySelector:()=>null,
  querySelectorAll:()=>[],addEventListener:()=>{}};
global.window={location:{href:'https://ecosermo.gdarei.com/'},open:()=>null};
global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
let creado=null;
global.supabase={createClient:(u,k)=>{creado={u,k};return{from:()=>({})};}};

const src=fs.readFileSync(R+'js/empresa.js','utf8')+'\n'+fs.readFileSync(R+'js/config.js','utf8')
 +'\n;global.EMPRESA=EMPRESA;global.USERS=USERS;global.AREAS=AREAS;'
 +'global.SUPA_URL=SUPA_URL;global.EMPRESA_USERS=EMPRESA_USERS;';
eval(src);

console.log('\n== Los dos juntos arrancan ==');
es('la empresa se identifica',EMPRESA.nombre,'ECOSERMO');
es('  con su RUC',EMPRESA.ruc,'20571533180');
es('  y su logo',EMPRESA.logo,'09.-ERP/Imagenes/ECOSERMO-LOGO.png');
es('Supabase se creó con la URL de empresa.js',creado.u,SUPA_URL);
es('  y con su llave',creado.k.startsWith('sb_publishable_'),true);

console.log('\n== Los usuarios siguen intactos ==');
es('cantidad',USERS.length,22);   // Bella Cruz (BELCRU) salió el 17/11/2026; entró Wendy Velasquez (WEN_VE7)
const u=c=>USERS.find(x=>x.codigo===c);
es('el suyo existe',!!u('EIBEL25'),true);
es('  y ve todas las áreas',u('EIBEL25').areas.length,Object.keys(AREAS).length);
es('  Object.keys(A) resolvió de verdad',u('EIBEL25').areas.includes('remuneraciones'),true);
es('Jorge Jala sigue en Remuneraciones',u('JOR_JA').areas.includes('remuneraciones'),true);
es('Antony Cerquin conserva su recorte',!!u('ANT_CER').areaModules,true);
es('Noelia entra a Remuneraciones',u('NOEPAL').areas.includes('remuneraciones'),true);
es('la supervisión externa sigue limitada',u('CP.BISA_').areas.includes('remuneraciones'),false);
es('ningún código repetido',new Set(USERS.map(x=>x.codigo)).size,USERS.length);
es('Wendy ve solo Administración',u('WEN_VE7').areas.join(),'administracion');
es('todos tienen nombre y cargo',USERS.every(x=>x.nombre&&x.cargo),true);

// ── Permisos: el recorte por módulo solo cuenta dentro de areaModules ──────
// Escribir  {..., controlProyecto:['avanceMT']}  al nivel del usuario no hace
// nada: el menú lo ignora y la persona termina viendo TODA el área. Por eso
// una propiedad que se llame como un área, fuera de areaModules, es un error.
console.log('\n== Los recortes por módulo son coherentes ==');
const modsDe=area=>{
  const out=[];
  (AREAS[area]?.modules||[]).forEach(m=>{
    out.push(m.key);
    (m.children||[]).forEach(c=>out.push(c.key));
  });
  return out;
};
const sueltasArea=[],areaNoDada=[],modDesconocido=[];
USERS.forEach(x=>{
  Object.keys(x).forEach(k=>{
    if(k!=='areas'&&k!=='areaModules'&&AREAS[k])sueltasArea.push(x.codigo+'.'+k);
  });
  Object.entries(x.areaModules||{}).forEach(([a,lista])=>{
    if(!(x.areas||[]).includes(a))areaNoDada.push(x.codigo+'.'+a);
    const validos=modsDe(a);
    (lista||[]).forEach(m=>{if(!validos.includes(m))modDesconocido.push(x.codigo+'.'+a+'.'+m);});
  });
});
es('nadie tiene un área suelta fuera de areaModules',sueltasArea.join(',')||'ninguna','ninguna');
es('  todo recorte pertenece a un área concedida',areaNoDada.join(',')||'ninguno','ninguno');
es('  y todos los módulos nombrados existen',modDesconocido.join(',')||'ninguno','ninguno');
const sx=u('SIX_GQUI');
es('Sixto entra a Control de Proyecto',(sx.areas||[]).includes('controlProyecto'),true);
es('  con los cuatro módulos del recuadro',(sx.areaModules.controlProyecto||[]).join(','),
  'pizarra,avanceMT,dailyReport,recrecimiento');
es('  y puede editarlos, incluido el tareo',(sx.readOnlyModules||[]).join(','),'');
es('  sin perder lo que ya tenía (y con el Resumen Diario)',(sx.areaModules.administracion||[]).join(','),'asistencia,tareaje,resumenTareaje');

console.log('\n== Registro de campo: solo el Parte de Turno ==');
const campo=['ERV_RO','WIL_VE','EDW_QU','MIS_TE'];
es('están los cuatro',campo.every(c=>!!u(c)),true);
es('  con sus nombres',campo.map(c=>u(c).nombre).join(' · '),
  'Ervin Rojas · Wilner Vega · Edwin Quispe · Misael Tello');
es('cada uno entra a una sola área',campo.every(c=>u(c).areas.length===1&&u(c).areas[0]==='operaciones'),true);
es('  y dentro de ella, solo al Parte de Turno',
  campo.every(c=>(u(c).areaModules.operaciones||[]).join(',')==='parteTurno'),true);
es('  que existe de verdad en Operaciones',
  (AREAS.operaciones.modules||[]).some(m=>m.key==='parteTurno'),true);
es('no ven Supervisión ni Liberación',
  campo.every(c=>!u(c).areaModules.operaciones.includes('supervision')
    &&!u(c).areaModules.operaciones.includes('liberacion')),true);
es('el administrador principal sigue viendo todo',u('EIBEL25').areas.length,Object.keys(AREAS).length);
es('  incluido el Parte de Turno, porque no tiene recorte',!u('EIBEL25').areaModules,true);

console.log('\n== Quién entra directo a un solo módulo ==');
// Se ejecuta la regla real de js/utils.js sobre los 21 usuarios: solo los de
// registro de campo deben quedar sin Panel General.
const _uti=fs.readFileSync(R+'js/utils.js','utf8');
const _ini=_uti.indexOf('function _cuModuloUnico()');
const _fin=_uti.indexOf('\n}',_ini)+2;
const _cuModuloUnico=new Function('CU',_uti.slice(_ini,_fin)+';return _cuModuloUnico();');
const unicos=USERS.filter(x=>_cuModuloUnico(x)).map(x=>x.codigo).sort();
es('solo los cuatro de campo entran directo',unicos.join(','),'EDW_QU,ERV_RO,MIS_TE,WIL_VE');
es('  y entran al Parte de Turno',campo.map(c=>_cuModuloUnico(u(c))).join(','),'parteTurno,parteTurno,parteTurno,parteTurno');
es('el administrador sigue con su Panel General',_cuModuloUnico(u('EIBEL25')),null);
es('Almacén (un área sin recorte) no queda encerrado',_cuModuloUnico(u('YONMEL')),null);
es('Contabilidad (un área sin recorte) tampoco',_cuModuloUnico(u('JON_GO')),null);
es('BISA (dos áreas) tampoco',_cuModuloUnico(u('CP.BISA_')),null);
es('sin sesión no rompe',_cuModuloUnico(null),null);
// Ivan Vera: lo de Piero Sanchez y, además, el Parte de Turno con edición
const _iv=u('IVA_VE'), _pi=u('PIE_SA');
es('Ivan Vera existe',!!_iv&&_iv.nombre+' · '+_iv.cargo,'Ivan G. Vera Saenz · Controlador de equipos');
es('  con las áreas de Piero Sanchez',_pi.areas.every(a=>_iv.areas.includes(a)),true);
es('  los mismos módulos de Administración',JSON.stringify(_iv.areaModules.administracion),JSON.stringify(_pi.areaModules.administracion));
es('  el tareaje en solo consulta, como Piero',JSON.stringify(_iv.readOnlyModules),JSON.stringify(_pi.readOnlyModules));
es('  y de Operaciones, el Parte de Turno',JSON.stringify(_iv.areaModules.operaciones),'["parteTurno"]');
es('  que puede editar',(_iv.readOnlyModules||[]).includes('parteTurno'),false);
es('  no entra encerrado en un solo módulo',_cuModuloUnico(_iv),null);
es('al entrar se va a su módulo',/setPage\(_cuModuloUnico\(\)\|\|'dashboard'\)/.test(_uti),true);
es('el menú no le muestra Panel General',/let h = _unico\?'':/.test(_uti),true);
es('y si algo lo manda al tablero, vuelve a su formulario',/if\(k==='dashboard'&&typeof _cuModuloUnico==='function'\)/.test(_uti),true);

console.log('\n== config.js ya no lleva datos del cliente ==');
const cfg=fs.readFileSync(R+'js/config.js','utf8');
es('no declara SUPA_URL',/const SUPA_URL\s*=/.test(cfg),false);
es('no declara SUPA_KEY',/const SUPA_KEY\s*=/.test(cfg),false);
es('no lleva la lista de usuarios',/codigo:'EIBEL25'/.test(cfg),false);
es('  pero sí la arma',/const USERS=EMPRESA_USERS\(AREAS\)/.test(cfg),true);
es('AREAS se queda (es común a todos)',/const AREAS=\{/.test(cfg),true);

console.log('\n== El logo de los PDF sale de la config ==');
let conLogo=0,sueltas=0;
fs.readdirSync(R+'js').filter(f=>f.endsWith('.js')).forEach(f=>{
  const s=fs.readFileSync(R+'js/'+f,'utf8');
  if(f!=='empresa.js'&&f!=='empresa.ejemplo.js'){
    sueltas+=s.split('ECOSERMO-LOGO.png').length-1;
  }
  conLogo+=s.split('EMPRESA.logo').length-1;
});
es('29 usos de EMPRESA.logo en los PDF',conLogo>=29,true);
es('ninguna ruta de logo quedó suelta en js/',sueltas,0);
es('el login apunta al id',/id="logoEmpresa"/.test(html),true);
es('  y empresa.js lo repinta',nodos.logoEmpresa.src,EMPRESA.logo);
es('  con el alt de la empresa',nodos.logoEmpresa.alt,'ECOSERMO');

console.log('\n== La plantilla del cliente nuevo sirve ==');
const ej=fs.readFileSync(R+'js/empresa.ejemplo.js','utf8');
es('es JavaScript válido',(()=>{try{new Function(ej);return true;}catch(e){return false;}})(),true);
es('define las tres piezas',/const EMPRESA=/.test(ej)&&/const SUPA_URL/.test(ej)&&/const EMPRESA_USERS=/.test(ej),true);
es('no filtra la llave de ECOSERMO',ej.includes(creado.k),false);
es('  ni su URL',ej.includes(creado.u),false);
es('  ni sus códigos de acceso',/EIBEL25|OMARS|NOEPAL/.test(ej),false);
es('el instructivo existe',fs.existsSync(R+'herramientas/NUEVO-CLIENTE.md'),true);

console.log('\n== Un cliente distinto convive sin chocar ==');
// Se evalúa OTRO empresa.js en un ámbito propio, como lo haría su navegador
const otro=`
const EMPRESA={nombre:'OTRA S.A.C.',ruc:'20999999999',logo:'09.-ERP/Imagenes/OTRA.png'};
const SUPA_URL='https://otra.supabase.co';
const SUPA_KEY='sb_publishable_otra';
const EMPRESA_USERS=A=>[{codigo:'X1',dni:'1',nombre:'Uno',cargo:'Admin',areas:Object.keys(A)}];
return {EMPRESA,SUPA_URL,EMPRESA_USERS};`;
const o=new Function(otro)();
es('otra empresa se identifica sola',o.EMPRESA.nombre,'OTRA S.A.C.');
es('  con su propia base',o.SUPA_URL,'https://otra.supabase.co');
es('  distinta de la de ECOSERMO',o.SUPA_URL!==SUPA_URL,true);
es('sus usuarios son los suyos',o.EMPRESA_USERS(AREAS).length,1);
es('  y reciben todas las áreas',o.EMPRESA_USERS(AREAS)[0].areas.length,Object.keys(AREAS).length);

console.log('\n== Si empresa.js faltara, se nota al instante ==');
let error=null;
try{new Function(fs.readFileSync(R+'js/config.js','utf8'))();}catch(e){error=e.constructor.name;}
es('config.js solo no arranca',error,'ReferenceError');

console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
