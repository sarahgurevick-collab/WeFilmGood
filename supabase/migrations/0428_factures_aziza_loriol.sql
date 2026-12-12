-- Factures et virements d'Agnès Aziza et de Jean de Loriol, déposés par Sarah
-- le 12/12/2026. payee_le = la date du virement.
--
-- Agnès Aziza : chaque note donne la date et la note de chaque fiche, les mêmes
-- que sur le site ; toutes ses fiches de chaque période y sont, sauf 21122
-- (Dada, 16/01/2021), absente de la note de janvier 2022.
--
-- Jean de Loriol : « Alice » (facture 72) est la fiche 21353, au nom de Sarah
-- sur le site : non cochée. Les virements de mars 2021 (240 €) et d'avril 2021
-- (120 €) n'ont pas leurs factures.
begin;
create temporary table rangement (nom text, legacy_id integer, nature text, annee integer, mois integer) on commit drop;
insert into rangement values
  ('Note d%honoraires Agn%s Aziza Maison des Sc%.pdf', 2929, 'facture', 2022, 1),
  ('Note d%honoraires lectures WFG Janvier 2025 A. AZIZA.pdf', 2929, 'facture', 2025, 1),
  ('Note d%honoraires lectures WFG Janvier 26 Aziza.pdf', 2929, 'facture', 2026, 1),
  ('Virt A.Aziza janv22.pdf', 2929, 'virement', 2022, 1),
  ('Virt AAziza fev25.pdf', 2929, 'virement', 2025, 2),
  ('Virt AAziza janv26.pdf', 2929, 'virement', 2026, 2),
  ('facture 72 Jean de Loriol lecture 030322.pdf', 1242, 'facture', 2022, 3),
  ('facture 87 Jean de Loriol 300326.doc', 1242, 'facture', 2026, 3),
  ('VirtJDELORIOL Mars21.pdf', 1242, 'virement', 2021, 3),
  ('Virt LDELORIOL AV21.pdf', 1242, 'virement', 2021, 4),
  ('I_AvisDOperation_PDF(8).pdf', 1242, 'virement', 2022, 3),
  ('VIRT DE LORIOL Av26.pdf', 1242, 'virement', 2026, 4);
update public.anciennes_factures_lecteurs a
set lecteur = p.full_name, reader_id = p.id, nature = r.nature, annee = r.annee, mois = r.mois
from rangement r join public.profiles p on p.legacy_user_id = r.legacy_id
where a.fichier_nom like r.nom and a.lecteur is null;

update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from (values (2022, date '2022-01-19', date '2021-01-24', date '2022-01-07'),
             (2025, date '2025-02-13', date '2024-01-29', date '2025-01-22'),
             (2026, date '2026-02-01', date '2025-03-23', date '2025-11-30')) r(annee, payee, debut, fin)
join public.anciennes_factures_lecteurs a
  on a.lecteur = 'Agnès Aziza' and a.nature = 'facture' and a.annee = r.annee
where l.reader_legacy_id = 2929 and l.statut <> 0 and l.read_at::date between r.debut and r.fin
  and l.invoice_id is null and l.payee_le is null;

update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from (values ('facture 72%', date '2022-03-09', array[21601,21521,21362,21467]),
             ('facture 87%', date '2026-04-10', array[23921])) r(nom, payee, fiches)
join public.anciennes_factures_lecteurs a on a.fichier_nom like r.nom
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 1242
  and l.invoice_id is null and l.payee_le is null;
commit;
