-- Les 7 fiches d'avril 2024 de Simon Desimpel, réglées par la facture
-- SD241001 (« Desimple 5 mai 2024.pdf », 7 fiches, 105 €) — Sarah, 12/12/2026.
--
-- La période écrite sur cette facture (01/06 au 10/10/2024) est celle de la
-- note « 6 bis Oct 24 », qui porte déjà ces fiches-là. Mais le tableur la
-- range en mai 2024, et le compte tombe juste : 68 fiches faites jusqu'à fin
-- novembre 2024, 68 facturées. payee_le : fin mai 2024, le mois du tableur.
begin;
with f as (
  update public.anciennes_factures_lecteurs set annee = 2024, mois = 5
  where fichier_nom = 'Desimple 5 mai 2024.pdf' returning id
)
update public.legacy_reading_reports l
set payee_le = '2024-05-31', ancienne_facture_id = f.id
from f
where l.legacy_review_id in (22928, 22930, 22913, 22779, 22976, 22989, 22990)
  and l.reader_legacy_id = 8441 and l.invoice_id is null and l.payee_le is null;
commit;
