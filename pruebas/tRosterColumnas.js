// Roster de Guardias · Cronograma: ancho ajustable de Nombre y Cargo.
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=String(g)===String(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(60)+'= '+g+(b?'':'  (esperado '+e+')'));};
const CARGO='OPERADOR DE EXCAVADORA SOBRE ORUGAS';
const DB={personal:[{id:1,ape:'CASTILLO RODRIGUEZ',nom:'ANTONY "TOÑO"',cargo:CARGO,est:'Activo',guardia:'A'}],
  rosterConfig:[{id:1,guardia:'A',fechaInicio:'2026-12-10',turno:'DIA',activo:true}],personalRosterCfg:[],rosterOvr:[]};
const vars={},mem={},body={innerHTML:'',style:{setProperty:(k,v)=>{vars[k]=v;}}};
const nuevo=()=>{const c=vm.createContext({DB,console,setTimeout,
  document:{getElementById:id=>id==='rosterBody'?body:null,querySelectorAll:()=>[],addEventListener(){}},window:{},
  localStorage:{getItem:k=>mem[k]||null,setItem:(k,v)=>{mem[k]=v;},removeItem:k=>{delete mem[k];}},toast(){},today:()=>'2026-12-17'});
  vm.runInContext(fs.readFileSync(R+'js/personal.js','utf8'),c);return x=>vm.runInContext(x,c);};
let ev=nuevo();
ev('rRoster()');
es('ancho normal',vars['--ros-nom']+'|'+vars['--ros-car'],'215px|125px');
es('el cargo sale completo, no a 18 letras',body.innerHTML.includes('>'+CARGO+'<'),true);
es('nombre completo al pasar el mouse, con comillas a salvo',body.innerHTML.includes('title="CASTILLO RODRIGUEZ, ANTONY &quot;TOÑO&quot;"'),true);
es('asa en Nombre y en Cargo',(body.innerHTML.match(/_rosterColArrastrar\(event/g)||[]).length,2);
es('sin anchos fijos viejos',/width:175px|width:125px/.test(body.innerHTML),false);
es('sin NaN ni undefined',/NaN|undefined/.test(body.innerHTML),false);
ev("_rosterFijarAncho('nom',300,true)");
es('cambia el ancho',vars['--ros-nom'],'300px');
ev=nuevo();ev('rRoster()');
es('  y se recuerda al recargar',vars['--ros-nom'],'300px');
ev("_rosterFijarAncho('nom',5);_rosterFijarAncho('car',9999)");
es('con mínimo y máximo',vars['--ros-nom']+'|'+vars['--ros-car'],'110px|420px');
ev('_rosterColNormal()');
es('Ancho normal borra lo guardado',vars['--ros-nom']+'|'+Object.keys(mem).length,'215px|0');
mem._rosterAnchos='{roto';ev=nuevo();ev('rRoster()');
es('un dato guardado dañado no rompe la pantalla',vars['--ros-nom'],'215px');
console.log('\n'+(mal?'X '+mal+' fallo(s)':'OK todo bien')+'  ·  '+ok+'/'+(ok+mal));
process.exit(mal?1:0);
