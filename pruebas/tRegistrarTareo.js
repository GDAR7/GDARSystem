// Asistencia · botón "Registrar Tareo": sin señal no registra nada, trae el
// personal que falta, reintenta una vez y dice el motivo de la falla.
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const SRC=fs.readFileSync(R+'js/personal.js','utf8');
const tramo=(a,b)=>SRC.slice(SRC.indexOf(a),SRC.indexOf(b));
const toCamel=o=>{const r={};for(const[k,v]of Object.entries(o))r[k.replace(/_([a-z])/g,(_,c)=>c.toUpperCase())]=v;return r;};

function escenario(o){
  const alerts=[],ups=[];let fallos=o.fallos||0;
  const res=(data,error)=>Promise.resolve({data,error});
  const ctx={console,Math,JSON,Object,Array,String,Number,Set,Promise,toCamel,
    setTimeout:f=>f(),today:()=>'2026-11-28',AP:'',toast(){},confirm:()=>true,
    alert:m=>alerts.push(m),nid:()=>900+ups.length,
    document:{getElementById:()=>({value:'2026-11-28'})},
    DB:{personal:o.personal||[],asistencia:[],tareaje:[]},
    supaUpsert:async(k,rec)=>{ups.push(rec.personalId);if(fallos>0){fallos--;return{message:o.msg||'Failed to fetch'};}return null;},
    supa:{from:t=>({select:()=>({eq:()=>o.sinRed?Promise.reject(new Error('Failed to fetch'))
        :res(t==='asistencia'?[{personal_id:1,fecha:'2026-11-28',hora_entrada:'19:26'},{personal_id:151,fecha:'2026-11-28',hora_entrada:'19:26'}]:[],null),
      in:(c,ids)=>res(ids.filter(i=>i===151).map(id=>({id,ape:'PALOMINO',nom:'ROGER',proy:'X'})),null)})})}};
  vm.createContext(ctx);
  vm.runInContext('const AM_DIAS_A5=4;'+tramo('// Devuelve true si trajo asistencia','// ── ESCÁNER QR')
    +tramo('async function registrarTareoAsistencia','function _swSelTipo'),ctx);
  return vm.runInContext('registrarTareoAsistencia()',ctx).then(()=>({alerts,ups,ctx}));
}
(async()=>{
  let r=await escenario({sinRed:true,personal:[{id:1,ape:'A',nom:'B'}]});
  es('sin señal: no registra nada y avisa',[r.ups.length,/No se registró nada/.test(r.alerts[0])],[0,true]);
  r=await escenario({personal:[{id:1,ape:'A',nom:'B'}]});
  es('persona que faltaba en la lista (#151): se trae y se registra',[r.ups.sort(),r.alerts.length],[[1,151],0]);
  r=await escenario({personal:[{id:1,ape:'A',nom:'B'},{id:151,ape:'P',nom:'R'}],fallos:1});
  es('un corte de señal: reintenta solo y queda bien',[r.alerts.length,r.ups.length],[0,3]);
  r=await escenario({personal:[{id:1,ape:'A',nom:'B'},{id:151,ape:'P',nom:'R'}],fallos:99});
  es('falla siempre: dice el motivo (conexión)',/Motivo: Sin conexión/.test(r.alerts[0]),true);
  r=await escenario({personal:[{id:1,ape:'A',nom:'B'},{id:151,ape:'P',nom:'R'}],fallos:99,msg:'new row violates row-level security policy'});
  es('  o sesión vencida',/Motivo: La sesión venció/.test(r.alerts[0]),true);
  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exitCode=mal?1:0;
})();
