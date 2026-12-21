-- =========================================================
-- Invoicely pour tous les devs (étudiants, devs en équipe)
--  - profiles.account_mode : freelancer, student ou team
--                            (student / team cachent factures et clients)
--  - projects              : projets perso (sans client) pour le tableau Kanban
--  - tasks                 : une tâche appartient à un client OU à un projet perso
-- =========================================================

-- ---------- Mode de compte ----------
create type public.account_mode as enum ('freelancer', 'student', 'team');

alter table public.profiles
  add column account_mode public.account_mode not null default 'freelancer';

-- Le mode choisi à l'inscription arrive dans les métadonnées de l'utilisateur
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  mode text := new.raw_user_meta_data ->> 'account_mode';
begin
  insert into public.profiles (id, full_name, account_mode)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    case when mode in ('freelancer', 'student', 'team')
         then mode::public.account_mode
         else 'freelancer'::public.account_mode end
  );
  return new;
end;
$$;

-- ---------- Projets perso ----------
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  created_at  timestamptz not null default now()
);
create index projects_owner_idx on public.projects (owner_id, created_at);

alter table public.projects enable row level security;

create policy "projects: tout sur ses projets" on public.projects
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.projects to authenticated, service_role;

-- ---------- Tâches : client OU projet perso ----------
alter table public.tasks
  alter column client_id drop not null,
  add column project_id uuid references public.projects (id) on delete cascade,
  add constraint tasks_one_board check (num_nonnulls(client_id, project_id) = 1);

create index tasks_project_board_idx on public.tasks (owner_id, project_id, status, position);
create index tasks_completed_idx on public.tasks (owner_id, completed_at);

drop policy "tasks: tout sur ses tâches" on public.tasks;

create policy "tasks: tout sur ses tâches" on public.tasks
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      client_id is null
      or exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
    )
    and (
      project_id is null
      or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
    )
  );
