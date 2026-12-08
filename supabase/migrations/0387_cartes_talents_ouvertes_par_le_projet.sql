-- La carte d'un talent dans la recherche des Galaxies suit la même règle
-- que son profil (0386 ; 08/12/2026, Sarah : « Oui, aligne la carte dans
-- la recherche de talents ») : parmi les talents trouvés, ceux dont le
-- profil m'est ouvert — par un soleil sur le profil, ou par un soleil sur
-- un projet dont ils sont l'auteur ou un talent de l'équipe.
create or replace function public.profils_ouverts_pour_moi(p_membres uuid[]) returns setof uuid
language sql stable security definer set search_path = public as $$
  select m from unnest(p_membres) as m where public.profil_ouvert_par_soleil(m);
$$;
revoke all on function public.profils_ouverts_pour_moi(uuid[]) from public, anon;
grant execute on function public.profils_ouverts_pour_moi(uuid[]) to authenticated;
