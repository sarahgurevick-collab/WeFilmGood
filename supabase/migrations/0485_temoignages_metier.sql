-- Sous la photo d'un talent qui témoigne, son métier plutôt que « Talent »
-- (22/12, Sarah) : Réalisateur, Comédien ou Compositeur, les trois boutons de
-- « Je suis… » et de l'orbite de l'accueil. Profil WFG 2 : le premier des
-- trois qu'il a cochés, dans l'ordre des boutons ; ancien profil WFG 1 : son
-- métier principal s'il est l'un des trois. Sinon rien (« Talent » reste).
create or replace view public.temoignages_publics as
 select p.id::text as id,
    coalesce(p.display_name, p.full_name) as nom,
    p.avatar_url,
    p.testimonial,
    p.category::text as categorie,
    (select r.slug from public.profile_roles pr join public.roles r on r.slug = pr.role_slug
      where pr.profile_id = p.id and pr.role_slug in ('realisateur', 'comedien', 'compositeur')
      order by array_position(array['realisateur', 'comedien', 'compositeur'], pr.role_slug) limit 1) as metier
   from public.profiles p
  where p.testimonial_is_public = true and p.testimonial is not null and btrim(p.testimonial) <> ''::text
union all
 select 'ancien-'::text || l.legacy_user_id::text as id,
    l.full_name as nom,
    l.avatar_url,
    l.testimonial,
    l.category::text as categorie,
    case when l.role_slug in ('realisateur', 'comedien', 'compositeur') then l.role_slug end as metier
   from public.legacy_profiles l
  where l.claimed_by is null and l.testimonial_is_public = true and l.testimonial is not null and btrim(l.testimonial) <> ''::text;
