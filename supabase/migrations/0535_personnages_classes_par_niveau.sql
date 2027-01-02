-- Les personnages des Galaxies classés par niveau de fiche (02/01/2027, Sarah :
-- « Oui, modifie la base pour classer les personnages par niveau »).
-- Le niveau est le curseur de 1 à 5 de src/lib/niveau-personnage.ts : une photo,
-- l'âge et le genre, une biographie, une biographie de 300 caractères, une
-- description physique (au moins 3 parmi taille, corpulence, cheveux, yeux,
-- allure, origine). Les deux calculs doivent rester les mêmes.
-- À niveau égal, l'ordre reste tiré au sort chaque jour, comme avant.
-- Le filtre « ComedyPitch attendu » n'est pas touché ici.

create or replace function public.niveau_personnage(c public.characters)
returns integer
language sql
immutable
set search_path = public
as $$
  select
    (c.photo_path is not null)::int
    + (c.gender is not null and (c.age_range is not null or c.age_tranche is not null))::int
    + (length(btrim(coalesce(c.biography, ''))) > 0)::int
    + (length(btrim(coalesce(c.biography, ''))) >= 300)::int
    + ((
        (btrim(coalesce(c.taille::text, '')) <> '')::int
        + (btrim(coalesce(c.corpulence::text, '')) <> '')::int
        + (btrim(coalesce(c.cheveux_couleur::text, '')) <> '')::int
        + (btrim(coalesce(c.yeux::text, '')) <> '')::int
        + (btrim(coalesce(c.allure::text, '')) <> '')::int
        + (btrim(coalesce(c.origine::text, '')) <> '')::int
      ) >= 3)::int;
$$;

revoke all on function public.niveau_personnage(public.characters) from public, anon, authenticated;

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
        and (
          (
            exists (
              select 1 from public.cinecrush k
              where k.project_id = p.id and k.semaine = public.dimanche_de_la_semaine()
            )
            and length(btrim(coalesce(c.biography, ''))) > 0
          )
          or (
            public.a_une_adhesion_active(p.owner_id)
            and length(btrim(coalesce(c.biography, ''))) >= 300
          )
        )
      )
    )
  -- Les fiches les plus détaillées d'abord (02/01/2027) ; avant : les portraits d'abord.
  order by public.niveau_personnage(c) desc, (c.photo_path is not null) desc, md5(c.id::text || current_date::text)
  limit greatest(p_limite, 0) offset greatest(p_decalage, 0);
$function$;

notify pgrst, 'reload schema';
