-- Suivi : les connexions faites par l'administration à la place d'un membre ne
-- comptent plus (30/12/2026, Sarah : « Il ne faut pas mettre dans cette page les
-- profils où JE me suis connectée à leur place sinon tout est faussé »). Elle
-- prend la place des talents chaque jour pour réunir les profils en double : sur
-- 610 membres « venus », 280 ne l'étaient que par elle. Le journal des prises de
-- place (admin_impersonations, début et fin) dit quelles lignes écarter. Le reste
-- de la fonction est inchangé.
CREATE OR REPLACE FUNCTION public.suivi_admin(p_refusees text[] DEFAULT '{}'::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  resultat jsonb;
  minuit timestamptz := date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris';
begin
  if not public.is_admin() then
    raise exception 'réservé à l''administration';
  end if;

  with journal as (
    select (j.payload->>'actor_id')::uuid as uid, j.created_at, j.payload->>'action' as action
      from auth.audit_log_entries j
     where j.payload->>'action' in ('login', 'token_refreshed')
       and j.payload->>'actor_id' ~ '^[0-9a-f-]{36}$'
       -- Une connexion faite par l'administration « à la place » du membre
       -- n'est pas une venue du membre (30/12/2026).
       and not exists (
         select 1 from public.admin_impersonations i
          where i.target_id::text = j.payload->>'actor_id'
            and j.created_at >= i.started_at - interval '5 seconds'
            and j.created_at <= coalesce(i.ended_at, i.started_at + interval '48 hours'))
  ),
  venues as (
    select j.uid,
           min(j.created_at) as premiere,
           max(j.created_at) as derniere,
           count(distinct (j.created_at at time zone 'Europe/Paris')::date) as jours
      from journal j
      join public.profiles p on p.id = j.uid
     group by j.uid
  ),
  fiche as not materialized (
    select p.id,
           coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(p.full_name), ''),
                    nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), 'Sans nom') as nom,
           coalesce(r.label_fr,
                    (select string_agg(m.label_fr, ', ' order by m.position)
                       from public.roles m where m.slug = any (public.metiers_du_membre(p.id))),
                    case p.category::text when 'producteur' then 'Producteur' when 'cinephile' then 'CinéFan'
                                          when 'auteur' then 'Auteur' when 'talent' then 'Talent' end) as metier,
           (p.legacy_user_id is not null) as wfg1
      from public.profiles p
      left join public.roles r on r.slug = p.metier_principal
  )
  select jsonb_build_object(
    'compteurs', jsonb_build_object(
      'aujourdhui', (select count(*) from venues v where v.derniere >= minuit),
      'sept', (select count(*) from venues v where v.derniere >= now() - interval '7 days'),
      'trente', (select count(*) from venues v where v.derniere >= now() - interval '30 days'),
      'deja', (select count(*) from venues),
      'jamais', (select count(*) from public.profiles) - (select count(*) from venues)
    ),
    'nouvelles', coalesce((
      select jsonb_agg(x order by x.premiere desc)
        from (select f.id, f.nom, f.metier, f.wfg1, v.premiere
                from venues v join fiche f on f.id = v.uid
               order by v.premiere desc) x), '[]'::jsonb),
    'nouvelles_30', (select count(*) from venues v where v.premiere >= now() - interval '30 days'),
    'refusees', coalesce((
      select jsonb_agg(x order by (x.retrouve_le is not null), x.projets desc, x.nom)
        from (select f.id, f.nom, f.metier, u.email,
                     (select count(*) from public.projects pr where pr.owner_id = f.id) as projets,
                     s.note, s.retrouve_le
                from auth.users u
                join fiche f on f.id = u.id
                left join public.suivi_adresses_refusees s on s.profile_id = f.id
               where lower(u.email) = any (p_refusees)) x), '[]'::jsonb),
    'semaine', jsonb_build_object(
      'fiches', (select count(*) from public.projects p where p.created_at >= now() - interval '7 days'),
      'profils', (select count(*) from public.profiles p
                   where p.updated_at >= now() - interval '7 days'
                     and exists (select 1 from venues v where v.uid = p.id)),
      'adhesions', (select count(*) from public.membership_invoices m where m.created_at >= now() - interval '7 days'),
      'lectures', (select count(*) from public.lecture_demandes l
                    where coalesce(l.paid_at, l.created_at) >= now() - interval '7 days' and l.paid_at is not null),
      'messages', (select count(*) from public.project_messages m
                    where m.created_at >= now() - interval '7 days' and m.legacy_chat_id is null)
    ),
    'pas_revenus_total', (select count(*) from venues v where v.jours = 1 and v.derniere < now() - interval '30 days'),
    'pas_revenus', coalesce((
      select jsonb_agg(x order by x.derniere desc)
        from (select f.id, f.nom, f.metier, v.derniere,
                     extract(day from now() - v.derniere)::int as jours_depuis
                from venues v join fiche f on f.id = v.uid
               where v.jours = 1 and v.derniere < now() - interval '30 days'
               order by v.derniere desc
               limit 300) x), '[]'::jsonb)
  ) into resultat;

  return resultat;
end
$function$;
