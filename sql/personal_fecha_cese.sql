-- ══ Personal / RR.HH. · FECHA DE CESE ══════════════════════════════════════
-- Agrega a personal la fecha de cese del trabajador (vacía = sigue laborando).
-- La usan la ficha del trabajador y la boleta de pago (columna "F. cese").
--
-- Se puede correr más de una vez: no borra ni cambia datos.

alter table public.personal add column if not exists f_cese date;

notify pgrst, 'reload schema';

-- Comprobación: debe aparecer la columna f_cese
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name='personal' and column_name='f_cese';
