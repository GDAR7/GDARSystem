// ══════════════════════════════════════════════════════════════════════════
//  PANEL DE HORAS MÁQUINA — PROYECCIÓN AL CIERRE DEL CORTE
//
//  ¿Llega cada equipo a sus horas mínimas el día 20, al ritmo que lleva?
//
//    Proyección   = horas hasta el último día con datos + ritmo × días por trabajar
//    Necesita/día = (meta − horas) ÷ días por trabajar
//    Capacidad    = turnos por día × horas por turno (lo máximo que puede dar)
//
//  Los días se cuentan hasta el ÚLTIMO DÍA COMPLETO CON PARTES, no hasta el fin
//  de la semana elegida: contar días que aún no ocurren bajaría el ritmo. Hoy
//  tampoco cuenta como completo, porque falta cerrar el turno noche.
//
//  Ritmo, a elegir:
//    7 días    promedio de los últimos 7 días con datos (por defecto)
//    2 días    promedio de los últimos 2 días con datos
//    3 días    promedio de los últimos 3 días con datos
//    corte     promedio desde el 21
//    simulado  la capacidad completa
//  Con un clic en el ritmo de un equipo se simula uno propio para él.
//
//  Estado:
//    Cumplido · ya pasó la meta         Llega    · la pasa al ritmo elegido
//    Posible  · necesita ≤85 % de la capacidad
//    Ajustado · necesita 85–100 %       No llega · necesita más de la capacidad
//
//  Nada de lo simulado se guarda. Prefijo _php. El período sale de
//  _rmPeriodo(), la meta de _rmMetaDe() y los equipos de _phmEquiposTodos().
// ══════════════════════════════════════════════════════════════════════════

// ── Textos de las notas al pie de la tabla (editables) ──────────────────────
//  Se puede usar <b>negrita</b> y <br> para saltar de línea.
const _PHP_NOTA_ESTADOS='<b>Llega</b>: pasa la meta al ritmo usado · <b>Posible</b>: debe subir el ritmo, hasta el 85% de la capacidad · <b>Ajustado</b>: necesita entre 85% y 100% de la capacidad, sin margen para paradas · <b>No llega</b>: necesita más que la capacidad.';
const _PHP_NOTA_FORMULA='Proyección Ei';
const _PHP_NOTA_PROPIO=' * Ritmo simulado solo para ese equipo.';

const _PHP_VENTANA=7, _PHP_VENTANA2=2, _PHP_VENTANA3=3, _PHP_AJUSTADO=0.85;
const _PHP_EST={
  cumplido:{l:'CUMPLIDO',c:'#166534'},
  llega:   {l:'LLEGA',c:'#15803d'},
  posible: {l:'POSIBLE',c:'#2563eb'},
  ajustado:{l:'AJUSTADO',c:'#b45309'},
  no:      {l:'NO LLEGA',c:'#b91c1c'},
  sin:     {l:'SIN PARTES',c:'#64748b'}
};
// Opciones de la simulación. hTurno y hasta en null = automático
const _phpOp={ritmo:'7d',turnos:2,hTurno:null,parada:0,filtro:'',hasta:null,corte:null};
const _phpPropio={};   // eqId → horas por día simuladas solo para ese equipo

