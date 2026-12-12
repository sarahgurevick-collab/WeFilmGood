-- Factures n° 02 (15/04/2024, 14 lectures, 210 €) et n° 03 (31/03/2025,
-- 10 lectures, 150 €) de Camille Octobre Laperche et leurs virements, déposés
-- par Sarah le 12/12/2026. Les factures ne citent aucun titre : fiches
-- rapprochées par le nombre et les dates (10 fiches exactement entre les deux
-- factures ; les 14 précédentes vont de septembre 2023 à avril 2024).
-- La facture n° 01 (sans doute mars-avril 2023, 14 fiches) manque.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture - % - 15042024.pdf', 'facture', 2024, 4, '2024-05-27', '{22430,22438,22449,22500,22511,22528,22706,22796,22866,22967,22902,22917,22886,22924}'),
  ('Facture - % - 31032025.pdf', 'facture', 2025, 3, '2025-04-08', '{23053,23083,23106,23126,23174,23237,23446,23471,23484,23569}'),
  ('Virt Camille Laperche mai24.pdf', 'virement', 2024, 5, null, '{}'),
  ('virt COctobreLaperche Av25.pdf', 'virement', 2025, 4, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Camille Octobre Laperche', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '48b4e843-4276-4777-a55c-0cf66d2cd272'
from rangement r where a.fichier_nom like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom like r.nom and a.lecteur = 'Camille Octobre Laperche'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 9591
  and l.invoice_id is null and l.payee_le is null;
commit;
