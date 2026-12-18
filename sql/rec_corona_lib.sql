-- ══ RECRECIMIENTO R3 · CORONA 4416 · LIBERACIONES PARCIALES ════════════════
-- Una capa (o franja del muro, CMS, ZA) no se libera toda de una vez: QA/QC
-- libera tramos. Cada fila es un tramo liberado de un elemento:
--
--   · dique / elem : igual que en rec_corona (DP · CAP:C-12)
--   · prog_ini     : progresiva inicial en metros  (0+672.00 → 672.00)
--   · prog_fin     : progresiva final en metros    (0+797.00 → 797.00)
--   · area         : área liberada en m²            (1329.861)
--   · cota         : cota del tramo                 (4415.10)
--   · fecha / por / en : cuándo se registró y quién
--
-- Requiere haber ejecutado antes sql/rec_corona.sql.
-- Se puede correr más de una vez: no borra ni cambia datos.

create table if not exists public.rec_corona_lib (
  id        bigint generated always as identity primary key,
  dique     text not null check (dique in ('DA','DI','DP')),
  elem      text not null,
  prog_ini  numeric(10,2) not null,
  prog_fin  numeric(10,2) not null check (prog_fin > prog_ini),
  area      numeric(12,3) not null check (area > 0),
  cota      numeric(8,2)  not null,
  fecha     date not null default current_date,
  por       text,
  en        timestamptz not null default now()
);
create index if not exists rec_corona_lib_elem on public.rec_corona_lib (dique, elem);

alter table public.rec_corona_lib enable row level security;
drop policy if exists gdar_autenticado on public.rec_corona_lib;
create policy gdar_autenticado on public.rec_corona_lib
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.rec_corona_lib to authenticated;

notify pgrst, 'reload schema';

-- Comprobación: debe mostrar las 10 columnas
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name='rec_corona_lib'
order by ordinal_position;
