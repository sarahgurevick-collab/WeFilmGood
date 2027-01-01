-- Le suivi dans l'onglet « Professionnels non validés » (01/01/2027, Sarah :
-- « J'ai besoin de savoir si l'email est parti, s'il a été ouvert ou si
-- l'email n'existe plus », « Si j'ai une réponse et qu'il remplit correctement
-- = ok », « Oui, ces deux cases », « Oui, ajoute le suivi »). La liste dit en
-- plus si le profil a une bio (la référence professionnelle est le site, déjà
-- là) et si la personne est venue sur le site depuis l'email du 31/12. L'état
-- de l'email, lui, est lu chez Brevo par la page.
drop function if exists public.producteurs_non_valides();
create function public.producteurs_non_valides()
 returns table(profile_id uuid, metier text, nom text, email text, societe text, ville text, pays text, inscrit_le date, bio text, photo boolean, autre_profil boolean,
               trace_url text, trace_metier text, trace_films text, trace_sure boolean, trace_homonymes integer, trace_source text, trace_preuve text,
               site text, equipes text, bio_profil boolean, venu_le timestamptz)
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
           (t.profile_id is not null) as a_trace,
           (nullif(trim(p.biofilmo), '') is not null or nullif(trim(p.bio), '') is not null) as bio_profil,
           (case when u.last_sign_in_at >= timestamptz '2026-12-31' then u.last_sign_in_at end) as venu_le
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
         l.site, l.equipes, l.bio_profil, l.venu_le
    from lignes l
   order by (case when l.sure then 0 when l.a_trace then 1 else 2 end),
            (l.bio is null), (not l.photo),
            lower(coalesce(l.societe, 'zzz')), lower(l.full_name);
$fn$;
revoke all on function public.producteurs_non_valides() from public, anon;
grant execute on function public.producteurs_non_valides() to authenticated;

notify pgrst, 'reload schema';
