-- Factures n° 2 à 7 de Solweig Cicuto (10 fiches et 150 € chacune) et leurs
-- six virements, déposés par Sarah le 12/12/2026. Elle numérote ses lectures
-- de 11 à 70, dans l'ordre exact de ses fiches. Titres changés, reconnus au
-- texte des fiches : « L'œil du corbeau » = 22758, « Relativité » = 23032,
-- « La mante religieuse » = 23858, « Nicole contre la société » = 24080.
-- La facture n° 1 (ses dix premières fiches) manque.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture WFG n_2.doc', 'facture', 2024, 4, '2024-04-23', '{22523,22525,22563,22519,22735,22758,22771,22876,22895,22927}'),
  ('Facture WFG n_3.doc', 'facture', 2024, 12, '2024-12-13', '{22985,22996,23015,23025,23032,23043,23056,23121,23155,23278}'),
  ('Facture WFG n_4.doc', 'facture', 2025, 7, '2025-07-16', '{23408,23435,23447,23483,23607,23637,23621,23690,23698,23706}'),
  ('WFG Facture n_5.docx', 'facture', 2025, 11, '2025-12-05', '{23720,23732,23744,23780,23858,23912,23937,23990,23975,23941}'),
  ('WFG Facture n_6.docx', 'facture', 2026, 3, '2026-03-18', '{23974,23963,23952,24080,24067,24091,24090,24102,24123,24132}'),
  ('WFG Facture n_7.docx', 'facture', 2026, 10, '2026-10-23', '{24169,24345,24258,24238,24266,24396,24436,24459,24471,24477}'),
  ('Virt S Cicuto Av 24.pdf', 'virement', 2024, 4, null, '{}'),
  ('virt S Cicuto Dec24.pdf', 'virement', 2024, 12, null, '{}'),
  ('virt SCicuto juil25.pdf', 'virement', 2025, 7, null, '{}'),
  ('virt SCicuto dec25.pdf', 'virement', 2025, 12, null, '{}'),
  ('virt Scicuto mars26.pdf', 'virement', 2026, 3, null, '{}'),
  ('virt SCicuto.pdf', 'virement', 2026, 10, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Solweig Cicuto', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = 'b12da98e-2da5-4626-8b95-dab0fecd4abc'
from rangement r where normalize(a.fichier_nom, NFC) like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) like r.nom and a.lecteur = 'Solweig Cicuto'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 9830
  and l.invoice_id is null and l.payee_le is null;
commit;
