-- Le match reste fixe sept jours quand l'auteur change ses mots (12/12/2026,
-- Sarah : « 7 jours », après « l'objectif n'a jamais été de changer les mots
-- clés à l'infini pour faire matcher avec un projet qui nous intéresse »).
-- Remplace la règle posée une heure plus tôt (0444, une fois par nuit).
--
--  · le tout premier match d'un projet arrive tout de suite ;
--  · ensuite, un enregistrement de l'auteur ou de l'administration n'y touche
--    plus, ni pour le changer ni pour l'effacer (0444) ;
--  · le passage de nuit le revoit : si les mots de l'auteur sont les mêmes
--    qu'au dernier calcul, le match peut changer (un projet plus proche est
--    arrivé, règle du 23/11) ; s'ils ont changé, les nouveaux mots ne sont
--    pris en compte que sept jours après la dernière prise en compte.
--
-- mots_signature : l'empreinte des mots de l'auteur au dernier calcul ;
-- mots_pris_le : quand cette empreinte a changé pour la dernière fois.
alter table public.projets_matchs add column if not exists mots_signature text;
alter table public.projets_matchs add column if not exists mots_pris_le timestamptz not null default now();

create or replace function public.match_signature(p_project uuid)
returns text language sql stable security definer set search_path = public as $fn$
  select coalesce(md5(string_agg(keyword_id::text, ',' order by keyword_id)), '')
    from public.project_keywords
   where project_id = p_project and source = 'demande_auteur' and theme_auteur is not null;
$fn$;
revoke all on function public.match_signature(uuid) from public, anon, authenticated;
grant execute on function public.match_signature(uuid) to service_role;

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
  v_sig text;
  v_pm public.projets_matchs;
begin
  select owner_id into v_owner from public.projects where id = p_project;
  if not found then return; end if;
  if not (coalesce(auth.role(), '') = 'service_role' or public.is_admin() or v_owner = auth.uid()) then
    raise exception 'Réservé à l''auteur de la fiche';
  end if;

  v_sig := public.match_signature(p_project);
  select * into v_pm from public.projets_matchs where project_id = p_project;
  if found then
    -- Seul le passage de nuit revoit un match qui existe déjà.
    if coalesce(auth.role(), '') <> 'service_role' then
      return;
    end if;
    -- L'auteur a changé ses mots depuis le match : on attend sept jours après
    -- la dernière fois où ses mots ont été pris en compte.
    if v_pm.mots_signature is not null
       and v_pm.mots_signature is distinct from v_sig
       and v_pm.mots_pris_le > now() - interval '7 days' then
      return;
    end if;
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

  insert into public.projets_matchs as pm (project_id, match_id, pourcent, mots_communs, mots_signature, mots_pris_le)
  values (p_project, v_match, v_pourcent, coalesce(v_mots, '{}'), v_sig, now())
  on conflict (project_id) do update set
    pourcent = excluded.pourcent,
    mots_communs = excluded.mots_communs,
    calcule_le = now(),
    mots_pris_le = case when pm.mots_signature is distinct from excluded.mots_signature then now() else pm.mots_pris_le end,
    mots_signature = excluded.mots_signature,
    change_le = case when pm.match_id is distinct from excluded.match_id then now() else pm.change_le end,
    vu_le = case when pm.match_id is distinct from excluded.match_id then null else pm.vu_le end,
    premier = pm.premier and pm.match_id is not distinct from excluded.match_id,
    match_id = excluded.match_id;
end;
$function$;


notify pgrst, 'reload schema';
