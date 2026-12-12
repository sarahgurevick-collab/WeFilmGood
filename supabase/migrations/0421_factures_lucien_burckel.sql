-- Factures et virements de Lucien Burckel de Tell, déposés par Sarah le
-- 12/12/2026. payee_le = la date du virement. La seconde note porte encore la
-- date de la première (29/11/2024) alors que ses lectures vont du 02/12/2024
-- au 01/04/2025 : rangée en avril 2025, mois de son virement.
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('1_Note-honoraires_Lucien.pdf', 'facture', 2024, 11, '2024-12-12', '{23232,23280,23304,23331,23356,23154,23241,23215,23253,23401}'),
  ('A_Note-honoraires_Lucien-2.pdf', 'facture', 2025, 4, '2025-04-08', '{23282,23380,23449,23448,23465,23493,23545,23610,23624,23645}'),
  ('Virt LBurckel de Tell dec24.pdf', 'virement', 2024, 12, null, '{}'),
  ('Virt LBurckel av25.pdf', 'virement', 2025, 4, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Lucien Burckel de Tell', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '42240ad5-6918-4885-83dd-d10838283f92'
from rangement r where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.fichier_nom and a.lecteur = 'Lucien Burckel de Tell'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 11077
  and l.invoice_id is null and l.payee_le is null;
commit;
