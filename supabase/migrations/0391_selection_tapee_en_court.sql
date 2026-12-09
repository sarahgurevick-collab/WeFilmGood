-- Le nom d'une sélection tapé en court (09/12/2026, Sarah : « Clermont-Ferrand
-- 2023 […] c'est trop long à taper sur un téléphone » ; le nom affiché reste
-- « Clermont-Ferrand 2023 »). Le Finder reconnaît aussi le début du nom suivi
-- de l'année en 2 ou 4 chiffres : « clermont 23 », « clermont 2023 »,
-- « cannes 26 », « pcdv 14 », « serie mania 19 »… Au moins 3 lettres. Si deux
-- sélections commencent pareil la même année, la plus courte gagne
-- (« cannes 13 » = « Cannes 2013 »).
create or replace function public.selection_tapee(q text)
returns text
language sql
stable
set search_path to 'public'
as $$
  with t as (
    select regexp_replace(lower(public.sans_accent(q)), '[^a-z0-9]', '', 'g') as c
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

grant execute on function public.selection_tapee(text) to authenticated;
