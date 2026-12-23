-- Le titre d'origine des films (23/12/2026, Sarah : « HEREDITARY (Ari Aster,
-- 2018) Il semble manquer » ; « Oui, fais-le »). Le film était dans la base,
-- sous son titre français « Hérédité » : la recherche par titre ne
-- connaissait que celui-là. Le titre d'origine vient de TMDB
-- (scripts/recuperer-titres-origine-tmdb.mjs) ; il n'est gardé que s'il
-- diffère du titre français. On l'écrit sous sa forme de comparaison, comme
-- titre_normalise.

alter table public.films_cnc add column if not exists titre_origine text;
alter table public.films_cnc add column if not exists titre_origine_normalise text;

comment on column public.films_cnc.titre_origine is
  'Titre d''origine (TMDB), seulement s''il diffère du titre français. Sert à la recherche, pas à l''affichage.';

create or replace function public.chercher_film_par_titre(p_titre text)
returns table(film_id bigint, titre text, annee integer, realisateur text)
language sql
stable security definer
set search_path to 'public', 'extensions'
as $function$
  with q as (
    select btrim(regexp_replace(lower(unaccent(coalesce(p_titre, ''))), '[^a-z0-9]+', ' ', 'g')) as t
  ),
  f as (
    select c.id, coalesce(c.titre_affiche, c.titre) as titre,
           coalesce(c.annee_sortie, c.annee_agrement)::int as annee, c.realisateur, c.entrees_france,
           c.titre_normalise as t1,
           btrim(regexp_replace(lower(unaccent(coalesce(c.titre_affiche, ''))), '[^a-z0-9]+', ' ', 'g')) as t2,
           coalesce(c.titre_origine_normalise, '') as t3
      from films_cnc c where c.source <> 'dokweb'
  )
  select f.id, f.titre, f.annee, f.realisateur
    from f, q
   where auth.uid() is not null
     and length(q.t) >= 2
     and (f.t1 like '%' || q.t || '%' or f.t2 like '%' || q.t || '%' or f.t3 like '%' || q.t || '%')
   order by (f.t1 = q.t or f.t2 = q.t or f.t3 = q.t) desc,
            (f.t1 like q.t || '%' or f.t2 like q.t || '%' or f.t3 like q.t || '%') desc,
            (' ' || f.t1 like '% ' || q.t || '%' or ' ' || f.t2 like '% ' || q.t || '%' or ' ' || f.t3 like '% ' || q.t || '%') desc,
            f.entrees_france desc nulls last, f.annee desc nulls last
   limit 8;
$function$;
