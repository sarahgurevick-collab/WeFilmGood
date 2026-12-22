-- La part des mauvaises notes, sur l'accueil (22/12/2026, Sarah : « C'est
-- ici qu'il faut mettre le % », « 4,7 % de mauvaises notes » sous « Scénarios
-- analysés »). Deux nombres seulement : les analyses livrées aux auteurs
-- (WFG 1 statut 2, WFG 2 validée par l'administration) et celles notées 1 ou
-- 2 étoiles par leur auteur. Un auteur qui ne note pas n'est compté ni
-- content ni mécontent : seules les mauvaises notes données comptent.
create or replace function public.notes_des_analyses()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'livrees',
      (select count(*) from public.legacy_reading_reports where statut = 2)
      + (select count(*) from public.reading_reports where status = 'validee_admin'),
    'mauvaises',
      (select count(*) from public.legacy_reading_reports where statut = 2 and author_rating in (1, 2))
      + (select count(*) from public.reading_report_ratings g
           join public.reading_reports r on r.id = g.reading_report_id
          where r.status = 'validee_admin' and g.stars <= 2));
$$;
revoke all on function public.notes_des_analyses() from public;
grant execute on function public.notes_des_analyses() to anon, authenticated;
