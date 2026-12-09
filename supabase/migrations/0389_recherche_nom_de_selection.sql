-- Le nom d'une sélection tapé dans le Finder (09/12/2026, Sarah : « quand on
-- tape le mot clé "Clermont-Ferrand 2023" dans le finder on ne trouve pas
-- forcément notre sélection. On trouve aussi des projets qui n'ont rien à
-- voir » ; « la sélection seule »). La recherche par les mots ne lisait pas
-- project_selections : elle coupait en « clermont », « ferrand », « 2023 ».
-- Cette fonction rend le libellé exact de la sélection quand le texte tapé
-- est son nom, sans tenir compte des accents, des majuscules, des espaces ni
-- de la ponctuation (« clermont ferrand 2023 », « Serie Mania 2019 »…) ;
-- sinon rien. Les Galaxies montrent alors cette sélection, sans le sens.
create or replace function public.selection_tapee(q text)
returns text
language sql
stable
set search_path to 'public'
as $$
  select s.libelle
    from public.project_selections s
   where regexp_replace(lower(public.sans_accent(s.libelle)), '[^a-z0-9]', '', 'g')
       = regexp_replace(lower(public.sans_accent(q)), '[^a-z0-9]', '', 'g')
     and regexp_replace(lower(public.sans_accent(q)), '[^a-z0-9]', '', 'g') <> ''
   limit 1
$$;

grant execute on function public.selection_tapee(text) to authenticated;
