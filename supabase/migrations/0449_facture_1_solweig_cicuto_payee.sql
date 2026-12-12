-- Facture n° 1 de Solweig Cicuto : payée, dit Sarah le 12/12/2026 (« je ne
-- l'ai pas. mais c'est payé »). Le virement n'est pas retrouvé : la date de
-- paiement posée est celle de la facture, faute de mieux.
update public.legacy_reading_reports l
set payee_le = '2023-11-02', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier = 'd8f1bdb86ff33314.doc'
  and l.legacy_review_id in (22427,22436,22443,22459,22468,22471,22476,22452,22474,22487)
  and l.reader_legacy_id = 9830 and l.invoice_id is null and l.payee_le is null;
