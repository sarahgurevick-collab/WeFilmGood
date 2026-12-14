-- Les auteurs peuvent aussi changer leurs notes de WFG 1 (14/12/2026,
-- Sarah). La note d'origine est gardée dans note_wfg1 au premier changement.
alter table public.legacy_reading_reports add column if not exists note_wfg1 smallint;
comment on column public.legacy_reading_reports.note_wfg1 is
  'La note donnée sur WFG 1, gardée quand l''auteur la change sur WFG 2 (vide : note jamais changée, ou pas de note sur WFG 1).';

create or replace function public.noter_ancienne_fiche(p_legacy_review_id integer, p_position integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.legacy_reading_reports r
  set note_wfg1 = case when r.note_auteur_le is null then nullif(r.author_rating, 0) else r.note_wfg1 end,
      author_rating = p_position,
      note_auteur_le = now()
  from public.projects pr
  where r.legacy_review_id = p_legacy_review_id
    and pr.id = r.project_id
    and pr.owner_id = auth.uid()
    and r.statut = 2
    and p_position between 1 and 5;
$$;
