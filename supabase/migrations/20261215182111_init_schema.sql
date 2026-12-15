-- =========================================================
-- Invoicely : schéma initial + Row Level Security
-- Montants en centimes (bigint), jamais en float.
-- =========================================================

-- ---------- Types ----------
create type public.invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'cancelled');
create type public.reminder_kind  as enum ('before_due', 'due_today', 'overdue');

-- ---------- profiles (1 ligne par utilisateur auth) ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  company     text,
  address     text,
  logo_url    text,
  currency    char(3) not null default 'EUR',
  created_at  timestamptz not null default now()
);

-- ---------- clients ----------
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  email       text not null,
  company     text,
  address     text,
  created_at  timestamptz not null default now()
);
create index clients_owner_id_idx on public.clients (owner_id);

-- ---------- invoices ----------
create table public.invoices (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references auth.users (id) on delete cascade,
  client_id          uuid not null references public.clients (id) on delete restrict,
  number             text not null,                       -- ex. INV-2026-0001
  status             public.invoice_status not null default 'draft',
  issue_date         date not null default current_date,
  due_date           date not null,
  currency           char(3) not null default 'EUR',
  subtotal           bigint not null default 0 check (subtotal >= 0),   -- centimes
  tax_rate           integer not null default 0 check (tax_rate between 0 and 10000), -- points de base : 2000 = 20 %
  discount           bigint not null default 0 check (discount >= 0),   -- centimes
  total              bigint not null default 0 check (total >= 0),      -- centimes
  public_token       text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  stripe_session_id  text,
  paid_at            timestamptz,
  created_at         timestamptz not null default now(),
  constraint invoices_owner_number_key unique (owner_id, number),
  constraint invoices_due_after_issue check (due_date >= issue_date)
);
create index invoices_owner_id_idx  on public.invoices (owner_id);
create index invoices_client_id_idx on public.invoices (client_id);
create index invoices_status_due_idx on public.invoices (status, due_date);

-- ---------- invoice_items ----------
create table public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id) on delete cascade,
  description  text not null,
  quantity     numeric(10, 2) not null check (quantity > 0),  -- ex. 1.5 heure
  unit_price   bigint not null check (unit_price >= 0),       -- centimes
  amount       bigint not null check (amount >= 0)            -- centimes
);
create index invoice_items_invoice_id_idx on public.invoice_items (invoice_id);

-- ---------- payments ----------
create table public.payments (
  id                     uuid primary key default gen_random_uuid(),
  invoice_id             uuid not null references public.invoices (id) on delete cascade,
  stripe_payment_intent  text not null unique,   -- garantit l'idempotence du webhook
  amount                 bigint not null check (amount >= 0),
  currency               char(3) not null,
  paid_at                timestamptz not null default now()
);
create index payments_invoice_id_idx on public.payments (invoice_id);

-- ---------- reminders ----------
create table public.reminders (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  kind        public.reminder_kind not null,
  sent_at     timestamptz not null default now()
);
create index reminders_invoice_id_idx on public.reminders (invoice_id);

-- =========================================================
-- Profil créé automatiquement à l'inscription
-- =========================================================
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- Row Level Security : chacun ne voit que ses lignes
-- (la clé service_role du backend contourne RLS pour le webhook et les relances)
-- =========================================================
alter table public.profiles      enable row level security;
alter table public.clients       enable row level security;
alter table public.invoices      enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments      enable row level security;
alter table public.reminders     enable row level security;

create policy "profiles: lecture de son profil" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: modification de son profil" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "clients: tout sur ses clients" on public.clients
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "invoices: tout sur ses factures" on public.invoices
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = (select auth.uid()))
  );

create policy "invoice_items: lignes de ses factures" on public.invoice_items
  for all to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = (select auth.uid())));

-- Paiements et relances : lecture seule côté utilisateur, écriture par le backend (service_role)
create policy "payments: lecture de ses paiements" on public.payments
  for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = (select auth.uid())));

create policy "reminders: lecture de ses relances" on public.reminders
  for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = (select auth.uid())));
