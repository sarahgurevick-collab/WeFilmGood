-- Factures et virements de Philippe Gourgeon, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement. Le virement du 27/05/2024 (300 €) règle
-- ensemble ses factures d'avril et de mai 2024. Celui du 11/12/2026 (200 €)
-- règle la facture 2026-0009 du nouveau site, déjà marquée payée.
-- Titres changés depuis : « Transmission (autre) » = 23024 La mort est dans le
-- pré ; « Diagonale du vide » = 23085 et 23415 Buen vivir ; « Celle qu'on
-- cache » = 23421 Pour le meilleur ; « Femme vie liberté » = 23611 Le choix
-- de Mahsa (sujet, et dix fiches pour dix titres sur chaque facture).
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('FACTURE_ 20250106_WEFILMGOOD.pdf', 'facture', 2025, 1, '2025-01-20', '{23024,23027,23041,23085,23177,23156,23189,23337,23355,23415}'),
  ('FACTURE_ 20251110_WEFILMGOOD.pdf', 'facture', 2025, 11, '2025-11-17', '{23419,23421,23428,23441,23460,23475,23585,23611,23634,23790}'),
  ('Virt P Gourgeon Mai24.pdf', 'virement', 2024, 5, null, '{}'),
  ('Virt PGourgeon jan25.pdf', 'virement', 2025, 1, null, '{}'),
  ('Virt PGourgeon Nov25.pdf', 'virement', 2025, 11, null, '{}'),
  ('VirtPGourgeon.pdf', 'virement', 2026, 12, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Philippe GOURGEON', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 7341)
from rangement r where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.fichier_nom and a.lecteur = 'Philippe GOURGEON'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 7341
  and l.invoice_id is null and l.payee_le is null;
update public.legacy_reading_reports l set payee_le = '2024-05-27'
from public.anciennes_factures_lecteurs a
where a.fichier_nom in ('Gourgeon avril2024.pdf', 'Gourgeon mai2024.pdf') and l.ancienne_facture_id = a.id;
commit;
