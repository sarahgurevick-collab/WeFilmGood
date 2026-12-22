-- Le premier métier d'un talent (22/12/2026, Sarah : « Idéalement il y a un
-- 1er métier que je vérifie, et les autres ne sont pas vérifiés »). « Je
-- suis… » ne garde qu'un choix : Auteur, Producteur, ou un métier de talent
-- rangé ici. Les autres compétences restent dans profile_roles, sans
-- vérification.
alter table public.profiles add column if not exists metier_principal text;

-- Les talents qui n'ont qu'un seul métier coché : c'est leur premier métier.
with un as (
  select pr.profile_id, min(pr.role_slug) as slug
    from public.profile_roles pr
    join public.profiles p on p.id = pr.profile_id
   where p.category = 'talent'
     and pr.role_slug in ('realisateur','comedien','compositeur','auteur_theatre','auteur_bd',
                          'sound_designer','monteur','directeur_photo','chef_decorateur',
                          'sfx_digitaux','animateur_2d_3d','distributeur')
   group by pr.profile_id
  having count(*) = 1
)
update public.profiles p set metier_principal = un.slug
  from un where un.profile_id = p.id and p.metier_principal is null;
