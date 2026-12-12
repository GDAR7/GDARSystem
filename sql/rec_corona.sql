-- ══ RECRECIMIENTO R3 · CORONA 4416 ══════════════════════════════════════════
-- Estado de cada elemento de la corona (Nv. 4413.00 → 4416.00) en los diques
-- Auxiliar (DA), Intermedio (DI) y Principal (DP), según el plano
-- SKT-UR-2026-PR-PCC-001 "Plan de capas corona 4416".
--
-- Registro APARTE: no toca la tabla "capas" ni sus áreas dibujadas.
-- La geometría (cotas y espesores) está en js/recCorona.js; aquí solo se
-- guarda lo que cambia: el estado de cada elemento.
--
--   · dique  : DA | DI | DP
--   · elem   : CAP:C-57 (capa de material común) · SR:C-1A (muro reforzado,
--              material selecto) · CMS:CMS-1 (capa de material selecto con
--              geomalla uniaxial en la base) · ZA:ZA-C1 (zanja de anclaje)
--              · PT:perfilado (actividad: perfilado de talud)
--   · estado : pend (pendiente) · ejec (en ejecución) · lib (liberada)
--   · fecha  : fecha de liberación (o de inicio, si está en ejecución)
--   · por/en : quién lo marcó y cuándo
--
-- Un elemento sin fila se considera pendiente.
-- Se puede correr más de una vez: no duplica ni borra nada.

create table if not exists public.rec_corona (
  dique  text not null check (dique in ('DA','DI','DP')),
  elem   text not null,
  estado text not null default 'pend' check (estado in ('pend','ejec','lib')),
  fecha  date,
  notas  text,
  por    text,
  en     timestamptz not null default now(),
  primary key (dique, elem)
);

alter table public.rec_corona enable row level security;
drop policy if exists gdar_autenticado on public.rec_corona;
create policy gdar_autenticado on public.rec_corona
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.rec_corona to authenticated;

-- Estado inicial según el plano "Plan de capas Nv 4416" del 08/12/2026:
-- en el Dique Principal las capas C-09, C-10 y C-11 figuran construidas.
-- Si no corresponde, borre este bloque antes de ejecutar.
insert into public.rec_corona (dique, elem, estado, fecha, notas, por) values
  ('DP','CAP:C-09','lib','2026-12-08','Según plano UR del 08/12/2026','plano'),
  ('DP','CAP:C-10','lib','2026-12-08','Según plano UR del 08/12/2026','plano'),
  ('DP','CAP:C-11','lib','2026-12-08','Según plano UR del 08/12/2026','plano')
on conflict (dique, elem) do nothing;

notify pgrst, 'reload schema';

-- Comprobación: la primera vez debe mostrar las 3 capas del DP
select dique, elem, estado, fecha from public.rec_corona order by dique, elem;
