-- Les propositions pendant la frappe répondaient en 4 à 5 secondes (05/12/2026,
-- Sarah : « je tape un mot en entier et il ne se passe rien ») : le calcul
-- testait « mot_cle_proposable » sur les 28 000 mots avant de filtrer par les
-- lettres tapées. Les candidats sont d'abord trouvés par les lettres
-- (« materialized »), le test ne passe ensuite que sur eux. Même résultat.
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
           lower(public.sans_accent(coalesce(k.label_en, ''))) as base_en, n.poids
    from public.keywords k
    left join public.nuages_mots_cles n on n.slug = k.slug, t
    where length(t.mot) >= 2
      and (lower(public.sans_accent(k.label_fr)) like '%' || replace(replace(t.mot, '%', ''), '_', '') || '%'
           or lower(public.sans_accent(k.label_fr)) % t.mot
           or lower(public.sans_accent(coalesce(k.label_en, ''))) like '%' || replace(replace(t.mot, '%', ''), '_', '') || '%'
           or lower(public.sans_accent(coalesce(k.label_en, ''))) % t.mot)
  )
  select c.label, c.theme, c.label_en
  from candidats c, t
  where auth.uid() is not null
    and (c.base like '%' || t.mot || '%' or similarity(c.base, t.mot) >= 0.45
         or c.base_en like '%' || t.mot || '%' or similarity(c.base_en, t.mot) >= 0.45)
    and public.mot_cle_proposable(c.id)
  order by (c.base like t.mot || '%' or c.base_en like t.mot || '%') desc,
           (c.base like '%' || t.mot || '%' or c.base_en like '%' || t.mot || '%') desc,
           coalesce(c.poids, 0) + (select count(*) from public.project_keywords pk where pk.keyword_id = c.id) desc,
           c.label
  limit greatest(1, least(p_limite, 20));
$function$;

notify pgrst, 'reload schema';
