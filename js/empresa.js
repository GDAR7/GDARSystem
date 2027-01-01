// ══ CONFIGURACIÓN DE LA EMPRESA ═════════════════════════════════════════════
// ESTE ES EL ÚNICO ARCHIVO QUE CAMBIA ENTRE UN CLIENTE Y OTRO.
//
// El resto del sistema es idéntico para todas las empresas, así que se
// sincroniza con un git pull desde el repositorio base sin tocar nada de aquí.
// Para montar un cliente nuevo: copie js/empresa.ejemplo.js sobre este archivo
// y rellene sus datos.
//
// Se carga ANTES que config.js, porque config.js crea el cliente de Supabase
// con SUPA_URL y SUPA_KEY en cuanto se ejecuta.

// ── Identidad, la que sale en pantalla y en los PDF ────────────────────────
const EMPRESA={
  nombre:'ECOSERMO',
  sede:'PROYECTOS - U.M. UCHUCCHACUA',   // sale junto al nombre en el Informe de Personal
  // Texto del Resumen del Informe de Personal
  proyecto:'Proyecto N° 04: Recrecimiento Dique Relavera R3 – Cota 4416',
  unidad:'U.M. Uchucchacua',
  ruc:'20571533180',
  logo:'09.-ERP/Imagenes/ECOSERMO-LOGO.png',  // relativa a index.html
  // Textos fijos de la Hoja de movimiento de personal (Roster → 📄 Hoja de movimiento)
  hojaMov:{unidad:'UCHUCCHACUA - OYON',area:'PROYECTO R3',regimen:'ATIPICO',
           subtitulo:'Unidad Minera Uchucchacua · Lima - Oyón'},  // subtítulo del diseño moderno
  // Encabezado y firmas del Daily Report (Control de Proyecto → Daily Report)
  dailyReport:{obra:'RELAVERA R3 COTA 4416: RECRECIMIENTO DEL DIQUE ETAPA 2 FASE 4',
               cliente:'BUENAVENTURA',rev:'Rev. 0 - 16/08/2024',codigo:'R3-UCHUCCH-OYON',
               inicio:'2026-06-01'}   // desde aquí se cuentan los "Días ejecutados"
};

// ── Base de datos propia de esta empresa ──────────────────────────────────
// Cada cliente tiene su propio proyecto de Supabase. Es lo que garantiza que
// los datos de una empresa no sean alcanzables desde la otra: no comparten
// base, así que no hay forma de cruzarlas.
const SUPA_URL = 'https://kotqxhpkjuaxbgwhiode.supabase.co';
const SUPA_KEY = 'sb_publishable_2vedvLuUivaSULcoSGJcpQ_Womkq8ST';

// ── Cómo se valida quién entra ────────────────────────────────────────────
// 'local'    → esquema anterior: la credencial se compara contra la lista de
//              aquí abajo. Solo funciona con las políticas RLS abiertas.
// 'mixto'    → transición: primero prueba Supabase Auth y, si esa credencial
//              no existe todavía, cae a la lista local. Permite migrar de a
//              pocos sin dejar a nadie fuera. Las tablas siguen abiertas
//              mientras dure, así que es un estado de paso, no de destino.
// 'supabase' → solo Supabase Auth. Los permisos llegan firmados en el token y
//              los datos quedan cerrados a quien no haya iniciado sesión.
//              Es el modo que exige sql/rls_cerrar.sql.
//
// Es el interruptor de emergencia: si el login por Auth fallara, ponga
// 'local', suba el cambio y ejecute sql/rls_revertir.sql.
const AUTH_MODO='supabase';

