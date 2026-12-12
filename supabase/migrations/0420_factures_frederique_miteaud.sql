-- Factures et virements de Frédérique Miteaud, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement. « Nounours pendu » = 24380, « À en perdre
-- la voix ». « Merchants of wonder » (note n° 2) : sa fiche 24215 est au nom
-- d'une autre personne (n° 5429) sur le site, elle n'est pas cochée.
-- « L'eau est noire » (note n° 4) est une fiche du nouveau site.
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('note d''honoraires - Fred MITEAUD-BOVOLENTA.pdf', 'facture', 2025, 12, '2026-01-20', '{24069,23949,23951,23939,23972,23900,23962,24012,24001,24042,24041,24025,24021,24005,23932,23980,23940,23908}'),
  ('WeFilmGood - note d''honoraires lecture - 2 - Fred MITEAUD-BOVOLENTA.pdf', 'facture', 2026, 4, '2026-04-30', '{24079,24084,24092,24094,24095,24097,24103,24104,24122,24133,24138,24155,24303,24160,24239,24254,24257,24218,24309,24202,24399,24204,24369,24278,24380}'),
  ('WeFilmGood - note d''honoraires lecture - 4 - Fred MITEAUD-BOVOLENTA.pdf', 'facture', 2026, 12, '2026-12-11', '{24490,24504,24500,24497,24474,24521,24507}'),
  ('virt FMiteaud janv26.pdf', 'virement', 2026, 1, null, '{}'),
  ('I_AvisDOperation_PDF.pdf', 'virement', 2026, 4, null, '{}'),
  ('virt FMiteaud dec26.pdf', 'virement', 2026, 12, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Frédérique MITEAUD', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = 'ce2cfc46-e990-4d3e-ba5d-aa74295c63fc'
from rangement r where normalize(a.fichier_nom, NFC) = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) = r.fichier_nom and a.lecteur = 'Frédérique MITEAUD'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 12269
  and l.invoice_id is null and l.payee_le is null;
update public.reading_reports r
set payment_status = 'payee', paid_at = '2026-12-11', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier_nom like 'WeFilmGood - note d%lecture - 4 - Fred MITEAUD%'
  and r.id = '9c0eaf01-53c5-4e2a-9099-7794017ef692'
  and r.reader_id = 'ce2cfc46-e990-4d3e-ba5d-aa74295c63fc'
  and r.invoice_id is null and r.payment_status = 'due';
commit;
