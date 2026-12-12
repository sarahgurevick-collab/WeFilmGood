-- Factures et virements d'Adiel Goliot, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement.
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture Ad_le Goliot 120122 01.pdf', 'facture', 2022, 1, '2022-01-19', '{312,322,683,724,840,923,948,1112,1243,1261}'),
  ('Facture Ad_le Goliot 250122 01-1.pdf', 'facture', 2022, 1, '2022-03-09', '{1414,1439,1466,1507,1611,1669,1711,1734,21597,21599}'),
  ('Virt A.Goliot Janv 22.pdf', 'virement', 2022, 1, null, '{}'),
  ('I_AvisDOperation_PDF(9).pdf', 'virement', 2022, 3, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Adiel Goliot', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 1243)
from rangement r where normalize(a.fichier_nom, NFC) like r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) like r.fichier_nom and a.lecteur = 'Adiel Goliot'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 1243
  and l.invoice_id is null and l.payee_le is null;
commit;