// ── Quién entra y qué ve ──────────────────────────────────────────────────
// Recibe AREAS como parámetro (vive en config.js, que carga después) para que
// un usuario pueda pedir todas las áreas con Object.keys(A).
const EMPRESA_USERS=A=>[
  {codigo:'EIBEL25',nombre:'Abel Rodríguez A.',cargo:'PCO',areas:Object.keys(A)},
  {codigo:'NOEPAL',nombre:'Noelia Palomino',cargo:'Asist. Administración',areas:['general','administracion','almacenLogistica','seguridad','remuneraciones','bienestarSocial'],areaModules:{almacenLogistica:['kardexEpp'],seguridad:['cursosSeguridad'],bienestarSocial:['viaticos']}},
  // Solo Administración: sin sueldos ni otras áreas
  {codigo:'WEN_VE7',nombre:'Wendy Velasquez A.',cargo:'Asistente Administrativo',areas:['administracion']},
  {codigo:'JON_GO',nombre:'Jonatan Gonzales',cargo:'Jefe de Contabilidad',areas:['otros']},
  {codigo:'AND_RM',nombre:'Andres Rodriguez Martines',cargo:'Ing. Residente',areas:['general','administracion','seguridad','operaciones','mantenimiento','controlEquipos'],areaModules:{seguridad:['cursosSeguridad'],mantenimiento:['flotaKpi','masterEquipos'],controlEquipos:['dashEquipos','reporteMensual','avanceViajes']},masterTabs:['venc']},
  {codigo:'YONMEL',nombre:'Yonder Melendrez',cargo:'Supervisor de Almacén',areas:['almacenLogistica']},
  {codigo:'ELIDA',nombre:'Elida Solano',cargo:'Jefa de Operaciones',areas:['mantenimiento','controlEquipos','administracion','seguridad'],areaModules:{mantenimiento:['masterEquipos'],controlEquipos:['reporteEquipos','panelHoras'],administracion:['resumenTareaje'],seguridad:['cursosSeguridad']}},
  {codigo:'CA-R-ZE',nombre:'Carlos Zelada',cargo:'Jefe de mantenimiento',areas:['general','mantenimiento','controlEquipos'], areaModules:{controlEquipos:['reporteEquipos']}},
  {codigo:'JAYOJA',nombre:'Jaime Aquino J.',cargo:'Supervisor de Mantenimiento', areas:['general','mantenimiento','controlEquipos'], areaModules:{controlEquipos:['reporteEquipos']}},
  {codigo:'ANT_CER',nombre:'Antony Cerquin Z.',cargo:'Ing. Planeamiento',areas:['general','administracion','controlProyecto','controlEquipos','mantenimiento','seguridad','costControl','operaciones','bienestarSocial'],areaModules:{mantenimiento:['masterEquipos'],seguridad:['cursosSeguridad'],operaciones:['parteTurno','planTrabajo','supervision'],bienestarSocial:['viaticos']}},
  {codigo:'J_A_TA',nombre:'Javier Tamara C. ',cargo:'Data Enter - 01',areas:['controlEquipos','controlProyecto','administracion','seguridad'],areaModules:{controlProyecto:['pizarra','recrecimiento'],administracion:['asistencia','resumenTareaje','tareaje'],seguridad:['cursosSeguridad']},pizarraTabs:[3,4,5]},
  // Del Máster de Equipos solo ve la pestaña de Vencimientos (masterTabs)
  {codigo:'SIX_GQUI',nombre:'Sixto Quisoccapa G.',cargo:'Lider Control de EQ.',areas:['controlEquipos','administracion','seguridad','controlProyecto','mantenimiento'],areaModules:{administracion:['asistencia','tareaje','resumenTareaje'],seguridad:['cursosSeguridad'],controlProyecto:['pizarra','avanceMT','dailyReport','recrecimiento'],mantenimiento:['masterEquipos']},masterTabs:['venc']},
  {codigo:'MARTONY',nombre:'Antony Martinez',cargo:'Data Enter - 02',areas:['administracion','controlEquipos','controlProyecto','seguridad'],areaModules:{administracion:['asistencia','resumenTareaje','tareaje'],controlProyecto:['recrecimiento','dailyReport'],seguridad:['cursosSeguridad']}},
  {codigo:'PIE_SA',nombre:'Piero Sanchez',cargo:'Control de equipos - 02',areas:['administracion','controlEquipos','seguridad','operaciones'],areaModules:{administracion:['asistencia','resumenTareaje','tareaje'],operaciones:['parteTurno']},readOnlyModules:['tareaje']},
  // Lo mismo que Piero Sanchez y, además, registra el Parte de Turno (con edición)
  {codigo:'IVA_VE',nombre:'Ivan G. Vera Saenz',cargo:'Controlador de equipos',areas:['administracion','controlEquipos','seguridad','operaciones'],areaModules:{administracion:['asistencia','resumenTareaje','tareaje'],operaciones:['parteTurno']},readOnlyModules:['tareaje']},
  // Supervisión externa (BISA): solo consulta. Del Panel de Horas ve los tres
  {codigo:'CP.BISA_',nombre:'Juan Guerreo',cargo:'Control de Proy. Senior Bisa.',areas:['controlEquipos','controlProyecto'],areaModules:{controlEquipos:['panelHoras'],controlProyecto:['avanceMT']},panelHorasTabs:[1,2,3,4]},
  // Registro de campo: solo ven el formulario de Parte de Turno, nada más del sistema
  {codigo:'ERV_RO',nombre:'Ervin Rojas',cargo:'Supervisor Tecnico',areas:['operaciones'],areaModules:{operaciones:['parteTurno']}},
  {codigo:'WIL_VE',nombre:'Wilner Vega',cargo:'Supervisor Tecnico',areas:['operaciones'],areaModules:{operaciones:['parteTurno']}},
  {codigo:'EDW_QU',nombre:'Edwin Quispe',cargo:'Supervisor Tecnico',areas:['operaciones'],areaModules:{operaciones:['parteTurno']}},
  {codigo:'MIS_TE',nombre:'Misael Tello',cargo:'Supervisor Tecnico',areas:['operaciones'],areaModules:{operaciones:['parteTurno']}},
  // Máster de Equipos completo; de Proveedores, solo Costos y KPI y el Archivo de EDP (edpTabs)
  {codigo:'FRA_AB',nombre:'Franklin Abarca',cargo:'Asistente de EQ Central',areas:['mantenimiento','costControl'],areaModules:{mantenimiento:['masterEquipos'],costControl:['proveedores']},edpTabs:['costos','archivo']},
];

// El logo de la pantalla de acceso. El src del HTML queda como respaldo:
// si este archivo no cargara, al menos se ve algo en lugar de un hueco.
(()=>{const el=document.getElementById('logoEmpresa');
  if(el){el.src=EMPRESA.logo;el.alt=EMPRESA.nombre;}})();

  