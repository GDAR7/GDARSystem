-- ══════════════════════════════════════════════════════════════════════════
--  Hoja de movimiento de personal · OBSERVACIONES
--
--  Agrega la columna "observacion" a la tabla hoja_movimiento, para guardar
--  el texto que sale dentro del recuadro de la línea diagonal de cada hoja.
--  No cambia ni borra nada de lo que ya existe (las hojas ya impresas quedan
--  sin observación). Se puede correr más de una vez.
-- ══════════════════════════════════════════════════════════════════════════

alter table public.hoja_movimiento
  add column if not exists observacion text;

notify pgrst, 'reload schema';

-- Comprobación: debe aparecer la columna observacion (tipo text)
select column_name, data_type
from information_schema.columns
where table_schema='public' and table_name='hoja_movimiento' and column_name='observacion';
