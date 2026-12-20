-- =========================================================
-- Surveillance des sites des clients
--  - monitors       : un site livré à surveiller (URL, client, dernier état connu)
--  - monitor_checks : l'historique de chaque vérification (en ligne ? temps de réponse)
--  - pg_cron        : appelle POST /jobs/monitors du backend toutes les 5 minutes
-- =========================================================

create table public.monitors (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null references auth.users (id) on delete cascade,
  client_id             uuid references public.clients (id) on delete set null,
  name                  text not null check (char_length(name) between 1 and 120),
  url                   text not null check (url ~* '^https?://' and char_length(url) <= 500),
  is_active             boolean not null default true,       -- false = surveillance en pause
  status                text not null default 'unknown' check (status in ('unknown', 'up', 'down')),
  consecutive_failures  integer not null default 0 check (consecutive_failures >= 0),
  last_checked_at       timestamptz,
  last_status_code      integer,
  last_response_ms      integer,
  last_error            text,
  status_changed_at     timestamptz,
  created_at            timestamptz not null default now()
);
create index monitors_owner_id_idx on public.monitors (owner_id);
create index monitors_client_id_idx on public.monitors (client_id);

create table public.monitor_checks (
  id           bigint generated always as identity primary key,
  monitor_id   uuid not null references public.monitors (id) on delete cascade,
  checked_at   timestamptz not null default now(),
  is_up        boolean not null,
  status_code  integer,
  response_ms  integer,
  error        text
);
create index monitor_checks_monitor_checked_idx on public.monitor_checks (monitor_id, checked_at desc);

-- ---------- RLS ----------
alter table public.monitors enable row level security;
alter table public.monitor_checks enable row level security;

-- Le freelancer gère ses sites ; le client lié (s'il y en a un) doit aussi être à lui
create policy "monitors: tout sur ses sites" on public.monitors
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      client_id is null
      or exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
    )
  );

-- L'historique : lecture seule pour le freelancer, écrit uniquement par le backend (service_role)
create policy "monitor_checks: lecture de ses vérifications" on public.monitor_checks
  for select to authenticated
  using (exists (select 1 from public.monitors m where m.id = monitor_id and m.owner_id = (select auth.uid())));

grant select, insert, update, delete on public.monitors to authenticated, service_role;
grant select on public.monitor_checks to authenticated;
grant select, insert, update, delete on public.monitor_checks to service_role;

-- ---------- Tâche planifiée : toutes les 5 minutes ----------
-- L'URL du backend et la clé JOBS_SECRET ne sont PAS dans ce fichier (il est sur GitHub) :
-- elles sont lues dans le coffre Supabase (Vault). Tant qu'elles n'y sont pas, la tâche ne fait rien.
--   select vault.create_secret('https://ton-backend.onrender.com', 'backend_url');
--   select vault.create_secret('la-valeur-de-JOBS_SECRET', 'jobs_secret');
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'check-client-sites',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'backend_url') || '/jobs/monitors',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Jobs-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'jobs_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'backend_url')
    and exists (select 1 from vault.decrypted_secrets where name = 'jobs_secret');
  $$
);
