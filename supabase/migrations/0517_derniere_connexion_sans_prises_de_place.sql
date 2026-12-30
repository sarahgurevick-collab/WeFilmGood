-- Dernière connexion sans les prises de place (30/12/2026, Sarah : « Oui,
-- corrige », après le Suivi, 0516). Quand l'administration se connecte à la
-- place d'un membre, auth.users.last_sign_in_at prend l'heure de cette visite :
-- l'écran des membres et la page Profils en double montraient le talent comme
-- venu ce jour-là. La fonction rend la dernière connexion faite par le membre
-- lui-même : last_sign_in_at s'il ne tombe dans aucune prise de place, sinon la
-- dernière ligne du journal des connexions hors prises de place (rien s'il
-- n'est jamais venu).
create or replace function public.derniere_connexion_reelle(p_id uuid, p_derniere timestamptz)
 returns timestamptz
 language sql
 stable security definer
 set search_path to ''
as $fn$
  select case
    when p_derniere is null then null
    when not exists (
      select 1 from public.admin_impersonations i
       where i.target_id = p_id
         and p_derniere >= i.started_at - interval '5 seconds'
         and p_derniere <= coalesce(i.ended_at, i.started_at + interval '48 hours')) then p_derniere
    else (
      select max(j.created_at)
        from auth.audit_log_entries j
       where j.payload->>'actor_id' = p_id::text
         and j.payload->>'action' in ('login', 'token_refreshed')
         and not exists (
           select 1 from public.admin_impersonations i
            where i.target_id = p_id
              and j.created_at >= i.started_at - interval '5 seconds'
              and j.created_at <= coalesce(i.ended_at, i.started_at + interval '48 hours')))
  end;
$fn$;

revoke all on function public.derniere_connexion_reelle(uuid, timestamptz) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_membres()
 RETURNS TABLE(profile_id uuid, full_name text, email text, category profile_category, role_wfg1 text, country text, city text, postal_code text, avatar_url text, website text, biofilmo text, validation_status profile_validation_status, inscrit_le timestamp with time zone, adhesion text, nb_projets bigint, dernier_projet_annee integer, formats text[], derniere_activite timestamp with time zone, est_lecteur boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with projets as (
    select owner_id,
           count(*) as nb,
           max(coalesce(pr.created_at, pr.updated_at)) as dernier,
           array_agg(distinct pr.format) filter (where pr.format is not null) as formats,
           max(pr.updated_at) as modifie
      from public.projects pr
     group by owner_id
  ),
  journal as (
    select user_id, max(date) as derniere
      from wfg1.user_log
     group by user_id
  ),
  -- Les membres dont l'administration a pris la place (0517) : leur dernière
  -- connexion se lit dans le journal, hors de ces visites. Calculé une fois
  -- pour tout l'écran (appeler derniere_connexion_reelle membre par membre
  -- prenait 14 secondes).
  pris as (
    select distinct target_id from public.admin_impersonations
  ),
  cx as (
    select i0.target_id, max(jl.created_at) as derniere
      from pris i0
      join auth.audit_log_entries jl on jl.payload->>'actor_id' = i0.target_id::text
     where jl.payload->>'action' in ('login', 'token_refreshed')
       and not exists (
         select 1 from public.admin_impersonations i
          where i.target_id = i0.target_id
            and jl.created_at >= i.started_at - interval '5 seconds'
            and jl.created_at <= coalesce(i.ended_at, i.started_at + interval '48 hours'))
     group by i0.target_id
  )
  select
    p.id,
    p.full_name,
    case when au.email like '%@sans-adresse.invalid' then null else au.email end,
    p.category,
    a.role,
    p.country,
    p.city,
    a.postal_code,
    p.avatar_url,
    p.website,
    p.biofilmo,
    p.validation_status,
    coalesce(a.registration_date::timestamptz, p.created_at),
    (select m.plan_slug from public.memberships m
      where m.profile_id = p.id and m.status = 'active'
        and (m.expires_at is null or m.expires_at > now())
      order by m.started_at desc limit 1),
    coalesce(pj.nb, 0),
    extract(year from pj.dernier)::integer,
    pj.formats,
    greatest(case when pris.target_id is null then au.last_sign_in_at else cx.derniere end, j.derniere::timestamptz, pj.modifie),
    exists (select 1 from public.profile_roles r where r.profile_id = p.id and r.role_slug = 'lecteur')
  from public.profiles p
  left join auth.users au on au.id = p.id
  left join wfg1.accounts a on a.user_id::text = p.legacy_id
  left join projets pj on pj.owner_id = p.id
  left join journal j on j.user_id = a.user_id
  left join pris on pris.target_id = p.id
  left join cx on cx.target_id = p.id
  where public.is_admin()
    and (au.id is not null or nullif(trim(p.full_name), '') is not null);
$function$;

CREATE OR REPLACE FUNCTION public.profils_en_double()
 RETURNS TABLE(cle text, id uuid, full_name text, category text, email text, projets integer, avatar_url text, bio boolean, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, legacy_user_id integer, adherent boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
  with p as materialized (
    select pr.*, public.cle_nom_double(pr.full_name) as k
    from public.profiles pr
    where public.is_admin()
      and pr.anonymized_at is null
      and not exists (select 1 from public.reader_profiles r where r.profile_id = pr.id)
  ),
  groupes as (
    select k, array_agg(p.id order by p.id) as ids
    from p where k is not null and k like '% %'
    group by k having count(*) > 1
  ),
  gardes as (
    select g.* from groupes g
    where not exists (
      select 1 from public.profils_doublons_ecartes e
      where e.cle = g.k and g.ids <@ e.ids
    )
  )
  select p.k, p.id, p.full_name, p.category::text, u.email::text,
         (select count(*)::int from public.projects x where x.owner_id = p.id),
         p.avatar_url,
         coalesce(btrim(p.bio), '') <> '' or coalesce(btrim(p.biofilmo), '') <> '',
         p.created_at, public.derniere_connexion_reelle(p.id, u.last_sign_in_at), p.legacy_user_id,
         exists (select 1 from public.memberships m where m.profile_id = p.id and m.status::text = 'active')
  from p
  join gardes g on g.k = p.k
  left join auth.users u on u.id = p.id
$function$;
