-- =========================================================
-- Suivi du temps relié à GitHub
--  - profiles.hourly_rate : taux horaire par défaut (centimes)
--  - github_connections   : lien OAuth entre un freelancer et son compte GitHub
-- =========================================================

alter table public.profiles
  add column hourly_rate bigint not null default 0 check (hourly_rate >= 0); -- centimes / heure

create table public.github_connections (
  owner_id      uuid primary key references auth.users (id) on delete cascade,
  github_login  text not null,
  access_token  text not null,   -- token OAuth CHIFFRÉ par le backend (Fernet), jamais en clair
  scope         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.github_connections enable row level security;

create policy "github_connections: tout sur sa connexion" on public.github_connections
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.github_connections to authenticated, service_role;
