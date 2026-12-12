-- Le match ne change plus qu'une fois par nuit (12/12/2026, Sarah : « l'objectif
-- n'a jamais été de changer les mots clés à l'infini pour faire matcher avec un
-- projet qui nous intéresse », « Oui, une fois par nuit »). Jusqu'ici il était
-- recalculé à chaque enregistrement des mots-clés : on pouvait changer ses mots
-- jusqu'à tomber sur le projet visé, et ouvrir ainsi autant de fiches qu'on
-- voulait sans soleil.
-- Désormais : le tout premier match d'un projet arrive tout de suite (dès que
-- les trois thèmes ont leurs mots) ; ensuite, un enregistrement de l'auteur ou
-- de l'administration n'y touche plus — ni pour le changer, ni pour l'effacer
-- (sinon on l'effacerait pour en obtenir un « premier » tout neuf). Seul le
-- passage de nuit (service_role, calculer_tous_les_matchs) le revoit.
CREATE OR REPLACE FUNCTION public.calculer_match(p_project uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_owner uuid;
  v_match uuid;
  v_pourcent int;
  v_mots text[];
begin
  select owner_id into v_owner from public.projects where id = p_project;
  if not found then return; end if;
  if not (coalesce(auth.role(), '') = 'service_role' or public.is_admin() or v_owner = auth.uid()) then
    raise exception 'Réservé à l''auteur de la fiche';
  end if;

  -- Seul le passage de nuit revoit un match qui existe déjà.
  if coalesce(auth.role(), '') <> 'service_role'
     and exists (select 1 from public.projets_matchs where project_id = p_project) then
    return;
  end if;

  if not public.match_pret(p_project) then
    delete from public.projets_matchs where project_id = p_project;
    return;
  end if;

  select x.project_id, x.pourcent,
         array(select m from unnest(x.mots_communs) with ordinality u(m, n) group by m order by min(n))
    into v_match, v_pourcent, v_mots
  from public.projets_proches_calcul(p_project, null, 100) x
  join public.projects pr on pr.id = x.project_id
  where pr.is_public
    and pr.masque_par_admin_le is null
    and pr.owner_id is distinct from v_owner
    and exists (select 1 from public.project_keywords pk where pk.project_id = pr.id and pk.source = 'ia')
  order by x.score desc, pr.title
  limit 1;

  if v_match is null then
    delete from public.projets_matchs where project_id = p_project;
    return;
  end if;

  insert into public.projets_matchs as pm (project_id, match_id, pourcent, mots_communs)
  values (p_project, v_match, v_pourcent, coalesce(v_mots, '{}'))
  on conflict (project_id) do update set
    pourcent = excluded.pourcent,
    mots_communs = excluded.mots_communs,
    calcule_le = now(),
    change_le = case when pm.match_id is distinct from excluded.match_id then now() else pm.change_le end,
    vu_le = case when pm.match_id is distinct from excluded.match_id then null else pm.vu_le end,
    premier = pm.premier and pm.match_id is not distinct from excluded.match_id,
    match_id = excluded.match_id;
end;
$function$;


notify pgrst, 'reload schema';
