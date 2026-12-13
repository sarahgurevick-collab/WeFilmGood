-- Plafond global d'inscriptions (Sarah, 13/12/2026 : « Oui, ajoute-le »).
-- Nombre de comptes créés depuis une heure, toutes portes confondues. Lu par
-- le serveur du site seulement (src/lib/lien-magique.ts).
create or replace function public.inscriptions_derniere_heure()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from auth.users where created_at > now() - interval '1 hour';
$$;

revoke all on function public.inscriptions_derniere_heure() from public, anon, authenticated;
grant execute on function public.inscriptions_derniere_heure() to service_role;
notify pgrst, 'reload schema';
