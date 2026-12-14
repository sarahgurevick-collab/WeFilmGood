-- =====================================================================
-- La note de l'auteur sur son analyse : une roue à cinq étoiles remplace
-- le cercle à quatre couleurs (14/12/2026, Sarah : « on prend la roue »,
-- « On peut reprendre 5 étoiles comme avant », « Oui, code-la »).
-- Les notes de WFG 1 étaient déjà sur cinq. Celles du cercle passent sur
-- cinq : rouge 1 → 1, jaune 2 → 3, bleu 3 → 4, vert 4 → 5 (c'est déjà
-- ainsi qu'elles étaient rangées sur les anciennes fiches).
-- =====================================================================
alter table public.reading_report_ratings drop constraint reading_report_ratings_stars_check;
update public.reading_report_ratings set stars = stars + 1 where stars > 1;
alter table public.reading_report_ratings
  add constraint reading_report_ratings_stars_check check (stars between 1 and 5);

create or replace function public.noter_ancienne_fiche(p_legacy_review_id integer, p_position integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.legacy_reading_reports r
  set author_rating = p_position,
      note_auteur_le = now()
  from public.projects pr
  where r.legacy_review_id = p_legacy_review_id
    and pr.id = r.project_id
    and pr.owner_id = auth.uid()
    and r.statut = 2
    and (coalesce(r.author_rating, 0) = 0 or r.note_auteur_le is not null)
    and p_position between 1 and 5;
$$;