const _phpMas=(f,n)=>{const d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
// Fecha LOCAL: today() va en UTC y desde las 7 p. m. en Perú ya da el día siguiente
function _phpHoy(){const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const _phpDias=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5)+1;
const _phpNum=v=>{const t=String(v==null?'':v).trim().replace(',','.');return t===''?NaN:+t;};

function _phpEstado(r,rest,cap){
  if(!r.n)return'sin';
  if(r.ef>=r.meta)return'cumplido';
  if(rest<=0)return'no';
  if(r.proy>=r.meta)return'llega';
  if(r.nec>cap)return'no';
  return r.nec>cap*_PHP_AJUSTADO?'ajustado':'posible';
}

function _phpDatos(){
  const P=_rmPeriodo();
  // La fecha elegida a mano vale solo para su corte
  if(_phpOp.corte!==P.cIni){_phpOp.corte=P.cIni;_phpOp.hasta=null;}
  const HT=_phpOp.hTurno==null?_phHsProgTurno():_phpOp.hTurno;
  const cap=_phpOp.turnos*HT;
  const todos=_phmEquiposTodos();
  const porId={};
  todos.forEach(e=>{porId[e.id]={eq:e,tipo:e.tipo,sub:String(e.sub||'OTROS').toUpperCase(),partes:[],primera:null};});
  const ayer=_phpMas(_phpHoy(),-1), tope=P.aFin<ayer?P.aFin:ayer;
  let ultimo=null;
  (DB.partes||[]).forEach(p=>{
    const r=p.fecha&&porId[p.eqId];
    if(!r)return;
    if(!r.primera||p.fecha<r.primera)r.primera=p.fecha;
    if(p.fecha>P.aFin)return;
    r.partes.push(p);
    if(p.fecha>=P.cIni&&p.fecha<=tope&&(!ultimo||p.fecha>ultimo))ultimo=p.fecha;
  });
  // Un corte ya cerrado no tiene días por trabajar, aunque su último parte sea anterior al 20
  if(tope===P.cFin)ultimo=P.cFin;
  // Antes del primer día con datos no hay días transcurridos
  let hasta=_phpOp.hasta||ultimo||_phpMas(P.cIni,-1);
  if(hasta>P.aFin)hasta=P.aFin;
  const transc=Math.max(0,_phpDias(P.cIni,hasta));
  const quedan=Math.max(0,P.diasCorte-transc);
  const rest=Math.max(0,quedan-_phpOp.parada);
  const ini7=_phpMas(hasta,1-_PHP_VENTANA), ini2=_phpMas(hasta,1-_PHP_VENTANA2), ini3=_phpMas(hasta,1-_PHP_VENTANA3);

  const lista=Object.values(porId).map(r=>{
    let n=0,ef=0,base=0,ef7=0,ef2=0,ef3=0;
    r.partes.forEach(p=>{
      const h=Math.max(0,+p.ef||0);
      if(p.fecha>=P.cIni){n++;ef+=h;if(p.fecha<=hasta)base+=h;}
      if(p.fecha>=ini7&&p.fecha<=hasta)ef7+=h;
      if(p.fecha>=ini2&&p.fecha<=hasta)ef2+=h;
      if(p.fecha>=ini3&&p.fecha<=hasta)ef3+=h;
    });
    // Un equipo recién llegado se promedia desde su primer parte
    const prom=(h,desde)=>{
      const d=r.primera&&r.primera>desde?r.primera:desde;
      return d<=hasta?h/_phpDias(d,hasta):0;
    };
    const r7=prom(ef7,ini7), r2=prom(ef2,ini2), r3=prom(ef3,ini3), rCorte=prom(base,P.cIni);
    const propio=_phpPropio[r.eq.id]!=null;
    const ritmo=propio?_phpPropio[r.eq.id]:_phpOp.ritmo==='sim'?cap:_phpOp.ritmo==='corte'?rCorte:_phpOp.ritmo==='2d'?r2:_phpOp.ritmo==='3d'?r3:r7;
    const meta=_rmMetaDe(r.eq);
    const x={eq:r.eq,tipo:r.tipo,sub:r.sub,n,ef,meta,r7,r2,r3,rCorte,ritmo,propio,
      // Lo ya cargado después del último día completo no se suma dos veces
      proy:n||propio?Math.max(ef,base+ritmo*rest):0,
      falta:Math.max(0,meta-ef),
      nec:rest?Math.max(0,meta-base)/rest:0};
    x.est=_phpEstado(x,rest,cap);
    return x;
  }).sort((a,b)=>a.tipo!==b.tipo?a.tipo.localeCompare(b.tipo)
    :a.sub!==b.sub?a.sub.localeCompare(b.sub)
    :String(a.eq.codigo||'').localeCompare(String(b.eq.codigo||'')));

  const filas=lista.filter(r=>!_phpOp.filtro||r.tipo===_phpOp.filtro||r.sub===_phpOp.filtro);
  const cuenta={};Object.keys(_PHP_EST).forEach(k=>{cuenta[k]=filas.filter(r=>r.est===k).length;});
  return{...P,HT,cap,hasta,transc,quedan,rest,filas,cuenta,
    subs:[...new Set(lista.map(r=>r.sub))].sort(),
    lineas:[...new Set(lista.map(r=>r.tipo))],
    activos:filas.filter(r=>r.n)};
}

const _phpRitmoTxt=()=>({'7d':'promedio de los últimos '+_PHP_VENTANA+' días','2d':'promedio de los últimos '+_PHP_VENTANA2+' días','3d':'promedio de los últimos '+_PHP_VENTANA3+' días',corte:'promedio del corte',sim:'simulado a capacidad completa'}[_phpOp.ritmo]);

// ── Controles ───────────────────────────────────────────────────────────────
function _phpSet(k,v){
  if(k==='ritmo'||k==='filtro'||k==='hasta')_phpOp[k]=v||(k==='filtro'?'':k==='ritmo'?'7d':null);
  else{
    const n=_phpNum(v);
    if(k==='hTurno'&&isNaN(n))_phpOp.hTurno=null;
    else if(k==='turnos'&&(n===1||n===2))_phpOp.turnos=n;
    else if(k==='parada'&&n>=0&&n<=31)_phpOp.parada=Math.round(n);
    else if(k==='hTurno'&&n>0&&n<=12)_phpOp.hTurno=n;
    else toast(k==='hTurno'?'Las horas por turno van de 0 a 12':'Valor inválido',true);
  }
  rPanelHoras();
}
function _phpEquipo(id){
  const r=_phpDatos().filas.find(x=>+x.eq.id===+id);if(!r)return;
  const v=prompt('Horas por día a simular para '+(r.eq.codigo||'#'+id)+'\n(deje vacío para volver al ritmo automático):',r.ritmo.toFixed(1));
  if(v===null)return;
  const n=_phpNum(v);
  if(String(v).trim()==='')delete _phpPropio[id];
  else if(n>=0&&n<=24)_phpPropio[id]=n;
  else{toast('Ingrese entre 0 y 24 horas',true);return;}
  rPanelHoras();
}
function _phpReset(){
  Object.assign(_phpOp,{ritmo:'7d',turnos:2,hTurno:null,parada:0,filtro:'',hasta:null});
  Object.keys(_phpPropio).forEach(k=>delete _phpPropio[k]);
  rPanelHoras();
}

// ── Documento ───────────────────────────────────────────────────────────────
function _phpGrafico(items,titulo){
  if(typeof Chart==='undefined'||!items.length)return'';
  const etiquetas={id:'phpEtiquetas',afterDatasetsDraw(chart){
    const ctx=chart.ctx,n0=v=>Math.round(v).toLocaleString('es-PE');
    const linea=chart.getDatasetMeta(0),hoy=chart.getDatasetMeta(1),pro=chart.getDatasetMeta(2);
    ctx.save();ctx.textAlign='center';
    items.forEach((r,i)=>{
      const b=hoy.data[i],t=pro.data[i],m=linea.data[i];
      if(b&&b.base-b.y>14){ctx.fillStyle='#fff';ctx.font='bold 10px Arial';ctx.fillText(n0(r.ef),b.x,b.y+12);}
      if(t){
        // Si el número cae sobre la línea de meta, se sube para que se lea
        let y=t.y-4;if(m&&Math.abs(y-4-m.y)<9)y=m.y-5;
        ctx.fillStyle=_PHP_EST[r.est].c;ctx.font='bold 11px Arial';ctx.fillText(n0(r.proy),t.x,y);
      }
      if(m&&(i===0||r.meta!==items[i-1].meta)){
        ctx.fillStyle='#dc2626';ctx.font='bold 9px Arial';
        // Centrado sobre el equipo, o al costado si ahí va el número de la proyección
        const choca=t&&Math.abs(t.y-m.y)<26;
        ctx.textAlign=choca?'left':'center';
        ctx.fillText(n0(r.meta)+'h',m.x+(choca?t.width/2+2:0),m.y-4);ctx.textAlign='center';
      }
    });
    ctx.restore();
  }};
  const cv=document.createElement('canvas');cv.width=980;cv.height=400;
  const ch=new Chart(cv.getContext('2d'),{
    type:'bar',
    data:{labels:items.map(r=>r.eq.codigo||'#'+r.eq.id),datasets:[
      {type:'line',label:'Meta',data:items.map(r=>r.meta),borderColor:'#dc2626',borderDash:[6,4],borderWidth:2,pointRadius:0,stepped:'middle',stack:'meta'},
      {label:'Horas actuales',data:items.map(r=>+r.ef.toFixed(1)),backgroundColor:items.map(r=>_PHP_EST[r.est].c),stack:'h'},
      {label:'Proyección',data:items.map(r=>+(r.proy-r.ef).toFixed(1)),backgroundColor:items.map(r=>_PHP_EST[r.est].c+'40'),borderColor:items.map(r=>_PHP_EST[r.est].c),borderWidth:1,stack:'h'}
    ]},
    options:{responsive:false,animation:false,devicePixelRatio:2,layout:{padding:{top:14}},
      plugins:{legend:{display:false},title:{display:true,text:titulo,color:'#1e3a5f',font:{size:13,weight:'bold'}}},
      scales:{x:{stacked:true,ticks:{color:'#333',font:{size:9,weight:'bold'}},grid:{display:false}},
        y:{stacked:true,beginAtZero:true,ticks:{color:'#333',font:{size:9},callback:v=>v+' h'},grid:{color:'#ddd'}}}},
    plugins:[etiquetas]
  });
  const url=cv.toDataURL('image/png');
  ch.destroy();
  return url;
}

function _phpDoc(D){
  const f1=v=>(+v||0).toLocaleString('es-PE',{minimumFractionDigits:1,maximumFractionDigits:1});
  const AZ='#1e3a5f';
  const TH=`padding:4px 5px;font-size:9px;background:${AZ};color:#fff;text-transform:uppercase;letter-spacing:.02em;border:1px solid ${AZ}`;
  const TD='padding:3px 5px;font-size:10px;border:1px solid #bbb;color:#111';
  const R=TD+';text-align:right';
  const logoUrl=(typeof EMPRESA!=='undefined')?new URL(EMPRESA.logo,location.href).href:'';
  const kpi=(lbl,val,col)=>`<div style="min-width:0;border:2px solid ${col};border-radius:8px;padding:6px 8px"><div style="font-size:8px;text-transform:uppercase;letter-spacing:.05em;color:#555;font-weight:700">${lbl}</div><div style="font-size:15px;font-weight:900;color:${col};white-space:nowrap">${val}</div></div>`;
  const chip=e=>`<span style="display:inline-block;min-width:66px;text-align:center;padding:2px 5px;border-radius:4px;font-size:8.5px;font-weight:900;color:#fff;background:${_PHP_EST[e].c}">${_PHP_EST[e].l}</span>`;
  const C=D.cuenta, nAct=D.activos.length;

  let graficos='',tabla='';
  D.lineas.forEach(linea=>{
    const items=D.filas.filter(r=>r.tipo===linea);
    if(!items.length)return;
    const g=_phpGrafico(items.filter(r=>r.n),'PROYECCIÓN AL '+_phmDMY(D.cFin)+' — '+linea.toUpperCase());
    if(g)graficos+=`<div style="page-break-inside:avoid;border:1px solid #ccc;border-radius:6px;padding:4px;background:#fff;margin-top:8px"><img src="${g}" style="width:100%;display:block"></div>`;
    tabla+=`<tr><td colspan="10" style="${TD};background:#e8edf3;font-weight:900;color:${AZ};text-transform:uppercase">${_phdEsc(linea)} · ${items.length} equipo(s)</td></tr>`;
    items.forEach(r=>{
      const listo=r.est==='cumplido',dif=r.proy-r.meta,verNec=r.n&&!listo&&D.rest;
      tabla+=`<tr>
        <td style="${TD};white-space:nowrap"><b>${_phdEsc(r.eq.codigo||'#'+r.eq.id)}</b></td>
        <td style="${TD};font-size:9px;color:#555">${_phdEsc(r.sub)}</td>
        <td style="${R};font-weight:700">${f1(r.ef)}</td>
        <td style="${R}">${f1(r.meta)}</td>
        <td style="${R}">${listo?'—':f1(r.falta)}</td>
        <td onclick="_phpEquipo(${+r.eq.id})" title="Clic para simular otro ritmo en este equipo" style="${R};cursor:pointer;${r.propio?'background:#fef3c7;font-weight:800':''}">${f1(r.ritmo)}${r.propio?' *':''}</td>
        <td style="${R};font-weight:700;color:${verNec&&r.nec>D.cap?'#b91c1c':'#111'}">${verNec?f1(r.nec):'—'}</td>
        <td style="${R};font-weight:900">${r.n||r.propio?f1(r.proy):'—'}</td>
        <td style="${R};font-weight:800;color:${dif>=0?'#15803d':'#b91c1c'}">${r.n||r.propio?(dif>=0?'+':'')+f1(dif):'—'}</td>
        <td style="${TD};text-align:center">${chip(r.est)}</td>
      </tr>`;
    });
  });

  return`
  <div style="font-family:Arial,Helvetica,sans-serif;color:#111">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:3px solid ${AZ};padding-bottom:6px">
      <div style="flex:1;font-size:10px;color:#333">
        <div style="font-weight:800;color:${AZ}">Corte ${_phmDMY(D.cIni)} al ${_phmDMY(D.cFin)}</div>
        <div>${D.transc?'Datos completos al '+_phmDMY(D.hasta):'Sin días completos con partes'}</div>
        <div>${D.transc} días con datos · quedan ${D.quedan}${_phpOp.parada?' (−'+_phpOp.parada+' de parada)':''}</div>
      </div>
      <div style="flex:2;text-align:center">
        <div style="font-size:19px;font-weight:900;color:${AZ};letter-spacing:.03em">PROYECCIÓN DE HORAS MÍNIMAS</div>
        <div style="font-size:11px;font-weight:800;color:#2563eb;margin-top:2px">RELAVERA R3 COTA 4416: RECRECIMIENTO DEL DIQUE ETAPA 2 FASE 4</div>
      </div>
      <div style="flex:1;text-align:right">${logoUrl?`<img src="${logoUrl}" alt="ECOSERMO" style="height:46px;max-width:175px;object-fit:contain">`:''}</div>
    </div>

    <div style="display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;margin-top:10px">
      ${kpi('Días por trabajar',D.rest,'#6d28d9')}
      ${kpi('Cumplen o llegan',(C.cumplido+C.llega)+' de '+nAct,_PHP_EST.llega.c)}
      ${kpi('Posible',C.posible,_PHP_EST.posible.c)}
      ${kpi('Ajustado',C.ajustado,_PHP_EST.ajustado.c)}
      ${kpi('No llegan',C.no,_PHP_EST.no.c)}
      ${kpi('Capacidad por equipo',f1(D.cap)+' h/día',AZ)}
    </div>
    <div style="font-size:10px;color:#333;margin-top:6px"><b>Ritmo usado:</b> ${_phpRitmoTxt()} · <b>Capacidad:</b> ${_phpOp.turnos} turno(s) × ${f1(D.HT)} h</div>

    ${graficos}
    ${graficos?`<div style="font-size:8.5px;color:#666;margin-top:3px">Barra llena = horas actuales · barra clara = lo que sumaría hasta el cierre · número superior = total proyectado · <span style="color:#dc2626">▬ ▬</span> meta mínima por equipo</div>`:''}

    <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${AZ};border-bottom:2px solid ${AZ};padding-bottom:3px;margin:16px 0 6px">Proyección por equipo${_phpOp.filtro?' — '+_phdEsc(_phpOp.filtro):''}</div>
    <table style="width:100%;border-collapse:collapse">
      <tr><th style="${TH};text-align:left">Equipo</th><th style="${TH};text-align:left">Subtipo</th><th style="${TH}">Horas actuales</th><th style="${TH}">Meta</th><th style="${TH}">Faltan</th><th style="${TH}">Ritmo h/día</th><th style="${TH}">Necesita h/día</th><th style="${TH}">Proyección</th><th style="${TH}">vs meta</th><th style="${TH}">Estado</th></tr>
      ${tabla||`<tr><td colspan="10" style="${TD};text-align:center;color:#777">Sin equipos de línea registrados</td></tr>`}
    </table>
    
    <div style="font-size:8.5px;color:#666;margin-top:3px;line-height:1.5">
      ${_PHP_NOTA_ESTADOS}<br>
      ${_PHP_NOTA_FORMULA}${D.filas.some(r=>r.propio)?_PHP_NOTA_PROPIO:''}
    </div>

  </div>`;
}

// ── Excel e impresión ───────────────────────────────────────────────────────
function _phpExportXls(){
  if(typeof XLSX==='undefined'){toast('Librería Excel no disponible',true);return;}
  const D=_phpDatos(),n1=v=>+(+v||0).toFixed(1);
  const aoa=[
    ['PROYECCIÓN DE HORAS MÍNIMAS'],
    ['Corte',_phmDMY(D.cIni)+' al '+_phmDMY(D.cFin),'Datos al',D.transc?_phmDMY(D.hasta):'—','Días por trabajar',D.rest,'Ritmo',_phpRitmoTxt(),'Capacidad h/día',n1(D.cap)],
    [],
    ['Equipo','Subtipo','Línea','Horas actuales','Meta','Faltan','Ritmo 7 días','Ritmo 2 días','Ritmo 3 días','Ritmo corte','Ritmo usado','Necesita h/día','Proyección','vs meta','Estado']
  ];
  D.filas.forEach(r=>{
    const hay=r.n||r.propio;
    aoa.push([r.eq.codigo||'',r.sub,r.tipo,n1(r.ef),n1(r.meta),n1(r.falta),n1(r.r7),n1(r.r2),n1(r.r3),n1(r.rCorte),n1(r.ritmo),
      r.n&&r.est!=='cumplido'&&D.rest?n1(r.nec):'',hay?n1(r.proy):'',hay?n1(r.proy-r.meta):'',_PHP_EST[r.est].l]);
  });
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols']=[{wch:16},{wch:18},{wch:15}].concat(Array(12).fill({wch:14}));
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Proyección');
  XLSX.writeFile(wb,'Proyeccion Horas Minimas '+D.cIni+' al '+D.cFin+'.xlsx');
}
function _phpPrint(){
  const win=window.open('','_blank');
  if(!win){toast('Active ventanas emergentes para imprimir',true);return;}
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Proyección de Horas Mínimas</title>
  <style>body{margin:0;background:#fff}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}img{max-width:100%}#doc{width:1010px;padding:20px;box-sizing:content-box;zoom:0.7559}</style>
  </head><body><div id="doc">${_phpDoc(_phpDatos())}</div>
  <script>
  window.onload=function(){
    var hmm=Math.ceil((document.getElementById('doc').getBoundingClientRect().height+12)/96*25.4);
    var st=document.createElement('style');
    st.textContent='@page{size:210mm '+hmm+'mm;margin:0}';
    document.head.appendChild(st);
    window.print();
  };
  <${'/'}script></body></html>`);
  win.document.close();
}

// ── Pestaña ─────────────────────────────────────────────────────────────────
function _phpRender(){
  const el=document.getElementById('phTabBody');if(!el)return;
  const D=_phpDatos();
  const inpS='font-size:.72rem;padding:.2rem .4rem;border-radius:5px;border:1px solid var(--border);background:var(--panel2);color:var(--text)';
  const barS='display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.5rem;padding:.4rem .7rem;background:var(--panel2);border:1px solid var(--border);border-radius:8px';
  const navS='background:none;border:1px solid var(--border);border-radius:5px;color:var(--text);cursor:pointer;font-size:.85rem;padding:.12rem .5rem';
  const tit=t=>`<span style="font-size:.62rem;color:var(--muted2);font-weight:700;text-transform:uppercase;letter-spacing:.08em">${t}</span>`;
  const opt=(v,l,s)=>`<option value="${_phdEsc(v)}"${v===s?' selected':''}>${_phdEsc(l)}</option>`;
  const campo=(l,c,ti)=>`<label title="${ti}" style="display:flex;align-items:center;gap:.35rem;font-size:.68rem;color:var(--muted2);white-space:nowrap">${l} ${c}</label>`;
  el.innerHTML=`<div style="${barS}">
    ${tit('Semana')}
    <button onclick="_phNav(-7)" style="${navS}" title="Semana anterior">‹</button>
    <input type="date" value="${_phSemIni}" onchange="if(this.value){_phSemIni=this.value;rPanelHoras()}" style="${inpS};width:135px">
    <button onclick="_phNav(7)" style="${navS}" title="Semana siguiente">›</button>
    <button onclick="_phSemIni=_phSemDefault();rPanelHoras()" style="font-size:.62rem;padding:.2rem .5rem;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--muted2);cursor:pointer">Semana actual (Lun)</button>
    <select onchange="_phpSet('filtro',this.value)" style="${inpS};width:190px">${opt('','— Todos los equipos —',_phpOp.filtro)}${D.lineas.concat(D.subs).map(x=>opt(x,x,_phpOp.filtro)).join('')}</select>
    <button onclick="_phpExportXls()" style="margin-left:auto;font-size:.72rem;padding:.3rem .8rem;border-radius:6px;border:1px solid #15803d;background:rgba(21,128,61,.15);color:#22c55e;cursor:pointer;font-weight:800;white-space:nowrap">⬇ Excel</button>
    <button onclick="_phpPrint()" style="font-size:.72rem;padding:.3rem .9rem;border-radius:6px;border:none;background:#b91c1c;color:#fff;cursor:pointer;font-weight:800;white-space:nowrap">🖨 Imprimir / PDF</button>
  </div>
  <div style="${barS};margin-bottom:.8rem">
    ${tit('Simular')}
    ${campo('Ritmo',`<select onchange="_phpSet('ritmo',this.value)" style="${inpS}">${opt('7d','Últimos 7 días',_phpOp.ritmo)}${opt('2d','Últimos 2 días',_phpOp.ritmo)}${opt('3d','Últimos 3 días',_phpOp.ritmo)}${opt('corte','Promedio del corte',_phpOp.ritmo)}${opt('sim','Turnos × horas',_phpOp.ritmo)}</select>`,'Con qué ritmo se trabajarían los días que faltan')}
    ${campo('Turnos/día',`<select onchange="_phpSet('turnos',this.value)" style="${inpS}">${opt('1','1',String(_phpOp.turnos))}${opt('2','2',String(_phpOp.turnos))}</select>`,'Define la capacidad máxima por día')}
    ${campo('Horas/turno',`<input type="number" min="0.5" max="12" step="0.5" value="${D.HT}" onchange="_phpSet('hTurno',this.value)" style="${inpS};width:62px">`,'Horas efectivas que puede dar un turno')}
    ${campo('Días de parada',`<input type="number" min="0" max="31" step="1" value="${_phpOp.parada}" onchange="_phpSet('parada',this.value)" style="${inpS};width:55px">`,'Días que no se trabajará de aquí al cierre')}
    ${campo('Datos hasta',`<input type="date" min="${D.cIni}" max="${D.aFin}" value="${D.hasta}" onchange="_phpSet('hasta',this.value)" style="${inpS};width:135px">`,'Último día con todos los partes cargados. Si faltan partes de ese día, elija el anterior')}
    <button onclick="_phpReset()" style="font-size:.65rem;padding:.22rem .6rem;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--muted2);cursor:pointer">↺ Restablecer</button>
    <span style="font-size:.62rem;color:var(--muted2)">Clic en el ritmo de un equipo para simular solo ese</span>
  </div>
  <div style="background:#fff;border-radius:8px;padding:1.1rem 1.4rem;max-width:1050px;box-shadow:0 4px 18px rgba(0,0,0,.45)">${_phpDoc(D)}</div>`;
}
