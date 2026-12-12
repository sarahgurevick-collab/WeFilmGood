-- Notes d'honoraires de Hind Saad (2025-001, 002, 003, 005, 006, 007 et
-- 2026-001, dix fiches et 150 € chacune) et ses virements, déposés par Sarah
-- le 12/12/2026. Le virement de 450 € du 25/10/2025 règle les notes 003, 005
-- et 006. Celui du 21/12/2025 (150 €) n'a pas sa note : les dix fiches qui
-- restent ne sont pas cochées.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('FAC2025-01.pdf', 'facture', 2025, 4, '2025-04-08', '{23608,23587,23528,23568,23519,23660,23514,23596,23620,23572}'),
  ('FAC2025-02.pdf', 'facture', 2025, 5, '2025-06-10', '{23619,23518,23548,23584,23674,23654,23677,23688,23687,23693}'),
  ('FAC2025-03.pdf', 'facture', 2025, 9, '2025-10-25', '{23694,23700,23710,23722,23717,23726,23727,23728,23735,23739}'),
  ('FAC2025-05.pdf', 'facture', 2025, 10, '2025-10-25', '{23708,23740,23742,23745,23746,23749,23750,23759,23758,23776}'),
  ('FAC2025-06.pdf', 'facture', 2025, 10, '2025-10-25', '{23751,23782,23786,23783,23791,23795,23799,23809,23819,23848}'),
  ('FAC2025-07.pdf', 'facture', 2025, 11, '2025-11-17', '{23818,23852,23843,23832,23857,23808,23866,23874,23883,23891}'),
  ('FAC2026-01.pdf', 'facture', 2026, 1, '2026-01-13', '{23935,23955,24054,23984,24009,23982,23957,24066,24070,24075}'),
  ('Virt HSaad av25.pdf', 'virement', 2025, 4, null, '{}'),
  ('Virt Hind Saad.pdf', 'virement', 2025, 6, null, '{}'),
  ('Virt HSaad oct25.pdf', 'virement', 2025, 10, null, '{}'),
  ('Virt HSaad Nov25.pdf', 'virement', 2025, 11, null, '{}'),
  ('virt HSad dec25.pdf', 'virement', 2025, 12, null, '{}'),
  ('Virt HSaad Janv26.pdf', 'virement', 2026, 1, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Hind SAAD', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '1850da3c-8dd9-42a3-9c04-593ef6fa262e'
from rangement r where a.fichier_nom = r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.nom and a.lecteur = 'Hind SAAD'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 11642
  and l.invoice_id is null and l.payee_le is null;
commit;
