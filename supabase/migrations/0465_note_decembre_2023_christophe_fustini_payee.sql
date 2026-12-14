-- Note d'honoraires de Christophe Fustini du 12/12/2023 (0464) : payée, dit
-- Sarah le 14/12/2026 (« Oui, c'est payé »). Virement non retrouvé : la date
-- de paiement posée est celle de la note, faute de mieux.
update public.legacy_reading_reports l
set payee_le = '2023-12-12', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier = 'ecec55e0374c93be.pdf'
  and l.legacy_review_id in (22492,22493,22510,22505,22725,22578,22548,22569,22509,
    22566,22620,22550,22623,22641,22647,22654,22681,22719,22661,22683,22671,22702,
    22709,22731,22707,22521,22700,22733,22678,22691,22726,22672,22650,22610,22618,22630)
  and l.reader_legacy_id = 9993 and l.invoice_id is null and l.payee_le is null;
