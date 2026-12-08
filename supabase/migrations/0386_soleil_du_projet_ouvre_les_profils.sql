-- Le soleil dépensé sur un projet ouvre aussi le profil de son auteur et
-- de son équipe (08/12/2026, Sarah : « on avait dit qu'un soleil dépensé
-- ouvrait tout le projet », « Oui, corrige »). Serge Gurevick avait ouvert
-- IDIR ; depuis « Mon équipe », le portrait de l'auteur menait à un profil
-- resté fermé, qui lui redemandait un soleil. Les noms et les photos de
-- l'équipe sont déjà ouverts sur la fiche (equipe_projet) : le profil suit,
-- et avec lui l'enveloppe et la messagerie, qui s'appuient sur cette même
-- fonction.
create or replace function public.profil_ouvert_par_soleil(p_membre uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.soleil_profils s
                 where s.profile_id = auth.uid() and s.membre_id = p_membre)
      or exists (select 1 from public.gravity_ouvertures o
                 join public.projects p on p.id = o.project_id
                 where o.profile_id = auth.uid()
                   and (p.owner_id = p_membre
                        or exists (select 1 from public.project_co_authors c
                                   where c.project_id = p.id and c.profile_id = p_membre and c.status = 'accepte')));
$$;
