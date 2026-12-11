-- =============================================================
-- Economía de casa · esquema de la base de datos (Supabase)
-- Estado final tras las migraciones: esquema_inicial,
-- mover_es_miembro_a_esquema_privado, varias_casas, permitir_metas y permitir_huchas.
-- Sirve para entender la estructura o recrearla en otro proyecto.
-- =============================================================

-- Casas: cada una con sus dos personas
create table public.hogares (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  persona1 text not null,
  persona2 text not null,
  created_at timestamptz not null default now()
);

-- Quién puede entrar y en qué casa
create table public.miembros (
  email text primary key,
  nombre text,
  hogar_id uuid not null references public.hogares(id) on delete cascade
);
create index miembros_hogar_idx on public.miembros (hogar_id);

-- Todos los datos de la app, separados por casa.
-- Cada fila es un "documento" de una colección (col).
create table public.docs (
  hogar_id uuid not null references public.hogares(id) on delete cascade,
  col text not null check (col in ('ingresos','gastos','ahorros','deudas','pagos','config','metas','huchas')),
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (hogar_id, col, id)
);

-- Funciones internas en un esquema que la API no expone
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- Devuelve la casa de quien ha iniciado sesión (según su email)
create or replace function privado.mi_hogar()
returns uuid language sql stable security definer set search_path = ''
as $$
  select m.hogar_id from public.miembros m
  where lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;
revoke execute on function privado.mi_hogar() from public, anon;
grant execute on function privado.mi_hogar() to authenticated;

-- Al escribir, el servidor pone siempre la casa de quien escribe
create or replace function public.tocar_docs()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.hogar_id := coalesce(privado.mi_hogar(), new.hogar_id);
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
create trigger docs_tocar before insert or update on public.docs
for each row execute function public.tocar_docs();

-- Seguridad por filas (RLS)
alter table public.hogares enable row level security;
alter table public.miembros enable row level security;
alter table public.docs enable row level security;

revoke all on public.hogares from anon;
revoke all on public.miembros from anon;
revoke all on public.docs from anon;
grant select on public.hogares to authenticated;
grant select on public.miembros to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

create policy "cada uno ve su casa" on public.hogares
  for select to authenticated using (id = (select privado.mi_hogar()));

create policy "cada uno ve si está en la lista" on public.miembros
  for select to authenticated
  using (lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

create policy "cada casa lee lo suyo" on public.docs
  for select to authenticated using (hogar_id = (select privado.mi_hogar()));
create policy "cada casa crea en lo suyo" on public.docs
  for insert to authenticated with check (hogar_id = (select privado.mi_hogar()));
create policy "cada casa cambia lo suyo" on public.docs
  for update to authenticated
  using (hogar_id = (select privado.mi_hogar()))
  with check (hogar_id = (select privado.mi_hogar()));
create policy "cada casa borra lo suyo" on public.docs
  for delete to authenticated using (hogar_id = (select privado.mi_hogar()));

-- Tiempo real: avisar a la web cuando cambian los datos
alter publication supabase_realtime add table public.docs;

-- -------------------------------------------------------------
-- Ejemplo: añadir una casa con sus dos miembros
-- -------------------------------------------------------------
-- with h as (
--   insert into public.hogares (nombre, persona1, persona2)
--   values ('Ana y Pablo', 'Ana', 'Pablo') returning id
-- )
-- insert into public.miembros (email, nombre, hogar_id)
-- select e, n, h.id from h,
--   (values ('ana@ejemplo.com','Ana'), ('pablo@ejemplo.com','Pablo')) v(e, n);
