-- Films cités par les lecteurs sous les fiches de lecture (admin) : le panneau
-- lisait films_cnc en direct, ce que la table refuse (lisible seulement par
-- fonction réservée à l'administration) → la liste était toujours vide.
-- Repéré le 29/11/2026 ; même lecture, par fonction.
create or replace function public.films_par_tmdb(p_ids int[])
returns table (id bigint, titre text, titre_affiche text, annee_sortie smallint, annee_agrement smallint,
               realisateur text, tmdb_id int)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé à l''administration';
  end if;
  return query
  select f.id, f.titre, f.titre_affiche, f.annee_sortie, f.annee_agrement, f.realisateur, f.tmdb_id
    from films_cnc f
   where f.tmdb_id = any(coalesce(p_ids, '{}'))
   order by f.id;
end;
$$;

revoke all on function public.films_par_tmdb(int[]) from public, anon;
grant execute on function public.films_par_tmdb(int[]) to authenticated;
