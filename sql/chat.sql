-- ══ CHAT DE GDAR ══════════════════════════════════════════════════════════
-- Chat solo para usuarios de GDAR (Supabase Auth).
--
--   · chat_canales    : canales (#General, #Avisos GDAR y los que cree el
--                       administrador), cada uno visible para unas áreas.
--   · chat_mensajes   : los mensajes. canal = canal; para = privado uno a uno.
--                       Respuestas citadas, @menciones, registros de GDAR.
--   · chat_lecturas   : hasta qué mensaje leyó cada quien cada conversación
--                       (no leídos en cualquier computadora y "✓✓ Leído").
--   · chat_eliminados : el original de cada mensaje quitado (trazabilidad).
--   · chat_usuarios() : código, nombre, cargo, áreas y ficha de Personal de
--                       cada usuario (sin correos ni DNI).
--   · chat_adjuntos   : carpeta PRIVADA de Storage para fotos y PDF.
--
-- Seguridad (la pone la BASE, no la pantalla):
--   · Solo usuarios con sesión. La llave pública sola no lee nada.
--   · Un privado lo ven solo los dos. Un canal, solo las áreas que tiene.
--   · El autor y su nombre los pone la base: nadie escribe a nombre de otro.
--   · Nada se borra: "Quitar" deja "Mensaje eliminado" y guarda el original
--     en chat_eliminados, con quién y cuándo. Solo el administrador (EIBEL25)
--     lee esos originales. Cada quien quita lo suyo; el administrador además
--     lo de cualquier canal. Nadie edita mensajes.
--   · #Avisos GDAR es de solo lectura: lo escribe el sistema.
--
-- Se puede correr más de una vez (también sobre la versión anterior):
-- no duplica nada ni pierde mensajes.

-- ── Canales ───────────────────────────────────────────────────────────────
create table if not exists public.chat_canales (
  id            text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nombre        text not null check (char_length(nombre) between 2 and 40),
  descripcion   text,
  areas         text[],               -- vacío o null = todos los usuarios
  solo_lectura  boolean not null default false,
  activo        boolean not null default true,
  orden         integer not null default 100,
  creado        timestamptz not null default now(),
  creado_por    uuid default auth.uid()
);
insert into public.chat_canales (id, nombre, descripcion, areas, solo_lectura, orden) values
  ('general', 'General',     'Todos los usuarios de GDAR',                 null, false, 0),
  ('avisos',  'Avisos GDAR', 'Avisos automáticos del sistema (solo lectura)', null, true,  1)
on conflict (id) do nothing;

