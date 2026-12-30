-- La trace peut venir d'une recherche sur le web (30/12/2026, Sarah : « Oui,
-- cherche-les », pour les producteurs avec société que TMDB ne connaît pas) :
-- une phrase dit ce qui a été trouvé, la source est le lien. L'onglet la
-- montre telle quelle ; « sure » = la personne est retrouvée dans la production.
alter table public.professionnels_traces_web add column if not exists preuve text;

drop function if exists public.producteurs_non_valides();
create function public.producteurs_non_valides()
 returns table(profile_id uuid, metier text, nom text, email text, societe text, ville text, pays text, inscrit_le date, bio text, photo boolean, autre_profil boolean,
               trace_url text, trace_metier text, trace_films text, trace_sure boolean, trace_homonymes integer, trace_source text, trace_preuve text)
 language sql
 stable security definer
 set search_path to ''
as $fn$
  select p.id,
         a.role,
         p.full_name,
         case when u.email like '%@sans-adresse.invalid' then null else u.email end,
         nullif(trim(coalesce(p.societe, a.society_name)), ''),
         p.city,
         p.country,
         a.registration_date::date,
         nullif(trim(coalesce(p.bio, p.biofilmo, a.biofilmo_fr, a.introduction_fr)), ''),
         p.avatar_url is not null,
         exists (select 1 from public.profiles q
                  where q.id <> p.id and lower(trim(q.full_name)) = lower(trim(p.full_name))
                    and nullif(trim(p.full_name), '') is not null),
         t.url, t.metier_trouve, t.films, coalesce(t.sure, false), t.homonymes, t.source, t.preuve
    from public.profiles p
    join wfg1.accounts a on a.user_id = p.legacy_user_id
    left join auth.users u on u.id = p.id
    left join public.professionnels_traces_web t on t.profile_id = p.id
   where public.is_admin()
     and a.role in ('producer','director','actor','composer','editor','photodirector',
                    'animator2d3d','soundengineer','hdecorator','sfxcreator')
     and p.category::text = 'cinephile'
   order by (case when t.sure then 0 when t.profile_id is not null then 1 else 2 end),
            (nullif(trim(coalesce(p.bio, p.biofilmo, a.biofilmo_fr, a.introduction_fr)), '') is null),
            (p.avatar_url is null),
            lower(coalesce(nullif(trim(p.societe), ''), 'zzz')), lower(p.full_name);
$fn$;

revoke all on function public.producteurs_non_valides() from public, anon;
grant execute on function public.producteurs_non_valides() to authenticated;
