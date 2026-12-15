-- =========================================================
-- Droits des rôles Supabase sur les tables de l'app
-- (les nouveaux projets Supabase n'accordent plus ces droits automatiquement)
--  - authenticated : l'API agit avec le JWT de l'utilisateur, RLS filtre les lignes
--  - service_role  : clé secrète du backend (page publique, webhook Stripe, relances)
--  - anon          : aucun accès direct aux tables
-- =========================================================

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.profiles,
  public.clients,
  public.invoices,
  public.invoice_items,
  public.invoice_counters
to authenticated, service_role;

-- Paiements et relances : lecture seule pour l'utilisateur (RLS), écriture par le backend
grant select on public.payments, public.reminders to authenticated;
grant select, insert, update, delete on public.payments, public.reminders to service_role;

grant execute on function public.next_invoice_number() to authenticated;
revoke execute on function public.next_invoice_number() from anon, public;
