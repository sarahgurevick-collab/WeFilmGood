-- Notes d'honoraires n° 35, 38, 41, 43, 44, 45 et cinq virements de 120 € de
-- Philippe Chazarenc (« Phil Chaz » sur le site, ancien n° 633), déposés par
-- Sarah le 12/12/2026. La n° 35 écrit « 2020 » pour des lectures de mars 2021.
-- La n° 38 (31/05/2021, 105 €, 7 fiches) n'a pas de virement : fiches non
-- cochées.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('facture35.pdf', 'facture', 2021, 3, '2021-03-21', '{21186,21175,21195,21189,21191,21243,21236,21232}'),
  ('facture38(1).pdf', 'facture', 2021, 5, null, '{}'),
  ('facture41.pdf', 'facture', 2021, 11, '2021-11-10', '{21378,21377,21376,21382,21381,21386,21388,21380}'),
  ('facture43.pdf', 'facture', 2021, 12, '2021-12-29', '{21470,21543,21449,21541,21512,21582,21455,21473}'),
  ('facture44.pdf', 'facture', 2022, 2, '2022-02-17', '{21481,21529,21483,21592,21598,21600,21609,21612}'),
  ('facture45.pdf', 'facture', 2022, 3, '2022-04-04', '{21613,21614,21619,21625,21634,21638,21642,21664}'),
  ('VirtChazarenc 21 Mars21 .pdf', 'virement', 2021, 3, null, '{}'),
  ('Virt P Chazarenc nov 21.pdf', 'virement', 2021, 11, null, '{}'),
  ('Virt Chazarenc 29 dec21.pdf', 'virement', 2021, 12, null, '{}'),
  ('Virement P Chazarenc fev22.pdf', 'virement', 2022, 2, null, '{}'),
  ('Virt PChazarenc av2022.pdf', 'virement', 2022, 4, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Phil Chaz', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '3092d3dd-ff7c-4684-9b78-ad14312b7165'
from rangement r where a.fichier_nom = r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.nom and a.lecteur = 'Phil Chaz'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 633
  and l.invoice_id is null and l.payee_le is null;
commit;
