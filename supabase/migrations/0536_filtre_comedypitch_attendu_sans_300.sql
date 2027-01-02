-- Le filtre « ComedyPitch attendu » des Galaxies aligné sur la règle du site
-- (02/01/2027, Sarah : « Oui, corrige-le ») : plus de barrière des 300 caractères
-- (01/01/2027) ni d'auteur adhérent (21/12/2026). Un personnage attend un
-- ComedyPitch s'il n'en a pas, que son projet n'est pas d'animation et qu'il a
-- une biographie. Le reste de la fonction est celui de la 0535.

create or replace function public.galaxie_personnages(p_limite integer default 60, p_decalage integer default 0, p_role text default null, p_age text default null, p_importance text default null, p_comedypitch text default null)
 returns table(id uuid, total bigint)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select c.id, count(*) over () as total
  from public.characters c
  join public.projects p on p.id = c.project_id
  where auth.uid() is not null
    and p.is_public
    and exists (select 1 from public.project_files fv where fv.project_id = p.id and fv.kind = 'vignette')
    and (p_role is null or c.gender = p_role)
    and (p_age is null or c.age_range::text = p_age)
    and (p_importance is null or c.character_type::text = p_importance)
    and (
      p_comedypitch is null
      or (
        p_comedypitch = 'disponible'
        and exists (
          select 1 from public.videopitch_depots d
          where d.personnage_id = c.id and d.genre = 'comedypitch' and d.etat = 'valide'
        )
      )
      or (
        p_comedypitch = 'attendu'
        and not exists (
          select 1 from public.videopitch_depots d
          where d.personnage_id = c.id and d.genre = 'comedypitch' and d.etat = 'valide'
        )
        -- Pas de ComedyPitch pour un projet d'animation (15/11).
        and not ('animation' = any(coalesce(p.techniques, '{}')))
        -- Une biographie suffit, que l'auteur adhère ou non (21/12 et 01/01/2027) :
        -- la même règle que src/lib/comedypitch.ts.
        and length(btrim(coalesce(c.biography, ''))) > 0
      )
    )
  -- Les fiches les plus détaillées d'abord (02/01/2027) ; avant : les portraits d'abord.
  order by public.niveau_personnage(c) desc, (c.photo_path is not null) desc, md5(c.id::text || current_date::text)
  limit greatest(p_limite, 0) offset greatest(p_decalage, 0);
$function$;

notify pgrst, 'reload schema';
