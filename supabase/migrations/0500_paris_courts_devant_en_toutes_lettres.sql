-- « Paris Courts Devant 2027 » tapé en toutes lettres dans le Finder donne la
-- sélection « PCDV 2027 » (24/12/2026, Sarah : « Oui, fais reconnaître Paris
-- Courts Devant en toutes lettres »). Jusqu'ici seul le sigle était reconnu,
-- parce que la sélection est inscrite sous le nom « PCDV 2027 » et que la
-- forme courte (0391) compare le début des noms.
--
-- Le nom en toutes lettres, avec ou sans « s » à « Courts », est lu comme
-- « pcdv » avant la comparaison ; le reste de 0391 ne change pas (année en 2
-- ou 4 chiffres, accents, majuscules, espaces et tirets ignorés).
create or replace function public.selection_tapee(q text)
returns text
language sql
stable
set search_path to 'public'
as $$
  with t as (
    select regexp_replace(
             regexp_replace(lower(public.sans_accent(q)), '[^a-z0-9]', '', 'g'),
             '^pariscourts?devant', 'pcdv') as c
  ),
  tq as (
    select t.c,
           substring(t.c from '^([a-z]{3,})(?:[0-9]{2}|[0-9]{4})$') as debut,
           substring(t.c from '^[a-z]{3,}([0-9]{2}|[0-9]{4})$') as annee
      from t
  ),
  sel as (
    select distinct s.libelle,
           regexp_replace(lower(public.sans_accent(s.libelle)), '[^a-z0-9]', '', 'g') as c
      from public.project_selections s
  ),
  sel2 as (
    select libelle, c,
           substring(c from '^(.*?)[0-9]{4}$') as famille,
           substring(c from '([0-9]{4})$') as annee
      from sel
  )
  select s.libelle
    from sel2 s, tq
   where tq.c <> ''
     and (s.c = tq.c
          or (tq.debut is not null and s.famille is not null
              and s.famille like tq.debut || '%'
              and right(s.annee, length(tq.annee)) = tq.annee))
   order by (s.c = tq.c) desc, length(s.famille), s.libelle
   limit 1
$$;

-- Même raison que 0390 et 0392 : ce que le Finder lit comme une sélection ne
-- peut pas être un mot-clé. Aucun mot-clé n'avait cette forme le 24/12.
create or replace function public.est_nom_de_selection(p_label text)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  with n as (select regexp_replace(lower(public.sans_accent(p_label)), '[^a-z0-9]', '', 'g') as c)
  select n.c <> '' and (
    n.c ~ '^(cannes|clermont|clermontferrand|pcdv|pariscourts?devant|seriemania|satis|satisvr|nuitblanchedescenario|nuitblanchedusc?enario|femi|maisonbleue|museawards?|cinephilia|valence|festivalinternationaldevalence[a-z]*)([0-9]{2}|(19|20)[0-9]{2})$'
    or exists (select 1 from public.project_selections s
                where regexp_replace(lower(public.sans_accent(s.libelle)), '[^a-z0-9]', '', 'g') = n.c)
  )
  from n
$$;

notify pgrst, 'reload schema';
