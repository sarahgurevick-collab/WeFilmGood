-- Les formes courtes reconnues par le Finder (0391 : « clermont 23 »,
-- « cannes 26 ») sont aussi interdites comme mots-clés (09/12/2026), pour la
-- même raison que 0390 : seule l'administration inscrit une sélection.
-- Aucun mot-clé existant n'avait cette forme le 09/12.
create or replace function public.est_nom_de_selection(p_label text)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  with n as (select regexp_replace(lower(public.sans_accent(p_label)), '[^a-z0-9]', '', 'g') as c)
  select n.c <> '' and (
    n.c ~ '^(cannes|clermont|clermontferrand|pcdv|seriemania|satis|satisvr|nuitblanchedescenario|nuitblanchedusc?enario|femi|maisonbleue|museawards?|cinephilia|valence|festivalinternationaldevalence[a-z]*)([0-9]{2}|(19|20)[0-9]{2})$'
    or exists (select 1 from public.project_selections s
                where regexp_replace(lower(public.sans_accent(s.libelle)), '[^a-z0-9]', '', 'g') = n.c)
  )
  from n
$$;
