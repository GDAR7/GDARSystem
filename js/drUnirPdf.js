// ═══════════════════════════════════════════════════════════════════════
//  DAILY REPORT · pestaña "Unir PDF"
//  Une en un solo PDF: el Daily Report de GDAR + partes escaneados + evidencias.
//  Los archivos se leen en esta computadora: no se suben ni se guardan en GDAR.
//  pdf-lib se descarga solo la primera vez que se agrega un archivo.
// ═══════════════════════════════════════════════════════════════════════
const _DRU_PDFLIB='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
const _DRU_TIPOS=[['gdar','Daily Report de GDAR','El PDF que genera el sistema (🖨️ Imprimir / PDF)'],
  ['escaneo','Partes de equipos','El escaneo del día, desde OneDrive'],
  ['evidencia','Evidencias fotográficas','El reporte de fotos, desde OneDrive']];
const _DRU_A4=[595.28,841.89],_DRU_LADO=2000;
let _druArch=[],_druSerie=0,_druLibP=null,_druListo=false,_druOcupado=false;
const _dru$=id=>document.getElementById(id);

function _druLib(){
  if(typeof PDFLib!=='undefined')return Promise.resolve(PDFLib);
  if(!_druLibP)_druLibP=new Promise((ok,mal)=>{
    const s=document.createElement('script');s.src=_DRU_PDFLIB;
    s.onload=()=>typeof PDFLib!=='undefined'?ok(PDFLib):mal(new Error('pdf-lib no cargó'));
    s.onerror=()=>{_druLibP=null;mal(new Error('No se pudo descargar pdf-lib (¿sin internet?)'));};
    document.head.appendChild(s);
  });
  return _druLibP;
}

// ── Pestañas del módulo ────────────────────────────────────────────────
function drTab(n){
  [['drTabRep','drRoot'],['drTabPdf','druRoot']].forEach(([b,c],i)=>{
    const on=i+1===n;_dru$(b)?.classList.toggle('active',on);const el=_dru$(c);if(el)el.style.display=on?'':'none';
  });
  if(n===2)_druAbrir();
}
function _druAbrir(){
  const root=_dru$('druRoot');if(!root)return;
  if(!_druListo){_druEstilos();_druArmar(root);_druListo=true;}
  // Si aún no hay archivos, toma la fecha elegida en la pestaña Daily Report
  const fr=_dru$('drFecha');if(!_druArch.length&&fr&&fr.value){_dru$('druFecha').value=fr.value;_druCodigo();}
}

