-- CinéMatch par zone (07/12/2026, Sarah) : « Il y a donc 3 zones, celle des
-- lecteurs, celle des CinéFans, celle des PRO » ; « un CinéFan matche avec un
-- autre CinéFan / il ne peut pas matcher avec un talent de la zone PRO ».
--
-- Avant (0177) : tout le monde était rapproché d'un PRO ; les CinéFans
-- (catégorie « cinephile »), les lecteurs et les profils sans catégorie
-- n'étaient jamais proposés. Un CinéFan se voyait donc rapproché d'un PRO.
--
-- Maintenant : celui qui demande (p_exclure) dit la zone.
--   * CinéFan  → rapproché seulement d'un autre CinéFan ;
--   * sinon    → comme avant, rapproché seulement d'un PRO.
-- Les lecteurs restent hors du jeu des deux côtés. Tant qu'aucun autre CinéFan
-- n'a assez répondu, la fonction ne rend rien : la page dit « Nous n'avons
-- pas encore trouvé de profil à rapprocher de tes réponses. Reviens bientôt. »

create or replace function public.cinematch_meilleurs(
  p_reponses jsonb,
  p_exclure uuid default null,
  p_limite integer default 3
)
returns table(profile_id uuid, pourcentage integer, communes integer, comparees integer, metier text, pays text)
language sql
stable security definer
set search_path to ''
as $function$
  with demandeur as (
    select exists (
      select 1 from public.profiles d
      where d.id = p_exclure and d.category::text = 'cinephile'
    ) as cinefan
  )
  select p.id,
         round(100.0 * c.communes / c.comparees)::int,
         c.communes::int,
         c.comparees::int,
         (select ro.label_fr
            from public.profile_roles r
            join public.roles ro on ro.slug = r.role_slug
           where r.profile_id = p.id and ro.is_public
           order by (r.role_slug = 'producteur' and p.category::text = 'producteur') desc, ro.position
           limit 1),
         nullif(trim(p.country), '')
  from public.profiles p
  cross join demandeur
  cross join lateral (
    select count(*) filter (where p.personality_answers ->> k.key = k.value) as communes,
           count(*) as comparees
    from jsonb_each_text(p_reponses) k
    where p.personality_answers ? k.key
  ) c
  where p.id is distinct from p_exclure
    and p.personality_answers is not null
    and p.category is not null
    and (p.category::text = 'cinephile') = demandeur.cinefan
    and not exists (
      select 1 from public.profile_roles r
      where r.profile_id = p.id and r.role_slug = 'lecteur'
    )
    and c.comparees >= 12
  order by 2 desc, c.comparees desc, p.id
  limit greatest(p_limite, 1)
$function$;
