-- Un lecteur sans nom sur une fiche héritée (Sarah, 30/11/2026 : « Lecteur WFG 1
-- n° 9595 »). Le compte lecteur n° 9595 de WFG 1 (« Sarah UCMF ») n'a jamais été
-- repris sur WFG 2 : son nom n'est que dans l'ancienne base (schéma wfg1).
-- Cette fonction le lit, pour la page admin seulement (clé de service).

create or replace function public.nom_compte_wfg1(p_user_id integer)
returns text
language sql
stable security definer
set search_path to 'public'
as $$
  select nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), '')
  from wfg1.accounts a
  where a.user_id = p_user_id;
$$;

revoke all on function public.nom_compte_wfg1(integer) from public, anon, authenticated;
grant execute on function public.nom_compte_wfg1(integer) to service_role;
