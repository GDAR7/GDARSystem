// Reporte de Equipos · columna HORAS MÍNIMAS con el mínimo del CLIENTE de cada
// equipo (Hrs Mín. Venta), igual que Corte de Equipos: mínimo diario = mensual ÷
// días del período 21→20; cada fila es un turno → mínimo del turno = diario ÷ 2.
// SUP superó · SI standby (se reconoce) · NO falla mecánica / inoperativo.
const fs=require('fs'),path=require('path'),vm=require('vm');
const CE=fs.readFileSync(path.join(__dirname,'..','js','corteEquipos.js'),'utf8');
const RE=fs.readFileSync(path.join(__dirname,'..','js','reportesEquipos.js'),'utf8');
let ok=0,mal=0;
const es=(l,g,e)=>{const b=JSON.stringify(g)===JSON.stringify(e);b?ok++:mal++;
  console.log((b?'  OK  ':'  MAL ')+l.padEnd(62)+'= '+JSON.stringify(g)+(b?'':'  (esperado '+JSON.stringify(e)+')'));};
const ctx={};vm.createContext(ctx);
// Funciones compartidas de Corte (_ceInop, _ceMarcaHmin, ...)
vm.runInContext(CE.slice(CE.indexOf('const _CE_RE_INOP'),CE.indexOf('// Período 21→20')),ctx);
// Ayudantes nuevos del Reporte
vm.runInContext(RE.slice(RE.indexOf('function _reqDiasPeriodo'),RE.indexOf('function rReporteEquipos')),ctx);
const run=c=>vm.runInContext(c,ctx);
ctx.EXC={hrsMinVenta:300};ctx.SIN={hrsMinVenta:null};

console.log('\n== Días del período 21→20 ==');
es('25/11/2026 → período 21/11–20/12 = 30 días',run(`_reqDiasPeriodo('2026-11-25')`),30);
es('21/12/2026 → período 21/12–20/01 = 31 días',run(`_reqDiasPeriodo('2026-12-21')`),31);
es('05/01/2027 → mismo período 21/12–20/01',run(`_reqDiasPeriodo('2027-01-05')`),31);
es('10/03/2027 → período 21/02–20/03 = 28 días',run(`_reqDiasPeriodo('2027-03-10')`),28);

console.log('\n== EXC ECOP-002 (300 h/mes) · partes reales desde el 21/12 ==');
const P=(fecha,turno,ef,obs,cond,im)=>`_reqMarcaHmin(${JSON.stringify({fecha,turno,ef,im:im||0,condicion:cond||'OPERATIVO (TRABAJADO)',observaciones:obs||''})},EXC)`;
es('21/12 Día 0.9 h (sin falla) → SI',run(P('2026-12-21','DIA',0.9,'Diferencia de horómetro por equipo en PM4. Retorno en cama baja')),'SI');
es('21/12 Noche 7.5 h → SUP',run(P('2026-12-21','NOCHE',7.5,'Operado por Payano Vargas Wilder.')),'SUP');
es('22/12 Día 8 h → SUP',run(P('2026-12-22','DIA',8)),'SUP');
es('22/12 Noche 7.1 h → SUP',run(P('2026-12-22','NOCHE',7.1)),'SUP');
es('24/12 Día 4.6 h (mín. turno 4.84) → SI',run(P('2026-12-24','DIA',4.6)),'SI');
es('25/12 Día 5.7 h → SUP',run(P('2026-12-25','DIA',5.7)),'SUP');

console.log('\n== Falla mecánica → NO ==');
es('Condición INOPERATIVO, 0 h → NO',run(P('2026-12-17','DIA',0,'','INOPERATIVO')),'NO');
es('Horas inoperativas registradas → NO',run(P('2026-12-17','DIA',2,'','OPERATIVO',3)),'NO');
es('Observación "Equipo en taller por falla" → NO',run(P('2026-12-17','DIA',0,'Equipo en taller por falla de bomba')),'NO');
es('"sin falla" en la observación no cuenta → SI',run(P('2026-12-17','DIA',1,'Standby sin falla, sin frente')),'SI');

console.log('\n== Sin mínimo del cliente ==');
es('Equipo sin Hrs Mín. Venta → —',run(`_reqMarcaHmin({fecha:'2026-12-22',ef:8},SIN)`),'—');
es('Sin equipo → —',run(`_reqMarcaHmin({fecha:'2026-12-22',ef:8},null)`),'—');
es('Sin horas en ef usa horómetro (8 h) → SUP',run(`_reqMarcaHmin({fecha:'2026-12-22',ef:0,hrIni:100,hrFin:108},EXC)`),'SUP');

console.log('\n== El Excel ya no compara contra 10 h fijas ==');
es('Excel usa _reqMarcaHmin',/S\(marca,true,'',_REQ_HMIN_COL\[marca\]/.test(RE),true);
es('No queda comparación cumple=trab>=hMinDia',/cumple=hMinDia>0/.test(RE),false);
es('Encabezado HORAS MÍNIMAS',RE.includes(`'UNID.','HORAS MÍNIMAS','ÁREA DE TRABAJO'`),true);
es('Ordena Día antes que Noche',RE.includes(`((a.turno==='NOCHE'?1:0)-(b.turno==='NOCHE'?1:0))`),true);

console.log(`\n${ok} OK · ${mal} MAL — ${mal?'HAY FALLAS':'todo bien'}`);
process.exit(mal?1:0);