-- ¿Este usuario ve ese canal? (por sus áreas; el administrador ve todos)
create or replace function public.chat_ve_canal(p_canal text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.chat_canales c
    where c.id = p_canal
      and ( (auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25'
            or ( c.activo
                 and ( coalesce(cardinality(c.areas), 0) = 0
                       or c.areas && array(
                            select jsonb_array_elements_text(
                              case when jsonb_typeof(auth.jwt() -> 'user_metadata' -> 'areas') = 'array'
                                   then auth.jwt() -> 'user_metadata' -> 'areas' else '[]'::jsonb end))))));
$$;
revoke all on function public.chat_ve_canal(text) from public, anon;
grant execute on function public.chat_ve_canal(text) to authenticated;

alter table public.chat_canales enable row level security;
drop policy if exists chat_can_leer    on public.chat_canales;
drop policy if exists chat_can_crear   on public.chat_canales;
drop policy if exists chat_can_cambiar on public.chat_canales;
create policy chat_can_leer on public.chat_canales for select to authenticated
  using (public.chat_ve_canal(id));
create policy chat_can_crear on public.chat_canales for insert to authenticated
  with check ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25');
create policy chat_can_cambiar on public.chat_canales for update to authenticated
  using ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25')
  with check ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25');
revoke all on public.chat_canales from anon;
revoke delete on public.chat_canales from authenticated;      -- se archivan, no se borran
grant select, insert, update on public.chat_canales to authenticated;

-- ── Mensajes ──────────────────────────────────────────────────────────────
create table if not exists public.chat_mensajes (
  id            bigint generated always as identity primary key,
  creado        timestamptz not null default now(),
  autor         uuid default auth.uid(),   -- null = mensaje del sistema
  autor_codigo  text,
  autor_nombre  text,
  para          uuid,                      -- privado: el destinatario
  canal         text,                      -- canal: su id
  texto         text check (texto is null or char_length(texto) <= 4000),
  adj_path      text,
  adj_nombre    text,
  adj_tipo      text,
  adj_tam       integer check (adj_tam is null or adj_tam <= 10485760)
);
-- Columnas nuevas (si la tabla venía de la versión anterior)
alter table public.chat_mensajes
  add column if not exists canal         text,
  add column if not exists responde      bigint,
  add column if not exists menciones     uuid[],
  add column if not exists registro      jsonb,
  add column if not exists cliente_id    uuid,
  add column if not exists eliminado     timestamptz,
  add column if not exists eliminado_por uuid;
alter table public.chat_mensajes alter column autor drop not null;
-- Los mensajes de la sala general anterior pasan al canal #General
update public.chat_mensajes set canal = 'general' where para is null and canal is null;

alter table public.chat_mensajes drop constraint if exists chat_algo;
alter table public.chat_mensajes add constraint chat_algo check (
  eliminado is not null or coalesce(btrim(texto), '') <> '' or adj_path is not null or registro is not null);
alter table public.chat_mensajes drop constraint if exists chat_destino;
alter table public.chat_mensajes add constraint chat_destino check ((para is null) <> (canal is null));
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'chat_responde_fk') then
    alter table public.chat_mensajes add constraint chat_responde_fk
      foreign key (responde) references public.chat_mensajes (id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chat_canal_fk') then
    alter table public.chat_mensajes add constraint chat_canal_fk
      foreign key (canal) references public.chat_canales (id);
  end if;
end $$;
create index if not exists chat_mensajes_para  on public.chat_mensajes (para, id desc);
create index if not exists chat_mensajes_autor on public.chat_mensajes (autor, id desc);
create index if not exists chat_mensajes_canal on public.chat_mensajes (canal, id desc);
-- Un mismo envío (reintentado con mala señal) se guarda UNA sola vez
create unique index if not exists chat_mensajes_cliente on public.chat_mensajes (cliente_id) where cliente_id is not null;

-- El autor y su nombre salen de la sesión, no de lo que mande la pantalla
create or replace function public.chat_firmar() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := coalesce(auth.jwt(), '{}'::jsonb);
begin
  new.creado := now();
  new.eliminado := null; new.eliminado_por := null;
  if auth.uid() is null then                   -- el sistema (avisos)
    new.autor := null; new.autor_codigo := null;
    new.autor_nombre := coalesce(new.autor_nombre, 'GDAR');
  else
    new.autor        := auth.uid();
    new.autor_codigo := j -> 'user_metadata' ->> 'codigo';
    new.autor_nombre := coalesce(j -> 'user_metadata' ->> 'nombre', j -> 'user_metadata' ->> 'codigo');
  end if;
  return new;
end $$;
drop trigger if exists chat_firmar on public.chat_mensajes;
create trigger chat_firmar before insert on public.chat_mensajes
  for each row execute function public.chat_firmar();

alter table public.chat_mensajes enable row level security;
drop policy if exists chat_leer    on public.chat_mensajes;
drop policy if exists chat_enviar  on public.chat_mensajes;
drop policy if exists chat_borrar  on public.chat_mensajes;
create policy chat_leer on public.chat_mensajes for select to authenticated
  using ((canal is not null and public.chat_ve_canal(canal)) or autor = auth.uid() or para = auth.uid());
create policy chat_enviar on public.chat_mensajes for insert to authenticated
  with check (
    auth.uid() is not null and (
      (canal is null and para is not null and para <> auth.uid())
      or (canal is not null and public.chat_ve_canal(canal)
          and not exists (select 1 from public.chat_canales c where c.id = canal and c.solo_lectura))));
-- Sin políticas de update/delete: nadie edita ni borra; "quitar" va por chat_eliminar()
revoke all on public.chat_mensajes from anon;
revoke update, delete on public.chat_mensajes from authenticated;
grant select, insert on public.chat_mensajes to authenticated;

-- ── Quitar un mensaje sin perderlo ────────────────────────────────────────
create table if not exists public.chat_eliminados (
  id          bigint generated always as identity primary key,
  mensaje_id  bigint not null,
  mensaje     jsonb not null,         -- la fila original completa
  por         uuid,
  por_codigo  text,
  en          timestamptz not null default now()
);
create index if not exists chat_eliminados_msg on public.chat_eliminados (mensaje_id);
alter table public.chat_eliminados enable row level security;
drop policy if exists chat_elim_admin on public.chat_eliminados;
create policy chat_elim_admin on public.chat_eliminados for select to authenticated
  using ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25');
revoke all on public.chat_eliminados from anon;
revoke insert, update, delete on public.chat_eliminados from authenticated;
grant select on public.chat_eliminados to authenticated;

create or replace function public.chat_eliminar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  m   public.chat_mensajes;
  adm boolean := (auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25';
begin
  select * into m from public.chat_mensajes where id = p_id for update;
  if not found then raise exception 'El mensaje no existe'; end if;
  if m.eliminado is not null then return; end if;
  if not (m.autor = auth.uid() or (m.canal is not null and adm)) then
    raise exception 'No puede quitar este mensaje' using errcode = '42501';
  end if;
  insert into public.chat_eliminados (mensaje_id, mensaje, por, por_codigo)
  values (m.id, to_jsonb(m), auth.uid(), auth.jwt() -> 'user_metadata' ->> 'codigo');
  update public.chat_mensajes
     set texto = null, adj_path = null, adj_nombre = null, adj_tipo = null, adj_tam = null,
         registro = null, menciones = null, eliminado = now(), eliminado_por = auth.uid()
   where id = p_id;
end $$;
revoke all on function public.chat_eliminar(bigint) from public, anon;
grant execute on function public.chat_eliminar(bigint) to authenticated;

-- ── Leído / no leídos ─────────────────────────────────────────────────────
create table if not exists public.chat_lecturas (
  usuario uuid not null default auth.uid(),
  sala    text not null,              -- id del canal o id del otro usuario
  ultimo  bigint not null default 0,  -- último mensaje leído
  en      timestamptz not null default now(),
  primary key (usuario, sala)
);
alter table public.chat_lecturas enable row level security;
drop policy if exists chat_lec_leer    on public.chat_lecturas;
drop policy if exists chat_lec_poner   on public.chat_lecturas;
drop policy if exists chat_lec_cambiar on public.chat_lecturas;
-- Ver: lo propio, y hasta dónde leyó la otra persona el privado conmigo
create policy chat_lec_leer on public.chat_lecturas for select to authenticated
  using (usuario = auth.uid() or sala = auth.uid()::text);
create policy chat_lec_poner on public.chat_lecturas for insert to authenticated
  with check (usuario = auth.uid());
create policy chat_lec_cambiar on public.chat_lecturas for update to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());
revoke all on public.chat_lecturas from anon;
grant select, insert, update on public.chat_lecturas to authenticated;

create or replace function public.chat_marcar(p_sala text, p_ultimo bigint) returns void
language sql security invoker set search_path = public as $$
  insert into public.chat_lecturas (usuario, sala, ultimo, en)
  values (auth.uid(), p_sala, p_ultimo, now())
  on conflict (usuario, sala) do update
    set ultimo = greatest(public.chat_lecturas.ultimo, excluded.ultimo), en = now();
$$;
revoke all on function public.chat_marcar(text, bigint) from public, anon;
grant execute on function public.chat_marcar(text, bigint) to authenticated;

-- ── Usuarios (con su ficha de Personal, para el estado del Roster) ────────
-- Se vincula por el DNI guardado en la cuenta; el DNI no sale de la base.
drop function if exists public.chat_usuarios();
create or replace function public.chat_usuarios()
returns table (id uuid, codigo text, nombre text, cargo text, areas text[], personal_id bigint)
language sql stable security definer set search_path = public, auth as $$
  select u.id,
         u.raw_user_meta_data ->> 'codigo',
         coalesce(u.raw_user_meta_data ->> 'nombre', u.raw_user_meta_data ->> 'codigo'),
         u.raw_user_meta_data ->> 'cargo',
         case when jsonb_typeof(u.raw_user_meta_data -> 'areas') = 'array'
              then array(select jsonb_array_elements_text(u.raw_user_meta_data -> 'areas'))
              else array[]::text[] end,
         (select p.id::bigint from public.personal p
           where coalesce(btrim(u.raw_user_meta_data ->> 'dni'), '') <> ''
             and btrim(p.dni::text) = btrim(u.raw_user_meta_data ->> 'dni')
           order by (p.est is distinct from 'Inactivo') desc, p.id desc limit 1)
  from auth.users u
  where auth.uid() is not null
    and u.raw_user_meta_data ? 'areas'
    and u.banned_until is null
  order by 3;
$$;
revoke all on function public.chat_usuarios() from public, anon;
grant execute on function public.chat_usuarios() to authenticated;

-- ── #Avisos GDAR: cada aviso nuevo de la campana se publica en el canal ───
-- Un aviso que se repite a diario (mismo asunto y nivel) se publica una vez
-- por semana; si cambia de nivel (próximo → urgente → vencido) sale de nuevo.
create or replace function public.chat_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.chat_mensajes m
             where m.canal = 'avisos' and m.registro ->> 'clave' = new.clave
               and m.registro ->> 'nivel' = new.nivel and m.creado > now() - interval '7 days') then
    return new;
  end if;
  insert into public.chat_mensajes (canal, texto, registro, cliente_id, autor_nombre)
  values ('avisos', new.titulo || coalesce(E'\n' || nullif(new.detalle, ''), ''),
          jsonb_build_object('tipo', 'aviso', 'aviso_id', new.id, 'tipo_aviso', new.tipo, 'clave', new.clave,
                             'nivel', new.nivel, 'modulo', new.modulo, 'titulo', new.titulo, 'detalle', new.detalle),
          md5('aviso:' || new.id)::uuid, 'GDAR')
  on conflict (cliente_id) where cliente_id is not null do nothing;
  return new;