function _druEstilos(){
  if(_dru$('druCss'))return;
  const st=document.createElement('style');st.id='druCss';
  st.textContent=`
  .dru{max-width:900px}
  .dru-sec{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:14px 16px;margin-bottom:14px}
  .dru-sec h3{font-size:.9rem;margin:0 0 10px;color:var(--text);font-weight:700}
  .dru-datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
  .dru label{display:block;font-size:.78rem;color:var(--muted2)}
  .dru input[type=date],.dru input[type=text]{width:100%;font:inherit;font-size:.85rem;color:var(--text);padding:7px 9px;border:1px solid var(--border);border-radius:6px;background:var(--panel2);margin-top:4px;box-sizing:border-box}
  .dru-cargas{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
  .dru-zona{position:relative;border:2px dashed var(--border);border-radius:8px;padding:12px 14px;cursor:pointer}
  .dru-zona:hover,.dru-zona.sobre,.dru-zona:focus-within{border-color:#10b981;background:#10b98110}
  .dru-zona b{display:block;color:var(--text);font-size:.85rem}.dru-zona span{font-size:.75rem}
  .dru-zona input{position:absolute;width:1px;height:1px;opacity:0}
  .dru-lista{list-style:none;margin:0;padding:0}
  .dru-lista li{display:flex;gap:8px;align-items:center;border-top:1px solid var(--border);padding:8px 0;font-size:.82rem;color:var(--text)}
  .dru-lista li:first-child{border-top:0}
  .dru-n{flex:0 0 24px;font-weight:700;color:#10b981}
  .dru-info{flex:1;min-width:0}.dru-info div{overflow-wrap:anywhere}.dru-info small{color:var(--muted2)}
  .dru button{font:inherit;font-size:.8rem;border:1px solid var(--border);background:var(--panel2);color:var(--text);border-radius:6px;min-width:34px;min-height:32px;padding:0 9px;cursor:pointer}
  .dru button:disabled{opacity:.35;cursor:default}
  .dru button:focus-visible,.dru input:focus-visible{outline:2px solid #10b981;outline-offset:1px}
  .dru .dru-prin{background:#10b981;border-color:#10b981;color:#000;font-weight:700;padding:0 18px;min-height:38px}
  .dru-check{display:flex!important;gap:8px;align-items:center;margin:0 0 10px;color:var(--text)!important;font-size:.82rem!important}
  .dru-check input{width:16px;height:16px;margin:0}
  .dru-nota{color:var(--muted2);font-size:.75rem;margin:10px 0 0}
  #druEstado{margin:10px 0 0;min-height:1.3em;font-size:.82rem}
  .dru-err{color:#ef4444}.dru-ok{color:#10b981}
  .dr-tabs{display:flex;gap:.3rem;margin-bottom:1rem;border-bottom:1px solid var(--border);align-items:flex-end}
  .dr-tab{padding:.55rem 1.1rem;background:transparent;border:none;border-bottom:2px solid transparent;color:var(--muted2);font-family:'Barlow',sans-serif;font-size:.82rem;cursor:pointer;white-space:nowrap}
  .dr-tab.active{color:#10b981;border-bottom-color:#10b981;font-weight:600}.dr-tab:hover{background:#ffffff05;color:var(--text)}
  @media(max-width:560px){.dru-lista li{flex-wrap:wrap}.dru-info{flex-basis:calc(100% - 34px)}}`;
  document.head.appendChild(st);
}

function _druArmar(root){
  root.innerHTML=`<div class="dru">
    <div class="dru-sec"><h3>1. Día del reporte</h3><div class="dru-datos">
      <label>Fecha<input type="date" id="druFecha" oninput="_druCodigo()"></label>
      <label>Código del reporte (nombre del PDF)<input type="text" id="druCodigo" autocomplete="off"></label></div></div>
    <div class="dru-sec"><h3>2. Archivos</h3><div class="dru-cargas" id="druCargas"></div>
      <p class="dru-nota">Acepta PDF, JPG y PNG. Los archivos se leen en esta computadora y no se suben a GDAR.</p></div>
    <div class="dru-sec"><h3>3. Orden del PDF</h3><ol class="dru-lista" id="druLista"></ol></div>
    <div class="dru-sec"><label class="dru-check"><input type="checkbox" id="druNumerar" checked>Numerar las páginas</label>
      <button type="button" class="dru-prin" id="druUnir" disabled onclick="_druGenerar()">Generar PDF unido</button>
      <p id="druEstado" role="status"></p></div></div>`;
  const hoy=new Date();_dru$('druFecha').value=new Date(hoy-hoy.getTimezoneOffset()*6e4).toISOString().slice(0,10);
  for(const [t,titulo,ayuda] of _DRU_TIPOS){
    const z=document.createElement('label');z.className='dru-zona';
    z.innerHTML=`<b>${titulo}</b><span>${ayuda}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png" multiple>`;
    const inp=z.querySelector('input');
    inp.onchange=async()=>{await _druRecibir([...inp.files],t);inp.value='';};
    z.ondragover=e=>{e.preventDefault();z.classList.add('sobre');};z.ondragleave=()=>z.classList.remove('sobre');
    z.ondrop=e=>{e.preventDefault();z.classList.remove('sobre');_druRecibir([...e.dataTransfer.files],t);};
    _dru$('druCargas').append(z);
  }
  // Evita que el navegador abra un archivo soltado fuera de las zonas (solo con esta pestaña visible)
  const fuera=e=>{const r=_dru$('druRoot');if(r&&r.offsetParent!==null&&!e.target.closest?.('.dru-zona'))e.preventDefault();};
  addEventListener('dragover',fuera);addEventListener('drop',fuera);
  _druPintar();_druCodigo();
}

