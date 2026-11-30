-- Documents d'archives de la Maison (Sarah, 30/11/2026) : « Normalement,
-- l'auteur n'a pas accès à ses documents. Il y a accès tant que ce n'est pas
-- envoyé en lecture. Ces projets ont été lus il y a des années. Je cherche
-- juste à reconstituer la mémoire de notre travail sur WFG 2. »
--
-- Les scénarios et documents rangés par l'administration pour garder la
-- mémoire des sélections (Cannes 2014-2017, lot du 30/10 ; Cannes 2015,
-- 30/11) sont marqués archive_maison : seule l'administration les voit.
-- L'auteur ne les voit ni ne les remplace ; il peut déposer un nouveau
-- scénario, qui suit alors les règles habituelles.

alter table public.project_files
  add column if not exists archive_maison boolean not null default false;

update public.project_files
   set archive_maison = true
 where kind in ('scenario', 'document')
   and (
     uploaded_at between '2026-10-30 22:40' and '2026-10-30 22:50'
     or (uploaded_at >= '2026-11-30' and original_name in (
       'Kiarash Anvari-call-4-entries-Cannes2015b.pdf',
       'BUTTERFLY_IN_THE_SNOW_Riccardo_Giullari.pdf', 'SYNOPSIS_BUTTERFLY_IN_THE_SNOW.pdf',
       'ALTER EGO - Cannes 5 pages.pdf', 'ALTER EGO MdS Cannes treatment.docx',
       'The Report - First 10 pages.pdf', 'The Report- Tragedy at Bethnal Green - SYNOPSIS.doc',
       'In November You Left - First Five Pages.pdf', 'In November You Left Treatment-ENG-200315.pdf',
       'EFFERVESCENT Script First Five Pages.pdf', 'Effervescent 10 Page Synopsis.pdf',
       'PRINCE_OF_NUBIA_SCRIPT.pdf', 'yorel_francis_RESUME.pdf',
       'Orphans of the Night DRAFT 1 (first 50 pages).pdf', 'Treatment Orphans 16 March.pdf'))
   );

-- Lecture des lignes : l'auteur ne voit plus les archives.
drop policy if exists "fichiers réservés à l'auteur, au lecteur assigné et à l'ad" on public.project_files;
create policy "fichiers réservés à l'auteur, au lecteur assigné et à l'ad"
  on public.project_files for select
  using (
    is_admin()
    or (not archive_maison and exists (
      select 1 from projects p
      where p.id = project_files.project_id and p.owner_id = auth.uid()))
    or exists (
      select 1 from reading_assignments a
      where a.project_id = project_files.project_id
        and a.reader_id = auth.uid()
        and a.status = any (array['proposee'::reading_assignment_status, 'en_cours'::reading_assignment_status, 'rendue'::reading_assignment_status]))
  );

-- Gestion des lignes par l'auteur : jamais les archives.
drop policy if exists "l'auteur gère les fichiers de ses projets" on public.project_files;
create policy "l'auteur gère les fichiers de ses projets"
  on public.project_files for all
  using (
    not archive_maison
    and exists (select 1 from projects p where p.id = project_files.project_id and p.owner_id = auth.uid())
    and (kind <> all (array['scenario'::text, 'document'::text]) or not scenario_en_lecture(project_id))
  )
  with check (
    not archive_maison
    and exists (select 1 from projects p where p.id = project_files.project_id and p.owner_id = auth.uid())
    and (kind <> all (array['scenario'::text, 'document'::text]) or not scenario_en_lecture(project_id))
  );

-- Fichiers eux-mêmes : l'auteur ne peut ni lire ni retirer une archive rangée
-- dans son dossier. La vérification passe par une fonction qui voit toutes
-- les lignes (sinon la règle ci-dessus cache l'archive à la vérification
-- même, et le fichier redevient lisible).
create or replace function public.scenario_fichier_ferme(p_path text)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.project_files pf
    where pf.storage_path = p_path
      and (pf.archive_maison or public.scenario_ferme(pf.project_id)));
$$;
revoke all on function public.scenario_fichier_ferme(text) from public, anon;
grant execute on function public.scenario_fichier_ferme(text) to authenticated;

drop policy if exists "scénarios privés par utilisateur" on storage.objects;
create policy "scénarios privés par utilisateur"
  on storage.objects for all
  using (
    bucket_id = 'scenarios'
    and (storage.foldername(name))[1] = (auth.uid())::text
    and not public.scenario_fichier_ferme(objects.name)
  )
  with check (
    bucket_id = 'scenarios'
    and (storage.foldername(name))[1] = (auth.uid())::text
  );

-- Une archive en dernier scénario compte comme « déjà partie en lecture » :
-- l'auteur doit en déposer un nouveau pour demander une lecture.
create or replace function public.scenario_deja_parti_en_lecture(p_project_id uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $$
  with dernier as (
    select f.uploaded_at, f.legacy_id, f.archive_maison
    from public.project_files f
    where f.project_id = p_project_id and f.kind = 'scenario'
    order by f.uploaded_at desc
    limit 1
  )
  select exists (
    select 1 from dernier d
    where d.archive_maison
      or exists (
        select 1 from public.reading_assignments a
        where a.project_id = p_project_id and a.status <> 'refusee'
          and coalesce(a.assigned_at, a.created_at) >= d.uploaded_at)
      or exists (
        select 1 from public.reading_reports r
        where r.project_id = p_project_id and r.created_at >= d.uploaded_at)
      or exists (
        select 1 from public.legacy_reading_reports l
        where l.project_id = p_project_id
          and (l.reader_legacy_id is not null or l.statut = 2)
          and (d.legacy_id is not null or l.read_at >= d.uploaded_at))
  );
$$;
