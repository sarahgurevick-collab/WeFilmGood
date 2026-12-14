-- « Palimpseste » (fiche WFG 1 24528) : l'autrice peut redonner sa note
-- (14/12/2026, Sarah : « permettre à l'auteur de remettre une note sur son
-- projet »). Note annulée : author_rating 1 (rouge), donnée sur WFG 2 le
-- 05/12/2026 à 14:47:52 UTC. Le cercle envoie au premier clic, et
-- noter_ancienne_fiche refuse une fiche déjà notée : on la remet à 0.
update public.legacy_reading_reports
set author_rating = 0, note_auteur_le = null
where legacy_review_id = 24528
  and project_id = '693ae570-d50c-41a7-84a5-e18e94ed187a'
  and author_rating = 1
  and note_auteur_le < '2026-12-06';
