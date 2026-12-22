-- Les auteurs, femmes et hommes, sur l'accueil (22/12/2026, Sarah : « Juste
-- Auteur Homme / Femme car on est proche du 50/50 », « Oui pour l'accueil »).
-- Deux nombres seulement : les membres qui portent au moins un projet, selon
-- le mémo profils_femme_homme (0336). La table reste fermée à tous sauf
-- l'administration : la fonction ne sort que les deux totaux, jamais une
-- personne. Les auteurs dont on ne sait rien ne sont pas comptés.
create or replace function public.auteurs_femmes_hommes()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'femmes', count(*) filter (where f.valeur = 'femme'),
    'hommes', count(*) filter (where f.valeur = 'homme'))
  from public.profils_femme_homme f
  where f.valeur is not null
    and exists (select 1 from public.projects p where p.owner_id = f.profile_id);
$$;
revoke all on function public.auteurs_femmes_hommes() from public;
grant execute on function public.auteurs_femmes_hommes() to anon, authenticated;
