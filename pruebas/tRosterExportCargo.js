// RR.HH. · Roster · Exportar a Excel por cargo (js/personal.js)
const fs=require('fs'),vm=require('vm'),path=require('path'),R=path.join(__dirname,'..');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const per=fs.readFileSync(path.join(R,'js/personal.js'),'utf8').replace(/^\uFEFF/,'');
const trozo=ini=>{const i=per.indexOf(ini);if(i<0)throw new Error('no está: '+ini);let n=0,j=per.indexOf('{',i);for(;j<per.length;j++){if(per[j]==='{')n++;else if(per[j]==='}'&&--n===0)break;}return per.slice(i,j+1);};
const src=[
  'const _ROSTER_CICLO_T=14, _ROSTER_CICLO_D=7, _ROSTER_CICLO=21;',"const _ROSTER_GUARDIAS=['A','B','C'];",
  "const _rFec=f=>String(f||'').slice(0,10);",
  trozo('function _rosterTipoCol('),trozo('function _rosterOvrDe('),trozo('function _rosterAddDays('),
  trozo('function _rosterTipo('),trozo('function _rosterTipoPersona('),trozo('function _rosterGetCfg('),trozo('function _rosterExportXLSX(')
].join('\n');

let hoja=null,archivo='',aviso='';
const ctx=vm.createContext({console,toast:x=>{aviso=x;},today:()=>'2026-12-26',
  TIPOS_TAREAJE:[],
  XLSX:{utils:{aoa_to_sheet:d=>({d}),book_new:()=>({}),book_append_sheet:(wb,ws)=>{hoja=ws.d;}},writeFile:(wb,n)=>{archivo=n;}},
  DB:{personal:[
    {id:1,ape:'ROJAS',nom:'MICHEL',cargo:'Op. Volquete',guardia:'A',est:'Activo'},
    {id:2,ape:'ALVA',nom:'LUIS',cargo:'OP. VOLQUETE',guardia:'B',est:'Activo'},
    {id:3,ape:'PEREZ',nom:'ANA',cargo:'Peon',guardia:'A',est:'Activo'},
    {id:4,ape:'SOTO',nom:'EVA',cargo:'Vigia',guardia:'C',est:'Activo'},
    {id:5,ape:'CESADO',nom:'X',cargo:'Peon',guardia:'A',est:'Cesado'},
    {id:6,ape:'SIN',nom:'GUARDIA',cargo:'Peon',guardia:'',est:'Activo'}],
    rosterConfig:[{guardia:'A',fechaInicio:'2026-12-01',turno:'DIA',activo:true},{guardia:'B',fechaInicio:'2026-12-08',turno:'NOCHE',activo:true},{guardia:'C',fechaInicio:'2026-12-15',turno:'DIA',activo:true}],
    rosterOvr:[],personalRosterCfg:[]}});
vm.runInContext(src,ctx);
const ev=x=>vm.runInContext(x,ctx);
const titulos=()=>hoja.filter(f=>/^(GUARDIA|CARGO:)/.test(String(f[0].v))).map(f=>String(f[0].v).split('  ·  ').slice(0,2).join(' · '));
const nombres=()=>hoja.filter(f=>f.length>2&&/, /.test(String(f[0].v))).map(f=>f[0].v+' | '+f[1].v);

console.log('\n== Como siempre (sin filtro, por guardia) ==');
ev(`_rosterExportXLSX('2026-12-01','2026-12-07')`);
es('un bloque por guardia',titulos(),['GUARDIA A · 2 personas','GUARDIA B · 1 persona','GUARDIA C · 1 persona']);
es('nombre de archivo de siempre',archivo,'Roster_Guardias_2026-12-01_2026-12-07.xlsx');
es('fuera cesados y sin guardia',nombres().length,4);

console.log('\n== Filtrar por cargo ==');
ev(`_rosterExportXLSX('2026-12-01','2026-12-07',{cargos:new Set(['OP. VOLQUETE']),agrupar:'guardia'})`);
es('solo el cargo elegido (sin importar mayúsculas)',nombres(),['ROJAS, MICHEL | OP. VOLQUETE','ALVA, LUIS | OP. VOLQUETE']);
es('  las guardias sin ese cargo no salen',titulos(),['GUARDIA A · 1 persona','GUARDIA B · 1 persona']);
es('  el período dice cuántos cargos',/1 cargo(?!s)/.test(hoja[1][0].v),true);
es('  archivo con el nombre del cargo',archivo,'Roster_Guardias_OP_VOLQUETE_2026-12-01_2026-12-07.xlsx');
es('  aviso con las personas exportadas',aviso,'✓ Excel exportado · 7 días · 2 personas');

console.log('\n== Agrupar por cargo ==');
ev(`_rosterExportXLSX('2026-12-01','2026-12-07',{cargos:null,agrupar:'cargo'})`);
es('un bloque por cargo, en orden',titulos(),['CARGO: OP. VOLQUETE · 2 personas','CARGO: PEON · 1 persona','CARGO: VIGIA · 1 persona']);
es('  la 2.ª columna es la guardia, ordenado por guardia',nombres().slice(0,2),['ROJAS, MICHEL | Guardia A','ALVA, LUIS | Guardia B']);
es('  cabecera de columna GUARDIA',hoja.some(f=>f[0].v==='NOMBRE'&&f[1].v==='GUARDIA'),true);
// cada persona usa el ciclo de SU guardia: A trabaja de día, B de noche el 08/12
ev(`_rosterExportXLSX('2026-12-08','2026-12-08',{cargos:new Set(['OP. VOLQUETE']),agrupar:'cargo'})`);
const f8=hoja.filter(f=>/, /.test(String(f[0].v))).map(f=>f[2].v);
es('  cada uno con el turno de su guardia',f8,['TD','TN']);
es('  archivo por cargo',archivo,'Roster_por_Cargo_OP_VOLQUETE_2026-12-08_2026-12-08.xlsx');

console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
process.exit(mal?1:0);
