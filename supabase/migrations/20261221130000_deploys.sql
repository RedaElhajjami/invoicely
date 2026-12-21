-- =========================================================
-- Déploiements Vercel / Render
--  - deploy_connections : le token de chaque service (chiffré par le backend)
--  - deploy_alerts      : les échecs déjà signalés par email (un seul email par échec)
--  - pg_cron            : POST /jobs/deploys toutes les 10 minutes
-- =========================================================

-- Un token par service et par utilisateur, CHIFFRÉ par le backend (comme le token GitHub)
create table public.deploy_connections (
  owner_id      uuid not null references auth.users (id) on delete cascade,
  provider      text not null check (provider in ('vercel', 'render')),
  access_token  text not null,
  team_id       text check (char_length(team_id) <= 100),   -- équipe Vercel (facultatif)
  account_name  text,
  created_at    timestamptz not null default now(),
  primary key (owner_id, provider)
);

alter table public.deploy_connections enable row level security;

create policy "deploy_connections: tout sur ses connexions" on public.deploy_connections
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.deploy_connections to authenticated, service_role;

-- Échecs déjà signalés par email : un même déploiement raté ne déclenche qu'un seul email
create table public.deploy_alerts (
  owner_id     uuid not null references auth.users (id) on delete cascade,
  provider     text not null,
  deploy_id    text not null,
  notified_at  timestamptz not null default now(),
  primary key (provider, deploy_id)
);

alter table public.deploy_alerts enable row level security;

create policy "deploy_alerts: lecture de ses alertes" on public.deploy_alerts
  for select to authenticated using (owner_id = (select auth.uid()));

grant select on public.deploy_alerts to authenticated;
grant select, insert, update, delete on public.deploy_alerts to service_role;

-- Toutes les 10 minutes : POST /jobs/deploys (mêmes secrets Vault que la surveillance des sites)
select cron.schedule(
  'check-deploys',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'backend_url') || '/jobs/deploys',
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