function _druEst(t,c=''){const e=_dru$('druEstado');if(e){e.textContent=t;e.className=c;}}
function _druTam(b){return b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';}

async function _druAgregar(blob,nombre,tipo){
  const {PDFDocument}=await _druLib();
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const esPDF=String.fromCharCode(...bytes.slice(0,1024)).includes('%PDF-');
  const esImg=(bytes[0]===0xFF&&bytes[1]===0xD8)||(bytes[0]===0x89&&bytes[1]===0x50);
  if(!esPDF&&!esImg)throw new Error(`«${nombre}» no es PDF, JPG ni PNG. Guárdalo como PDF y vuelve a elegirlo.`);
  let paginas=1;
  if(esPDF){
    try{paginas=(await PDFDocument.load(bytes)).getPageCount();}
    catch(e){throw new Error(/encrypt/i.test(e.message)?`«${nombre}» está protegido. Quítale la protección y vuelve a elegirlo.`:`«${nombre}» está dañado y no se pudo leer.`);}
  }
  const a={id:++_druSerie,nombre,tipo,bytes,esPDF,paginas,giro:0};
  const orden=t=>_DRU_TIPOS.findIndex(x=>x[0]===t);
  let i=_druArch.findIndex(x=>orden(x.tipo)>orden(tipo));if(i<0)i=_druArch.length;
  _druArch.splice(i,0,a);_druPintar();
}

// Toma la fecha del nombre: 30.12.2026, 30-12-2026 o 2026-12-30
function _druFechaNombre(n){
  let m=n.match(/(?<!\d)(\d{1,2})[._-](\d{1,2})[._-](20\d{2})(?!\d)/),a=m&&[m[3],m[2],m[1]];
  if(!a){m=n.match(/(?<!\d)(20\d{2})[._-](\d{1,2})[._-](\d{1,2})(?!\d)/);a=m&&[m[1],m[2],m[3]];}
  return a&&+a[1]>=1&&+a[1]<=12&&+a[2]>=1&&+a[2]<=31?`${a[0]}-${a[1].padStart(2,'0')}-${a[2].padStart(2,'0')}`:'';
}
async function _druRecibir(files,tipo){
  if(!files.length)return;
  _druEst('Leyendo archivos…');const fallas=[];
  files.sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true}));
  for(const f of files){
    try{await _druAgregar(f,f.name,tipo);const d=_druFechaNombre(f.name);if(d){_dru$('druFecha').value=d;_druCodigo();}}
    catch(e){fallas.push(e.message);if(/pdf-lib/.test(e.message))break;}
  }
  fallas.length?_druEst(fallas.join(' '),'dru-err'):_druEst('');
}

function _druBoton(txt,etq,fn,off){const b=document.createElement('button');b.type='button';b.textContent=txt;b.title=etq;b.setAttribute('aria-label',etq);b.disabled=!!off;b.onclick=fn;return b;}
function _druPintar(){
  const L=_dru$('druLista');if(!L)return;L.replaceChildren();_dru$('druUnir').disabled=!_druArch.length||_druOcupado;
  if(!_druArch.length){const li=document.createElement('li');li.style.color='var(--muted2)';li.textContent='Aún no hay archivos.';L.append(li);return;}
  _druArch.forEach((a,i)=>{
    const li=document.createElement('li'),n=document.createElement('span'),d=document.createElement('div'),t=document.createElement('div'),s=document.createElement('small');
    n.className='dru-n';n.textContent=i+1;d.className='dru-info';t.textContent=a.nombre;
    s.textContent=`${_DRU_TIPOS.find(x=>x[0]===a.tipo)[1]} · ${a.paginas} pág. · ${_druTam(a.bytes.length)}${a.giro?' · girado '+a.giro+'°':''}`;
    d.append(t,s);
    const mover=k=>()=>{[_druArch[i],_druArch[i+k]]=[_druArch[i+k],_druArch[i]];_druPintar();};
    li.append(n,d,_druBoton('↑','Subir '+a.nombre,mover(-1),i===0),_druBoton('↓','Bajar '+a.nombre,mover(1),i===_druArch.length-1),
      _druBoton('⟳','Girar 90° '+a.nombre,()=>{a.giro=(a.giro+90)%360;_druPintar();}),_druBoton('Quitar','Quitar '+a.nombre,()=>{_druArch.splice(i,1);_druPintar();}));
    L.append(li);
  });
}

