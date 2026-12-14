-- Note d'honoraires de Christophe Fustini du 02/11/2026 (lectures n° 351 à
-- 390, 600 €) : payée, dit Sarah le 14/12/2026 (« Oui, payée aussi »). Les 40
-- titres correspondent un à un. Virement non retrouvé : la date de paiement
-- posée est celle de la note, faute de mieux.
update public.legacy_reading_reports
set payee_le = '2026-11-02', ancienne_facture_id = 'd4ea9762-1254-427d-b3fa-eb168f33f477'
where legacy_review_id in (24354,24352,24444,24450,24452,24456,24457,24458,24464,24461,
  24463,24467,24468,24470,24472,24476,24478,24479,24480,24482,24484,24487,24483,24491,
  24494,24492,24498,24512,24485,24501,24519,24520,24517,24514,24515,24535,24541,24544,
  24551,24556)
  and reader_legacy_id = 9993 and invoice_id is null and payee_le is null;
