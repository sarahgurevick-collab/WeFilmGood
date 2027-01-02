-- Le nuage des Galaxies propose aussi les mots-clés les MOINS utilisés
-- (02/01/2027, maquette de Sarah : « Les plus utilisés | Moins utilisés » ;
-- « Oui, modifie la base »).
--
-- Près de 10 000 mots-clés ne servent qu'à un seul projet public : parmi les
-- moins utilisés, le choix est tiré au sort, le même toute la journée, pour
-- ne pas montrer toujours les premiers de l'alphabet.
--
-- La fonction gagne un second paramètre, facultatif : l'ancien appel (p_limite
-- seul) donne toujours les plus utilisés.

drop function if exists public.nuage_mots_cles(integer);

create function public.nuage_mots_cles(p_limite integer default 80, p_moins boolean default false)
returns table(label_fr text, effectif bigint, label_en text)
language sql
stable security definer
set search_path to 'public', 'extensions'
as $function$
  select k.label_fr, count(*) as effectif, min(k.label_en) as label_en
  from public.keywords k
  join public.project_keywords pk on pk.keyword_id = k.id
  join public.projects p on p.id = pk.project_id
  where p.is_public
  group by k.label_fr
  order by
    case when p_moins then count(*) end asc,
    case when p_moins then md5(k.label_fr || current_date::text) end asc,
    count(*) desc,
    k.label_fr asc
  limit p_limite;
$function$;

-- Comme avant (0260) : réservé aux membres connectés.
revoke all on function public.nuage_mots_cles(integer, boolean) from public, anon;
grant execute on function public.nuage_mots_cles(integer, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
