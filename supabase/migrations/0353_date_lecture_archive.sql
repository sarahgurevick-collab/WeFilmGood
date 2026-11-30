-- « Projet lu et analysé en … » sur « Mes projets » (Sarah, 30/11/2026) :
-- la date de la fiche de lecture d'archive de la Maison (archives_fiches_lecture,
-- réservées à l'administration). L'auteur n'en reçoit que la date, jamais la
-- fiche ni le lecteur.

create or replace function public.date_lecture_archive(p_project_id uuid)
returns timestamptz
language sql
stable security definer
set search_path to 'public'
as $$
  select min(a.recue_le)
  from public.archives_fiches_lecture a
  where a.project_id = p_project_id
    and (
      public.is_admin()
      or exists (select 1 from public.projects p where p.id = p_project_id and p.owner_id = auth.uid())
    );
$$;

revoke all on function public.date_lecture_archive(uuid) from public, anon;
grant execute on function public.date_lecture_archive(uuid) to authenticated;
