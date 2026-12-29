-- ══ AUDITORÍA DE REEMBOLSABLES B.S. ═══════════════════════════════════════
-- Anota en public.historial_master cada registro de Reembolsables B.S.
-- (tabla reembolsables_bbss) que se crea, edita o elimina:
--   · crear / eliminar : la fila completa (con eliminar se puede recuperar)
--   · editar           : solo los campos que cambiaron {campo:{antes,despues}}
--   · quién y cuándo   : de la sesión de Supabase Auth
--
-- Reutiliza la tabla y la función que ya creó sql/historial_master.sql
-- (deben existir: ese archivo ya se ejecutó). Solo el administrador puede
-- leer el historial y nadie puede borrarlo desde el sistema.
--
-- Se puede correr más de una vez: no duplica nada.

drop trigger if exists hm_reembolsables_bbss on public.reembolsables_bbss;
create trigger hm_reembolsables_bbss
  after insert or update or delete on public.reembolsables_bbss
  for each row execute function public.hm_registrar();

-- ── Comprobación ───────────────────────────────────────────────────────────
-- Debe devolver 1 fila: hm_reembolsables_bbss · INSERT, UPDATE, DELETE
select event_object_table as tabla, trigger_name, string_agg(event_manipulation, ', ') as eventos
from information_schema.triggers
where trigger_name = 'hm_reembolsables_bbss'
group by 1, 2;

-- ── Para consultar después ─────────────────────────────────────────────────
-- Lo borrado o cambiado en Reembolsables B.S., lo más reciente primero:
--
-- select en, accion, registro as id, codigo as quien, nombre,
--        cambios ->> 'serie' as serie, cambios ->> 'correlativo' as correlativo,
--        cambios
-- from public.historial_master
-- where tabla = 'reembolsables_bbss' and accion in ('eliminar','editar')
-- order by en desc
-- limit 100;
