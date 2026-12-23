-- Les domaines d'écriture de « Je suis… Auteur » (23/12/2026, Sarah) :
-- Scénariste, Romancier / Écrivain, Auteur BD, Documentaire, Dramaturge,
-- Podcast / Audio, Jeux vidéo. « Dramaturge » remplace « Auteur de Théâtre »
-- (« je cherche des mots courts »), « Romancier » devient « Romancier /
-- Écrivain » partout (« OUI »). Les anciens noms restent en synonymes pour
-- la recherche.
update public.roles set label_fr = 'Dramaturge', label_en = 'Playwright',
       synonymes = array(select distinct unnest(synonymes || array['Auteur de Théâtre', 'Auteur de théâtre']))
 where slug = 'auteur_theatre';
update public.roles set label_fr = 'Romancier / Écrivain', label_en = 'Novelist / Writer',
       synonymes = array(select distinct unnest(synonymes || array['Romancier', 'Écrivain']))
 where slug = 'romancier';
update public.roles set label_fr = 'Auteur BD',
       synonymes = array(select distinct unnest(synonymes || array['Auteur de BD']))
 where slug = 'auteur_bd';

-- Trois nouveaux domaines, rangés après les métiers d'écriture.
update public.roles set position = position + 3 where position between 5 and 89
   and not exists (select 1 from public.roles where slug = 'documentaire');
insert into public.roles (slug, label_fr, label_en, position) values
  ('documentaire', 'Documentaire', 'Documentary', 5),
  ('podcast_audio', 'Podcast / Audio', 'Podcast / Audio', 6),
  ('jeux_video', 'Jeux vidéo', 'Video games', 7)
on conflict (slug) do nothing;

-- Le métier certifié : les nouveaux domaines d'écriture ne se vérifient pas non plus.
create or replace function public.metiers_certifies(p_ids uuid[])
returns table (profile_id uuid, slugs text[], libelles text[])
language sql stable security definer set search_path = public as $$
  with c as (
    select p.id, 'producteur'::text as slug
      from profiles p
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'producteur'
    union
    select p.id, p.metier_principal
      from profiles p
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'talent'
       and p.metier_principal is not null
    union
    select p.id, pr.role_slug
      from profiles p
      join profile_roles pr on pr.profile_id = p.id
     where p.id = any(p_ids) and p.validation_status = 'validee' and p.category = 'talent'
       and p.metier_principal is null
       and pr.role_slug not in ('lecteur', 'producteur', 'scenariste', 'romancier', 'auteur_bd', 'auteur_theatre',
                                'documentaire', 'podcast_audio', 'jeux_video')
  )
  select c.id, array_agg(c.slug order by r.position), array_agg(r.label_fr order by r.position)
    from c join roles r on r.slug = c.slug
   group by c.id;
$$;
