-- Les menus de l'onglet « Talents » des Galaxies (01/01/2027, Sarah :
-- « Si clic sur Talents : Métier | Région / Pays | Langues », « Oui, modifie
-- la base pour les menus des Talents »). galaxie_talents reçoit trois filtres
-- facultatifs, un seul choix par menu :
--   p_metier : un métier du talent (roles.slug, via metiers_du_membre) ;
--   p_pays   : son pays de résidence (profiles.country, code à deux lettres) ;
--   p_langue : une langue parlée (profile_languages.language_code).
-- galaxie_talents_choix() donne les choix de chaque menu : seulement ceux
-- qu'au moins un talent de la galaxie porte, avec leur effectif.
begin;

drop function if exists public.galaxie_talents(integer, integer);

create or replace function public.galaxie_talents(
  p_limite integer default 60,
  p_decalage integer default 0,
  p_metier text default null,
  p_pays text default null,
  p_langue text default null
)
returns table(id uuid, total bigint, metiers text[])
language sql
stable security definer
set search_path to 'public'
as $$
  select c.id, c.total,
         array(select r.label_fr
               from unnest(public.metiers_du_membre(c.id)) with ordinality m(slug, rang)
               join public.roles r on r.slug = m.slug
               order by m.rang)
  from (
    select p.id, count(*) over () as total,
           row_number() over (order by (p.avatar_url is not null) desc, md5(p.id::text || current_date::text)) as rang
    from public.profiles p
    where auth.uid() is not null
      and p.anonymized_at is null
      and p.departed_at is null
      and coalesce(btrim(p.full_name), btrim(p.display_name), '') <> ''
      and not exists (select 1 from public.profile_roles l where l.profile_id = p.id and l.role_slug = 'lecteur')
      and not exists (select 1 from wfg1.accounts a where a.user_id::text = p.legacy_id and a.role = 'reader')
      and coalesce(p.category::text, '') <> 'cinephile'
      and (p_metier is null or p_metier = any (public.metiers_du_membre(p.id)))
      and (p_pays is null or p.country = p_pays)
      and (p_langue is null or exists (select 1 from public.profile_languages pl
                                       where pl.profile_id = p.id and pl.language_code = p_langue))
    order by (p.avatar_url is not null) desc, md5(p.id::text || current_date::text)
    limit greatest(p_limite, 0) offset greatest(p_decalage, 0)
  ) c
  order by c.rang;
$$;
revoke all on function public.galaxie_talents(integer, integer, text, text, text) from public, anon;
grant execute on function public.galaxie_talents(integer, integer, text, text, text) to authenticated, service_role;

-- Les mêmes talents que galaxie_talents (conditions à garder identiques).
create or replace function public.galaxie_talents_choix()
returns table(famille text, valeur text, effectif bigint)
language sql
stable security definer
set search_path to 'public'
as $$
  with t as materialized (
    select p.id, p.country
    from public.profiles p
    where auth.uid() is not null
      and p.anonymized_at is null
      and p.departed_at is null
      and coalesce(btrim(p.full_name), btrim(p.display_name), '') <> ''
      and not exists (select 1 from public.profile_roles l where l.profile_id = p.id and l.role_slug = 'lecteur')
      and not exists (select 1 from wfg1.accounts a where a.user_id::text = p.legacy_id and a.role = 'reader')
      and coalesce(p.category::text, '') <> 'cinephile'
  )
  select 'metier', m.slug, count(*)
  from t cross join lateral unnest(public.metiers_du_membre(t.id)) m(slug)
  group by m.slug
  union all
  select 'pays', t.country, count(*)
  from t where coalesce(btrim(t.country), '') <> ''
  group by t.country
  union all
  select 'langue', pl.language_code, count(*)
  from t join public.profile_languages pl on pl.profile_id = t.id
  group by pl.language_code;
$$;
revoke all on function public.galaxie_talents_choix() from public, anon;
grant execute on function public.galaxie_talents_choix() to authenticated, service_role;

commit;
