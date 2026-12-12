-- =====================================================================
-- Factures, virements et RIB de Simon Desimpel et d'Estelle Dumas
-- (déposés par Sarah le 12/12/2026).
--
-- Sarah range aussi les avis de virement et les RIB avec les factures :
-- « nature » les distingue. payee_le devient la date réelle du virement.
--
-- Corrige 0412 : la facture d'avril 2024 de Simon est SD240401 (virement
-- du 27/05/2024) ; « Desimple 5 mai 2024.pdf » est SD241001 (octobre).
-- =====================================================================
begin;

alter table public.anciennes_factures_lecteurs
  add column if not exists nature text not null default 'facture'
    check (nature in ('facture', 'virement', 'rib'));

create temporary table rangement (
  fichier_nom text, lecteur text, legacy_id integer, nature text, annee integer, mois integer, payee date, fiches integer[]
) on commit drop;
insert into rangement values
  ('SD220501.pdf', 'Simon Desimpel', 8441, 'facture', 2023, 4, null, '{}'),
  ('SD221201.pdf', 'Simon Desimpel', 8441, 'facture', 2022, 12, null, '{}'),
  ('SD2301201-1.pdf', 'Simon Desimpel', 8441, 'facture', 2023, 12, null, '{}'),
  ('SD240401-1.pdf', 'Simon Desimpel', 8441, 'facture', 2024, 4, '2024-05-27', '{22928,22930,22913,22779,22976,22989,22990}'),
  ('SD241001.pdf', 'Simon Desimpel', 8441, 'facture', 2024, 10, null, '{}'),
  ('SD241002.pdf', 'Simon Desimpel', 8441, 'facture', 2024, 10, null, '{}'),
  ('SD241101-1.pdf', 'Simon Desimpel', 8441, 'facture', 2024, 11, null, '{}'),
  ('SDesimpel - Note d''honoraires lectures 1224.docx.pdf', 'Simon Desimpel', 8441, 'facture', 2024, 12, '2025-01-20', '{23366,23346,23350,23373,23345,23383,23388,23377,23372,23404,23414}'),
  ('SDesimpel - Note d''honoraires lectures 0625.docx.pdf', 'Simon Desimpel', 8441, 'facture', 2025, 6, '2025-07-26', '{23420,23427,23431,23439,23442,23455,23511,23561,23653,23464,23644,23646}'),
  ('SDesimpel - Note d''honoraires lectures 0126.docx.pdf', 'Simon Desimpel', 8441, 'facture', 2026, 1, '2026-01-13', '{23771,23781,23838,23850,23837,23854,23806,23862,23868,23896,23925,23936,23909}'),
  ('SDesimpel - Note d''honoraires lectures 0326.docx.pdf', 'Simon Desimpel', 8441, 'facture', 2026, 4, '2026-04-10', '{24168,24179,24180,24171,24213,24261,24330,24291,24313,24306,24230,24298,24275,24301,24255,24272,24263,24273,24289,24279}'),
  ('Virt S Desimpel Mai24.pdf', 'Simon Desimpel', 8441, 'virement', 2024, 5, null, '{}'),
  ('Virt SDesimpel nov24.pdf', 'Simon Desimpel', 8441, 'virement', 2024, 11, null, '{}'),
  ('Virt Desimpel DEC24.pdf', 'Simon Desimpel', 8441, 'virement', 2024, 12, null, '{}'),
  ('virt S Desimpel dec24.pdf', 'Simon Desimpel', 8441, 'virement', 2024, 12, null, '{}'),
  ('vrit S Desimpel jan25.pdf', 'Simon Desimpel', 8441, 'virement', 2025, 1, null, '{}'),
  ('Virt SDesimpel juil25.pdf', 'Simon Desimpel', 8441, 'virement', 2025, 7, null, '{}'),
  ('Virt SDesimpel Janv26.pdf', 'Simon Desimpel', 8441, 'virement', 2026, 1, null, '{}'),
  ('virt Desimpel av26.pdf', 'Simon Desimpel', 8441, 'virement', 2026, 4, null, '{}'),
  ('RIB SD.jpeg', 'Simon Desimpel', 8441, 'rib', null, null, null, '{}'),
  -- La note n° 1 d'Estelle compte 13 fiches mais nomme 12 titres : la
  -- treizième est « Champion·s » (23263, rendue le 01/12/2024), seule de
  -- ses 16 fiches à n'être nommée sur aucune des deux notes.
  ('Note WFG N°1.pdf', 'Estelle Dumas', 11087, 'facture', 2024, 11, '2024-12-13', '{23271,23386,23196,23207,23146,23158,23202,23281,23296,23261,23310,23360,23263}'),
  ('Note WFG N°2.pdf', 'Estelle Dumas', 11087, 'facture', 2025, 2, '2025-02-13', '{23405,23276,23361}'),
  ('Honoraire N°1 WFG.doc', 'Estelle Dumas', 11087, 'facture', 2024, 11, null, '{}'),
  ('vir E Dumas dec24.pdf', 'Estelle Dumas', 11087, 'virement', 2024, 12, null, '{}'),
  ('virt EDumas fev25.pdf', 'Estelle Dumas', 11087, 'virement', 2025, 2, null, '{}'),
  ('RIB Estelle Dumas.pdf', 'Estelle Dumas', 11087, 'rib', null, null, null, '{}');

update public.anciennes_factures_lecteurs a
set lecteur = r.lecteur, nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select p.id from public.profiles p where p.legacy_user_id = r.legacy_id)
from rangement r
where normalize(a.fichier_nom, NFC) = normalize(r.fichier_nom, NFC) and a.lecteur is null;

update public.anciennes_factures_lecteurs set mois = 10
where fichier_nom = 'Desimple 5 mai 2024.pdf';

-- Les 7 fiches d'avril 2024 quittent « Desimple 5 mai 2024 » pour SD240401.
update public.legacy_reading_reports set payee_le = null, ancienne_facture_id = null
where ancienne_facture_id = (select id from public.anciennes_factures_lecteurs where fichier_nom = 'Desimple 5 mai 2024.pdf');

update public.legacy_reading_reports l
set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r
join public.anciennes_factures_lecteurs a on normalize(a.fichier_nom, NFC) = normalize(r.fichier_nom, NFC)
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = r.legacy_id
  and l.invoice_id is null and l.payee_le is null;

-- Les dates de virement, pour les factures déjà cochées d'octobre et novembre 2024.
update public.legacy_reading_reports l set payee_le = v.jour
from public.anciennes_factures_lecteurs a
join (values ('Desimple 6 bis Oct 24.pdf', date '2024-11-14'), ('Desimple 6 fev 24.pdf', date '2024-11-14'),
             ('Desimple 7 nov 24.pdf', date '2024-12-06')) v(nom, jour) on v.nom = a.fichier_nom
where l.ancienne_facture_id = a.id;

commit;
