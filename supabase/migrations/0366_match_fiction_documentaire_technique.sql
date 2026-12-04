-- Le Match lit aussi « Fiction ou documentaire » et la technique (04/12/2026,
-- Sarah : « tu dois pouvoir matcher aussi », « Oui, fais-le »).
--
-- Jusqu'ici le calcul des projets proches ne comparait que les mots-clés.
-- Les cases « Fiction / Documentaire » et « Technique » de la fiche
-- (projects.postures, projects.techniques) comptent maintenant comme des mots
-- de plus, avec la même règle de rareté : « Fiction », que presque toutes les
-- fiches cochent, ne pèse presque rien ; « Documentaire » ou « Animation »,
-- rares, rapprochent nettement. La case et le mot-clé du même nom
-- (« documentaire », « animation ») sont un seul et même mot pour le calcul :
-- cocher les deux ne compte pas double. Ce qui déclenche le Match (trois mots
-- dans chacun des trois thèmes, match_pret) ne change pas.
--
-- La fonction est reprise telle qu'elle est en place ; seuls trois passages
-- changent (cherchez « formes »).

CREATE OR REPLACE FUNCTION public.projets_proches_calcul(p_project uuid DEFAULT NULL::uuid, p_mots text[] DEFAULT NULL::text[], p_limite integer DEFAULT 30)
 RETURNS TABLE(project_id uuid, titre text, format text, score real, mots_communs text[], pourcent integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return query
  with formes(valeur, libelle) as (
    -- Fiction ou documentaire et la technique (04/12/2026) : les valeurs des
    -- cases de la fiche et leur libellé, celui de l'écran (projet/formes.ts).
    values ('fiction', 'Fiction'), ('documentaire', 'Documentaire'),
           ('prises_de_vues_reelles', 'Prise de vues réelles'), ('animation', 'Animation'),
           ('contenu_ia', 'Contenu IA'), ('medias_mixtes', 'Contenus hybrides'),
           ('formats_immersifs', 'Formats immersifs (360/VR)')
  ),
  formes_projets as materialized (
    -- chaque projet et ses formes, écrites comme des mots
    select p.id as project_id, f.libelle, cle_singulier(f.libelle) as cle
      from projects p
      join formes f on f.valeur = any(coalesce(p.postures, '{}') || coalesce(p.techniques, '{}'))
  ),
  demandes as (
    -- les mots cherchés : clé, mots de la clé, et s'ils ont été tapés à la main
    select d.cle, regexp_split_to_array(d.cle, '[^[:alnum:]]+') as mots, bool_or(d.tape) as tape
      from (
        select cle_singulier(k.label_fr) as cle, false as tape
          from project_keywords pk join keywords k on k.id = pk.keyword_id
         where pk.project_id = p_project
        union all
        -- les formes du projet comptent comme des mots de plus
        select fp.cle, false from formes_projets fp where fp.project_id = p_project
        union all
        select cle_singulier(btrim(m)), true
          from unnest(coalesce(p_mots, '{}')) m
         where length(btrim(m)) >= 2
      ) d
     group by d.cle
  ),
  mots_projets as materialized (
    select pk.project_id as film_id, k.label_fr as mot, k.cle_rapprochement as cle, k.cle_mots
      from project_keywords pk join keywords k on k.id = pk.keyword_id
     where pk.project_id is distinct from p_project
    union all
    select fp.project_id, fp.libelle, fp.cle, regexp_split_to_array(fp.cle, '[^[:alnum:]]+')
      from formes_projets fp
     where fp.project_id is distinct from p_project
  ),
  frequences as (select m.cle, count(distinct m.film_id) as n from mots_projets m group by m.cle),
  nb as (select count(distinct m.film_id)::real as n from mots_projets m),
  rarete as (
    -- la rareté d'un mot cherché : celle de sa clé parmi les films
    select d.cle, d.mots, d.tape, power(ln(nb.n / (1 + coalesce(fq.n, 0))), 2)::real as poids
      from demandes d cross join nb left join frequences fq on fq.cle = d.cle
  ),
  touches as (
    -- le même mot
    select m.film_id, d.cle as demande, m.mot, d.poids
      from rarete d join mots_projets m on m.cle = d.cle
    union all
    -- le mot du film contient le mot cherché
    select m.film_id, d.cle, m.mot, 0.5 * d.poids
      from rarete d join mots_projets m on m.cle_mots @> d.mots and m.cle <> d.cle
    union all
    -- le mot cherché contient le mot du film : c'est la rareté du mot du film qui compte
    select m.film_id, d.cle, m.mot, 0.5 * power(ln(nb.n / (1 + fq.n)), 2)::real
      from rarete d cross join nb
      join mots_projets m on m.cle_mots <@ d.mots and m.cle <> d.cle and length(m.cle) >= 4
      join frequences fq on fq.cle = m.cle
  ),
  par_demande as (
    select distinct on (t.film_id, t.demande) t.film_id, t.demande, t.mot, t.poids
      from touches t
     order by t.film_id, t.demande, t.poids desc
  ),
  scores as (
    select p.film_id, sum(p.poids)::real as score,
           (array_agg(p.mot order by p.poids desc)) as communs
      from par_demande p
     group by p.film_id
  )
  select pr.id, pr.title, pr.format::text, s.score, s.communs,
         least(100, round(100 * s.score / nullif((select sum(d.poids) from rarete d), 0)))::int
    from scores s
    join projects pr on pr.id = s.film_id
   order by s.score desc, pr.title
   limit greatest(1, least(coalesce(p_limite, 30), 100));
end;
$function$;
