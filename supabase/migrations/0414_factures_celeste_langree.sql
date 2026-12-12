-- Factures et virements de Céleste Langrée, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement. Manquent ses notes n° 4 et n° 5 (20 fiches
-- du 03/12/2024 au 26/05/2025) : ces fiches ne sont pas cochées.
-- « Cœurs égarés » (31/08/2025) est la fiche 23729, « La nuit sous la peau ».
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('facture 2 - WEFILMGOOD.pdf', 'facture', 2024, 10, '2024-11-23', '{23033,23048,23051,23057,23065,23062,23067,23093,23071,23072}'),
  ('facture Wefilmgood 3.pdf', 'facture', 2024, 12, '2024-12-13', '{23110,23111,23129,23133,23141,23236,23259,23164,23260,23363}'),
  ('Wefilmgood_Invoice 6.pdf', 'facture', 2025, 9, '2025-11-17', '{23736,23734,23731,23729,23725,23707,23705,23699,23696,23689}'),
  ('virt CLangree Juil24.pdf', 'virement', 2024, 7, null, '{}'),
  ('Virt C Langree NOV24.pdf', 'virement', 2024, 11, null, '{}'),
  ('Virt CLangree dec24.pdf', 'virement', 2024, 12, null, '{}'),
  ('Virt CLangree Nov25.pdf', 'virement', 2025, 11, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Céleste Langrée', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 10613)
from rangement r where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a on a.fichier_nom = r.fichier_nom
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 10613
  and l.invoice_id is null and l.payee_le is null;
update public.legacy_reading_reports l set payee_le = '2024-07-26'
from public.anciennes_factures_lecteurs a
where a.fichier_nom = 'Langree1 juin2024 .pdf' and l.ancienne_facture_id = a.id;
commit;
