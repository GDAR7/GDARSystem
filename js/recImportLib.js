// ══ RECRECIMIENTO R3 · IMPORTAR LIBERACIONES ════════════════════════════════
// Lee el registro de calidad ("Liberaciones en campo", Excel o CSV) y llena las
// capas del Dique Auxiliar: toma las filas de Relleno común, ubica cada una en
// su capa, calcula el volumen (área × espesor) y lo guarda como tramo liberado
// en rec_corona_lib (sql/rec_corona_lib_vol.sql). Antes de guardar muestra una
// vista previa con lo que hay que corregir.
//
// Volver a subir el archivo no duplica: cada fila se reconoce por su Código APP.
// Lo corregido en una importación anterior se conserva.

let _rilDatos=null;   // {dique, archivo, filas, fuera, marcas, sinSql}

// ── Lectura ──────────────────────────────────────────────────────────────────
// CSV con ; o , y celdas entre comillas que pueden tener saltos de línea
function _rilCsv(t){
  t=String(t).replace(/^\uFEFF/,'');
  const sep=(t.match(/;/g)||[]).length>=(t.match(/,/g)||[]).length?';':',';
  const R=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const h=t[i];
    if(q){if(h==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=h;}
    else if(h==='"')q=true;
    else if(h===sep){r.push(c);c='';}
    else if(h==='\n'){r.push(c);R.push(r);r=[];c='';}
    else if(h!=='\r')c+=h;}
  if(c!==''||r.length){r.push(c);R.push(r);}
  return R;
}
const _rilNorm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
// "690,38" → 690.38 · "1,274" → 1274 · "1,273.56" → 1273.56 · "1,20." → 1.2
function _rilNum(v){
  if(typeof v==='number')return v;
  let t=String(v==null?'':v).replace(/\s/g,'').replace(/[.,]+$/,'');
  if(!/^\d[\d.,]*$/.test(t))return NaN;
  const p=t.lastIndexOf('.'),c=t.lastIndexOf(',');
  if(p>=0&&c>=0)t=p>c?t.replace(/,/g,''):t.replace(/\./g,'').replace(',','.');
  else if(c>=0)t=/^[1-9]\d{0,2}(,\d{3})+$/.test(t)?t.replace(/,/g,''):t.replace(',','.');
  return +t;
}
// "0+110,00", "0+048.050", 233 → metros
function _rilProg(v){return typeof v==='number'?v:_rcoProgLee(String(v==null?'':v).replace(/[.,]+\s*$/,''));}
// d/m/aaaa, aaaa-mm-dd o número de fecha de Excel → aaaa-mm-dd
function _rilFecha(v){
  const z=n=>String(n).padStart(2,'0');
  if(typeof v==='number'&&v>20000){const d=new Date(Math.floor(v-25569)*864e5);return d.getUTCFullYear()+'-'+z(d.getUTCMonth()+1)+'-'+z(d.getUTCDate());}
  const t=String(v==null?'':v).trim();let m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if(m&&+m[2]>=1&&+m[2]<=12&&+m[1]>=1&&+m[1]<=31)return m[3]+'-'+z(m[2])+'-'+z(m[1]);
  m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:null;
}
// Columnas por su encabezado, no por su letra: {fila, col:{…}, falta:[…]} o null
const _RIL_COLS={fecha:/^fecha lib/,turno:/^turno/,tipo:/^liberaciones recrecimiento/,codigo:/^codigo app/,capa:/^n[°ºo]? ?capa/,
  esp:/^espesor/,ini:/^prog\.? ?inicial/,fin:/^prog\.? ?final/,cota:/^cota/,area:/^area/,vol:/^volumen/,estatus:/^estatus general/,cond:/^condicion/};
function _rilCabecera(R){
  for(let i=0;i<Math.min(R.length,40);i++){
    const n=(R[i]||[]).map(_rilNorm), col={};
    Object.entries(_RIL_COLS).forEach(([k,re])=>{const j=n.findIndex(x=>re.test(x));if(j>=0)col[k]=j;});
    if(col.codigo!=null&&col.capa!=null)return{fila:i,col,falta:Object.keys(_RIL_COLS).filter(k=>k!=='vol'&&k!=='cond'&&k!=='turno'&&col[k]==null)};
  }
  return null;
}
// "Capa  N°CC-01" → CC-01 · "Capa N° 26" → C-26 · "Capa Niv. N° 02" solo si su
// cota es la de esa capa; si no, no tiene lugar en el plano
function _rilCapa(txt,cota,capas){
  const t=_rilNorm(txt), m=t.match(/(cc)?\s*-?\s*(\d{1,2})$/);if(!m)return null;
  const c=capas.find(x=>x.nombre===(m[1]?'CC-':'C-')+m[2].padStart(2,'0'));
  if(!c||(/niv/.test(t)&&!(Math.abs(cota-c.z1)<0.05)))return null;
  return c;
}

