-- Le match offert, une fois par mois d'adhésion (12/12/2026, Sarah : « On peut
-- le faire une fois par mois, à chaque 7 euros, pour les adhérents seulement »).
--
-- Avant : la fiche du match s'ouvrait à l'adhérent sans soleil, et il pouvait
-- écrire à son auteur, pour CHAQUE match (0316, 0318). En changeant ses mots-clés
-- on changeait de match : autant de fiches gratuites qu'on voulait, et des
-- mots-clés faux laissés sur les fiches (Sarah : « Les mots clés seront laissés
-- et tout sera faux »).
--
-- Maintenant :
--  · le match se recalcule de nouveau à chaque enregistrement des mots-clés
--    (les sept jours de 0444-0445 sont retirés : Sarah, « ils vont voir que le
--    projet ne change pas et donc ils vont dire : ça fonctionne pas ») ;
--  · la carte montre toujours le titre, la tagline et les mots en commun ;
--  · l'adhérent peut ouvrir UN match par mois d'adhésion (mois compté depuis le
--    début de son adhésion) : la fiche s'ouvre alors pour de bon, comme avec un
--    soleil (gravity_ouvertures, source 'match'), et il peut écrire ;
--  · les autres matchs du mois passent par le soleil, comme toute fiche.

-- 1. Retour du calcul à chaque enregistrement (version 0317).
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

alter table public.projets_matchs drop column if exists mots_signature;
alter table public.projets_matchs drop column if exists mots_pris_le;
drop function if exists public.match_signature(uuid);

-- 2. Une ouverture de plus : le match offert du mois.
alter table public.gravity_ouvertures drop constraint gravity_ouvertures_source_check;
alter table public.gravity_ouvertures add constraint gravity_ouvertures_source_check
  check (source = any (array['jour', 'pack', 'admin', 'match']));

-- Le début du mois d'adhésion en cours : le jour anniversaire du début de l'adhésion.
create or replace function public.debut_mois_adhesion(p_profile uuid)
returns timestamptz language sql stable security definer set search_path = public as $fn$
  select coalesce(
    (select m.started_at
            + make_interval(months => (extract(year from age(now(), m.started_at)) * 12
                                     + extract(month from age(now(), m.started_at)))::int)
       from public.memberships m
      where m.profile_id = p_profile and m.status = 'active'
        and (m.expires_at is null or m.expires_at > now())
        and m.started_at is not null and m.started_at <= now()
      order by m.started_at desc limit 1),
    date_trunc('month', now()));
$fn$;
revoke all on function public.debut_mois_adhesion(uuid) from public, anon, authenticated;

create or replace function public.match_offert_disponible()
returns boolean language sql stable security definer set search_path = public as $fn$
  select auth.uid() is not null
     and public.a_une_adhesion_active(auth.uid())
     and not exists (select 1 from public.gravity_ouvertures o
                      where o.profile_id = auth.uid() and o.source = 'match'
                        and o.ouvert_le >= public.debut_mois_adhesion(auth.uid()));
$fn$;
revoke all on function public.match_offert_disponible() from public, anon;
grant execute on function public.match_offert_disponible() to authenticated;

-- Ouvre le match du projet p_project (le mien) avec le match offert du mois.
-- Renvoie le projet ouvert, ou null si rien n'est offert.
create or replace function public.ouvrir_match_offert(p_project uuid)
returns uuid language plpgsql security definer set search_path = public as $fn$
declare
  v_moi uuid := auth.uid();
  v_match uuid;
begin
  if v_moi is null then return null; end if;
  select pm.match_id into v_match
    from public.projets_matchs pm
    join public.projects mien on mien.id = pm.project_id
   where pm.project_id = p_project and mien.owner_id = v_moi;
  if v_match is null then return null; end if;
  -- Deux clics à la fois ne donnent pas deux matchs.
  perform pg_advisory_xact_lock(hashtext('match_offert:' || v_moi::text));
  if exists (select 1 from public.gravity_ouvertures o where o.profile_id = v_moi and o.project_id = v_match) then
    return v_match;
  end if;
  if not public.match_offert_disponible() then return null; end if;
  insert into public.gravity_ouvertures (profile_id, project_id, jour, source)
  values (v_moi, v_match, public.jour_paris(), 'match');
  return v_match;
end;
$fn$;
revoke all on function public.ouvrir_match_offert(uuid) from public, anon;
grant execute on function public.ouvrir_match_offert(uuid) to authenticated;

-- 3. Le match seul n'ouvre plus rien : ni la fiche, ni le message.
create or replace function public.match_ouvert_pour_moi(p_project_id uuid) returns boolean
 language sql stable security definer set search_path to 'public' as $$
  select false;
$$;

CREATE OR REPLACE FUNCTION public.peut_ecrire_sur_projet(p_project_id uuid, p_destinataire uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is null then 'non'
    when public.is_admin() then 'oui'
    -- Le porteur répond librement.
    when exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = auth.uid()) then 'oui'
    -- Projet ouvert avec un soleil : sans limite.
    when exists (select 1 from public.gravity_ouvertures o
                 where o.profile_id = auth.uid() and o.project_id = p_project_id) then 'oui'
    -- L'autre m'a écrit sur ce projet : la conversation continue.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = p_destinataire and m.recipient_id = auth.uid()) then 'oui'
    -- J'ai déjà écrit, sans réponse : un seul message.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = auth.uid() and m.recipient_id = p_destinataire) then 'attendre'
    -- CinéCrush de la semaine, pour un adhérent : le premier message, au porteur seulement.
    when public.cinecrush_ouvert_pour_moi(p_project_id)
         and exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = p_destinataire) then 'oui'
    -- Le match offert du mois ouvre la fiche comme un soleil (0446) : il passe par la règle du projet ouvert, plus haut.
    else 'non'
  end;
$function$;

-- 4. Ce que la carte sait : la fiche du match est-elle déjà ouverte, le match du mois est-il encore offert.
CREATE OR REPLACE FUNCTION public.mon_match(p_project uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_owner uuid;
  v_adherent boolean;
  v_pm public.projets_matchs;
  v_res jsonb;
begin
  select owner_id into v_owner from public.projects where id = p_project;
  if not found or not (public.is_admin() or v_owner = auth.uid()) then
    return null;
  end if;
  v_adherent := public.is_admin() or public.a_une_adhesion_active(auth.uid());
  v_res := jsonb_build_object(
    'themes', public.match_themes(p_project),
    'seuil', public.match_seuil(),
    'pret', public.match_pret(p_project),
    'adherent', v_adherent);

  select * into v_pm from public.projets_matchs where project_id = p_project;
  if not found then return v_res; end if;

  v_res := v_res || jsonb_build_object(
    'mots_communs', to_jsonb(v_pm.mots_communs),
    'nouveau', v_pm.vu_le is null and not v_pm.premier,
    'change_le', v_pm.change_le);
  if v_adherent then
    v_res := v_res || jsonb_build_object(
      'ouvert', public.is_admin() or exists (select 1 from public.gravity_ouvertures o
                                              where o.profile_id = auth.uid() and o.project_id = v_pm.match_id),
      'offert', public.match_offert_disponible());
    v_res := v_res || jsonb_build_object('projet', (
      select jsonb_build_object('id', pr.id, 'titre', pr.title, 'tagline', pr.tagline, 'auteur_id', pr.owner_id)
      from public.projects pr where pr.id = v_pm.match_id));
  end if;
  return v_res;
end;
$function$;

notify pgrst, 'reload schema';
