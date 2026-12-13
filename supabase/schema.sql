-- My Bank: un documento JSON por usuario (todo su estado), protegido con RLS.
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "leer lo propio"      on public.user_data for select using (auth.uid() = user_id);
create policy "crear lo propio"     on public.user_data for insert with check (auth.uid() = user_id);
create policy "actualizar lo propio" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "borrar lo propio"    on public.user_data for delete using (auth.uid() = user_id);

-- Permiso de acceso por la API solo para usuarios con sesión iniciada (no para anónimos).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