// ── Interpretación ───────────────────────────────────────────────────────────
// Devuelve {dique, filas, fuera} o lanza un Error con el motivo
function _rilInterpretar(R){
  const H=_rilCabecera(R);
  if(!H)throw new Error('No encuentro los encabezados "Código APP" y "N° Capa" en el archivo.');
  if(H.falta.length)throw new Error('Faltan columnas en el archivo: '+H.falta.join(', ')+'.');
  const k=H.col, filas=[],fuera=[],cods={},vistos={};
  const cuerpo=R.slice(H.fila+1).filter(r=>/^relleno comun/.test(_rilNorm(r[k.tipo]))&&String(r[k.codigo]||'').trim());
  cuerpo.forEach(r=>{const m=String(r[k.codigo]).toUpperCase().match(/-(DA|DI|DP)-/);if(m)cods[m[1]]=(cods[m[1]]||0)+1;});
  const dique=Object.keys(cods)[0]||(String(R[H.fila][k.tipo]).match(/\b(DA|DI|DP)\b/)||[])[1]||null;
  if(!dique)throw new Error('No se reconoce de qué dique es el archivo.');
  if(Object.keys(cods).length>1)throw new Error('El archivo mezcla diques: '+Object.keys(cods).join(', ')+'.');
  const capas=_rtaCapas(dique);
  cuerpo.forEach(r=>{
    const codigo=String(r[k.codigo]).trim(), capaTxt=String(r[k.capa]||'').replace(/\s+/g,' ').trim();
    const cotaA=_rilNum(r[k.cota]), espA=_rilNum(r[k.esp]), volA=k.vol!=null?_rilNum(r[k.vol]):NaN;
    let area=_rilNum(r[k.area]);
    // Áreas redondeadas a enteros ("1,274"): el detalle suele traer el valor exacto
    if(area===Math.round(area))for(const x of r){const m=String(x).match(/[ÁA]rea:\s*([\d.,]+)\s*m²/i),n=m?_rilNum(m[1]):NaN;if(Math.abs(n-area)<=0.5){area=n;break;}}
    const f={codigo,capaTxt,fecha:_rilFecha(r[k.fecha]),turno:k.turno!=null&&String(r[k.turno]||'').trim()||null,
      pi:_rilProg(r[k.ini]),pf:_rilProg(r[k.fin]),area,avisos:[],
      estatus:String(r[k.estatus]||'').trim().toUpperCase()||'OPEN',condicion:k.cond!=null&&String(r[k.cond]||'').trim()||null};
    if(/anulad/i.test(f.condicion||'')||/^anulad/i.test(f.estatus)){fuera.push({...f,motivo:'Anulada en el registro'});return;}
    if(vistos[codigo]){fuera.push({...f,motivo:'Código repetido en el archivo: se usa la primera fila'});return;}
    vistos[codigo]=1;
    const c=_rilCapa(capaTxt,cotaA,capas);
    if(!c){fuera.push({...f,motivo:'No es una capa del plano'+(isNaN(espA)?' (espesor variable)':'')});return;}
    f.capa=c.nombre;f.key='CAP:'+c.nombre;f.z1=c.z1;
    f.esp=c.esp;f.cota=c.z1;f.vol=volA>0?volA:null;
    if(isNaN(espA))f.avisos.push('Sin espesor en el archivo: se usa '+c.esp.toFixed(2)+' m');
    else if(Math.abs(espA-c.esp)>0.01)f.avisos.push('El archivo dice espesor '+espA.toFixed(2)+' m y la capa es de '+c.esp.toFixed(2)+' m: se usa '+c.esp.toFixed(2));
    if(isNaN(cotaA))f.avisos.push('Sin cota: se usa '+c.z1.toFixed(2));
    else if(Math.abs(cotaA-c.z1)>0.3)f.avisos.push('El archivo dice cota '+cotaA.toFixed(2)+' y la '+c.nombre+' termina en '+c.z1.toFixed(2)+': se usa '+c.z1.toFixed(2));
    else f.cota=cotaA;
    if(Math.abs(area-c.z1)<0.01){f.avisos.push('En el área está escrita la cota ('+area.toFixed(2)+'): escriba el área real');f.area=NaN;}
    filas.push(f);
  });
  // Progresiva final muy lejos de las capas vecinas (±2) de la misma serie
  const par=n=>{const [s,x]=n.split('-');return[s,+x];};
  filas.forEach(f=>{const [s,x]=par(f.capa);
    const V=filas.filter(o=>{const [s2,x2]=par(o.capa);return s2===s&&x2!==x&&Math.abs(x2-x)<=2&&!isNaN(o.pf);}).map(o=>o.pf);
    if(V.length&&f.pf>Math.max(...V)+25)f.avisos.push('Termina en '+_rcoProgFmt(f.pf)+' y las capas vecinas en '+_rcoProgFmt(Math.max(...V))+': revise la progresiva');});
  return{dique,filas,fuera};
}
// Lo que falta para poder guardar la fila (null = está completa)
function _rilError(f){
  if(!f.fecha)return'falta la fecha';
  if(isNaN(f.pi)||isNaN(f.pf)||f.pf<=f.pi)return'progresivas inválidas';
  if(!(f.area>0))return'falta el área';
  if(!(f.esp>0))return'falta el espesor';
  return null;
}
const _rilVol=f=>f.vol!=null?f.vol:(+f.area||0)*(+f.esp||0);
const _rilQuien=()=>(typeof CU!=='undefined'&&CU&&(CU.nombre||CU.codigo))||null;
const _rilFila=f=>({dique:_rilDatos.dique,elem:f.key,codigo:f.codigo,prog_ini:+f.pi.toFixed(2),prog_fin:+f.pf.toFixed(2),area:+f.area.toFixed(3),
  cota:+f.cota.toFixed(2),espesor:+f.esp.toFixed(3),volumen:+_rilVol(f).toFixed(3),fecha:f.fecha,turno:f.turno,estatus:f.estatus,condicion:f.condicion,por:_rilQuien()});