// Foto -> JPG derecho (respeta la orientación de la cámara), girado y con peso reducido
async function _druFotoJpg(a){
  const bmp=await createImageBitmap(new Blob([a.bytes]),{imageOrientation:'from-image'});
  const k=Math.min(1,_DRU_LADO/Math.max(bmp.width,bmp.height)),w=Math.round(bmp.width*k),h=Math.round(bmp.height*k),v=a.giro%180!==0;
  const c=document.createElement('canvas');c.width=v?h:w;c.height=v?w:h;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.translate(c.width/2,c.height/2);g.rotate(a.giro*Math.PI/180);g.drawImage(bmp,-w/2,-h/2,w,h);
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));return new Uint8Array(await b.arrayBuffer());
}
async function _druUnir(){
  const {PDFDocument,StandardFonts,rgb,degrees}=await _druLib();
  const out=await PDFDocument.create();
  for(const a of _druArch){
    if(a.esPDF){
      const src=await PDFDocument.load(a.bytes);
      for(const p of await out.copyPages(src,src.getPageIndices())){p.setRotation(degrees((p.getRotation().angle+a.giro)%360));out.addPage(p);}
    }else{
      const img=await out.embedJpg(await _druFotoJpg(a)),hor=img.width>img.height,[W,H]=hor?[_DRU_A4[1],_DRU_A4[0]]:_DRU_A4,m=24;
      const k=Math.min((W-2*m)/img.width,(H-2*m)/img.height),w=img.width*k,h=img.height*k;
      out.addPage([W,H]).drawImage(img,{x:(W-w)/2,y:(H-h)/2,width:w,height:h});
    }
  }
  if(_dru$('druNumerar').checked){
    const f=await out.embedFont(StandardFonts.Helvetica),ps=out.getPages();
    ps.forEach((p,i)=>{
      const t=`${i+1} / ${ps.length}`,w=f.widthOfTextAtSize(t,9),{x:X,y:Y,width:W,height:H}=p.getCropBox(),r=((p.getRotation().angle%360)+360)%360;
      const pos={0:[X+W-w-16,Y+10],90:[X+W-10,Y+H-w-16],180:[X+w+16,Y+H-10],270:[X+10,Y+w+16]}[r]||[X+W-w-16,Y+10];
      p.drawText(t,{x:pos[0],y:pos[1],size:9,font:f,color:rgb(.2,.2,.2),rotate:degrees(r)});
    });
  }
  return {bytes:await out.save(),paginas:out.getPageCount()};
}
// Código: DAILY REPORT - DR -DD-MM-AAAA. Cambia con la fecha y da nombre al PDF.
function _druCodigo(){const f=_dru$('druFecha'),c=_dru$('druCodigo');if(f&&c)c.value=f.value?'DAILY REPORT - DR -'+f.value.split('-').reverse().join('-'):'';}
function _druNombre(){return((_dru$('druCodigo').value||'').replace(/[\\/:*?"<>|]+/g,'-').trim()||'DAILY REPORT')+'.pdf';}
async function _druGenerar(){
  if(_druOcupado||!_druArch.length)return;
  if(!_dru$('druFecha').value){_druEst('Elige la fecha del Daily Report.','dru-err');_dru$('druFecha').focus();return;}
  _druOcupado=true;_dru$('druUnir').disabled=true;_druEst('Generando…');
  try{
    const r=await _druUnir(),url=URL.createObjectURL(new Blob([r.bytes],{type:'application/pdf'})),l=document.createElement('a');
    l.href=url;l.download=_druNombre();document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(url),6e4);
    _druEst(`${l.download}: ${r.paginas} páginas, ${_druTam(r.bytes.length)}.`,'dru-ok');
  }catch(e){console.error(e);_druEst('No se pudo generar el PDF: '+e.message,'dru-err');}
  _druOcupado=false;_druPintar();
}
_druEstilos();
