-- =========================================================
-- Gestion de projets : un tableau Kanban par client
--  - tasks : une tâche dans une colonne (À faire, En cours, Fait),
--            avec un lien facultatif vers une issue (ou PR) GitHub
-- =========================================================

create type public.task_status as enum ('todo', 'in_progress', 'done');

create table public.tasks (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade,
  client_id         uuid not null references public.clients (id) on delete cascade,
  title             text not null check (char_length(title) between 1 and 200),
  description       text check (char_length(description) <= 5000),
  status            public.task_status not null default 'todo',
  position          integer not null default 0 check (position >= 0), -- ordre dans la colonne
  github_issue_url  text check (github_issue_url ~ '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/(issues|pull)/[0-9]+$'),
  completed_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index tasks_board_idx on public.tasks (owner_id, client_id, status, position);

-- updated_at / completed_at tenus à jour par la base
create function public.tasks_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_touch before insert or update on public.tasks
  for each row execute function public.tasks_touch();

-- ---------- RLS ----------
alter table public.tasks enable row level security;

create policy "tasks: tout sur ses tâches" on public.tasks
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
  );

grant select, insert, update, delete on public.tasks to authenticated, service_role;