// Cruza con lo ya registrado. En las filas con aviso se conservan los valores
// corregidos en una importación anterior (el estatus y la fecha sí se actualizan).
function _rilCruzar(D){
  D.filas.forEach(f=>{
    const a=(_rcoLib||[]).find(x=>x.codigo===f.codigo);f.ant=a||null;
    if(a&&f.avisos.length){f.pi=+a.prog_ini;f.pf=+a.prog_fin;f.area=+a.area;f.cota=+a.cota;if(a.espesor!=null)f.esp=+a.espesor;f.conservada=true;}
  });
}
function _rilSituacion(f){
  if(_rilError(f))return'error';
  if(!f.ant)return'nueva';
  const n=_rilFila(f),a=f.ant;
  const igual=['elem','fecha','turno','estatus','condicion'].every(k=>(a[k]||null)===(n[k]||null))
    &&['prog_ini','prog_fin','area','cota','espesor','volumen'].every(k=>Math.abs((+a[k]||0)-n[k])<0.006);
  return igual?'igual':'cambia';
}
// Capas que quedarían completas: sin tramos en revisión y con un tramo liberado
// en cada sección donde aparecen. También las ya Liberadas con otra fecha.
function _rilMarcas(D){
  const dq=D.dique,S=_rtaSecs(dq),primera=!(_rcoLib||[]).some(x=>x.dique===dq&&x.codigo), out=[];
  const buenas=D.filas.filter(f=>!_rilError(f)).map(_rilFila), cods=new Set(buenas.map(x=>x.codigo));
  _rtaCapas(dq).forEach(c=>{
    const key='CAP:'+c.nombre, nuevos=buenas.filter(x=>x.elem===key);if(!nuevos.length)return;
    const L=_rcoLibDe(dq,key).filter(x=>!cods.has(x.codigo)).concat(nuevos);
    if(D.filas.some(f=>f.key===key&&_rilError(f))||L.some(_rcoAbierto))return;
    const fecha=L.map(x=>x.fecha).sort().pop(), r=_rcoReg(dq,key);
    if(r&&r.estado==='lib'){if(r.fecha!==fecha)out.push({key,capa:c.nombre,fecha,antes:r.fecha,on:primera});return;}
    if(S.filter(s=>_rtaEnSec(s,c)).every(s=>_rtaCubre(s,c,L)==='lib'))out.push({key,capa:c.nombre,fecha,antes:null,on:true});
  });
  // Conserva lo que ya se marcó o desmarcó en la ventana
  (D.marcas||[]).forEach(v=>{const m=out.find(x=>x.key===v.key);if(m)m.on=v.on;});
  return out;
}

