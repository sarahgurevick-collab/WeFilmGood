-- Notes d'honoraires de Maeva Gay (20/12/2024, 10 fiches, 150 € ; 01/02/2026,
-- 11 lignes, 165 €) et ses virements, déposés par Sarah le 12/12/2026.
-- « Les abords » figure sur les deux notes ; la fiche 23265 est rattachée à la
-- première. Le virement de juillet 2024 (180 €) n'a pas sa note.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture - Feuille 1_signed-2.pdf', 'facture', 2024, 12, '2025-01-20', '{23058,23090,23092,23150,23171,23265,23227,23272,23333,23302}'),
  ('Facture - Feuille 1-2.pdf', 'facture', 2026, 2, '2026-02-01', '{23424,23426,23764,23785,23797,23824,23859,23882,23994,23911}'),
  ('Virt MGAY juil24.pdf', 'virement', 2024, 7, null, '{}'),
  ('Virt M Gay jan25.pdf', 'virement', 2025, 1, null, '{}'),
  ('virt MGay Janv26 2.pdf', 'virement', 2026, 2, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Maeva Gay', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '4d49d435-9ed7-4f02-a189-92cfef70c98d'
from rangement r where a.fichier_nom = r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.nom and a.lecteur = 'Maeva Gay'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 8951
  and l.invoice_id is null and l.payee_le is null;
commit;
