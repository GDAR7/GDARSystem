-- ══ CHAT DE GDAR ══════════════════════════════════════════════════════════
-- Chat solo para usuarios de GDAR (Supabase Auth): una sala GENERAL para
-- todos y mensajes PRIVADOS uno a uno. Texto, imágenes y PDF (máx. 10 MB).
--
--   · chat_mensajes   : los mensajes. para = null → sala general;
--                       para = id del destinatario → privado.
--   · chat_usuarios() : lista código y nombre de los usuarios de GDAR para
--                       elegir con quién hablar (no expone correos ni permisos).
--   · chat_adjuntos   : carpeta PRIVADA de Storage para fotos y PDF.
--
-- Seguridad (la pone la BASE, no la pantalla):
--   · Solo usuarios con sesión. La llave pública sola no lee nada.
--   · Un privado lo ven solo quien lo envió y quien lo recibe.
--   · El autor y su nombre los pone la base: nadie escribe a nombre de otro.
--   · Cada quien borra sus mensajes. El administrador (EIBEL25) además puede
--     borrar cualquiera de la sala general, pero NO lee privados ajenos.
--   · Nadie edita mensajes. Se guardan siempre (sin borrado automático).
--
-- Se puede correr más de una vez: no duplica nada.

-- ── Tabla ─────────────────────────────────────────────────────────────────
create table if not exists public.chat_mensajes (
  id            bigint generated always as identity primary key,
  creado        timestamptz not null default now(),
  autor         uuid not null default auth.uid(),
  autor_codigo  text,
  autor_nombre  text,
  para          uuid,                 -- null = sala general
  texto         text check (texto is null or char_length(texto) <= 4000),
  adj_path      text,                 -- ruta en el bucket chat_adjuntos
  adj_nombre    text,
  adj_tipo      text,
  adj_tam       integer check (adj_tam is null or adj_tam <= 10485760),
  constraint chat_algo check (coalesce(btrim(texto), '') <> '' or adj_path is not null)
);
create index if not exists chat_mensajes_para  on public.chat_mensajes (para, id desc);
create index if not exists chat_mensajes_autor on public.chat_mensajes (autor, id desc);

-- El autor y su nombre salen de la sesión, no de lo que mande la pantalla
create or replace function public.chat_firmar() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := coalesce(auth.jwt(), '{}'::jsonb);
begin
  new.autor        := auth.uid();
  new.autor_codigo := j -> 'user_metadata' ->> 'codigo';
  new.autor_nombre := coalesce(j -> 'user_metadata' ->> 'nombre', j -> 'user_metadata' ->> 'codigo');
  new.creado       := now();
  return new;
end $$;
drop trigger if exists chat_firmar on public.chat_mensajes;
create trigger chat_firmar before insert on public.chat_mensajes
  for each row execute function public.chat_firmar();

-- ── Seguridad de la tabla ─────────────────────────────────────────────────
alter table public.chat_mensajes enable row level security;
drop policy if exists chat_leer    on public.chat_mensajes;
drop policy if exists chat_enviar  on public.chat_mensajes;
drop policy if exists chat_borrar  on public.chat_mensajes;

create policy chat_leer on public.chat_mensajes for select to authenticated
  using (para is null or autor = auth.uid() or para = auth.uid());

create policy chat_enviar on public.chat_mensajes for insert to authenticated
  with check (auth.uid() is not null and (para is null or para <> auth.uid()));

create policy chat_borrar on public.chat_mensajes for delete to authenticated
  using (autor = auth.uid()
         or (para is null and (auth.jwt() -> 'user_metadata' ->> 'codigo') = 'EIBEL25'));

revoke all on public.chat_mensajes from anon;
revoke update on public.chat_mensajes from authenticated;
grant select, insert, delete on public.chat_mensajes to authenticated;

-- ── En vivo (Realtime) ────────────────────────────────────────────────────
-- Realtime respeta las políticas: a cada quien le llega solo lo que puede leer.
do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_mensajes') then
    alter publication supabase_realtime add table public.chat_mensajes;
  end if;
end $$;

-- ── Lista de usuarios para los privados ───────────────────────────────────
create or replace function public.chat_usuarios()
returns table (id uuid, codigo text, nombre text, cargo text)
language sql stable security definer set search_path = public, auth as $$
  select u.id,
         u.raw_user_meta_data ->> 'codigo',
         coalesce(u.raw_user_meta_data ->> 'nombre', u.raw_user_meta_data ->> 'codigo'),
         u.raw_user_meta_data ->> 'cargo'
  from auth.users u
  where auth.uid() is not null
    and u.raw_user_meta_data ? 'areas'
    and u.banned_until is null
  order by 3;
$$;
revoke all on function public.chat_usuarios() from public, anon;
grant execute on function public.chat_usuarios() to authenticated;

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
-- Ver un adjunto: solo si puede leer el mensaje que lo lleva
create policy chat_adj_ver on storage.objects for select to authenticated
  using (bucket_id = 'chat_adjuntos' and exists (
    select 1 from public.chat_mensajes m
    where m.adj_path = storage.objects.name
      and (m.para is null or m.autor = auth.uid() or m.para = auth.uid())));
create policy chat_adj_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'chat_adjuntos' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';

-- ── Comprobación ──────────────────────────────────────────────────────────
-- Debe devolver: tabla con RLS activo, 3 políticas, en Realtime, función y bucket.
select
  (select relrowsecurity from pg_class where oid = 'public.chat_mensajes'::regclass)          as rls_activo,
  (select count(*) from pg_policies where schemaname='public' and tablename='chat_mensajes')    as politicas,
  exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='chat_mensajes') as en_vivo,
  exists (select 1 from pg_proc where proname='chat_usuarios')                                 as funcion_usuarios,
  exists (select 1 from storage.buckets where id='chat_adjuntos' and not public)               as carpeta_privada;