// ── Pantalla ─────────────────────────────────────────────────────────────────
function _rilAbrir(){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  const i=document.createElement('input');i.type='file';i.accept='.csv,.xlsx,.xls,.xlsm';
  i.onchange=()=>{if(i.files&&i.files[0])_rilArchivo(i.files[0]);};i.click();
}
async function _rilArchivo(file){
  try{
    const buf=await file.arrayBuffer();let R;
    if(/\.(csv|txt)$/i.test(file.name)){
      let t=new TextDecoder('utf-8').decode(buf);if(t.includes('\uFFFD'))t=new TextDecoder('windows-1252').decode(buf);
      R=_rilCsv(t);
    }else{
      const wb=XLSX.read(buf,{type:'array'});
      for(const n of wb.SheetNames){const h=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});if(_rilCabecera(h)){R=h;break;}}
      if(!R)throw new Error('Ninguna hoja tiene los encabezados "Código APP" y "N° Capa".');
    }
    await _rilPreparar(R,file.name);
  }catch(e){toast(e.message||'No se pudo leer el archivo',true);}
}
async function _rilPreparar(R,nombre){
  const D=_rilInterpretar(R);
  if(D.dique!==_rcoDique)throw new Error('El archivo es del dique '+D.dique+' y está en '+_rcoDique+'.');
  if(!D.filas.length)throw new Error('El archivo no tiene filas de Relleno común.');
  const{error}=await supa.from('rec_corona_lib').select('codigo').limit(1);
  D.sinSql=!!error;D.archivo=nombre;
  _rilDatos=D;_rilCruzar(D);D.marcas=_rilMarcas(D);_rilPintar();
}
function _rilCerrar(){_rilDatos=null;const m=document.getElementById('rilModal');if(m)m.remove();}
function _rilCambia(i,campo,v){
  const f=_rilDatos.filas[i];
  f[campo]=campo==='pf'||campo==='pi'?_rilProg(v):_rilNum(v);
  if(campo==='area'||campo==='esp')f.vol=null;
  _rilDatos.marcas=_rilMarcas(_rilDatos);_rilPintar();
}
function _rilMarca(key,on){const m=_rilDatos.marcas.find(x=>x.key===key);if(m)m.on=on;_rilPintar();}
function _rilHtml(){
  const D=_rilDatos, sit=D.filas.map(_rilSituacion), num=k=>sit.filter(x=>x===k).length;
  const ok=D.filas.filter((f,i)=>sit[i]!=='error'), cer=ok.filter(f=>!_rcoAbierto(f)), abi=ok.filter(_rcoAbierto);
  const sum=(L,g)=>L.reduce((t,f)=>t+g(f),0), guardar=num('nueva')+num('cambia'), nM=D.marcas.filter(m=>m.on).length;
  const kpi=(l,v,c,s)=>`<div style="flex:1;min-width:130px;border:2px solid ${c};border-radius:9px;padding:.4rem .65rem;background:var(--panel2)"><div style="font-size:.6rem;color:var(--muted2);font-weight:700;text-transform:uppercase">${l}</div><div style="font-size:1rem;font-weight:900;color:${c};font-family:monospace">${v}</div><div style="font-size:.6rem;color:var(--muted2)">${s}</div></div>`;
  const inp='background:var(--panel);border:1px solid var(--border);border-radius:5px;padding:.2rem .35rem;color:var(--text);font-size:.7rem;font-family:monospace;width:88px';
  const v=x=>isNaN(x)?'':x, pr=x=>isNaN(x)?'':_rcoProgFmt(x);
  const tit=t=>`<div style="font-size:.7rem;font-weight:800;color:#f59e0b;margin:.8rem 0 .35rem">${t}</div>`;
  const revisar=D.filas.map((f,i)=>({f,i,e:_rilError(f)})).filter(x=>x.f.avisos.length||x.e).sort((a,b)=>!!b.e-!!a.e).map(({f,i,e})=>
    `<div style="border:1.5px solid ${e?'#ef4444':'#f59e0b'};border-radius:7px;padding:.4rem .55rem;margin-bottom:.3rem;font-size:.7rem">
      <div><b style="color:var(--text)">${_rcoH(f.capa)}</b> <span style="color:var(--muted2);font-family:monospace">${_rcoH(f.codigo)} · ${_rcoDMY(f.fecha)}</span> ${e?`<b style="color:#f87171">No se importará: ${_rcoH(e)}</b>`:''}${f.conservada?'<span style="color:#4ade80">Ya registrada: se conservan sus valores</span>':''}</div>
      <div style="color:#fbbf24;margin:.15rem 0 .3rem">${f.avisos.map(_rcoH).join('<br>')}</div>
      <div style="display:flex;gap:.6rem;flex-wrap:wrap;color:var(--muted2);font-size:.64rem">
        <label>Desde <input style="${inp}" value="${pr(f.pi)}" onchange="_rilCambia(${i},'pi',this.value)"></label>
        <label>Hasta <input style="${inp}" value="${pr(f.pf)}" onchange="_rilCambia(${i},'pf',this.value)"></label>
        <label>Área m² <input style="${inp}" value="${v(f.area)}" onchange="_rilCambia(${i},'area',this.value)"></label>
        <label>Espesor m <input style="${inp};width:60px" value="${v(f.esp)}" onchange="_rilCambia(${i},'esp',this.value)"></label>
        <span>Volumen <b style="color:var(--text);font-family:monospace">${_rcoM2(_rilVol(f))} m³</b></span></div></div>`).join('');
  const marcas=D.marcas.map(m=>`<label style="display:inline-flex;gap:.3rem;align-items:center;border:1px solid ${m.on?'#16a34a':'var(--border)'};border-radius:6px;padding:.15rem .45rem;font-size:.66rem;color:var(--text);cursor:pointer"><input type="checkbox" ${m.on?'checked':''} onchange="_rilMarca('${m.key}',this.checked)"> <b>${m.capa}</b> ${m.antes?_rcoDMY(m.antes)+' → ':''}${_rcoDMY(m.fecha)}</label>`).join('');
  const fuera=D.fuera.map(f=>`<div style="font-size:.68rem;color:var(--muted2);padding:.15rem 0"><b style="color:var(--text)">${_rcoH(f.capaTxt||'Sin capa')}</b> · ${_rcoH(f.codigo)} · ${isNaN(f.area)?'':_rcoM2(f.area)+' m² · '}${_rcoH(f.motivo)}</div>`).join('');
  const COL={nueva:'#4ade80',cambia:'#60a5fa',igual:'#94a3b8',error:'#f87171'};
  const todas=D.filas.map((f,i)=>`<tr><td style="color:${COL[sit[i]]};font-weight:700">${sit[i]}</td><td><b>${f.capa}</b></td><td>${_rcoH(f.codigo)}</td><td>${_rcoDMY(f.fecha)}</td><td>${pr(f.pi)} → ${pr(f.pf)}</td><td style="text-align:right">${isNaN(f.area)?'':_rcoM2(f.area)}</td><td style="text-align:right">${_rcoM2(_rilVol(f))}</td><td>${_rcoAbierto(f)?'<b style="color:#fb923c">'+_rcoH(f.condicion||'En revisión')+'</b>':'Liberado'}</td></tr>`).join('');
  const nada=D.sinSql||!(guardar||nM);
  return`<div role="dialog" aria-label="Importar liberaciones" style="background:var(--panel);border:1px solid var(--border);border-radius:12px;max-width:980px;width:100%;max-height:92vh;display:flex;flex-direction:column">
    <div style="display:flex;align-items:center;padding:.7rem .9rem;border-bottom:1px solid var(--border)"><div><b style="color:#f59e0b">📥 Importar liberaciones · ${D.dique}</b><div style="font-size:.65rem;color:var(--muted2)">${_rcoH(D.archivo)} · solo Relleno común</div></div>
      <button onclick="_rilCerrar()" aria-label="Cerrar" style="margin-left:auto;background:transparent;border:none;color:var(--muted2);font-size:1.1rem;cursor:pointer">✕</button></div>
    <div id="rilCuerpo" style="overflow:auto;padding:.8rem .9rem">
      ${D.sinSql?'<div style="border:2px solid #ef4444;border-radius:8px;padding:.5rem .7rem;font-size:.74rem;color:#fca5a5;margin-bottom:.6rem">⚠ Puede revisar, pero no guardar: falta ejecutar sql/rec_corona_lib_vol.sql en Supabase.</div>':''}
      <div style="display:flex;gap:.5rem;flex-wrap:wrap">
        ${kpi('Volumen liberado',_rcoM2(sum(cer,_rilVol))+' m³','#10b981',cer.length+' tramos')}${kpi('Área liberada',_rcoM2(sum(cer,f=>f.area))+' m²','#06b6d4','suma de los tramos')}
        ${kpi('En revisión',_rcoM2(sum(abi,_rilVol))+' m³','#ea580c',abi.length+' tramos, no suman')}${kpi('Por guardar',guardar,'#3b82f6',num('nueva')+' nuevas · '+num('cambia')+' cambian · '+num('igual')+' iguales')}</div>
      ${revisar?tit('Revise estas filas')+revisar:''}
      ${marcas?tit('Capas completas: se marcarán Liberadas con esta fecha')+`<div style="display:flex;gap:.3rem;flex-wrap:wrap">${marcas}</div>`:''}
      ${fuera?tit('No se importan')+fuera:''}
      <details style="margin-top:.8rem"><summary style="cursor:pointer;font-size:.72rem;color:var(--text)">Ver las ${D.filas.length} filas</summary><div style="overflow-x:auto"><table style="width:100%;font-size:.64rem;font-family:monospace;color:var(--text);white-space:nowrap"><thead><tr style="text-align:left;color:var(--muted2)"><th></th><th>Capa</th><th>Código</th><th>Fecha</th><th>Progresivas</th><th style="text-align:right">Área m²</th><th style="text-align:right">Volumen m³</th><th>Estado</th></tr></thead><tbody>${todas}</tbody></table></div></details>
    </div>
    <div style="display:flex;gap:.5rem;justify-content:flex-end;padding:.6rem .9rem;border-top:1px solid var(--border)">
      <button onclick="_rilCerrar()" style="padding:.4rem .9rem;background:transparent;border:1px solid var(--border);border-radius:7px;color:var(--muted2);font-size:.74rem;cursor:pointer">Cancelar</button>
      <button id="rilGuardar" onclick="_rilGuardar()" ${nada?'disabled':''} style="padding:.4rem 1rem;background:#10b981;border:none;border-radius:7px;color:#fff;font-size:.74rem;font-weight:700;cursor:pointer;opacity:${nada?.45:1}">💾 Guardar ${guardar} tramo${guardar===1?'':'s'}${nM?' y marcar '+nM+' capa'+(nM===1?'':'s'):''}</button></div></div>`;
}
function _rilPintar(){
  let m=document.getElementById('rilModal');
  if(!m){m=document.createElement('div');m.id='rilModal';m.style.cssText='position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:1rem';document.body.appendChild(m);}
  const c=document.getElementById('rilCuerpo'),y=c?c.scrollTop:0;
  m.innerHTML=_rilHtml();const n=document.getElementById('rilCuerpo');if(n)n.scrollTop=y;
}