exception when others then
  return new;                         -- un aviso nunca debe frenar la generación diaria
end $$;
do $$ begin
  if to_regclass('public.avisos') is not null then
    execute 'drop trigger if exists chat_aviso on public.avisos';
    execute 'create trigger chat_aviso after insert on public.avisos for each row execute function public.chat_aviso()';
    -- Los avisos de la última semana, para que el canal no empiece vacío
    insert into public.chat_mensajes (canal, texto, registro, cliente_id, autor_nombre)
    select distinct on (a.clave, a.nivel) 'avisos',
           a.titulo || coalesce(E'\n' || nullif(a.detalle, ''), ''),
           jsonb_build_object('tipo', 'aviso', 'aviso_id', a.id, 'tipo_aviso', a.tipo, 'clave', a.clave,
                              'nivel', a.nivel, 'modulo', a.modulo, 'titulo', a.titulo, 'detalle', a.detalle),
           md5('aviso:' || a.id)::uuid, 'GDAR'
    from public.avisos a
    where a.fecha >= current_date - 7
    order by a.clave, a.nivel, a.id desc
    on conflict (cliente_id) where cliente_id is not null do nothing;
  end if;
end $$;

-- ── En vivo (Realtime) ────────────────────────────────────────────────────
-- Realtime respeta las políticas: a cada quien le llega solo lo que puede leer.
do $$
declare t text;
begin
  foreach t in array array['chat_mensajes','chat_lecturas','chat_canales'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ── Adjuntos: carpeta privada ─────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat_adjuntos', 'chat_adjuntos', false, 10485760,
        array['image/png','image/jpeg','image/webp','image/gif','application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists chat_adj_subir  on storage.objects;
drop policy if exists chat_adj_ver    on storage.objects;
drop policy if exists chat_adj_borrar on storage.objects;
-- Cada quien sube a su propia carpeta: chat_adjuntos/<su id>/archivo
create policy chat_adj_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'chat_adjuntos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Ver: si puede leer el mensaje que lo lleva; el administrador, también el
-- de un mensaje quitado (evidencia)
create policy chat_adj_ver on storage.objects for select to authenticated
  using (bucket_id = 'chat_adjuntos' and (
    exists (select 1 from public.chat_mensajes m
            where m.adj_path = storage.objects.name
              and ((m.canal is not null and public.chat_ve_canal(m.canal)) or m.autor = auth.uid() or m.para = auth.uid()))
    or ((auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25'
        and exists (select 1 from public.chat_eliminados e where e.mensaje ->> 'adj_path' = storage.objects.name))));
-- Borrar: solo lo propio que no llegó a enviarse (un envío fallido)
create policy chat_adj_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'chat_adjuntos' and (storage.foldername(name))[1] = auth.uid()::text
         and not exists (select 1 from public.chat_mensajes m where m.adj_path = storage.objects.name)
         and not exists (select 1 from public.chat_eliminados e where e.mensaje ->> 'adj_path' = storage.objects.name));

notify pgrst, 'reload schema';

-- ── Comprobación ──────────────────────────────────────────────────────────
-- Debe devolver true en todo, 2 políticas de mensajes y al menos 2 canales.
select
  (select relrowsecurity from pg_class where oid = 'public.chat_mensajes'::regclass)       as rls_mensajes,
  (select count(*) from pg_policies where schemaname='public' and tablename='chat_mensajes') as politicas_mensajes,
  (select relrowsecurity from pg_class where oid = 'public.chat_eliminados'::regclass)     as rls_eliminados,
  (select count(*) from public.chat_canales)                                                as canales,
  not exists (select 1 from public.chat_mensajes where para is null and canal is null)      as general_migrado,
  (select count(*) = 3 from pg_publication_tables where pubname='supabase_realtime'
     and tablename in ('chat_mensajes','chat_lecturas','chat_canales'))                     as en_vivo,
  exists (select 1 from pg_proc where proname='chat_eliminar')                              as quitar_sin_borrar,
  exists (select 1 from storage.buckets where id='chat_adjuntos' and not public)            as carpeta_privada;
