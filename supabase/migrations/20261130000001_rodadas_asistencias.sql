-- =============================================================================
-- RidersMX PWA: asistencias a las rodadas de la comunidad (Inicio).
-- Así la confirmación se guarda en la cuenta y todos ven el mismo conteo.
-- Ejecutar una sola vez en Supabase → SQL Editor → New query → Run.
-- =============================================================================

create table if not exists public.rodadas_asistencias (
  rodada_clave text not null check (char_length(rodada_clave) <= 80),
  perfil_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (rodada_clave, perfil_id)
);

alter table public.rodadas_asistencias enable row level security;

drop policy if exists "Asistencias visibles para usuarios autenticados" on public.rodadas_asistencias;
create policy "Asistencias visibles para usuarios autenticados"
  on public.rodadas_asistencias for select
  to authenticated
  using (true);

drop policy if exists "Cada usuario confirma su asistencia" on public.rodadas_asistencias;
create policy "Cada usuario confirma su asistencia"
  on public.rodadas_asistencias for insert
  to authenticated
  with check (perfil_id = auth.uid());

drop policy if exists "Cada usuario cancela su asistencia" on public.rodadas_asistencias;
create policy "Cada usuario cancela su asistencia"
  on public.rodadas_asistencias for delete
  to authenticated
  using (perfil_id = auth.uid());
