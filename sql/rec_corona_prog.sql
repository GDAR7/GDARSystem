-- ══ Recrecimiento R3 · Corona 4416 · PROGRAMACIÓN ══════════════════════════
-- Agrega a rec_corona las fechas en que cada elemento está programado:
--   prog_ini  primer día programado
--   prog_fin  último día programado (un solo día: igual a prog_ini)
--   prog_por  quién lo programó
-- El estado (Pendiente / En ejecución / Liberada) no cambia.
--
-- Requiere haber ejecutado antes sql/rec_corona.sql.
-- Se puede correr más de una vez: no borra ni cambia datos.

alter table public.rec_corona add column if not exists prog_ini date;
alter table public.rec_corona add column if not exists prog_fin date;
alter table public.rec_corona add column if not exists prog_por text;

notify pgrst, 'reload schema';

-- Comprobación: deben aparecer las 3 columnas nuevas
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name='rec_corona' and column_name like 'prog_%'
order by column_name;
