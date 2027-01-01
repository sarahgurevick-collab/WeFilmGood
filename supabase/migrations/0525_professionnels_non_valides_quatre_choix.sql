-- Un seul onglet au lieu de deux (01/01/2027, Sarah : « Il y a la page "CineFan
-- avec un métier". Elle me semble redondante avec celle ci », « Oui,
-- réunis-les »). Les deux listes montraient les mêmes personnes à cinq près
-- (517 en commun sur 518 et 521). « Professionnels non validés » reçoit les
-- quatre choix de l'autre onglet (« Je pourrais le mettre "Auteur" plutôt mais
-- je ne peux pas ») et garde sa règle : producteur et talent sont validés du
-- même geste. Un CinéFan confirmé, un compte anonymisé ou parti n'y est plus.
drop function if exists public.producteurs_non_valides();
create function public.producteurs_non_valides()
 returns table(profile_id uuid, metier text, nom text, email text, societe text, ville text, pays text, inscrit_le date, bio text, photo boolean, autre_profil boolean,
               trace_url text, trace_metier text, trace_films text, trace_sure boolean, trace_homonymes integer, trace_source text, trace_preuve text,
               site text, equipes text)
 language sql
 stable security definer
 set search_path to ''
as $fn$
  -- Les noms portés par plusieurs profils, calculés une seule fois.
  with doubles as (
    select lower(trim(q.full_name)) as nom
      from public.profiles q
     where nullif(trim(q.full_name), '') is not null
     group by 1 having count(*) > 1
  ),
  lignes as (
    select p.id,
           coalesce(a.role, 'autre') as metier,
           p.full_name,
           case when u.email like '%@sans-adresse.invalid' then null else u.email::text end as email,
           nullif(trim(coalesce(nullif(trim(p.societe), ''), a.society_name)), '') as societe,
           p.city, p.country,
           coalesce(a.registration_date::date, p.created_at::date) as inscrit_le,
           coalesce(nullif(trim(p.biofilmo), ''), nullif(trim(p.bio), ''),
                    nullif(trim(a.biofilmo_fr), ''), nullif(trim(a.introduction_fr), '')) as bio,
           p.avatar_url is not null as photo,
           d.nom is not null as autre_profil,
           t.url, t.metier_trouve, t.films, coalesce(t.sure, false) as sure, t.homonymes, t.source, t.preuve,
           nullif(trim(p.website), '') as site,
           (select string_agg(distinct j.title, ' ; ') from public.project_co_authors c
              join public.projects j on j.id = c.project_id where c.profile_id = p.id) as equipes,
           (t.profile_id is not null) as a_trace
      from public.profiles p
      left join wfg1.accounts a on a.user_id = p.legacy_user_id
      left join auth.users u on u.id = p.id
      left join public.professionnels_traces_web t on t.profile_id = p.id
      left join doubles d on d.nom = lower(trim(p.full_name))
     where public.is_admin()
       and p.category::text = 'cinephile'
       and p.anonymized_at is null and p.departed_at is null
       and not exists (select 1 from public.cinefans_confirmes k where k.profile_id = p.id)
       and (a.role in ('producer','director','actor','composer','editor','photodirector',
                       'animator2d3d','soundengineer','hdecorator','sfxcreator')
            or exists (select 1 from public.profile_roles r
                        where r.profile_id = p.id and r.role_slug <> 'lecteur'))
  )
  select l.id, l.metier, l.full_name, l.email, l.societe, l.city, l.country, l.inscrit_le, l.bio,
         l.photo, l.autre_profil, l.url, l.metier_trouve, l.films, l.sure, l.homonymes, l.source, l.preuve,
         l.site, l.equipes
    from lignes l
   order by (case when l.sure then 0 when l.a_trace then 1 else 2 end),
            (l.bio is null), (not l.photo),
            lower(coalesce(l.societe, 'zzz')), lower(l.full_name);
$fn$;
revoke all on function public.producteurs_non_valides() from public, anon;
grant execute on function public.producteurs_non_valides() to authenticated;

-- Le choix de Sarah pour une ligne. Elle peut changer d'avis : la ligne reste
-- sous ses yeux jusqu'au rechargement. Producteur et talent : elle se porte
-- garante, le profil est validé (règle de 0519). Talent : le métier de WFG 1
-- est posé sur le profil quand c'en est un. CinéFan : noté comme confirmé, il
-- ne revient plus dans la liste.
create or replace function public.trancher_professionnel(p_id uuid, p_choix text)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $fn$
declare
  v_metier text;
  v_role text;
begin
  if not public.is_admin() then return false; end if;
  if p_choix not in ('cinephile', 'auteur', 'producteur', 'talent') then return false; end if;
  if not exists (select 1 from public.profiles p where p.id = p_id) then return false; end if;

  update public.profiles
     set category = p_choix::public.profile_category,
         validation_status = (case when p_choix in ('producteur', 'talent') then 'validee' else 'non_requise' end)::public.profile_validation_status,
         updated_at = now()
   where id = p_id;

  if p_choix = 'cinephile' then
    insert into public.cinefans_confirmes (profile_id) values (p_id) on conflict do nothing;
    return true;
  end if;
  delete from public.cinefans_confirmes where profile_id = p_id;

  if p_choix = 'producteur' then
    v_role := 'producteur';
  elsif p_choix = 'talent' then
    select a.role into v_metier
      from public.profiles p join wfg1.accounts a on a.user_id = p.legacy_user_id
     where p.id = p_id;
    v_role := case v_metier
      when 'director' then 'realisateur' when 'actor' then 'comedien'
      when 'composer' then 'compositeur' when 'editor' then 'monteur'
      when 'photodirector' then 'directeur_photo' when 'animator2d3d' then 'animateur_2d_3d'
      when 'soundengineer' then 'sound_designer' when 'hdecorator' then 'chef_decorateur'
      when 'sfxcreator' then 'sfx_digitaux' else null end;
  end if;
  if v_role is not null then
    insert into public.profile_roles (profile_id, role_slug) values (p_id, v_role)
    on conflict do nothing;
  end if;
  return true;
end;
$fn$;
revoke all on function public.trancher_professionnel(uuid, text) from public, anon;
grant execute on function public.trancher_professionnel(uuid, text) to authenticated;

-- L'onglet « CinéFans avec un métier » est retiré : sa liste et l'ancien bouton unique aussi.
drop function if exists public.cinefans_avec_metier();
drop function if exists public.passer_professionnel(uuid);
notify pgrst, 'reload schema';
