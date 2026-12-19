-- ══ RECRECIMIENTO R3 · LIBERACIONES CON VOLUMEN Y CÓDIGO ═══════════════════
-- Agrega a rec_corona_lib los datos que trae el registro de calidad, para el
-- botón "Importar liberaciones" (Recrecimiento → Sección / Capeo talud):
--
--   · codigo    : Código APP (MT-RCM-DA-02-16-0001). No se repite: al volver a
--                 subir el archivo se actualiza la misma fila.
--   · espesor   : espesor del tramo en m
--   · volumen   : m³ (área × espesor)
--   · turno     : Día / Noche
--   · estatus   : CLOSED = liberado · OPEN = en revisión (no suma a lo liberado)
--   · condicion : Aprobado, Observado, Para revisión…
--
-- Los tramos registrados a mano quedan igual, con estas columnas vacías.
-- Requiere haber ejecutado antes sql/rec_corona_lib.sql.
-- Se puede correr más de una vez: no borra ni cambia datos.

alter table public.rec_corona_lib
  add column if not exists codigo    text,
  add column if not exists espesor   numeric(6,3),
  add column if not exists volumen   numeric(12,3),
  add column if not exists turno     text,
  add column if not exists estatus   text,
  add column if not exists condicion text;

create unique index if not exists rec_corona_lib_codigo on public.rec_corona_lib (codigo);

notify pgrst, 'reload schema';

-- Comprobación: debe mostrar 6 filas
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name='rec_corona_lib'
  and column_name in ('codigo','espesor','volumen','turno','estatus','condicion')
order by column_name;
