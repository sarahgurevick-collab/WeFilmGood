-- =====================================================================
-- L'auteur peut revenir sur sa note (14/12/2026, Sarah : « Même le
-- lendemain, pourquoi je ne peux pas revenir sur ma décision ? […] il met
-- 1. Et ensuite, 3 jours plus tard, relit la fiche et se rend compte qu'il
-- y a de super conseils »). La dernière note remplace la précédente.
--
-- Les notes données sur WFG 1 (note_auteur_le vide, sur cinq étoiles) ne
-- changent pas.
-- =====================================================================

-- Fiches de WFG 2.
drop policy if exists "l'auteur change sa note" on public.reading_report_ratings;
create policy "l'auteur change sa note" on public.reading_report_ratings
  for update to authenticated
  using (exists (
    select 1 from public.reading_reports r
    join public.projects p on p.id = r.project_id
    where r.id = reading_report_ratings.reading_report_id
      and p.owner_id = auth.uid()
      and r.status = 'validee_admin'))
  with check (rated_by = auth.uid() and exists (
    select 1 from public.reading_reports r
    join public.projects p on p.id = r.project_id
    where r.id = reading_report_ratings.reading_report_id
      and p.owner_id = auth.uid()
      and r.status = 'validee_admin'));

-- Anciennes fiches : notées ici, elles peuvent l'être à nouveau.
create or replace function public.noter_ancienne_fiche(p_legacy_review_id integer, p_position integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.legacy_reading_reports r
  set author_rating = case when p_position = 1 then 1 else p_position + 1 end,
      note_auteur_le = now()
  from public.projects pr
  where r.legacy_review_id = p_legacy_review_id
    and pr.id = r.project_id
    and pr.owner_id = auth.uid()
    and r.statut = 2
    and (coalesce(r.author_rating, 0) = 0 or r.note_auteur_le is not null)
    and p_position between 1 and 4;
$$;

-- La page doit savoir si la note a été donnée ici (donc modifiable).
drop function if exists public.get_legacy_reading_reports(uuid);
create function public.get_legacy_reading_reports(p_project_id uuid)
returns table (
  legacy_review_id integer,
  content          text,
  final_mark       smallint,
  wfg_review       text,
  read_at          timestamptz,
  author_rating    smallint,
  note_auteur_le   timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.legacy_review_id, r.content, r.final_mark, r.wfg_review, r.read_at, r.author_rating, r.note_auteur_le
  from public.legacy_reading_reports r
  join public.projects p on p.id = r.project_id
  where r.project_id = p_project_id
    and ((r.statut = 2 and p.owner_id = auth.uid()) or public.is_admin())
  order by r.read_at desc nulls last;
$$;

revoke all on function public.get_legacy_reading_reports(uuid) from public, anon;
grant execute on function public.get_legacy_reading_reports(uuid) to authenticated;
notify pgrst, 'reload schema';
