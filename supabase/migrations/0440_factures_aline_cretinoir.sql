-- Six notes d'honoraires d'Aline Crétinoir (10 fiches et 150 € chacune) et
-- leurs six virements, déposés par Sarah le 12/12/2026. Deux projets ont
-- changé de titre, retrouvés dans la base de l'ancien site : « Elle » = 23078,
-- Sous la surface ; « La diagonale du vide » = 23132, Buen vivir.
-- (normalize : certains noms de fichiers ont leurs accents décomposés.)
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Note d%honoraires Aline Crétinoir - 02_09_24.pdf', 'facture', 2024, 9, '2024-09-11', '{23047,23040,23029,22982,22933,22852,22878,22803,22776,23052}'),
  ('note d%honoraires Aline Crétinoir.pdf', 'facture', 2024, 12, '2024-12-13', '{23078,23081,23124,23132,23123,23128,23125,23242,23225,23384}'),
  ('NOTE HONORAIRES ALINE CRÉTINOIR 11 JUIN 2025.pdf', 'facture', 2025, 6, '2025-07-02', '{23291,23445,23469,23496,23641,23598,23670,23662,23684,23695}'),
  ('fiche d%honoraires_Aline Crétinoir_171125.pdf', 'facture', 2025, 11, '2025-11-17', '{23709,23730,23743,23772,23755,23763,23765,23753,23840,23890}'),
  ('fiche d%honoraires_Aline Crétinoir_01042026.pdf', 'facture', 2026, 4, '2026-04-10', '{24048,23965,24062,24074,24082,24099,24147,24249,24212,24232}'),
  ('fiche d%honoraires_Aline Crétinoir_23.10.2026.pdf', 'facture', 2026, 10, '2026-10-23', '{24378,24393,24423,24440,24446,24455,24473,24488,24493,24513}'),
  ('Virt Acretinoir Sept24.pdf', 'virement', 2024, 9, null, '{}'),
  ('Virt A crétinoir dec24.pdf', 'virement', 2024, 12, null, '{}'),
  ('virt A.cretinoir juil25.pdf', 'virement', 2025, 7, null, '{}'),
  ('Virt ACretinoir nov25.pdf', 'virement', 2025, 11, null, '{}'),
  ('virt Cretinoir av26.pdf', 'virement', 2026, 4, null, '{}'),
  ('virt ACretinoir oct26.pdf', 'virement', 2026, 10, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Aline Crétinoir', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = 'b40b1eeb-59dc-4bb2-8ece-7c7efe611e51'
from rangement r where normalize(a.fichier_nom, NFC) like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) like r.nom and a.lecteur = 'Aline Crétinoir'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 8892
  and l.invoice_id is null and l.payee_le is null;
commit;
