-- Factures et virements de Camille Walter (Le Clos Productions), déposés par
-- Sarah le 12/12/2026. payee_le = la date du virement.
-- « L'Avenir appartient à ceux qui se lèvent tôt » (juillet 2024) est la fiche
-- 22755, « La Grange » : seule fiche de cette période nommée sur aucune facture.
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('facture 120724_Le Clos.pdf', 'facture', 2024, 7, '2024-07-18', '{23035,22737,22757,22607,22755,22708,23031,22762,23036,22999}'),
  ('facture8_camille-walter.pdf', 'facture', 2024, 11, '2024-11-23', '{23037,23039,23172,23178,23246,23325,23200,23205,23312,23157}'),
  ('c-walter_Facture 9.pdf', 'facture', 2024, 12, '2025-01-20', '{23183,23400,23362,23342,23334,23387,23375,23258,23340}'),
  ('Virt CWalter juil24.pdf', 'virement', 2024, 7, null, '{}'),
  ('virt Le clos Prod C Walter nov24.pdf', 'virement', 2024, 11, null, '{}'),
  ('virt C Walter jan25.pdf', 'virement', 2025, 1, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Camille Walter', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 1208)
from rangement r where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.fichier_nom and a.lecteur = 'Camille Walter'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 1208
  and l.invoice_id is null and l.payee_le is null;
commit;
