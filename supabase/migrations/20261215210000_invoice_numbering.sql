-- =========================================================
-- Numérotation automatique des factures (INV-2026-0001)
-- + ordre des lignes de facture
-- =========================================================

-- Un compteur par freelancer et par année
create table public.invoice_counters (
  owner_id    uuid not null references auth.users (id) on delete cascade,
  year        integer not null,
  last_value  integer not null default 0,
  primary key (owner_id, year)
);

alter table public.invoice_counters enable row level security;

create policy "invoice_counters: ses compteurs" on public.invoice_counters
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Renvoie le prochain numéro pour l'utilisateur connecté.
-- L'upsert verrouille la ligne du compteur : deux appels simultanés n'obtiennent jamais le même numéro.
create function public.next_invoice_number()
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_year integer := extract(year from current_date)::integer;
  n integer;
begin
  insert into public.invoice_counters (owner_id, year, last_value)
  values (auth.uid(), current_year, 1)
  on conflict (owner_id, year)
    do update set last_value = public.invoice_counters.last_value + 1
  returning last_value into n;

  return format('INV-%s-%s', current_year, lpad(n::text, 4, '0'));
end;
$$;

grant execute on function public.next_invoice_number() to authenticated;

-- Garde l'ordre des lignes tel que saisi
alter table public.invoice_items add column position integer not null default 0;
