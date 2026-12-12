-- =====================================================================
-- Les fiches réglées par les anciennes factures (12/12/2026, Sarah :
-- « tu pourras lire les projets sur la facture, comme cela tu coches payée
-- dans la page des lecteurs »).
--
-- Une ancienne facture peut être annoncée avant son document : la ligne
-- (lecteur, mois, nom du fichier) existe, et le fichier déposé ensuite
-- par le formulaire s'y range d'après son nom.
--
-- payee_le = la date écrite sur la facture ; à défaut de date, la fin du
-- mois du tableur. Les fiches ont été rapprochées une à une des titres lus
-- sur les factures, ou, pour les factures de Simon Desimpel sans titres,
-- de l'onglet « Desimpel » du tableur.
-- =====================================================================

begin;

alter table public.anciennes_factures_lecteurs
  alter column fichier drop not null,
  alter column empreinte drop not null;

alter table public.legacy_reading_reports
  add column if not exists ancienne_facture_id uuid
    references public.anciennes_factures_lecteurs(id) on delete set null;
create index if not exists legacy_reading_reports_ancienne_facture_idx
  on public.legacy_reading_reports (ancienne_facture_id);

create temporary table reprise (
  fichier_nom text, legacy_id integer, lecteur text, annee integer, mois integer, payee date, fiches integer[]
) on commit drop;
insert into reprise values
  ('BAILLY dec 2018.doc', 1326, 'Sylvie Bailly', 2018, 12, '2018-12-27', '{352,392,511,488,549,695,723}'),
  ('C.Walter_mars18.pdf', 1208, 'Camille Walter', 2018, 3, '2018-03-23', '{295,300,305,332,348}'),
  ('C.Walter_avril18.pdf', 1208, 'Camille Walter', 2018, 4, '2018-04-10', '{403,390,424,429,437,446,538}'),
  ('Chaza56 - avril2024.pdf', 633, 'Phil Chaz', 2024, 4, '2024-04-02', '{22840,22957,22923,22845,22821,22808,22768,22752}'),
  ('Desimple 1 mai 2022.pdf', 8441, 'Simon Desimpel', 2022, 5, '2022-05-31', '{21816,21731,21802,21799,21794,21808}'),
  ('Desimple 2 decembre 2022.pdf', 8441, 'Simon Desimpel', 2022, 12, '2022-12-31', '{21891,21902,21925,21932,21955,21977,21985,21942,22032,22043,22084}'),
  ('Desimple 3 mars avril 2023.pdf', 8441, 'Simon Desimpel', 2023, 4, '2023-04-30', '{22220,22228,22222,22368,22206,22253,22383}'),
  ('Desimple 4 dec 2023.pdf', 8441, 'Simon Desimpel', 2023, 12, '2023-12-31', '{22645,22651,22514}'),
  ('Desimple 5 mai 2024.pdf', 8441, 'Simon Desimpel', 2024, 10, '2024-10-10', '{}'),
  ('Desimple 6 bis Oct 24.pdf', 8441, 'Simon Desimpel', 2024, 10, '2024-10-14', '{23021,23050,23055,23063,23066,23076,23088}'),
  ('Desimple 6 fev 24.pdf', 8441, 'Simon Desimpel', 2024, 10, '2024-10-30', '{23104,23117,23122}'),
  ('Desimple 7 nov 24.pdf', 8441, 'Simon Desimpel', 2024, 11, '2024-11-30', '{23144,23167,23173,23217,23243,23250,23270,23279,23309,23213,23240,23218,23330,23190,23395,23230,23303,23314,23319,23311,23352,23329,23320,23313}'),
  ('Gourgeon avril2024.pdf', 7341, 'Philippe GOURGEON', 2024, 4, '2024-04-08', '{22331,22353,22337,22367,22315,22341,22380,22434,22931,22850}'),
  ('Gourgeon mai2024.pdf', 7341, 'Philippe GOURGEON', 2024, 5, '2024-05-27', '{22906,22962,22788,22983,22988,22986,22991,22997,23007,23016}'),
  ('Graufogel 1 avril 2018.doc', 1333, 'Matthieu Graufogel', 2018, 4, '2018-04-16', '{370,386,399,415,522,532,414}'),
  ('Iboudghacene juin 2018.pdf', 663, 'Joakim Iboudghacene', 2018, 2, '2018-02-24', '{48,70,123,185}'),
  ('KERLOC''H - Yann avril 2024.pdf', 4485, 'Yann Kerloch', 2024, 4, '2024-04-09', '{22767,22759,22775,22783,22915,22908,22842,22961,22873,22938,22971,22849,22979}'),
  ('Langree1 juin2024 .pdf', 10613, 'Céleste Langrée', 2024, 6, '2024-06-11', '{22972,22890,22992,23011,23013,23020,23022}'),
  ('Liechty avril 2018.doc', 1451, 'willy LIECHTY', 2018, 4, '2018-04-25', '{438,447,449,456,492,512,529}'),
  ('Marc Berthier acril 2018.pdf', 1330, 'Marc Berthier', 2018, 4, '2018-04-13', '{356,362,369,391,395,404,406,416,418,444}'),
  ('Marty juin 2018.doc', 1407, 'Nolwenn Marty', 2018, 6, '2018-06-08', '{434}'),
  ('Puget avril 2018.jpg', 1323, 'Corinne PUGET', 2018, 4, '2018-04-25', '{360,452}'),
  ('Solignac Avril2018.pdf', 759, 'Céline Solignac', 2018, 4, '2018-04-24', '{375,419,463,501,517,551}');

insert into public.anciennes_factures_lecteurs (lecteur, reader_id, annee, mois, fichier_nom)
select r.lecteur, p.id, r.annee, r.mois, r.fichier_nom
from reprise r left join public.profiles p on p.legacy_user_id = r.legacy_id;

-- Le numéro du lecteur est vérifié : une fiche d'un autre lecteur ne
-- serait pas touchée. Une fiche déjà sur une facture de WFG 2 non plus.
update public.legacy_reading_reports l
set payee_le = r.payee, ancienne_facture_id = a.id
from reprise r
join public.anciennes_factures_lecteurs a on a.fichier_nom = r.fichier_nom
where l.legacy_review_id = any (r.fiches)
  and l.reader_legacy_id = r.legacy_id
  and l.invoice_id is null
  and l.payee_le is null;

commit;
