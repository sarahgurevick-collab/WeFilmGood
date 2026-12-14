-- Note d'honoraires de Christophe Fustini du 04/03/2024 (lectures n° 37 à 48,
-- 180 €), envoyée par Sarah le 14/12/2026. Titres conformes, dans l'ordre :
-- 22741, 22739, 22746, 22750, 22751, 22753, 22763, 22766, 22770, 22772, 22743,
-- 22786. Son virement manque : fiches pas encore cochées payées.
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Christophe Fustini', '71c16480-cb35-4cec-a9b7-7408f6c07f13', 2024, 3,
  '439b05605b8b0b0d.pdf',
  'Note d''honoraires Lecture 03-2024 - 12 fiches - Christophe Fustini.pdf',
  '439b05605b8b0b0d31da4373b4798b14477029e74f83bacdff53bf0afe7f4d46', 'facture')
on conflict (empreinte) do nothing;
