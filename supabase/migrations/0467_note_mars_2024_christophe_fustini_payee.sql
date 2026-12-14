-- Note d'honoraires de Christophe Fustini du 04/03/2024 (0466) : payée, dit
-- Sarah le 14/12/2026 (« Oui, c'est payé »). Virement non retrouvé : la date
-- de paiement posée est celle de la note, faute de mieux.
update public.legacy_reading_reports l
set payee_le = '2024-03-04', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier = '439b05605b8b0b0d.pdf'
  and l.legacy_review_id in (22741,22739,22746,22750,22751,22753,22763,22766,22770,
    22772,22743,22786)
  and l.reader_legacy_id = 9993 and l.invoice_id is null and l.payee_le is null;