// ── Guardar ──────────────────────────────────────────────────────────────────
async function _rilGuardar(){
  if(!_rcoPuedeEditar()){toast('Su usuario es de solo lectura',true);return;}
  const D=_rilDatos;if(!D||D.guardando)return;
  const filas=D.filas.filter(f=>['nueva','cambia'].includes(_rilSituacion(f))).map(_rilFila);
  D.guardando=true;const b=document.getElementById('rilGuardar');if(b){b.disabled=true;b.textContent='Guardando…';}
  const falla=m=>{D.guardando=false;toast(m,true);_rilPintar();};
  try{
    if(filas.length){
      const{error}=await supa.from('rec_corona_lib').upsert(filas,{onConflict:'codigo'});
      if(error)return falla(/schema cache|does not exist|no unique/i.test(error.message||'')?'Falta ejecutar sql/rec_corona_lib_vol.sql en Supabase. No se guardó nada.':'No se pudo guardar: '+error.message);
    }
    const M=D.marcas.filter(m=>m.on).map(m=>({dique:D.dique,elem:m.key,estado:'lib',fecha:m.fecha,por:_rilQuien(),en:new Date().toISOString()}));
    if(M.length){
      const{error}=await supa.from('rec_corona').upsert(M,{onConflict:'dique,elem'});
      if(error)return falla('Los tramos se guardaron, pero no se pudieron marcar las capas: '+error.message);
    }
    toast(filas.length+' tramos guardados'+(M.length?' y '+M.length+' capas marcadas Liberadas':''));
    _rilCerrar();await _rcoActualizar();
  }catch(e){falla('No se pudo conectar. Intente de nuevo.');}
}
