-- ══ CONFIGURACIÓN · REVISIÓN DEL SISTEMA ═══════════════════════════════════
-- Guarda los casos que el administrador revisó y marcó como «Está bien», para
-- que no vuelvan a salir. No toca ninguna otra tabla.
--
--   · clave : la regla, los ids y los valores revisados. Si el registro cambia
--             después, la clave es otra y el caso vuelve a aparecer.
--   · por / en : quién lo marcó y cuándo.
--
-- Solo el administrador (código EIBEL25 en Auth) la lee y la escribe.
-- Se puede correr más de una vez: no duplica ni borra nada.

create table if not exists public.revision_ok (
  clave text primary key,
  por   text,
  en    timestamptz not null default now()
);

alter table public.revision_ok enable row level security;
drop policy if exists gdar_autenticado on public.revision_ok;
drop policy if exists rvs_admin        on public.revision_ok;
create policy rvs_admin on public.revision_ok
  for all to authenticated
  using      ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25')
  with check ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25');

grant select, insert, update, delete on public.revision_ok to authenticated;

notify pgrst, 'reload schema';

-- Comprobación: debe decir 0 la primera vez
select count(*) as casos_marcados from public.revision_ok;
