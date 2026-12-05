-- Un seul mot par paire singulier/pluriel dans les propositions pendant la
-- frappe (05/12/2026, Sarah : « On ne va pas tout mettre en double ou en
-- quadruple avec singulier pluriel ? », « Oui, un seul »). 632 paires parmi
-- les mots proposés (abeille/abeilles, acteur/acteurs…). Les deux mots restent
-- en base ; la proposition garde celui qui sort le mieux (lettres tapées en
-- tête, puis le plus utilisé, puis le plus court). Même calcul qu'en 0370
-- pour le reste.
CREATE OR REPLACE FUNCTION public.suggerer_mots_cles(q text, p_limite integer DEFAULT 8)
 RETURNS TABLE(label text, theme text, label_en text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  with t as (select lower(public.sans_accent(btrim(q))) as mot),
  candidats as materialized (
    select k.id, coalesce(n.label, k.label_fr) as label, coalesce(n.ligne, k.theme) as theme, k.label_en,
           lower(public.sans_accent(k.label_fr)) as base,
           lower(public.sans_accent(coalesce(k.label_en, ''))) as base_en, n.poids,
           k.cle_rapprochement
    from public.keywords k
    left join public.nuages_mots_cles n on n.slug = k.slug, t
    where length(t.mot) >= 2
      and (lower(public.sans_accent(k.label_fr)) like '%' || replace(replace(t.mot, '%', ''), '_', '') || '%'
           or lower(public.sans_accent(k.label_fr)) % t.mot
           or lower(public.sans_accent(coalesce(k.label_en, ''))) like '%' || replace(replace(t.mot, '%', ''), '_', '') || '%'
           or lower(public.sans_accent(coalesce(k.label_en, ''))) % t.mot)
  ),
  classes as (
    select c.label, c.theme, c.label_en, c.cle_rapprochement,
           (c.base like t.mot || '%' or c.base_en like t.mot || '%') as en_tete,
           (c.base like '%' || t.mot || '%' or c.base_en like '%' || t.mot || '%') as dedans,
           coalesce(c.poids, 0) + (select count(*) from public.project_keywords pk where pk.keyword_id = c.id) as usage
    from candidats c, t
    where auth.uid() is not null
      and (c.base like '%' || t.mot || '%' or similarity(c.base, t.mot) >= 0.45
           or c.base_en like '%' || t.mot || '%' or similarity(c.base_en, t.mot) >= 0.45)
      and public.mot_cle_proposable(c.id)
  ),
  uniques as (
    select distinct on (coalesce(cle_rapprochement, label)) *
    from classes
    order by coalesce(cle_rapprochement, label), en_tete desc, dedans desc, usage desc, length(label), label
  )
  select u.label, u.theme, u.label_en
  from uniques u
  order by u.en_tete desc, u.dedans desc, u.usage desc, u.label
  limit greatest(1, least(p_limite, 20));
$function$;

notify pgrst, 'reload schema';
