-- Le plafond de 60 par heure était trop haut (Sarah, 13/12/2026 : « 60/h est
-- énorme »). Records réels : 26 inscriptions en une heure et 56 en un jour.
-- On compte désormais l'heure ET les 24 dernières heures.
drop function if exists public.inscriptions_derniere_heure();

create or replace function public.inscriptions_recentes()
returns table (heure integer, jour integer)
language sql
stable
security definer
set search_path = ''
as $$
  select (count(*) filter (where created_at > now() - interval '1 hour'))::integer,
         count(*)::integer
  from auth.users
  where created_at > now() - interval '24 hours';
$$;

revoke all on function public.inscriptions_recentes() from public, anon, authenticated;
grant execute on function public.inscriptions_recentes() to service_role;
notify pgrst, 'reload schema';
