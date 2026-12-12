-- Trois fiches de WFG 1 de novembre 2026 d'Aline Crétinoir, jamais facturées :
-- « Un week end au festival » (24526), « Sakipatdi » (24509), « Mandragore »
-- (24570). Débloquées pour sa prochaine facture — Sarah, 12/12/2026 :
-- « Oui, débloque ».
update public.legacy_reading_reports
set facturable_le = now()
where legacy_review_id in (24526, 24509, 24570) and reader_legacy_id = 8892
  and facturable_le is null and invoice_id is null and payee_le is null;
