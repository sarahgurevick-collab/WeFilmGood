-- Factures et virements d'Anaëlle Paccard, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement.
-- « Les rideaux rouges » (août 2024) est la fiche 22749, « Tout terrain »
-- (18/01/2024) : première de la note, juste avant « Le colis », et seule
-- fiche d'Anaëlle à la fois dans cette période et non nommée.
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture AP.pdf', 'facture', 2024, 8, '2024-09-11', '{22749,22773,22790,22827,22948,22935,22907,22858,23008,23042}'),
  ('Facture WFG 27_10_26.pdf', 'facture', 2026, 10, '2026-11-02', '{23767,23816,23888,24023,23944,24145,24320,24162,24233,24420,24428,24481,24506}'),
  ('Virt APaccard Sept24.pdf', 'virement', 2024, 9, null, '{}'),
  ('I_AvisDOperation_PDF.pdf', 'virement', 2026, 11, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Anaëlle Paccard', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 9969)
from rangement r where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.fichier_nom and a.lecteur = 'Anaëlle Paccard'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 9969
  and l.invoice_id is null and l.payee_le is null;
commit;
