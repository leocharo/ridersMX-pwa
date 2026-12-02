-- =============================================================================
-- RidersMX PWA: pujas (ofertas) en publicaciones de Compra/Venta del foro,
-- notificaciones para el dueño de la publicación y perfiles públicos del foro.
-- Ejecutar una sola vez en Supabase → SQL Editor → New query → Run.
-- =============================================================================

-- 1) Ofertas / pujas -----------------------------------------------------------
create table if not exists public.foro_pujas (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references public.foro_publicaciones(id) on delete cascade,
  perfil_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  monto numeric(12, 2) not null check (monto > 0),
  mensaje text check (char_length(mensaje) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists foro_pujas_publicacion_idx on public.foro_pujas (publicacion_id, monto desc);

alter table public.foro_pujas enable row level security;

drop policy if exists "Pujas visibles para usuarios autenticados" on public.foro_pujas;
create policy "Pujas visibles para usuarios autenticados"
  on public.foro_pujas for select
  to authenticated
  using (true);

-- Solo puedes pujar a tu nombre y no en tus propias publicaciones.
drop policy if exists "Usuarios pujan a su nombre" on public.foro_pujas;
create policy "Usuarios pujan a su nombre"
  on public.foro_pujas for insert
  to authenticated
  with check (
    perfil_id = auth.uid()
    and not exists (
      select 1 from public.foro_publicaciones p
      where p.id = publicacion_id and p.perfil_id = auth.uid()
    )
  );

drop policy if exists "Usuarios borran sus pujas" on public.foro_pujas;
create policy "Usuarios borran sus pujas"
  on public.foro_pujas for delete
  to authenticated
  using (perfil_id = auth.uid());

-- 2) Notificaciones dentro de la app ------------------------------------------
create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null default 'general',
  titulo text not null,
  mensaje text,
  publicacion_id uuid references public.foro_publicaciones(id) on delete cascade,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notificaciones_perfil_idx on public.notificaciones (perfil_id, created_at desc);

alter table public.notificaciones enable row level security;

drop policy if exists "Cada usuario ve sus notificaciones" on public.notificaciones;
create policy "Cada usuario ve sus notificaciones"
  on public.notificaciones for select
  to authenticated
  using (perfil_id = auth.uid());

drop policy if exists "Cada usuario marca sus notificaciones" on public.notificaciones;
create policy "Cada usuario marca sus notificaciones"
  on public.notificaciones for update
  to authenticated
  using (perfil_id = auth.uid())
  with check (perfil_id = auth.uid());

drop policy if exists "Cada usuario borra sus notificaciones" on public.notificaciones;
create policy "Cada usuario borra sus notificaciones"
  on public.notificaciones for delete
  to authenticated
  using (perfil_id = auth.uid());

-- 3) Al recibir una puja, se avisa al dueño de la publicación ------------------
create or replace function public.notificar_nueva_puja()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_duenio uuid;
  v_titulo text;
  v_ofertante text;
begin
  select perfil_id, titulo into v_duenio, v_titulo
  from public.foro_publicaciones where id = new.publicacion_id;

  if v_duenio is null or v_duenio = new.perfil_id then
    return new;
  end if;

  select coalesce(nullif(username, ''), nullif(nombre_completo, ''), 'Un rider')
    into v_ofertante
  from public.perfiles where id = new.perfil_id;

  insert into public.notificaciones (perfil_id, tipo, titulo, mensaje, publicacion_id)
  values (
    v_duenio,
    'puja',
    'Nueva oferta en "' || coalesce(v_titulo, 'tu publicación') || '"',
    coalesce(v_ofertante, 'Un rider') || ' ofreció $' || to_char(new.monto, 'FM999,999,990.00') || ' MXN'
      || case when coalesce(new.mensaje, '') <> '' then ': ' || new.mensaje else '' end,
    new.publicacion_id
  );
  return new;
end;
$$;

drop trigger if exists trg_notificar_nueva_puja on public.foro_pujas;
create trigger trg_notificar_nueva_puja
  after insert on public.foro_pujas
  for each row execute function public.notificar_nueva_puja();

-- 4) Nombre y foto pública de autores del foro (sin exponer el resto del perfil)
create or replace function public.perfiles_publicos(p_ids uuid[])
returns table (id uuid, username text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username::text, p.avatar_url::text
  from public.perfiles p
  where p.id = any(p_ids);
$$;

revoke all on function public.perfiles_publicos(uuid[]) from public;
grant execute on function public.perfiles_publicos(uuid[]) to anon, authenticated;

-- 5) Tiempo real: el dueño recibe la notificación al instante si tiene la app abierta
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notificaciones'
  ) then
    alter publication supabase_realtime add table public.notificaciones;
  end if;
end $$;
