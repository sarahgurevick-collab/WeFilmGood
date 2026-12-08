-- L'auteur d'un projet s'affiche avec tous ses métiers, dans l'ordre de la
-- liste (« Scénariste · Réalisateur »), et non plus le premier seul
-- (08/12/2026, Sarah : « je cherche pour ma sélection des auteurs
-- réalisateurs […] le mot "réalisateur" ne s'affichait pas »). Sur 4 623
-- auteurs de projets visibles, 2 261 sont aussi réalisateurs.
-- Fiche projet (equipe_projet) et orbite de l'accueil (projet_orbite).

CREATE OR REPLACE FUNCTION public.equipe_projet(p_project_id uuid)
 RETURNS TABLE(profile_id uuid, nom text, role text, avatar_url text, est_auteur boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with droit as (
    select auth.uid() is not null and (
      is_admin()
      or exists (select 1 from public.gravity_ouvertures o where o.profile_id = auth.uid() and o.project_id = p_project_id)
      or exists (select 1 from public.projects p where p.id = p_project_id and p.owner_id = auth.uid())
      or exists (select 1 from public.project_co_authors c
                 where c.project_id = p_project_id and c.profile_id = auth.uid() and c.status = 'accepte')
      or public.cinecrush_ouvert_pour_moi(p_project_id)
      or public.match_ouvert_pour_moi(p_project_id)
    ) as voit_les_noms
  )
  select pr.id,
         case when (select voit_les_noms from droit) or pr.id = auth.uid()
              then coalesce(nullif(btrim(pr.display_name), ''), pr.full_name) end,
         (select string_agg(r.label_fr, ' · ' order by r.position) from public.profile_roles x
          join public.roles r on r.slug = x.role_slug
          where x.profile_id = pr.id),
         pr.avatar_url,
         true
  from public.projects p
  join public.profiles pr on pr.id = p.owner_id
  where p.id = p_project_id and auth.uid() is not null
  union all
  select pr.id,
         case when (select voit_les_noms from droit) or pr.id = auth.uid()
              then coalesce(nullif(btrim(pr.display_name), ''), pr.full_name) end,
         r.label_fr,
         pr.avatar_url,
         false
  from public.project_co_authors c
  join public.profiles pr on pr.id = c.profile_id
  left join public.roles r on r.slug = c.role_slug
  where c.project_id = p_project_id
    and c.status = 'accepte'
    and coalesce(nullif(btrim(pr.display_name), ''), nullif(btrim(pr.full_name), '')) is not null
    and auth.uid() is not null;
$function$;

CREATE OR REPLACE FUNCTION public.projet_orbite()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with crush as (
    -- Le CinéCrush de la semaine ; s'il n'y en a pas, le dernier en date.
    select k.project_id as id
      from public.cinecrush k
      join public.projects p on p.id = k.project_id
     where k.semaine <= public.dimanche_de_la_semaine()
       and p.is_public
     order by k.semaine desc
     limit 1
  ),
  hasard as (
    select p.id
      from public.projects p
     where p.is_public
       and p.status <> 'brouillon'
       and length(coalesce(p.tagline, '')) > 20
       and exists (select 1 from public.project_files f
                    where f.project_id = p.id and f.kind = 'vignette')
       and (select count(*) from public.characters c
             where c.project_id = p.id
               and c.photo_path is not null
               and length(coalesce(c.biography, '')) > 30) >= 4
       and not exists (select 1 from crush)
     order by random()
     limit 1
  ),
  choix as (
    select id from crush
    union all
    select id from hasard
  )
  select jsonb_build_object(
    'id', p.id,
    'titre', p.title,
    'genre', g.label_fr,
    'tagline', p.tagline,
    'cinecrush', exists (select 1 from crush),
    'personnages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nom', c.name,
               'age', c.age_range,
               'photo', c.photo_path,
               'bio', left(regexp_replace(c.biography, '\s+', ' ', 'g'), 220)
             ) order by c.position)
        from (select * from public.characters c
               where c.project_id = p.id
                 and c.photo_path is not null
                 and length(coalesce(c.biography, '')) > 30
               order by c.position
               limit 6) c
    ), '[]'::jsonb),
    'equipe', coalesce((
      select jsonb_agg(m order by m->>'ordre')
        from (
          select jsonb_build_object(
                   'ordre', '0',
                   'id', pr.id,
                   'nom', coalesce(nullif(trim(concat_ws(' ', pr.first_name, pr.last_name)), ''), pr.full_name),
                   'role', coalesce((select string_agg(r.label_fr, ' · ' order by r.position) from public.profile_roles pro
                                       join public.roles r on r.slug = pro.role_slug
                                      where pro.profile_id = pr.id), 'Auteur'),
                   'avatar', pr.avatar_url,
                   'bio', left(regexp_replace(coalesce(nullif(pr.bio, ''), pr.biofilmo, ''), '\s+', ' ', 'g'), 220)
                 ) m
            from public.profiles pr
           where pr.id = p.owner_id and pr.avatar_url is not null
          union all
          select jsonb_build_object(
                   'ordre', '1' || coalesce(pr.last_name, ''),
                   'id', pr.id,
                   'nom', coalesce(nullif(trim(concat_ws(' ', pr.first_name, pr.last_name)), ''), pr.full_name),
                   'role', coalesce(r.label_fr, 'Équipe'),
                   'avatar', pr.avatar_url,
                   'bio', left(regexp_replace(coalesce(nullif(pr.bio, ''), pr.biofilmo, ''), '\s+', ' ', 'g'), 220)
                 )
            from public.project_co_authors a
            join public.profiles pr on pr.id = a.profile_id
            left join public.roles r on r.slug = a.role_slug
           where a.project_id = p.id
             and a.status = 'accepte'
             and pr.avatar_url is not null
             and pr.id <> p.owner_id
        ) equipe
    ), '[]'::jsonb)
  )
  from choix
  join public.projects p on p.id = choix.id
  left join public.genres g on g.slug = p.genre_slug;
$function$;

notify pgrst, 'reload schema';
