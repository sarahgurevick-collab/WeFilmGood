-- « Chef déco » pour gagner de la place (23/12/2026, Sarah). L'ancien nom
-- reste en synonyme pour la recherche.
update public.roles set label_fr = 'Chef déco',
       synonymes = array(select distinct unnest(synonymes || array['Chef décorateur']))
 where slug = 'chef_decorateur';

-- Le domaine d'écriture d'un auteur se range dans metier_principal, comme le
-- premier métier d'un professionnel (un seul choix, 23/12/2026, Sarah). Les
-- auteurs qui n'ont qu'un métier d'écriture coché : c'est leur domaine.
with un as (
  select pr.profile_id, min(pr.role_slug) as slug
    from public.profile_roles pr
    join public.profiles p on p.id = pr.profile_id
   where p.category = 'auteur'
     and pr.role_slug in ('scenariste','romancier','auteur_bd','auteur_theatre','documentaire','podcast_audio','jeux_video')
   group by pr.profile_id
  having count(*) = 1
)
update public.profiles p set metier_principal = un.slug
  from un where un.profile_id = p.id and p.metier_principal is null;
