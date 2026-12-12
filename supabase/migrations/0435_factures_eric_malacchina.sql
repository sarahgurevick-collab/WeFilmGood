-- Notes d'Eric Malacchina (n° 3 du 04/05/2021, 17 fiches, 255 € ; n° 6 du
-- 27/12/2021, 18 fiches, 270 €) et leurs virements, déposés par Sarah le
-- 12/12/2026. Trois projets ont changé de titre, reconnus au texte de la
-- fiche : « Un air de folie » = 21253 Barouf, « Routes irrégulières » = 21510
-- La disparition, « Au bord de l'eau » = 21576 Un amour de nature.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facture-EM-lecture2021.pdf', 'facture', 2021, 5, '2021-05-19', '{21259,21241,21154,21286,21118,21110,21142,21244,21240,21316,21269,21271,21285,21289,21282,21315,21253}'),
  ('Facture-EM-27-12-2021.pdf', 'facture', 2021, 12, '2021-12-29', '{21441,21576,21531,21501,21490,21498,21452,21537,21464,21530,21462,21485,21510,21459,21505,21465,21437,21534}'),
  ('virt E.malacchina mai21.pdf', 'virement', 2021, 5, null, '{}'),
  ('virt Malacchina dec 21.pdf', 'virement', 2021, 12, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Eric Malacchina', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 1200)
from rangement r where btrim(a.fichier_nom) = r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom = r.nom and a.lecteur = 'Eric Malacchina'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 1200
  and l.invoice_id is null and l.payee_le is null;
commit;
