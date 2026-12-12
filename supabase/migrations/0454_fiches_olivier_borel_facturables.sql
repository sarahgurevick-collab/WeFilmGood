-- Deux fiches de WFG 1 d'Olivier Borel, jamais facturées : « Face à son
-- destin » (24368, 13/04/2026) et « Fuites » (24599, 11/11/2026). Débloquées
-- pour sa prochaine facture — Sarah, 12/12/2026 : « Oui, débloque ».
update public.legacy_reading_reports
set facturable_le = now()
where legacy_review_id in (24368, 24599) and reader_legacy_id = 12664
  and facturable_le is null and invoice_id is null and payee_le is null;
