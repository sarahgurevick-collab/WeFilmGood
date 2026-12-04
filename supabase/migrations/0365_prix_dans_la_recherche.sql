-- « prix » dans la recherche des Galaxies (04/12/2026, Sarah).
--
-- La recherche lisait le titre, la tagline, la logline, « Plus… », le pays,
-- les mots-clés, les personnages et les comédiens, mais pas les prix : un
-- producteur qui tapait « prix » ne trouvait que les fiches où le mot est
-- écrit dans le texte. Désormais le mot « prix » fait aussi remonter toutes
-- les fiches dont l'auteur a répondu oui à « Votre projet a-t-il eu des prix
-- ou des sélections ? » — sélections de la Maison comprises (« avec le cumul
-- des nôtres. Le producteur fera le tri lui-même »). On ne cherche pas le nom
-- de chaque prix (« il y en a des milliers »). Seul, le mot classe ces fiches
-- derrière le titre et le mot-clé exacts (0,95), devant les mots-clés qui ne font que contenir le mot ; avec d'autres mots (« prix
-- comédie »), il compte comme un critère de plus.
--
-- La fonction est reprise telle qu'elle est en place ; seuls trois passages
-- changent (cherchez « has_awards »).

CREATE OR REPLACE FUNCTION public.rechercher_projets(q text, p_limite integer DEFAULT 60, p_format text DEFAULT NULL::text, p_genre text DEFAULT NULL::text, p_audience text DEFAULT NULL::text, p_budget text DEFAULT NULL::text, p_bandeau text DEFAULT NULL::text, p_equipe text DEFAULT NULL::text, p_selection text DEFAULT NULL::text, p_comedien text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, score real, total bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  with terme as materialized (
    -- Le texte tapé sert de motif ilike : on neutralise %, _ et \, sinon
    -- un visiteur qui tape "100 %" ferait un joker qui remonte tout.
    -- Sans accents (27/09) : « algerie » trouve « Algérie ».
    select nullif(btrim(public.sans_accent(q)), '') as mot,
           '%' || replace(replace(replace(btrim(public.sans_accent(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as motif,
           -- Le singulier et le pluriel (05/11, Sarah) : « animal » trouve aussi
           -- « animaux », « supermarchés » trouve « supermarché ».
           public.rx_formes(lower(btrim(public.sans_accent(q)))) as rx
  ),
  -- Les mots-clés d'abord : ce sont eux qui décrivent le mieux un projet,
  -- ils dominent donc le classement.
  mots as (
    select k.id,
      case
        when k.cle = lower(t.mot)
               or k.cle = any(public.formes_du_mot(lower(t.mot))) then 0.98  -- le mot-clé exact, juste derrière le titre identique
        when public.contient(k.cle, t.motif, t.rx) then 0.90          -- "road" dans "road trip"
        else 0.35                                        -- rattrapé par similarité (faute de frappe) : après les fiches qui contiennent le mot
      end as score
    from public.keywords k, terme t
    where t.mot is not null
      and (public.contient(k.cle, t.motif, t.rx) or similarity(k.cle, t.mot) >= 0.45)
  ),
  par_mot as (
    select pk.project_id, max(m.score) as score
    from public.project_keywords pk
    join mots m on m.id = pk.keyword_id
    group by pk.project_id
  ),
  par_texte as (
    select p.id as project_id,
      greatest(
        case when lower(public.sans_accent(p.title)) = lower(t.mot) then 1.00
             -- Le mot tapé est un mot entier du titre (23/10) : « cerveau »
             -- met « Cerveau-direct » devant les mots-clés « cerveau ».
             when public.sans_accent(p.title) ~* ('\m' || regexp_replace(t.mot, '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '\M') then 0.99
             when public.contient(public.sans_accent(p.title), t.motif, t.rx) then 0.75 else 0 end,
        -- La tagline compte comme la logline (01/11) : onze fiches, dont
        -- « FRENCH CANCAN », y ont écrit tout leur pitch et laissé la
        -- logline vide ; « moulin rouge » ne les trouvait pas.
        case when public.contient(public.sans_accent(p.logline), t.motif, t.rx)
               or public.contient(public.sans_accent(p.tagline), t.motif, t.rx) then 0.50 else 0 end,
        -- Le pays où se déroule l'action (27/09) : « Algérie » remonte
        -- tous les projets qui s'y passent, même s'ils ne le disent pas
        -- dans leur texte. Il remplace le filtre par pays de WFG 1.
        case when public.contient(public.sans_accent(p.country), t.motif, t.rx) then 0.45 else 0 end,
        case when public.contient(public.sans_accent(p.synopsis), t.motif, t.rx) then 0.40 else 0 end,
        -- Les personnages (28/09) : leur nom et leurs quelques lignes, où
        -- l'auteur nomme le comédien qu'il imagine (« Juliette Binoche »).
        case when exists (select 1 from public.characters c where c.project_id = p.id
                           and (public.contient(public.sans_accent(c.name), t.motif, t.rx) or public.contient(public.sans_accent(c.actor_name), t.motif, t.rx) or public.contient(public.sans_accent(c.biography), t.motif, t.rx)))
             then 0.42 else 0 end,
        -- Les comédiens envisagés par l'auteur (30/09) : un directeur de
        -- casting tape « Bryan Cranston » dans le champ de recherche.
        case when exists (select 1 from public.project_actors a where a.project_id = p.id
                           and public.contient(public.sans_accent(a.libelle), t.motif, t.rx))
             then 0.70 else 0 end,
        -- « prix » (04/12, Sarah) : le mot fait remonter toutes les fiches
        -- qui déclarent un prix ou une sélection, ceux de la Maison compris
        -- (« le producteur fera le tri lui-même »). On ne cherche pas le
        -- nom du prix : il y en a des milliers.
        case when p.has_awards and lower(t.mot) = 'prix' then 0.95 else 0 end
      ) as score
    from public.projects p, terme t
    where t.mot is not null
      -- Le tri d'abord, sur le texte gardé sans accent (13/11).
      and (public.contient(p.recherche, t.motif, t.rx)
           or exists (select 1 from public.characters c where c.project_id = p.id
                      and public.contient(c.recherche, t.motif, t.rx))
           or exists (select 1 from public.project_actors a where a.project_id = p.id
                      and public.contient(public.sans_accent(a.libelle), t.motif, t.rx))
           or (p.has_awards and lower(t.mot) = 'prix'))
  ),
  par_phrase as (
    select project_id, max(score) as score
    from (select * from par_mot union all select * from par_texte) u
    group by project_id
  ),
  -- Plusieurs mots = plusieurs critères, tous requis (30/09/2026, même
  -- règle que pour les talents) : « espagnol musique » ne garde que les
  -- projets qui cochent espagnol ET musique, par un mot-clé ou par leur
  -- texte. Un seul mot : la recherche d'avant, par la phrase entière.
  -- Les formes de chaque mot calculées une seule fois (13/11) : refaites pour
  -- chaque projet, une recherche de deux mots dépassait les 25 secondes
  -- (les critères cochés sont aussi calculés à part, une seule fois).
  mots_q as materialized (select w, public.rx_formes(w) as rx from public.mots_de_recherche(q) w),
  nb as materialized (select count(*)::int as n from mots_q),
  coches as materialized (
    select pk.project_id, c.critere
    from public.criteres_de_recherche(q) c
    join public.project_keywords pk on pk.keyword_id = c.keyword_id
    union
    select p.id, m.w
    from public.projects p, mots_q m
    where public.contient(p.recherche, '%' || m.w || '%', m.rx)
    union
    select p.id, m.w
    from public.projects p, mots_q m
    where p.has_awards and m.w = 'prix'
    union
    select a.project_id, m.w
    from public.project_actors a, mots_q m
    where public.contient(public.sans_accent(a.libelle), '%' || m.w || '%', m.rx)
    union
    select c.project_id, m.w
    from public.characters c, mots_q m
    where public.contient(public.sans_accent(c.actor_name), '%' || m.w || '%', m.rx)
  ),
  par_criteres as (
    -- Le classement (07/10) : tous les projets qui cochent tous les mots
    -- avaient le même score 0.9, donc le plus récent passait devant :
    -- « Les Feuilles mortes » arrivait derrière un projet qui n'en parle
    -- qu'en passant. La phrase entière dans le titre passe maintenant
    -- avant la phrase dans le texte, avant les mots épars.
    select co.project_id,
      greatest(
        0.6,
        case when lower(public.sans_accent(p.title)) = lower(t.mot) then 1.00
             when public.contient(public.sans_accent(p.title), t.motif, t.rx) then 0.95 else 0 end,
        case when public.contient(public.sans_accent(p.logline), t.motif, t.rx)
               or public.contient(public.sans_accent(p.tagline), t.motif, t.rx)
               or public.contient(public.sans_accent(p.synopsis), t.motif, t.rx) then 0.80 else 0 end
      ) as score
    from coches co
    join public.projects p on p.id = co.project_id
    cross join nb
    cross join terme t
    group by co.project_id, nb.n, p.title, p.tagline, p.logline, p.synopsis, t.mot, t.motif, t.rx
    having count(distinct co.critere) = nb.n
  ),
  tous as (
    select * from par_phrase where (select n from nb) < 2
    union all
    select * from par_criteres where (select n from nb) >= 2
  )
  select t.project_id, t.score::real, count(*) over () as total
  from tous t
  join public.projects p on p.id = t.project_id
  where p.is_public
    and exists (select 1 from public.project_files fv where fv.project_id = p.id and fv.kind = 'vignette')
    and (p_format is null or p.format::text = p_format)
    and (p_genre is null or p.genre_slug = p_genre)
    and (p_audience is null or p.target_audience = p_audience)
    and (p_budget is null or p.budget_range = p_budget)
    and (p_bandeau is null or (p_bandeau = 'tous' and p.bandeau is not null) or p.bandeau = p_bandeau)
      and (p_selection is null or exists (select 1 from public.project_selections s where s.project_id = p.id and s.libelle = p_selection))
      and (p_comedien is null or exists (select 1 from public.project_actors a where a.project_id = p.id and a.libelle = p_comedien))
      and (p_equipe is null or (coalesce(p.bandeau, '') not in ('tourne', 'film_prime')
           and exists (select 1 from public.project_co_authors ca
                      where ca.project_id = p.id and ca.status = 'accepte'
                        and (ca.role_slug = p_equipe
                             or (p_equipe = 'tous' and ca.role_slug in ('producteur', 'realisateur'))))))
  order by t.score desc, p.created_at desc
  limit p_limite;
$function$;
