-- Cinq fiches de WFG 1 de Christophe Fustini (12 au 14/11/2026), rendues après
-- sa dernière note et jamais facturées : Soumissions (24698), Ce que la nuit
-- déplace (24680), Hors moyenne (24706), Ma vie aux WC (24703), Tata fout le
-- camp (24540). Débloquées pour sa prochaine facture — Sarah, 14/12/2026 :
-- « débloque les 5 fiches de novembre ».
update public.legacy_reading_reports
set facturable_le = now()
where legacy_review_id in (24698, 24680, 24706, 24703, 24540) and reader_legacy_id = 9993
  and facturable_le is null and invoice_id is null and payee_le is null;
