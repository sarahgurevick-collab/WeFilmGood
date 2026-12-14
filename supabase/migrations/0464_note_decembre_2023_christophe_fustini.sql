-- Note d'honoraires de Christophe Fustini du 12/12/2023 (lectures n° 1 à 36,
-- 540 €), envoyée par Sarah le 14/12/2026. Les titres suivent l'ordre exact de
-- ses fiches (n° 15 « Jouir sans entrave » = 22647, Trouble-fête) : 22492,
-- 22493, 22510, 22505, 22725, 22578, 22548, 22569, 22509, 22566, 22620, 22550,
-- 22623, 22641, 22647, 22654, 22681, 22719, 22661, 22683, 22671, 22702, 22709,
-- 22731, 22707, 22521, 22700, 22733, 22678, 22691, 22726, 22672, 22650, 22610,
-- 22618, 22630. Son virement manque : fiches pas encore cochées payées.
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Christophe Fustini', '71c16480-cb35-4cec-a9b7-7408f6c07f13', 2023, 12,
  'ecec55e0374c93be.pdf',
  'Note d''honoraires Lecture 12-2023 - 36 fiches - Christophe Fustini.pdf',
  'ecec55e0374c93bec39183d8e31bc3a2f44c16c4bce833535142f0b2097b417c', 'facture')
on conflict (empreinte) do nothing;
