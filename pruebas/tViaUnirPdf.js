// Reembolsables B.S. · «Unir PDF»: un solo archivo con los comprobantes filtrados
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=path.join(__dirname,'..')+'/';
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(58)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const SRC=fs.readFileSync(R+'js/reembolsables_otros.js','utf8');

const U=p=>'https://x/storage/v1/object/public/Reembolsables_BS_pdf/'+p;
const pg={innerHTML:''};
let pedidos=[],paginas=[],descargado=null,aviso='',alerta='',confirmar=true,malos=new Set();
// pdf-lib de mentira: cada archivo trae 2 páginas con su nombre
const PDFLib={PDFDocument:{
  create:async()=>({_p:[],copyPages:async(src,idx)=>idx.map(i=>src.nom+'#'+i),addPage(p){this._p.push(p);},
    getPageCount(){return this._p.length;},save:async function(){paginas=this._p.slice();return new Uint8Array([1]);}}),
  load:async buf=>{if(buf.malo)throw new Error('dañado');return{nom:buf.nom,getPageIndices:()=>[0,1]};}}};
const ctx={console:{log:console.log,warn:()=>{}},Math,JSON,Object,Array,String,Number,Set,Date,isFinite,parseInt,Promise,setTimeout:()=>{},
  PDFLib,Blob:function(){},URL:{createObjectURL:()=>'blob:x',revokeObjectURL:()=>{}},
  toast:x=>{aviso=x;},alert:x=>{alerta=x;},confirm:()=>confirmar,buscarFoco:()=>{},today:()=>'2026-12-25',
  fetch:async u=>{const nom=u.split('/').pop();pedidos.push(nom);
    if(nom==='404.pdf')return{ok:false,status:404};
    return{ok:true,arrayBuffer:async()=>({nom,malo:malos.has(nom)})};},
  document:{getElementById:id=>id==='page-viaticos'?pg:null,querySelector:()=>null,querySelectorAll:()=>[],
    createElement:()=>({click(){descargado=this.download;},remove(){}}),body:{appendChild:()=>{}},head:{appendChild:()=>{}}},
  SUPA_TABLES:{viaticos:'reembolsables_bbss'},
  DB:{viaticos:[
    {id:1,fecha:'2026-12-09',serie:'RCU 07',correlativo:'19',codigo:'R05',proveedor:'ECOSERMO',importe:1,pdfUrl:U('f19.pdf')},
    {id:2,fecha:'2026-12-08',serie:'RCU 07',correlativo:'9',codigo:'R05',proveedor:'ECOSERMO',importe:1,pdfUrl:U('f9.pdf')},
    {id:3,fecha:'2026-12-08',serie:'RCU 07',correlativo:'9',codigo:'R05',proveedor:'ECOSERMO',importe:1,pdfUrl:U('f9.pdf')},   // 2.º ítem, mismo PDF
    {id:4,fecha:'2026-11-28',serie:'RCU 07',correlativo:'2',codigo:'R05',proveedor:'ECOSERMO',importe:1,pdfUrl:U('f2.pdf')},
    {id:5,fecha:'2026-11-28',serie:'RCU 07',correlativo:'5',codigo:'R05',proveedor:'ECOSERMO',importe:1},                     // sin PDF
    {id:6,fecha:'2026-12-01',serie:'F001',correlativo:'100',codigo:'R02',proveedor:'GRIFO',importe:1,pdfUrl:U('g100.pdf')},
    {id:7,fecha:'2026-12-03',serie:'RCU 07',correlativo:'10',codigo:'R05',proveedor:'ECOSERMO',importe:1,pdfUrl:U('f10.pdf')}]}};
vm.createContext(ctx);vm.runInContext(SRC,ctx);
const ev=s=>vm.runInContext(s,ctx);

console.log('\n== Qué PDF entran y en qué orden ==');
const r=ev('_viaFacturasPdf(_viaRows())');
es('ordenado por serie y número (9 antes que 10)',r.docs.map(d=>d.factura),['F001 - 100','RCU 07 - 2','RCU 07 - 9','RCU 07 - 10','RCU 07 - 19']);
es('una factura con 2 ítems entra una sola vez',r.docs.filter(d=>d.factura==='RCU 07 - 9').length,1);
es('las facturas sin PDF se listan aparte',r.sinPdf,['RCU 07 - 5']);
ev("_viaFiltCod='R05'");
es('respeta el filtro de Cód. Reemb',ev('_viaFacturasPdf(_viaRows()).docs.map(d=>d.factura)'),['RCU 07 - 2','RCU 07 - 9','RCU 07 - 10','RCU 07 - 19']);
ev("_viaQ='GRIFO'");
es('respeta el buscador (nada que unir)',ev('_viaFacturasPdf(_viaRows()).docs.length'),0);
ev("_viaQ=''");
es('si un ítem tiene PDF, la factura no figura como sin PDF',
  ev(`_viaFacturasPdf([{id:1,serie:'A',correlativo:'1',pdfUrl:'u1'},{id:2,serie:'A',correlativo:'1'}]).sinPdf`),[]);

(async()=>{
  console.log('\n== Unir ==');
  await ev('_viaUnirPdf()');
  es('descarga los PDF en orden de factura',pedidos,['f2.pdf','f9.pdf','f10.pdf','f19.pdf']);
  es('todas las páginas de cada PDF, en ese orden',paginas,['f2.pdf#0','f2.pdf#1','f9.pdf#0','f9.pdf#1','f10.pdf#0','f10.pdf#1','f19.pdf#0','f19.pdf#1']);
  es('nombre del archivo con el código y la fecha',descargado,'Reembolsables_R05_2026-12-25.pdf');
  es('aviso final',aviso,'PDF unido: 4 comprobantes, 8 páginas');

  console.log('\n== Errores ==');
  pedidos=[];descargado=null;alerta='';
  ctx.DB.viaticos[0].pdfUrl=U('404.pdf');malos.add('f9.pdf');
  await ev('_viaUnirPdf()');
  es('sigue con los demás si uno falla',paginas,['f2.pdf#0','f2.pdf#1','f10.pdf#0','f10.pdf#1']);
  es('  y avisa cuáles no se pudieron leer',alerta.includes('2 de 4')&&alerta.includes('RCU 07 - 9, RCU 07 - 19'),true);
  es('  igual descarga lo que pudo',descargado,'Reembolsables_R05_2026-12-25.pdf');
  pedidos=[];confirmar=false;
  await ev('_viaUnirPdf()');
  es('si cancela la confirmación no descarga nada',pedidos.length,0);
  confirmar=true;ev("_viaFiltCod='';_viaQ='nada que coincida'");
  await ev('_viaUnirPdf()');
  es('sin PDF en lo filtrado: avisa',aviso,'Las facturas filtradas no tienen PDF adjunto');
  ev("_viaQ=''");

  console.log('\n== Botón ==');
  ev('rViaticos()');
  es('el botón «Unir PDF» está en la barra',/id="viaBtnUnir"[^>]*onclick="_viaUnirPdf\(\)"/.test(pg.innerHTML),true);

  console.log(`\n${mal?'✗ '+mal+' FALLAS':'OK todo bien'}  ·  ${ok}/${ok+mal}`);
  process.exit(mal?1:0);
})();
