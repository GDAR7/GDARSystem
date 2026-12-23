-- ══ RR.HH. · ROSTER · TURNO «MIXTO 7N+7D» ═════════════════════════════════
-- Permite guardar el turno MIXTO_NT (7 noches, 7 días, 7 libres) en la
-- configuración individual (personal_roster_cfg) y en la de cada guardia
-- (roster_config).
--
-- La regla anterior de personal_roster_cfg solo aceptaba DIA, NOCHE y MIXTO
-- (error «violates check constraint personal_roster_cfg_turno_check»).
-- Se quita la regla vieja sobre la columna turno y se pone una que acepta
-- los cuatro valores. No cambia ni borra datos: los turnos guardados (DIA,
-- NOCHE, MIXTO o vacío) siguen siendo válidos.
--
-- Se puede correr más de una vez.

do $$
declare r record;
begin
  -- Quita cualquier regla (check) que mire la columna turno en las dos tablas
  for r in
    select c.conrelid::regclass as tabla, c.conname
    from pg_constraint c
    where c.contype='c'
      and c.conrelid in ('public.personal_roster_cfg'::regclass,'public.roster_config'::regclass)
      and pg_get_constraintdef(c.oid) ilike '%turno%'
  loop
    execute format('alter table %s drop constraint %I', r.tabla, r.conname);
  end loop;
end $$;

alter table public.personal_roster_cfg
  add constraint personal_roster_cfg_turno_check
  check (turno is null or turno in ('DIA','NOCHE','MIXTO','MIXTO_NT'));

alter table public.roster_config
  add constraint roster_config_turno_check
  check (turno is null or turno in ('DIA','NOCHE','MIXTO','MIXTO_NT'));

notify pgrst, 'reload schema';

-- Comprobación: deben aparecer las dos reglas con MIXTO_NT
select conrelid::regclass as tabla, conname, pg_get_constraintdef(oid) as regla
from pg_constraint
where conname in ('personal_roster_cfg_turno_check','roster_config_turno_check');
