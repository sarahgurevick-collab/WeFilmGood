-- Le taux de satisfaction, sur l'accueil (22/12/2026, Sarah : « Il faudrait
-- repartir avec 92 % de taux de satisfaction » — « 4,7 % de mauvaises notes »
-- se lisait comme des notes données par WeFilmGood aux projets). La règle est
-- celle du site depuis le 21/12 : un auteur qui ne note pas est content.
-- Satisfaites = les analyses livrées, moins celles notées 1, 2 ou 3 étoiles
-- par leur auteur. « mauvaises » (1 ou 2 étoiles) reste renvoyé.
create or replace function public.notes_des_analyses()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  with n as (
    select
      (select count(*) from public.legacy_reading_reports where statut = 2)
      + (select count(*) from public.reading_reports where status = 'validee_admin') as livrees,
      (select count(*) from public.legacy_reading_reports where statut = 2 and author_rating in (1, 2))
      + (select count(*) from public.reading_report_ratings g
           join public.reading_reports r on r.id = g.reading_report_id
          where r.status = 'validee_admin' and g.stars <= 2) as mauvaises,
      (select count(*) from public.legacy_reading_reports where statut = 2 and author_rating in (1, 2, 3))
      + (select count(*) from public.reading_report_ratings g
           join public.reading_reports r on r.id = g.reading_report_id
          where r.status = 'validee_admin' and g.stars <= 3) as une_a_trois
  )
  select json_build_object(
    'livrees', livrees,
    'mauvaises', mauvaises,
    'satisfaites', livrees - une_a_trois)
  from n;
$$;
revoke all on function public.notes_des_analyses() from public;
grant execute on function public.notes_des_analyses() to anon, authenticated;
notify pgrst, 'reload schema';
